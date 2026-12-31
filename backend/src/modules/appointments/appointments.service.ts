import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { Appointment, AppointmentStatus, BookingSource } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service.js';
import { PaginationDto, PaginatedResultDto, SortableDto, FilterableDto } from '../../common/dto/pagination.dto.js';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { officeDay } from '../../common/utils/office-time.js';
import { NotificationsService } from '../notifications/notifications.service.js';

@Injectable()
export class AppointmentsService {
  constructor(
    private prisma: PrismaService,
    private notificationsService: NotificationsService,
    private eventEmitter: EventEmitter2,
  ) {}

  // Valid status transitions
  private readonly validTransitions: Record<AppointmentStatus, AppointmentStatus[]> = {
    PENDING_REVIEW: [AppointmentStatus.PENDING_LAWYER_CONFIRMATION, AppointmentStatus.CANCELLED],
    PENDING_LAWYER_CONFIRMATION: [
      AppointmentStatus.CONFIRMED,
      AppointmentStatus.REJECTED,
      AppointmentStatus.CANCELLED,
    ],
    CONFIRMED: [AppointmentStatus.UPCOMING, AppointmentStatus.CANCELLED, AppointmentStatus.RESCHEDULED],
    REJECTED: [AppointmentStatus.ARCHIVED],
    RESCHEDULED: [AppointmentStatus.CONFIRMED, AppointmentStatus.CANCELLED],
    UPCOMING: [AppointmentStatus.REMINDER_SENT, AppointmentStatus.COMPLETED, AppointmentStatus.CANCELLED],
    REMINDER_SENT: [AppointmentStatus.COMPLETED, AppointmentStatus.CANCELLED],
    COMPLETED: [AppointmentStatus.ARCHIVED],
    CANCELLED: [AppointmentStatus.ARCHIVED],
    ARCHIVED: [],
  };

  async findAll(
    pagination: PaginationDto & SortableDto & FilterableDto & { status?: AppointmentStatus; clientId?: string },
  ): Promise<PaginatedResultDto<Appointment>> {
    const page = Number(pagination.page) || 1;
    const limit = Number(pagination.limit) || 20;
    const {
      sortBy = 'createdAt',
      sortOrder = 'DESC',
      search,
      startDate,
      endDate,
      status,
      clientId,
    } = pagination;

    const where: any = {
      deletedAt: null,
    };

    if (search) {
      where.OR = [
        { referenceNumber: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
        { client: { firstName: { contains: search, mode: 'insensitive' } } },
        { client: { lastName: { contains: search, mode: 'insensitive' } } },
        { client: { email: { contains: search, mode: 'insensitive' } } },
      ];
    }

    if (startDate || endDate) {
      where.preferredDate = {};
      if (startDate) where.preferredDate.gte = new Date(startDate);
      if (endDate) where.preferredDate.lte = new Date(endDate);
    }

    if (status) {
      where.status = status;
    }

    if (clientId) {
      where.clientId = clientId;
    }

    const [items, total] = await Promise.all([
      this.prisma.appointment.findMany({
        where,
        orderBy: { [sortBy]: (sortOrder || 'desc').toLowerCase() as 'asc' | 'desc' },
        skip: (page - 1) * limit,
        take: limit,
        include: {
          client: true,
          bookedByUser: {
            select: { id: true, firstName: true, lastName: true, email: true },
          },
          documents: {
            where: { deletedAt: null },
          },
          _count: {
            select: {
              documents: true,
              payments: true,
            },
          },
        },
      }),
      this.prisma.appointment.count({ where }),
    ]);

    return new PaginatedResultDto(items, total, page, limit);
  }

  async findOne(id: string): Promise<Appointment> {
    const appointment = await this.prisma.appointment.findFirst({
      where: { id, deletedAt: null },
      include: {
        client: true,
        bookedByUser: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
        documents: {
          where: { deletedAt: null },
        },
        payments: true,
        history: {
          orderBy: { createdAt: 'desc' },
        },
        notes: {
          include: {
            user: {
              select: { id: true, firstName: true, lastName: true },
            },
          },
        },
      },
    });

    if (!appointment) {
      throw new NotFoundException('Appointment not found');
    }

    return appointment;
  }

  async create(
    data: {
      clientId?: string;
      email?: string;
      phone?: string;
      firstName?: string;
      lastName?: string;
      description: string;
      preferredDate: string | Date;
      preferredTime: string;
      source?: BookingSource;
      documentIds?: string[];
    },
    userId?: string,
  ): Promise<Appointment> {
    // Execute creation, document linkage, and history tracking inside a transaction
    const { appointment, eventId } = await this.prisma.$transaction(async (tx) => {
      let resolvedClientId = data.clientId;

      if (!resolvedClientId && data.email) {
        let client = await tx.client.findUnique({
          where: { email: data.email },
        });

        if (!client) {
          client = await tx.client.create({
            data: {
              email: data.email,
              phone: data.phone || '',
              firstName: data.firstName || 'Unknown',
              lastName: data.lastName || 'Client',
            },
          });
        }

        resolvedClientId = client.id;
      }

      if (!resolvedClientId) {
        throw new BadRequestException('Client ID or email is required');
      }

      // Check for time slot conflicts
      await this.checkConflicts(new Date(data.preferredDate), data.preferredTime, data.preferredTime, undefined, tx);

      const appointment = await tx.appointment.create({
        data: {
          clientId: resolvedClientId,
          bookedByUserId: userId,
          description: data.description,
          preferredDate: new Date(data.preferredDate),
          preferredTime: data.preferredTime,
          source: data.source || BookingSource.WEBSITE,
          status: AppointmentStatus.PENDING_REVIEW,
        },
        include: {
          client: true,
        },
      });

      // Link uploaded documents to this appointment
      if (data.documentIds && data.documentIds.length > 0) {
        await tx.document.updateMany({
          // Only claim files that nobody owns yet; this endpoint is public.
          where: { id: { in: data.documentIds }, clientId: null, appointmentId: null },
          data: { appointmentId: appointment.id, clientId: resolvedClientId },
        });
      }

      // Create history entry within transaction
      await tx.appointmentHistory.create({
        data: {
          appointmentId: appointment.id,
          changedByUser: userId || null,
          previousStatus: null,
          newStatus: AppointmentStatus.PENDING_REVIEW,
          reason: 'Appointment created',
        },
      });

      // Queued with the booking, so n8n never misses one. Without an n8n address nothing would ever collect it.
      const eventId = `evt_${crypto.randomUUID()}`;
      if (process.env.N8N_WEBHOOK_URL) {
        await tx.automationEvent.create({
          data: {
            eventId,
            eventType: 'appointment.created',
            aggregateType: 'APPOINTMENT',
            aggregateId: appointment.id,
            payload: {
              eventId,
              appointmentId: appointment.id,
              referenceNumber: appointment.referenceNumber,
              description: appointment.description,
              preferredDate: appointment.preferredDate,
              preferredTime: appointment.preferredTime,
              client: appointment.client ? {
                id: appointment.client.id,
                firstName: appointment.client.firstName,
                lastName: appointment.client.lastName,
                email: appointment.client.email,
                phone: appointment.client.phone,
              } : null,
            },
            status: 'PENDING',
            nextAttemptAt: new Date(),
          },
        });
      }

      return { appointment, eventId };
    }, { timeout: 20000 });

    // Only once the booking is committed: listeners read the database, and a rolled-back booking must not be announced.
    this.eventEmitter.emit('appointment.created', { ...appointment, eventId });

    return appointment;
  }

  async updateStatus(
    id: string,
    newStatus: AppointmentStatus,
    userId?: string,
    reason?: string,
  ): Promise<Appointment> {
    const appointment = await this.findOne(id);

    const currentStatus = appointment.status;

    // Validate transition
    if (!this.validTransitions[currentStatus].includes(newStatus)) {
      throw new BadRequestException(
        `Invalid status transition from ${currentStatus} to ${newStatus}`,
      );
    }

    // Store original date/time if rescheduling
    let updateData: any = { status: newStatus };

    if (newStatus === AppointmentStatus.RESCHEDULED) {
      updateData.originalDate = appointment.preferredDate;
      updateData.originalTime = appointment.preferredTime;
    }

    const updated = await this.prisma.appointment.update({
      where: { id },
      data: updateData,
      include: {
        client: true,
      },
    });

    // Create history entry
    await this.createHistoryEntry(id, userId, currentStatus, newStatus, reason);

    // Trigger domain events
    if (newStatus === AppointmentStatus.CONFIRMED) {
      this.eventEmitter.emit('appointment.confirmed', updated);
    } else if (newStatus === AppointmentStatus.COMPLETED) {
      this.eventEmitter.emit('appointment.completed', updated);
    }

    this.announceChange(updated, currentStatus, 'staff', userId, reason);

    // Trigger n8n webhook
    this.notificationsService.sendN8nWebhook('APPOINTMENT_STATUS_UPDATED', { appointment: updated, previousStatus: currentStatus, newStatus, reason }).catch(err => console.error(err));

    return updated;
  }

  async update(
    id: string,
    data: {
      description?: string;
      preferredDate?: string | Date;
      preferredTime?: string;
      lawyerNote?: string;
    },
    userId?: string,
  ): Promise<Appointment> {
    const appointment = await this.findOne(id);

    // Check for conflicts if date/time changed
    if (data.preferredDate || data.preferredTime) {
      await this.checkConflicts(
        new Date(data.preferredDate || appointment.preferredDate),
        data.preferredTime || appointment.preferredTime,
        appointment.preferredTime,
        id,
      );
    }

    const updated = await this.prisma.appointment.update({
      where: { id },
      data: {
        description: data.description,
        preferredDate: data.preferredDate ? new Date(data.preferredDate) : undefined,
        preferredTime: data.preferredTime,
        lawyerNote: data.lawyerNote,
      },
      include: {
        client: true,
      },
    });

    // Create history entry
    await this.createHistoryEntry(
      id,
      userId,
      appointment.status,
      appointment.status,
      'Appointment updated',
    );

    const moved =
      updated.preferredTime !== appointment.preferredTime ||
      updated.preferredDate.getTime() !== appointment.preferredDate.getTime();
    if (moved) this.eventEmitter.emit('appointment.moved', { appointment: updated, userId });

    return updated;
  }

  /** Lets the rest of the platform tell staff and the client about a status change. */
  announceChange(
    appointment: Appointment,
    previousStatus: AppointmentStatus,
    changedBy: 'staff' | 'client',
    userId?: string,
    reason?: string,
  ): void {
    this.eventEmitter.emit('appointment.changed', {
      appointment,
      previousStatus,
      newStatus: appointment.status,
      changedBy,
      userId,
      reason,
    });
  }

  async addNote(appointmentId: string, userId: string, content: string): Promise<void> {
    await this.findOne(appointmentId); // Verify exists

    await this.prisma.appointmentNote.create({
      data: {
        appointmentId,
        userId,
        content,
      },
    });
  }

  async softDelete(id: string): Promise<void> {
    await this.findOne(id);

    await this.prisma.appointment.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
  }

  async getTodayAppointments(): Promise<Appointment[]> {
    return this.prisma.appointment.findMany({
      where: {
        preferredDate: {
          gte: officeDay(),
          lt: officeDay(1),
        },
        deletedAt: null,
        status: {
          not: AppointmentStatus.ARCHIVED,
        },
      },
      include: {
        client: true,
      },
      orderBy: { preferredTime: 'asc' },
    });
  }

  async getUpcomingAppointments(limit = 10): Promise<Appointment[]> {
    const numLimit = Number(limit) || 10;

    return this.prisma.appointment.findMany({
      where: {
        preferredDate: { gte: officeDay() },
        deletedAt: null,
        status: {
          in: [AppointmentStatus.CONFIRMED, AppointmentStatus.UPCOMING, AppointmentStatus.REMINDER_SENT],
        },
      },
      include: {
        client: true,
      },
      orderBy: [{ preferredDate: 'asc' }, { preferredTime: 'asc' }],
      take: numLimit,
    });
  }

  async getStatusCounts(): Promise<Record<AppointmentStatus, number>> {
    const appointments = await this.prisma.appointment.groupBy({
      by: ['status'],
      where: { deletedAt: null },
      _count: true,
    });

    const counts = Object.values(AppointmentStatus).reduce(
      (acc, status) => {
        acc[status] = 0;
        return acc;
      },
      {} as Record<AppointmentStatus, number>,
    );

    appointments.forEach((item) => {
      counts[item.status] = item._count;
    });

    return counts;
  }

  async checkConflicts(
    date: Date,
    startTime: string,
    endTime: string,
    excludeId?: string,
    tx?: any,
  ): Promise<void> {
    const client = tx || this.prisma;
    const dateStr = date.toISOString().split('T')[0];

    const where: any = {
      preferredDate: {
        gte: new Date(`${dateStr}T00:00:00.000Z`),
        lt: new Date(`${dateStr}T23:59:59.999Z`),
      },
      deletedAt: null,
      status: {
        notIn: [AppointmentStatus.CANCELLED, AppointmentStatus.REJECTED, AppointmentStatus.ARCHIVED],
      },
    };

    if (excludeId) {
      where.id = { not: excludeId };
    }

    const conflicts = await client.appointment.findMany({
      where,
      select: {
        id: true,
        preferredTime: true,
      },
    });

    // Check 30-min slot conflict
    for (const conflict of conflicts) {
      if (conflict.preferredTime === startTime) {
        // This message reaches the public booking form, so it must never say who holds the slot.
        throw new ConflictException(`The ${startTime} slot on ${dateStr} is no longer available. Please choose another time.`);
      }
    }
  }

  private async createHistoryEntry(
    appointmentId: string,
    userId: string | null,
    previousStatus: AppointmentStatus | null,
    newStatus: AppointmentStatus,
    reason?: string,
  ): Promise<void> {
    await this.prisma.appointmentHistory.create({
      data: {
        appointmentId,
        changedByUser: userId,
        previousStatus,
        newStatus,
        reason,
      },
    });
  }
}