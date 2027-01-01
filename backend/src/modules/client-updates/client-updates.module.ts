import { Module } from '@nestjs/common';
import { PushModule } from '../push/push.module.js';
import { WhatsAppModule } from '../whatsapp/whatsapp.module.js';
import { ClientUpdatesService } from './client-updates.service.js';
import { SchedulerController } from './scheduler.controller.js';

@Module({
  imports: [WhatsAppModule, PushModule],
  controllers: [SchedulerController],
  providers: [ClientUpdatesService],
})
export class ClientUpdatesModule {}
