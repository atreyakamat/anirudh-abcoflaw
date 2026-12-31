import { Controller, Headers, HttpCode, HttpStatus, NotFoundException, Post, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiExcludeController } from '@nestjs/swagger';
import { createHash, timingSafeEqual } from 'crypto';
import { Public } from '../../common/decorators/public.decorator.js';
import { ClientUpdatesService } from './client-updates.service.js';

const digest = (value: string) => createHash('sha256').update(value).digest();

/**
 * Supabase's scheduler calls this, so reminders go out on time even on a host that sleeps when nobody is visiting.
 * See supabase/scheduler.sql. It only starts work that is already due and answers with nothing about it.
 */
@ApiExcludeController()
@Controller('scheduler')
export class SchedulerController {
  constructor(
    private readonly updates: ClientUpdatesService,
    private readonly config: ConfigService,
  ) {}

  @Public()
  @Post('run')
  @HttpCode(HttpStatus.OK)
  async run(@Headers('x-scheduler-secret') given = '') {
    const secret = this.config.get<string>('SCHEDULER_SECRET', '');
    if (secret.length < 24) throw new NotFoundException();
    if (!timingSafeEqual(digest(given), digest(secret))) throw new UnauthorizedException();
    await this.updates.runReminders();
    return { done: true };
  }
}
