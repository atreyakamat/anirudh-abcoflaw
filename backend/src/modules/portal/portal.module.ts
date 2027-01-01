import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AuthModule } from '../auth/auth.module.js';
import { ContactModule } from '../contact/contact.module.js';
import { AppointmentsModule } from '../appointments/appointments.module.js';
import { DocumentsModule } from '../documents/documents.module.js';
import { WhatsAppModule } from '../whatsapp/whatsapp.module.js';
import { PortalController } from './portal.controller.js';
import { PortalService } from './portal.service.js';

@Module({
  imports: [ConfigModule, AuthModule, AppointmentsModule, DocumentsModule, WhatsAppModule, ContactModule],
  controllers: [PortalController],
  providers: [PortalService],
})
export class PortalModule {}