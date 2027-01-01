import { Module } from '@nestjs/common';
import { EnquiriesModule } from '../enquiries/enquiries.module.js';
import { PushModule } from '../push/push.module.js';
import { ContactController } from './contact.controller.js';
import { ContactService } from './contact.service.js';

@Module({
  imports: [PushModule, EnquiriesModule],
  controllers: [ContactController],
  providers: [ContactService],
})
export class ContactModule {}
