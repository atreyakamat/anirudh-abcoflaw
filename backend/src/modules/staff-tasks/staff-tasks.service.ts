import { BadRequestException, ForbiddenException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { NotificationType, UserRole } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service.js';
import { PushService } from '../push/push.service.js';
import { CreateStaffTaskDto, StaffTaskQueryDto, UpdateStaffTaskDto } from './dto/staff-task.dto.js';

const PERSON = { select: { id: true, firstName: true, lastName: true } } as const;
const WITH = { assignedTo: PERSON, createdBy: PERSON, client: PERSON } as const;

@Injectable()
export class StaffTasksService {
  private readonly logger = new Logger(StaffTasksService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly push: PushService,
  ) {}

  list(userId: string, { whose, state }: StaffTaskQueryDto) {
    return this.prisma.staffTask.findMany({
      where: { ...(whose === 'mine' ? { assignedToId: userId } : {}), doneAt: state === 'open' ? null : { not: null } },
      include: WITH,
      orderBy: state === 'open' ? [{ dueOn: { sort: 'asc', nulls: 'last' } }, { createdAt: 'asc' }] : { doneAt: 'desc' },
      take: 200,
    });
  }

  async create(userId: string, { dueOn, ...data }: CreateStaffTaskDto) {
    await this.assertOnTeam(data.assignedToId);
    const task = await this.prisma.staffTask.create({ data: { ...data, dueOn: toDay(dueOn), createdById: userId }, include: WITH });
    await this.tell(task, userId);
    return task;
  }

  /** The person doing it, the person who gave it, and the lawyer or admin may change a task. */
  async update(id: string, user: { id: string; role: string }, { done, dueOn, ...changes }: UpdateStaffTaskDto) {
    const before = await this.find(id);
    this.assertMayChange(before, user);
    if (changes.assignedToId && changes.assignedToId !== before.assignedToId) await this.assertOnTeam(changes.assignedToId);
    const task = await this.prisma.staffTask.update({
      where: { id },
      data: { ...changes, dueOn: toDay(dueOn), ...(done === undefined ? {} : { doneAt: done ? (before.doneAt ?? new Date()) : null }) },
      include: WITH,
    });
    if (task.assignedToId !== before.assignedToId) await this.tell(task, user.id);
    return task;
  }

  async remove(id: string, user: { id: string; role: string }): Promise<void> {
    const task = await this.find(id);
    if (task.createdById !== user.id && !isManager(user.role)) throw new ForbiddenException('Only the person who gave this task can delete it');
    await this.prisma.staffTask.delete({ where: { id } });
  }

  private async find(id: string) {
    const task = await this.prisma.staffTask.findUnique({ where: { id } });
    if (!task) throw new NotFoundException('Task not found');
    return task;
  }

  private assertMayChange(task: { assignedToId: string; createdById: string | null }, user: { id: string; role: string }) {
    if (task.assignedToId !== user.id && task.createdById !== user.id && !isManager(user.role)) throw new ForbiddenException('This task belongs to someone else');
  }

  private async assertOnTeam(userId: string) {
    if (!(await this.prisma.user.count({ where: { id: userId, isActive: true, deletedAt: null } }))) throw new BadRequestException('That person is not on the team');
  }

  private async tell(task: { id: string; title: string; assignedToId: string }, byUserId: string) {
    if (task.assignedToId === byUserId) return;
    try {
      await this.prisma.notification.create({
        data: { userId: task.assignedToId, type: NotificationType.SYSTEM, title: 'You have a new task', message: task.title, data: { kind: 'TASK', taskId: task.id } },
      });
      await this.push.send([task.assignedToId], 'You have a new task');
    } catch (error: any) {
      this.logger.error(`Could not tell someone about a task: ${error.message}`);
    }
  }
}

const isManager = (role: string) => role === UserRole.ADMIN || role === UserRole.LAWYER;
const toDay = (day: string | null | undefined) => (day ? new Date(`${day.slice(0, 10)}T00:00:00Z`) : day) as Date | null | undefined;
