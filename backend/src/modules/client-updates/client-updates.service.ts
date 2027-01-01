import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OnEvent } from '@nestjs/event-emitter';
import { AppointmentStatus, NotificationType, UserRole } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service.js';
import { PushService } from '../push/push.service.js';
import { SwitchesService } from '../switches/switches.service.js';
import { WhatsAppService } from '../whatsapp/whatsapp.service.js';
import { inBackground } from '../../common/background.js';
import { isHostedFunction } from '../../common/config/hosted-settings.js';
import { consultationStart, formatOfficeDate, formatOfficeTime, officeDay } from '../../common/utils/office-time.js';
import { whatsAppNumber } from '../../common/utils/phone.js';

export interface AppointmentWithClient {
  id: string;
  clientId: string;
  status: AppointmentStatus;
  preferredDate: Date;
  preferredTime: string;
  referenceNumber: string;
  client?: { firstName: string; lastName: string; phone: string } | null;
}

export interface AppointmentChange {
  appointment: AppointmentWithClient;
  previousStatus: AppointmentStatus;
  newStatus: AppointmentStatus;
  changedBy: 'staff' | 'client';
  userId?: string;
  reason?: string;
}

type Template = 'CONFIRMED' | 'RESCHEDULED' | 'CANCELLED' | 'REJECTED' | 'REMINDER';

const STAFF_NOTICE: Partial<Record<AppointmentStatus, { type: NotificationType; title: string }>> = {
  PENDING_LAWYER_CONFIRMATION: { type: NotificationType.APPOINTMENT_CREATED, title: 'Consultation needs your confirmation' },
  CONFIRMED: { type: NotificationType.APPOINTMENT_CONFIRMED, title: 'Consultation confirmed' },
  REJECTED: { type: NotificationType.APPOINTMENT_REJECTED, title: 'Consultation declined' },
  RESCHEDULED: { type: NotificationType.APPOINTMENT_RESCHEDULED, title: 'Consultation rescheduled' },
  CANCELLED: { type: NotificationType.APPOINTMENT_CANCELLED, title: 'Consultation cancelled' },
  COMPLETED: { type: NotificationType.APPOINTMENT_COMPLETED, title: 'Consultation completed' },
};

const CLIENT_TEMPLATE: Partial<Record<AppointmentStatus, Template>> = {
  CONFIRMED: 'CONFIRMED',
  REJECTED: 'REJECTED',
  RESCHEDULED: 'RESCHEDULED',
  CANCELLED: 'CANCELLED',
};

/**
 * Keeps people told about their consultations without anyone having to remember to: staff through the in-app
 * inbox and phone alerts, clients through approved WhatsApp templates (only when the practice has connected its number).
 */
@Injectable()
export class ClientUpdatesService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(ClientUpdatesService.name);
  private timer: NodeJS.Timeout | null = null;
  private running = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly whatsapp: WhatsAppService,
    private readonly config: ConfigService,
    private readonly push: PushService,
    private readonly switches: SwitchesService,
  ) {}

  onModuleInit() {
    if (isHostedFunction()) return;
    const minutes = Number(this.config.get('REMINDER_CHECK_MINUTES', 15));
    if (minutes > 0) this.timer = setInterval(() => void this.runReminders(), minutes * 60_000);
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  @OnEvent('appointment.created')
  async onCreated(appointment: AppointmentWithClient) {
    await this.guard('new booking notice', () =>
      this.notifyStaff(appointment, NotificationType.APPOINTMENT_CREATED, 'New consultation request'),
    );
  }

  @OnEvent('appointment.changed')
  async onChanged(change: AppointmentChange) {
    const { appointment, newStatus, userId } = change;
    await this.guard('status notice', async () => {
      const notice = STAFF_NOTICE[newStatus];
      if (notice) {
        const title = change.changedBy === 'client' ? `${notice.title} by the client` : notice.title;
        await this.notifyStaff(appointment, notice.type, title, userId, change.reason);
      }
      // Someone who has just changed their own booking does not need a message about it.
      const template = change.changedBy === 'staff' ? CLIENT_TEMPLATE[newStatus] : undefined;
      if (template) await this.messageClient(appointment, template);
    });
  }

  /** Staff moved a consultation without changing its status. */
  @OnEvent('appointment.moved')
  async onMoved({ appointment, userId }: { appointment: AppointmentWithClient; userId?: string }) {
    await this.guard('new time notice', async () => {
      await this.notifyStaff(appointment, NotificationType.APPOINTMENT_RESCHEDULED, 'Consultation moved', userId);
      // Before the lawyer has agreed to a time there is nothing to tell the client.
      const agreed: AppointmentStatus[] = ['CONFIRMED', 'UPCOMING', 'REMINDER_SENT', 'RESCHEDULED'];
      if (agreed.includes(appointment.status)) await this.messageClient(appointment, 'RESCHEDULED');
    });
  }

  /** Moves confirmed consultations to "upcoming" as they come close, and reminds the client once. */
  async runReminders(now = new Date()): Promise<void> {
    if (this.running) return;
    this.running = true;
    await this.guard('reminder run', async () => {
      const hours = await this.reminderHours();
      const due = await this.prisma.appointment.findMany({
        where: {
          deletedAt: null,
          status: { in: [AppointmentStatus.CONFIRMED, AppointmentStatus.UPCOMING] },
          preferredDate: { gte: officeDay(0, now), lte: officeDay(Math.ceil(hours / 24) + 1, now) },
        },
        include: { client: true },
      });

      for (const appointment of due) {
        const start = consultationStart(appointment.preferredDate, appointment.preferredTime);
        if (!start || start <= now || start.getTime() - now.getTime() > hours * 3_600_000) continue;

        if (appointment.status === AppointmentStatus.CONFIRMED) {
          if (!(await this.moveAutomatically(appointment.id, 'CONFIRMED', 'UPCOMING', 'Less than a day away'))) continue;
          await this.notifyStaff(appointment, NotificationType.APPOINTMENT_REMINDER, 'Consultation coming up');
        }

        if (await this.messageClient(appointment, 'REMINDER')) {
          await this.moveAutomatically(appointment.id, 'UPCOMING', 'REMINDER_SENT', 'WhatsApp reminder sent');
          await this.prisma.appointment.update({
            where: { id: appointment.id },
            data: { reminderSentAt: now, reminderMethod: 'WHATSAPP' },
          });
        }
      }
    });
    this.running = false;
  }

  /** The status check in the filter means two servers, or a person and this job, can never both apply a move. */
  private async moveAutomatically(id: string, from: AppointmentStatus, to: AppointmentStatus, reason: string): Promise<boolean> {
    const { count } = await this.prisma.appointment.updateMany({ where: { id, status: from }, data: { status: to } });
    if (count === 0) return false;
    await this.prisma.appointmentHistory.create({
      data: { appointmentId: id, previousStatus: from, newStatus: to, reason: `Automatic: ${reason}` },
    });
    return true;
  }

  private async reminderHours(): Promise<number> {
    const setting = await this.prisma.setting.findUnique({ where: { key: 'reminder_before_hours' } });
    const hours = Number(setting?.value);
    return hours > 0 && hours <= 168 ? hours : 24;
  }

  private async notifyStaff(
    appointment: AppointmentWithClient,
    type: NotificationType,
    title: string,
    exceptUserId?: string,
    reason?: string,
  ): Promise<void> {
    const staff = await this.prisma.user.findMany({
      where: {
        isActive: true,
        deletedAt: null,
        role: { in: [UserRole.ADMIN, UserRole.LAWYER, UserRole.RECEPTIONIST] },
        ...(exceptUserId ? { id: { not: exceptUserId } } : {}),
      },
      select: { id: true },
    });
    const who = appointment.client ? `${appointment.client.firstName} ${appointment.client.lastName}` : 'A client';
    const when = `${formatOfficeDate(appointment.preferredDate)} at ${formatOfficeTime(appointment.preferredTime)}`;
    await this.prisma.notification.createMany({
      data: staff.map(({ id }) => ({
        userId: id,
        type,
        title,
        message: `${who}, ${when}${reason ? `. Reason: ${reason}` : ''}`,
        data: { appointmentId: appointment.id },
      })),
    });
    // The inbox always gets the notice; the switch only decides whether phones ring.
    if (staff.length && this.push.isConfigured && (await this.switches.isOn('staff-alerts'))) {
      const { sent, failed, error } = await this.push.send(staff.map(({ id }) => id), title);
      await this.switches.record('staff-alerts', sent, failed, error);
    }
  }

  /** Meta only lets a business start a conversation with a template it has approved, so without one nothing is sent. */
  private async messageClient(appointment: AppointmentWithClient, template: Template): Promise<boolean> {
    const name = this.config.get<string>(`WHATSAPP_TEMPLATE_${template}`);
    const to = appointment.client ? whatsAppNumber(appointment.client.phone) : null;
    if (!name || !to || !this.whatsapp.isConfigured) return false;
    const automation = template === 'REMINDER' ? 'client-reminders' : 'client-updates';
    if (!(await this.switches.isOn(automation))) return false;

    const sent = await this.whatsapp.sendTemplate(to, name, this.config.get('WHATSAPP_TEMPLATE_LANGUAGE', 'en'), [
      appointment.client!.firstName,
      formatOfficeDate(appointment.preferredDate),
      formatOfficeTime(appointment.preferredTime),
      appointment.referenceNumber,
    ]);
    await this.switches.record(automation, sent ? 1 : 0, sent ? 0 : 1, 'WhatsApp did not accept a message');
    if (!sent) this.logger.warn(`Client was not messaged about appointment ${appointment.id} (${template})`);
    return sent;
  }

  /** A failed notice must never undo or block the booking it is about. */
  private async guard(label: string, work: () => Promise<void>): Promise<void> {
    const running = work().catch((error: any) => this.logger.error(`Could not finish ${label}: ${error.message}`));
    inBackground(running);
    await running;
  }
}
