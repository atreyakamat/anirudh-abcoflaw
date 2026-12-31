import { Body, Controller, HttpCode, HttpStatus, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { IsString, Length } from 'class-validator';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import { Roles, RolesGuard } from '../../common/guards/roles.guard.js';
import { PushService } from './push.service.js';

export class DeviceDto {
  @IsString()
  @Length(20, 4096)
  token!: string;
}

@ApiTags('Notifications')
@Controller('push-devices')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN, UserRole.LAWYER, UserRole.RECEPTIONIST)
@ApiBearerAuth()
export class PushController {
  constructor(private readonly push: PushService) {}

  @Post()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Send this phone alerts for the signed-in person' })
  add(@CurrentUser('id') userId: string, @Body() { token }: DeviceDto) {
    return this.push.addDevice(userId, token);
  }

  @Post('remove')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Stop sending this phone alerts' })
  remove(@CurrentUser('id') userId: string, @Body() { token }: DeviceDto) {
    return this.push.removeDevice(userId, token);
  }
}
