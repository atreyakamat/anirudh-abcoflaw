import { Body, Controller, Get, Param, Post, Put, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import { Roles, RolesGuard } from '../../common/guards/roles.guard.js';
import { CreateOfficeEnquiryDto, EnquiryActivityDto, EnquiryQueryDto, UpdateEnquiryDto } from './dto/enquiry.dto.js';
import { EnquiriesService } from './enquiries.service.js';

@ApiTags('Enquiries')
@Controller('enquiries')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN, UserRole.LAWYER, UserRole.RECEPTIONIST)
@ApiBearerAuth()
export class EnquiriesController {
  constructor(private readonly enquiries: EnquiriesService) {}

  @Get()
  @ApiOperation({ summary: 'Everyone who asked for help, newest first' })
  list(@Query() query: EnquiryQueryDto) {
    return this.enquiries.list(query);
  }

  @Get('waiting')
  @ApiOperation({ summary: 'New enquiries and follow-ups that are due' })
  waiting() {
    return this.enquiries.waiting();
  }

  @Get('team')
  @ApiOperation({ summary: 'Who an enquiry or a task can be given to' })
  team() {
    return this.enquiries.team();
  }

  @Get(':id')
  get(@Param('id') id: string) {
    return this.enquiries.get(id);
  }

  @Post()
  @ApiOperation({ summary: 'Add someone who phoned, wrote or walked in' })
  create(@CurrentUser('id') userId: string, @Body() body: CreateOfficeEnquiryDto) {
    return this.enquiries.create(userId, body);
  }

  @Put(':id')
  update(@CurrentUser('id') userId: string, @Param('id') id: string, @Body() body: UpdateEnquiryDto) {
    return this.enquiries.update(id, userId, body);
  }

  @Post(':id/activity')
  @ApiOperation({ summary: 'Write down what was done' })
  note(@CurrentUser('id') userId: string, @Param('id') id: string, @Body() { text }: EnquiryActivityDto) {
    return this.enquiries.note(id, userId, text);
  }

  @Post(':id/client')
  @ApiOperation({ summary: 'Link to a client record, making one if needed' })
  toClient(@CurrentUser('id') userId: string, @Param('id') id: string) {
    return this.enquiries.toClient(id, userId);
  }
}
