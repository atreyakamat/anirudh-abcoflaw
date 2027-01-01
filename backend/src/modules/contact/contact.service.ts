import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { NotificationType, UserRole } from '@prisma/client';
import { inBackground } from '../../common/background.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { PushService } from '../push/push.service.js';
import { SwitchesService } from '../switches/switches.service.js';
import { EnquiriesService } from '../enquiries/enquiries.service.js';
import { CreateEnquiryDto } from './dto/create-enquiry.dto.js';

/** The website form always has an email address. A client of the app may only have a phone number. */
type Message = Omit<CreateEnquiryDto, 'email'> & { email?: string };

@Injectable()
export class ContactService {
  private readonly logger = new Logger(ContactService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly push: PushService,
    private readonly switches: SwitchesService,
    private readonly enquiries: EnquiriesService,
  ) {}

  /** Keeps a website enquiry in the CRM and tells everyone who handles the front desk. */
  async createEnquiry({ name, email, phone, message }: Message): Promise<{ received: true }> {
    const recipients = await this.prisma.user.findMany({
      where: { isActive: true, deletedAt: null, role: { in: [UserRole.ADMIN, UserRole.RECEPTIONIST] } },
      select: { id: true },
    });

    if (recipients.length === 0) {
      // Say so instead of keeping a message that nobody will read.
      throw new ServiceUnavailableException('We could not take your message. Please email the office instead.');
    }

    const { id: enquiryId } = await this.enquiries.receive({ name, email, phone, message });
    // From here the message is safe, so a failed notice must not make the visitor send it twice.
    const userIds = recipients.map(({ id }) => id);
    await this.fillInbox(userIds, { enquiryId, name, email, phone, message });
    inBackground(this.ring(userIds));
    return { received: true };
  }

  private async fillInbox(userIds: string[], { enquiryId, name, email, phone, message }: Message & { enquiryId: string }): Promise<void> {
    try {
      await this.prisma.notification.createMany({
        data: userIds.map((userId) => ({
          userId,
          type: NotificationType.SYSTEM,
          title: `Website enquiry from ${name}`,
          message: `${[email, phone].filter(Boolean).join(' | ')}\n${message}`,
          data: { kind: 'WEBSITE_ENQUIRY', enquiryId, name, email: email ?? null, phone: phone ?? null },
        })),
      });
    } catch (problem: any) {
      this.logger.error(`Could not put an enquiry in the inbox: ${problem.message}`);
    }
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
