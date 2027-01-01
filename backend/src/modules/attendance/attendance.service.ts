import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, UserRole } from '@prisma/client';
import { officeDay } from '../../common/utils/office-time.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { CorrectAttendanceDto } from './dto/attendance.dto.js';

const PERSON = { select: { id: true, firstName: true, lastName: true } } as const;

/** When each person started and finished. It records times only, never where a phone is. */
@Injectable()
export class AttendanceService {
  constructor(private readonly prisma: PrismaService) {}

  today(userId: string) {
    return this.prisma.attendance.findUnique({ where: { userId_day: { userId, day: officeDay() } } });
  }

  async checkIn(userId: string, now = new Date()) {
    try {
      return await this.prisma.attendance.create({ data: { userId, day: officeDay(0, now), inAt: now } });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') throw new ConflictException('You have already checked in today');
      throw error;
    }
  }

  async checkOut(userId: string, now = new Date()) {
    // One statement decides, so two taps cannot both count.
    const { count } = await this.prisma.attendance.updateMany({ where: { userId, day: officeDay(0, now), outAt: null }, data: { outAt: now } });
    if (count === 0) throw new ConflictException((await this.today(userId)) ? 'You have already checked out today' : 'Check in first');
    return this.today(userId);
  }

  /** Receptionists see their own days. The lawyer and the admin see everyone's. */
  month(user: { id: string; role: string }, month: string) {
    const from = new Date(`${month}-01T00:00:00Z`);
    const to = new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth() + 1, 1));
    const everyone = user.role === UserRole.ADMIN || user.role === UserRole.LAWYER;
    return this.prisma.attendance.findMany({
      where: { day: { gte: from, lt: to }, ...(everyone ? {} : { userId: user.id }) },
      include: { user: PERSON },
      orderBy: [{ day: 'desc' }, { inAt: 'asc' }],
    });
  }

  async correct(id: string, byUserId: string, { inAt, outAt, reason }: CorrectAttendanceDto) {
    const [row, by] = await Promise.all([
      this.prisma.attendance.findUnique({ where: { id } }),
      this.prisma.user.findUniqueOrThrow({ where: { id: byUserId }, select: { firstName: true, lastName: true } }),
    ]);
    if (!row) throw new NotFoundException('That day is not recorded');
    const start = inAt ? new Date(inAt) : row.inAt;
    const end = outAt === undefined ? row.outAt : outAt === null ? null : new Date(outAt);
    if (officeDay(0, start).getTime() !== row.day.getTime()) throw new BadRequestException('The start time is on another day');
    if (end && end <= start) throw new BadRequestException('The finish time must be after the start time');
    return this.prisma.attendance.update({
      where: { id },
      data: { inAt: start, outAt: end, correction: `${reason} (${by.firstName} ${by.lastName})` },
      include: { user: PERSON },
    });
  }
}
