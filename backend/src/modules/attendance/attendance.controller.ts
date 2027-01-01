import { Body, Controller, Get, Param, Post, Put, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import { Roles, RolesGuard } from '../../common/guards/roles.guard.js';
import { ExtraGuard, NeedsExtra } from '../extras/extras.guard.js';
import { AttendanceService } from './attendance.service.js';
import { AttendanceMonthDto, CorrectAttendanceDto } from './dto/attendance.dto.js';

@ApiTags('Attendance')
@Controller('attendance')
@UseGuards(JwtAuthGuard, RolesGuard, ExtraGuard)
@NeedsExtra('attendance')
@Roles(UserRole.ADMIN, UserRole.LAWYER, UserRole.RECEPTIONIST)
@ApiBearerAuth()
export class AttendanceController {
  constructor(private readonly attendance: AttendanceService) {}

  @Get('today')
  async today(@CurrentUser('id') userId: string) {
    return { day: await this.attendance.today(userId) };
  }

  @Get()
  month(@CurrentUser() user: { id: string; role: string }, @Query() { month }: AttendanceMonthDto) {
    return this.attendance.month(user, month);
  }

  @Post('check-in')
  checkIn(@CurrentUser('id') userId: string) {
    return this.attendance.checkIn(userId);
  }

  @Post('check-out')
  checkOut(@CurrentUser('id') userId: string) {
    return this.attendance.checkOut(userId);
  }

  @Put(':id')
  @Roles(UserRole.ADMIN, UserRole.LAWYER)
  correct(@Param('id') id: string, @CurrentUser('id') userId: string, @Body() body: CorrectAttendanceDto) {
    return this.attendance.correct(id, userId, body);
  }
}
