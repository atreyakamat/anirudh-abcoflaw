import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { Payment, PaymentStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service.js';
import { PaginationDto, PaginatedResultDto, SortableDto, FilterableDto } from '../../common/dto/pagination.dto.js';
import { CreatePaymentDto, UpdatePaymentDto } from './dto/payment.dto.js';

@Injectable()
export class PaymentsService {
  constructor(private prisma: PrismaService) {}

  async findAll(pagination: PaginationDto & SortableDto & FilterableDto & { status?: PaymentStatus; clientId?: string; appointmentId?: string }): Promise<PaginatedResultDto<Payment>> {
    // Query values arrive as strings here; Prisma rejects a string for skip/take.
    const page = Number(pagination.page) || 1;
    const limit = Number(pagination.limit) || 20;
    const { sortBy = 'createdAt', sortOrder = 'DESC', search, status, clientId, appointmentId } = pagination;
    const where: any = {};
    if (status) where.status = status;
    if (clientId) where.clientId = clientId;
    if (appointmentId) where.appointmentId = appointmentId;
    if (search) where.OR = [{ referenceNumber: { contains: search, mode: 'insensitive' } }, { client: { firstName: { contains: search, mode: 'insensitive' } } }];

    const [items, total] = await Promise.all([
      this.prisma.payment.findMany({ where, orderBy: { [sortBy]: sortOrder.toLowerCase() as 'asc' | 'desc' }, skip: (page - 1) * limit, take: limit, include: { client: true, appointment: { select: { id: true, referenceNumber: true, description: true } } } }),
      this.prisma.payment.count({ where }),
    ]);
    return new PaginatedResultDto(items, total, page, limit);
  }

  async findOne(id: string): Promise<Payment> {
    const payment = await this.prisma.payment.findFirst({ where: { id }, include: { client: true, appointment: true } });
    if (!payment) throw new NotFoundException('Payment not found');
    return payment;
  }

  async create(dto: CreatePaymentDto): Promise<Payment> {
    const appointment = await this.prisma.appointment.findUnique({ where: { id: dto.appointmentId } });
    if (!appointment) throw new BadRequestException('Appointment not found');
    if (dto.clientId && dto.clientId !== appointment.clientId) {
      throw new BadRequestException('This consultation belongs to a different client');
    }
    return this.prisma.payment.create({
      data: {
        appointmentId: dto.appointmentId,
        clientId: appointment.clientId,
        amount: dto.amount,
        method: dto.method as any,
        status: dto.status as any || 'PENDING',
        referenceNumber: dto.referenceNumber,
        notes: dto.notes,
        // Revenue reports count payments by the day they were received.
        paidAt: dto.paidAt ? new Date(dto.paidAt) : dto.status === PaymentStatus.PAID ? new Date() : undefined,
      },
      include: { client: true },
    });
  }

  async update(id: string, dto: UpdatePaymentDto): Promise<Payment> {
    const payment = await this.findOne(id);
    const paidAt = dto.paidAt ?? (dto.status === PaymentStatus.PAID && !payment.paidAt ? new Date() : undefined);
    return this.prisma.payment.update({ where: { id }, data: { ...dto, paidAt }, include: { client: true } });
  }

  async getTotalRevenue(startDate?: string, endDate?: string): Promise<{ total: number; count: number }> {
    const where: any = { status: PaymentStatus.PAID };
    if (startDate || endDate) {
      where.paidAt = {};
      if (startDate) where.paidAt.gte = new Date(startDate);
      if (endDate) where.paidAt.lte = new Date(endDate);
    }
    const result = await this.prisma.payment.aggregate({ where, _sum: { amount: true }, _count: true });
    return { total: Number(result._sum.amount ?? 0), count: result._count };
  }
}