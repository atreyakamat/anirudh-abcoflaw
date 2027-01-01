import { Body, Controller, Get, Param, Put, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { IsBoolean } from 'class-validator';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import { Roles, RolesGuard } from '../../common/guards/roles.guard.js';
import { ExtrasService } from './extras.service.js';

export class SetExtraDto {
  @IsBoolean()
  enabled!: boolean;
}

@ApiTags('Settings')
@Controller('extras')
@UseGuards(JwtAuthGuard, RolesGuard)
@ApiBearerAuth()
export class ExtrasController {
  constructor(private readonly extras: ExtrasService) {}

  @Get()
  @Roles(UserRole.ADMIN, UserRole.LAWYER, UserRole.RECEPTIONIST)
  @ApiOperation({ summary: 'Which extras the practice uses' })
  list() {
    return this.extras.list();
  }

  @Put(':id')
  @Roles(UserRole.ADMIN, UserRole.LAWYER)
  @ApiOperation({ summary: 'Add or remove an extra. Its records are kept either way.' })
  set(@Param('id') id: string, @Body() { enabled }: SetExtraDto, @CurrentUser('id') userId: string) {
    return this.extras.set(id, enabled, userId);
  }
}
