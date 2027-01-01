import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { NotificationType, UserRole } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service.js';
import { PushService } from '../push/push.service.js';
import { SwitchesService } from '../switches/switches.service.js';
import { CreateEnquiryDto } from './dto/create-enquiry.dto.js';

@Injectable()
export class ContactService {
  private readonly logger = new Logger(ContactService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly push: PushService,
    private readonly switches: SwitchesService,
  ) {}

  /** Puts a website enquiry in the notification inbox of everyone who handles the front desk. */
  async createEnquiry({ name, email, phone, message }: CreateEnquiryDto): Promise<{ received: true }> {
    const recipients = await this.prisma.user.findMany({
      where: { isActive: true, deletedAt: null, role: { in: [UserRole.ADMIN, UserRole.RECEPTIONIST] } },
      select: { id: true },
    });

    if (recipients.length === 0) {
      // Say so instead of dropping the message silently.
      throw new ServiceUnavailableException('We could not take your message. Please email the office instead.');
    }

    await this.prisma.notification.createMany({
      data: recipients.map(({ id }) => ({
        userId: id,
        type: NotificationType.SYSTEM,
        title: `Website enquiry from ${name}`,
        message: `${[email, phone].filter(Boolean).join(' | ')}\n${message}`,
        data: { kind: 'WEBSITE_ENQUIRY', name, email, phone: phone ?? null },
      })),
    });

    // The message is safe in the inbox by now, so the visitor neither waits for the phones nor hears about them.
    void this.ring(recipients.map(({ id }) => id));
    return { received: true };
  }

  private async ring(userIds: string[]): Promise<void> {
    try {
      if (!this.push.isConfigured || !(await this.switches.isOn('enquiry-alerts'))) return;
      const { sent, failed, error } = await this.push.send(userIds, 'New website enquiry');
      await this.switches.record('enquiry-alerts', sent, failed, error);
    } catch (problem: any) {
      this.logger.error(`Could not alert phones about an enquiry: ${problem.message}`);
    }
  }
}
