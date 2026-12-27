import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Public } from '../../common/decorators/public.decorator.js';
import { ContactService } from './contact.service.js';
import { CreateEnquiryDto } from './dto/create-enquiry.dto.js';

@ApiTags('Contact')
@Controller('contact')
export class ContactController {
  constructor(private readonly contactService: ContactService) {}

  @Public()
  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Send an enquiry from the public contact form' })
  create(@Body() dto: CreateEnquiryDto) {
    return this.contactService.createEnquiry(dto);
  }
}
