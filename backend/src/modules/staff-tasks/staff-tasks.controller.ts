import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Post, Put, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import { Roles, RolesGuard } from '../../common/guards/roles.guard.js';
import { ExtraGuard, NeedsExtra } from '../extras/extras.guard.js';
import { CreateStaffTaskDto, StaffTaskQueryDto, UpdateStaffTaskDto } from './dto/staff-task.dto.js';
import { StaffTasksService } from './staff-tasks.service.js';

@ApiTags('Staff tasks')
@Controller('staff-tasks')
@UseGuards(JwtAuthGuard, RolesGuard, ExtraGuard)
@NeedsExtra('tasks')
@Roles(UserRole.ADMIN, UserRole.LAWYER, UserRole.RECEPTIONIST)
@ApiBearerAuth()
export class StaffTasksController {
  constructor(private readonly tasks: StaffTasksService) {}

  @Get()
  list(@CurrentUser('id') userId: string, @Query() query: StaffTaskQueryDto) {
    return this.tasks.list(userId, query);
  }

  @Post()
  create(@CurrentUser('id') userId: string, @Body() body: CreateStaffTaskDto) {
    return this.tasks.create(userId, body);
  }

  @Put(':id')
  update(@CurrentUser() user: { id: string; role: string }, @Param('id') id: string, @Body() body: UpdateStaffTaskDto) {
    return this.tasks.update(id, user, body);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@CurrentUser() user: { id: string; role: string }, @Param('id') id: string) {
    return this.tasks.remove(id, user);
  }
}
