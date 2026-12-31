import { Injectable, Logger } from '@nestjs/common';
import { getApps } from 'firebase-admin/app';
import { getMessaging } from 'firebase-admin/messaging';
import { PrismaService } from '../../prisma/prisma.service.js';

const GONE = ['messaging/registration-token-not-registered', 'messaging/invalid-registration-token'];

/**
 * Alerts on staff phones through Firebase, using the same project as Google sign-in (FIREBASE_* settings).
 * The text passes through Google and shows on lock screens, so callers never put a name or a matter in it.
 */
@Injectable()
export class PushService {
  private readonly logger = new Logger(PushService.name);

  constructor(private readonly prisma: PrismaService) {}

  get isConfigured(): boolean {
    return getApps().length > 0;
  }

  /** A phone belongs to whoever signed in on it last. */
  async addDevice(userId: string, token: string): Promise<{ pushReady: boolean }> {
    await this.prisma.pushDevice.upsert({ where: { token }, update: { userId }, create: { token, userId } });
    return { pushReady: this.isConfigured };
  }

  async removeDevice(userId: string, token: string): Promise<void> {
    await this.prisma.pushDevice.deleteMany({ where: { token, userId } });
  }

  async send(userIds: string[], title: string): Promise<{ sent: number; failed: number; error?: string }> {
    if (!this.isConfigured || userIds.length === 0) return { sent: 0, failed: 0 };
    const devices = await this.prisma.pushDevice.findMany({ where: { userId: { in: userIds } }, select: { token: true } });
    if (devices.length === 0) return { sent: 0, failed: 0 };

    // The app draws these itself; the field names are the ones expo-notifications reads.
    const data = { title, message: 'Open the app to see it', channelId: 'consultations', body: JSON.stringify({ url: '/staff/alerts' }) };
    let sent = 0;
    let failed = 0;
    let error: string | undefined;
    const gone: string[] = [];
    // Firebase takes at most 500 phones at a time.
    for (let from = 0; from < devices.length; from += 500) {
      const batch = devices.slice(from, from + 500);
      const { responses } = await getMessaging(getApps()[0]).sendEachForMulticast({ tokens: batch.map(({ token }) => token), data, android: { priority: 'high' } });
      responses.forEach((response, index) => {
        if (response.success) sent += 1;
        else if (GONE.includes(response.error?.code ?? '')) gone.push(batch[index].token);
        else {
          failed += 1;
          error = response.error?.message;
        }
      });
    }
    // The app was removed from these phones, which is not a failure.
    if (gone.length) await this.prisma.pushDevice.deleteMany({ where: { token: { in: gone } } });
    if (failed) this.logger.warn(`${failed} phone alerts were not delivered: ${error}`);
    return { sent, failed, error };
  }
}
