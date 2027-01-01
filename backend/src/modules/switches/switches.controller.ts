import { Body, Controller, Get, Param, Put, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { IsBoolean } from 'class-validator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import { Roles, RolesGuard } from '../../common/guards/roles.guard.js';
import { SwitchesService } from './switches.service.js';

export class SetSwitchDto {
  @IsBoolean()
  enabled!: boolean;
}

@ApiTags('Automations')
@Controller('automations/switches')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN, UserRole.LAWYER)
@ApiBearerAuth()
export class SwitchesController {
  constructor(private readonly switches: SwitchesService) {}

  @Get()
  @ApiOperation({ summary: 'What the software does by itself, and whether it is on' })
  list() {
    return this.switches.list();
  }

  @Put(':id')
  @ApiOperation({ summary: 'Turn one automation on or off' })
  set(@Param('id') id: string, @Body() { enabled }: SetSwitchDto) {
    return this.switches.set(id, enabled);
  }
}
