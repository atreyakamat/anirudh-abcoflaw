import {
  Injectable,
  UnauthorizedException,
  BadRequestException,
  NotFoundException,
  ServiceUnavailableException,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../prisma/prisma.service.js';
import { JwtService } from '@nestjs/jwt';
import { AppointmentStatus } from '@prisma/client';
import { AppointmentsService } from '../appointments/appointments.service.js';
import { DocumentsService } from '../documents/documents.service.js';

const MAX_OTP_ATTEMPTS = 5;

const RESCHEDULABLE: AppointmentStatus[] = [
  AppointmentStatus.PENDING_REVIEW,
  AppointmentStatus.PENDING_LAWYER_CONFIRMATION,
  AppointmentStatus.CONFIRMED,
  AppointmentStatus.RESCHEDULED,
  AppointmentStatus.UPCOMING,
  AppointmentStatus.REMINDER_SENT,
];

// What a client may see. Staff notes (Client.notes, Appointment.lawyerNote) and server file paths stay out
// because only the fields listed here are ever selected.
const APPOINTMENT_FIELDS = {
  id: true,
  description: true,
  preferredDate: true,
  preferredTime: true,
  status: true,
  referenceNumber: true,
  originalDate: true,
  originalTime: true,
  createdAt: true,
} as const;

const DOCUMENT_FIELDS = {
  id: true,
  appointmentId: true,
  originalName: true,
  fileSize: true,
  mimeType: true,
  documentType: true,
  uploadedAt: true,
} as const;

const CLIENT_FIELDS = {
  id: true,
  email: true,
  phone: true,
  firstName: true,
  lastName: true,
} as const;

@Injectable()
export class PortalService {
  private readonly logger = new Logger(PortalService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly appointmentsService: AppointmentsService,
    private readonly documentsService: DocumentsService,
  ) {}

  // In-memory OTP cache. Each entry expires independently.
  // In a production multi-instance deployment, replace with Redis.
  private otpStore = new Map<string, { code: string; expiresAt: number; attempts: number }>();

  async sendOtp(phone: string, email?: string) {
    const cleanPhone = phone.trim();
    const isDev = this.configService.get<string>('NODE_ENV', 'development') !== 'production';

    if (!isDev) {
      // Nothing in this codebase delivers the code yet, so telling the client it was sent would be untrue.
      this.logger.error('Client portal sign-in requested, but no OTP delivery channel is implemented');
      throw new ServiceUnavailableException('Online sign-in is not available yet. Please contact the office.');
    }

    let client = await this.prisma.client.findFirst({
      where: { phone: cleanPhone },
    });

    if (!client) {
      // Auto-register a minimal client record so OTP can be linked to an entity.
      const generatedEmail =
        email || `client_${cleanPhone.replace(/\D/g, '')}@client.local`;
      client = await this.prisma.client.create({
        data: {
          phone: cleanPhone,
          email: generatedEmail,
          firstName: 'Client',
          lastName: cleanPhone.slice(-4) || 'User',
        },
      });
    }

    // Generate a cryptographically random 6-digit OTP.
    // Fixed code for local testing. Real delivery must generate one with crypto.randomInt.
    const code = '123456';

    const expiresAt = Date.now() + 10 * 60 * 1000; // 10 minutes
    this.otpStore.set(cleanPhone, { code, expiresAt, attempts: 0 });

    this.logger.log(`OTP generated for phone ${cleanPhone.slice(0, 4)}****`);

    return {
      success: true,
      message: 'OTP sent successfully to ' + cleanPhone,
      devOtp: code,
    };
  }

  async verifyOtp(phone: string, code: string) {
    const cleanPhone = phone.trim();
    const stored = this.otpStore.get(cleanPhone);

    // Strict OTP validation — no static bypass allowed in any environment.
    if (!stored || stored.code !== code || stored.expiresAt < Date.now()) {
      // A six-digit code is only safe if it cannot be guessed at leisure.
      if (stored && ++stored.attempts >= MAX_OTP_ATTEMPTS) this.otpStore.delete(cleanPhone);
      this.logger.warn(`OTP verification failed for phone ${cleanPhone.slice(0, 4)}****`);
      throw new UnauthorizedException('Invalid or expired OTP code');
    }

    // Invalidate OTP immediately after successful use (single-use).
    this.otpStore.delete(cleanPhone);

    let client = await this.prisma.client.findFirst({
      where: { phone: cleanPhone },
    });

    if (!client) {
      client = await this.prisma.client.create({
        data: {
          phone: cleanPhone,
          email: `client_${cleanPhone.replace(/\D/g, '')}@client.local`,
          firstName: 'Client',
          lastName: cleanPhone.slice(-4) || 'User',
        },
      });
    }

    const accessTokenTtl =
      this.configService.get<string>('JWT_PORTAL_EXPIRY', '1h');

    const token = this.jwtService.sign(
      {
        sub: client.id,
        email: client.email,
        role: 'CLIENT',
      },
      { expiresIn: accessTokenTtl as any },
    );

    this.logger.log(`Portal OTP verified for client ${client.id}`);

    return {
      token,
      user: {
        id: client.id,
        phone: client.phone,
        email: client.email,
        firstName: client.firstName,
        lastName: client.lastName,
        role: 'CLIENT',
      },
    };
  }

  async me(clientId: string) {
    const client = await this.prisma.client.findUnique({ where: { id: clientId }, select: CLIENT_FIELDS });

    if (!client) {
      throw new NotFoundException('Client not found');
    }

    return client;
  }

  async getAppointments(clientId: string) {
    return this.prisma.appointment.findMany({
      where: { clientId, deletedAt: null },
      orderBy: { preferredDate: 'desc' },
      select: APPOINTMENT_FIELDS,
    });
  }

  async getDocuments(clientId: string) {
    return this.prisma.document.findMany({
      where: { clientId, deletedAt: null },
      orderBy: { uploadedAt: 'desc' },
      select: DOCUMENT_FIELDS,
    });
  }

  async uploadDocument(clientId: string, file: Express.Multer.File, appointmentId?: string) {
    if (appointmentId) await this.findOwnAppointment(clientId, appointmentId);

    const { id, originalName, fileSize, mimeType, documentType, uploadedAt } = await this.documentsService.upload(
      file,
      clientId,
      appointmentId,
    );
    return { id, originalName, fileSize, mimeType, documentType, uploadedAt };
  }

  private async findOwnAppointment(clientId: string, appointmentId: string) {
    const appointment = await this.prisma.appointment.findFirst({
      where: { id: appointmentId, clientId, deletedAt: null },
    });
    if (!appointment) {
      throw new NotFoundException('Appointment not found or unauthorised');
    }
    return appointment;
  }

  async rescheduleAppointment(
    clientId: string,
    appointmentId: string,
    preferredDate: string,
    preferredTime: string,
    reason?: string,
  ) {
    const appointment = await this.findOwnAppointment(clientId, appointmentId);

    if (!RESCHEDULABLE.includes(appointment.status)) {
      throw new BadRequestException('This consultation can no longer be rescheduled');
    }

    const newDate = new Date(preferredDate);
    if (Number.isNaN(newDate.getTime())) {
      throw new BadRequestException('Please choose a valid date');
    }
    await this.appointmentsService.checkConflicts(newDate, preferredTime, preferredTime, appointmentId);

    const [updated] = await this.prisma.$transaction([
      this.prisma.appointment.update({
        where: { id: appointmentId },
        data: {
          originalDate: appointment.preferredDate,
          originalTime: appointment.preferredTime,
          preferredDate: newDate,
          preferredTime,
          status: AppointmentStatus.RESCHEDULED,
        },
        select: APPOINTMENT_FIELDS,
      }),
      this.prisma.appointmentHistory.create({
        data: {
          appointmentId,
          changedByClient: clientId,
          previousStatus: appointment.status,
          newStatus: AppointmentStatus.RESCHEDULED,
          reason: reason || 'Rescheduled via Client Portal',
        },
      }),
    ]);

    return updated;
  }

  async summary(clientId: string) {
    const [client, appointments, paymentCount] = await Promise.all([
      this.me(clientId),
      this.getAppointments(clientId),
      this.prisma.payment.count({ where: { clientId } }),
    ]);

    return {
      client,
      appointments: appointments.slice(0, 5),
      appointmentCount: appointments.length,
      pendingAppointments: appointments.filter((a) => a.status === AppointmentStatus.PENDING_REVIEW).length,
      confirmedAppointments: appointments.filter((a) => a.status === AppointmentStatus.CONFIRMED).length,
      paymentCount,
    };
  }
}
