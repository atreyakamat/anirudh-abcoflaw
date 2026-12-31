import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../prisma/prisma.service.js';
import { PushService } from '../push/push.service.js';
import { WhatsAppService } from '../whatsapp/whatsapp.service.js';

const SWITCHES = {
  'staff-alerts': {
    title: 'Booking alerts for staff',
    description: 'New requests, changes and cancellations reach staff phones right away.',
    needs: 'push',
  },
  'enquiry-alerts': {
    title: 'Website enquiry alerts',
    description: 'A message sent through the contact form reaches the front desk\'s phones right away.',
    needs: 'push',
  },
  'client-updates': {
    title: 'Booking messages to clients',
    description: 'Clients get a WhatsApp message when staff confirm, move, decline or cancel.',
    needs: ['CONFIRMED', 'RESCHEDULED', 'CANCELLED', 'REJECTED'],
  },
  'client-reminders': {
    title: 'Consultation reminders',
    description: 'Clients get one WhatsApp reminder before a confirmed consultation.',
    needs: ['REMINDER'],
  },
} as const;

export type SwitchId = keyof typeof SWITCHES;

export interface SwitchState {
  id: SwitchId;
  title: string;
  description: string;
  enabled: boolean;
  /** What still has to be connected before it can do anything, in plain words. Null when it is ready. */
  missing: string | null;
  sentCount: number;
  failedCount: number;
  lastSentAt: Date | null;
  lastError: string | null;
}

/** What the practice's software does by itself, and whether the practice wants it to. */
@Injectable()
export class SwitchesService {
  private readonly logger = new Logger(SwitchesService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly push: PushService,
    private readonly whatsapp: WhatsAppService,
    private readonly config: ConfigService,
  ) {}

  async list(): Promise<SwitchState[]> {
    const rows = new Map((await this.prisma.automation.findMany()).map((row) => [row.id, row]));
    return (Object.keys(SWITCHES) as SwitchId[]).map((id) => {
      const { title, description } = SWITCHES[id];
      const row = rows.get(id);
      return {
        id,
        title,
        description,
        enabled: row?.enabled ?? true,
        missing: this.missing(id),
        sentCount: row?.sentCount ?? 0,
        failedCount: row?.failedCount ?? 0,
        lastSentAt: row?.lastSentAt ?? null,
        lastError: row?.lastError ?? null,
      };
    });
  }

  async set(id: string, enabled: boolean): Promise<SwitchState> {
    if (!Object.hasOwn(SWITCHES, id)) throw new NotFoundException('There is no such automation');
    await this.prisma.automation.upsert({ where: { id }, update: { enabled }, create: { id, enabled } });
    return (await this.list()).find((item) => item.id === id)!;
  }

  /** On unless someone turned it off. */
  async isOn(id: SwitchId): Promise<boolean> {
    return (await this.prisma.automation.findUnique({ where: { id }, select: { enabled: true } }))?.enabled ?? true;
  }

  /** Counting must never get in the way of the message it counts. */
  async record(id: SwitchId, sent: number, failed = 0, error?: string): Promise<void> {
    if (sent + failed === 0) return;
    const outcome = { ...(sent ? { lastSentAt: new Date() } : {}), lastError: failed ? (error ?? 'Not delivered') : null };
    try {
      await this.prisma.automation.upsert({
        where: { id },
        update: { sentCount: { increment: sent }, failedCount: { increment: failed }, ...outcome },
        create: { id, sentCount: sent, failedCount: failed, ...outcome },
      });
    } catch (problem: any) {
      this.logger.warn(`Could not count ${id}: ${problem.message}`);
    }
  }

  private missing(id: SwitchId): string | null {
    const { needs } = SWITCHES[id];
    if (needs === 'push') return this.push.isConfigured ? null : 'Firebase is not connected, so phones look for news about every 15 minutes, whether this is on or off';
    if (!this.whatsapp.isConfigured) return 'WhatsApp Business is not connected, so nothing is sent';
    const absent = needs.filter((template) => !this.config.get(`WHATSAPP_TEMPLATE_${template}`));
    if (absent.length === 0) return null;
    return absent.length === needs.length ? 'No approved WhatsApp message is set up yet' : `${absent.length} of ${needs.length} WhatsApp messages are not set up yet`;
  }
}
