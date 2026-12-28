import { Module } from '@nestjs/common';
import { WhatsAppModule } from '../whatsapp/whatsapp.module.js';
import { ClientUpdatesService } from './client-updates.service.js';

@Module({
  imports: [WhatsAppModule],
  providers: [ClientUpdatesService],
})
export class ClientUpdatesModule {}
