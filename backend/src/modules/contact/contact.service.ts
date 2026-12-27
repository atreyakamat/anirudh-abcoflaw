import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { NotificationType, UserRole } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service.js';
import { CreateEnquiryDto } from './dto/create-enquiry.dto.js';

@Injectable()
export class ContactService {
  constructor(private readonly prisma: PrismaService) {}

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

    return { received: true };
  }
}
