import { Module } from '@nestjs/common';
import { PushModule } from '../push/push.module.js';
import { StaffTasksController } from './staff-tasks.controller.js';
import { StaffTasksService } from './staff-tasks.service.js';

@Module({ imports: [PushModule], controllers: [StaffTasksController], providers: [StaffTasksService] })
export class StaffTasksModule {}
