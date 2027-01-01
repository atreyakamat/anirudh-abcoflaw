import {
  Injectable,
  UnauthorizedException,
  BadRequestException,
  NotFoundException,
  ConflictException,
  ServiceUnavailableException,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../prisma/prisma.service.js';
import { JwtService } from '@nestjs/jwt';
import { randomInt } from 'node:crypto';
import { AppointmentStatus, BookingSource, Client } from '@prisma/client';
import { phoneKey, whatsAppNumber } from '../../common/utils/phone.js';
import { WhatsAppService } from '../whatsapp/whatsapp.service.js';
import { AppointmentsService } from '../appointments/appointments.service.js';
import { ContactService } from '../contact/contact.service.js';
import { DocumentsService } from '../documents/documents.service.js';

const MAX_OTP_ATTEMPTS = 5;
const OTP_TTL_MS = 10 * 60 * 1000;
const OTP_RESEND_MS = 60 * 1000;

const OPEN_STATUSES: AppointmentStatus[] = [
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
    private readonly whatsapp: WhatsAppService,
    private readonly contact: ContactService,
  ) {}

  // In-memory OTP cache. Each entry expires independently.
  // In a production multi-instance deployment, replace with Redis.
  private otpStore = new Map<string, { code: string; sentAt: number; expiresAt: number; attempts: number }>();

  async sendOtp(phone: string) {
    const key = phoneKey(phone);
    if (key.length < 7) throw new BadRequestException('Please enter a full phone number');
    const isDev = this.configService.get<string>('NODE_ENV', 'development') !== 'production';

    const template = this.configService.get<string>('WHATSAPP_TEMPLATE_LOGIN_CODE');
    const to = whatsAppNumber(phone);
    const canDeliver = Boolean(template && this.whatsapp.isConfigured);

    if (!isDev && !canDeliver) {
      this.logger.error('Client sign-in requested, but WhatsApp is not connected, so no code can be delivered');
      throw new ServiceUnavailableException('Online sign-in is not available yet. Please contact the office.');
    }

    const previous = this.otpStore.get(key);
    if (canDeliver && previous && previous.sentAt > Date.now() - OTP_RESEND_MS) {
      throw new HttpException('A code was just sent. Please wait a minute before asking for another.', HttpStatus.TOO_MANY_REQUESTS);
    }

    // Local development and tests have no WhatsApp number, so they use a fixed code that is shown on screen.
    const code = canDeliver ? randomInt(0, 1_000_000).toString().padStart(6, '0') : '123456';
    this.otpStore.set(key, { code, sentAt: Date.now(), expiresAt: Date.now() + OTP_TTL_MS, attempts: 0 });

    if (canDeliver) {
      const language = this.configService.get<string>('WHATSAPP_TEMPLATE_LANGUAGE', 'en');
      if (!to || !(await this.whatsapp.sendLoginCode(to, template!, language, code))) {
        this.otpStore.delete(key);
        throw new ServiceUnavailableException('We could not send a code to this number. Please check it, or contact the office.');
      }
      return { success: true, message: 'We sent a six-digit code to your WhatsApp' };
    }

    return { success: true, message: `OTP sent successfully to ${phone.trim()}`, devOtp: code };
  }

  async verifyOtp(phone: string, code: string, native = false) {
    const key = phoneKey(phone);
    const stored = this.otpStore.get(key);

    if (!stored || stored.code !== code || stored.expiresAt < Date.now()) {
      // A six-digit code is only safe if it cannot be guessed at leisure.
      if (stored && ++stored.attempts >= MAX_OTP_ATTEMPTS) this.otpStore.delete(key);
      this.logger.warn('OTP verification failed');
      throw new UnauthorizedException('Invalid or expired OTP code');
    }

    // Single use.
    this.otpStore.delete(key);

    const client =
      (await this.findClientByPhone(key)) ??
      // Created only now that the caller has proved the number is theirs.
      (await this.prisma.client.create({
        data: {
          phone: phone.trim(),
          email: `client_${phone.replace(/\D/g, '')}@client.local`,
          firstName: 'Client',
          lastName: key.slice(-4),
        },
      }));

    // The phone app keeps its token in the device keystore, so it may stay signed in longer than a browser.
    const expiresIn = native
      ? this.configService.get<string>('JWT_PORTAL_NATIVE_EXPIRY', '7d')
      : this.configService.get<string>('JWT_PORTAL_EXPIRY', '1h');

    const token = this.jwtService.sign({ sub: client.id, email: client.email, role: 'CLIENT' }, { expiresIn: expiresIn as any });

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

  /** Numbers are stored as people typed them, so compare the last ten digits, oldest file first. */
  private async findClientByPhone(key: string): Promise<Client | null> {
    const [match] = await this.prisma.$queryRaw<{ id: string }[]>`
      SELECT "id" FROM "Client"
      WHERE "deletedAt" IS NULL AND right(regexp_replace("phone", '[^0-9]', '', 'g'), 10) = ${key}
      ORDER BY "createdAt" ASC LIMIT 1`;
    return match ? this.prisma.client.findUnique({ where: { id: match.id } }) : null;
  }

  async me(clientId: string) {
    const client = await this.prisma.client.findUnique({ where: { id: clientId }, select: CLIENT_FIELDS });

    if (!client) {
      throw new NotFoundException('Client not found');
    }

    return client;
  }

  /**
   * Puts a client's wish to be deleted in front of the office. A person decides, because a law practice has to keep
   * some records for a time. Both app stores ask for this to be possible from inside the app.
   */
  async askForDeletion(clientId: string): Promise<{ received: true }> {
    const { firstName, lastName, phone, email } = await this.me(clientId);
    return this.contact.createEnquiry({
      name: `${firstName} ${lastName}`,
      phone,
      // Clients who only ever signed in by phone have a stand-in address that nobody can write to.
      email: email.endsWith('@client.local') ? undefined : email,
      message: 'Please delete my account and my data. (Asked from the app, signed in with this number.)',
    });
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
      include: { client: true },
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

    if (!OPEN_STATUSES.includes(appointment.status)) {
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
        include: { client: true },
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

    this.appointmentsService.announceChange(updated, appointment.status, 'client', undefined, reason);
    return this.findVisibleAppointment(appointmentId);
  }

  /** A signed-in client books for themselves, so the office sees the request on the file it already keeps. */
  async bookAppointment(clientId: string, booking: { description: string; preferredDate: string; preferredTime: string }) {
    const { id } = await this.appointmentsService.create({
      description: booking.description,
      preferredDate: booking.preferredDate,
      preferredTime: booking.preferredTime,
      clientId,
      source: BookingSource.CLIENT_PORTAL,
    });
    return this.findVisibleAppointment(id);
  }

  async cancelAppointment(clientId: string, appointmentId: string, reason?: string) {
    const appointment = await this.findOwnAppointment(clientId, appointmentId);
    if (!OPEN_STATUSES.includes(appointment.status)) {
      throw new BadRequestException('This consultation can no longer be cancelled');
    }

    // The status in the filter stops a cancel from overwriting a change the office made a moment earlier.
    const { count } = await this.prisma.appointment.updateMany({
      where: { id: appointmentId, status: appointment.status },
      data: { status: AppointmentStatus.CANCELLED },
    });
    if (count === 0) throw new ConflictException('This consultation has just changed. Please check it and try again.');

    await this.prisma.appointmentHistory.create({
      data: {
        appointmentId,
        changedByClient: clientId,
        previousStatus: appointment.status,
        newStatus: AppointmentStatus.CANCELLED,
        reason: reason || 'Cancelled by the client',
      },
    });
    this.appointmentsService.announceChange(
      { ...appointment, status: AppointmentStatus.CANCELLED }, appointment.status, 'client', undefined, reason,
    );
    return this.findVisibleAppointment(appointmentId);
  }

  /** A client may only open files kept on their own record. */
  async openDocument(clientId: string, documentId: string) {
    const document = await this.prisma.document.findFirst({
      where: { id: documentId, clientId, deletedAt: null },
      select: { id: true },
    });
    if (!document) throw new NotFoundException('Document not found');
    return this.documentsService.openForDownload(document.id);
  }

  private findVisibleAppointment(id: string) {
    return this.prisma.appointment.findUnique({ where: { id }, select: APPOINTMENT_FIELDS });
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
