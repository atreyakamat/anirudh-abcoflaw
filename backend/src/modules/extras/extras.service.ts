import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';

export const EXTRAS = ['tasks', 'attendance'] as const;
export type Extra = (typeof EXTRAS)[number];
const keyOf = (extra: Extra) => `extra_${extra}`;

/** Parts of the CRM that the practice can add when it wants them. Off until an admin or the lawyer turns them on. */
@Injectable()
export class ExtrasService {
  constructor(private readonly prisma: PrismaService) {}

  async list(): Promise<Record<Extra, boolean>> {
    const rows = await this.prisma.setting.findMany({ where: { key: { in: EXTRAS.map(keyOf) } }, select: { key: true, value: true } });
    const on = (extra: Extra) => rows.some(({ key, value }) => key === keyOf(extra) && value === true);
    return { tasks: on('tasks'), attendance: on('attendance') };
  }

  async set(extra: string, enabled: boolean, userId: string) {
    if (!(EXTRAS as readonly string[]).includes(extra)) throw new NotFoundException('There is no such extra');
    const key = keyOf(extra as Extra);
    await this.prisma.setting.upsert({
      where: { key },
      update: { value: enabled, updatedByUserId: userId },
      create: { key, value: enabled, category: 'extras', isPublic: false, updatedByUserId: userId },
    });
    return this.list();
  }
}
