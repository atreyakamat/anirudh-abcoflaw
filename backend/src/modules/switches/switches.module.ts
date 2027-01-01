import { Global, Module } from '@nestjs/common';
import { PushModule } from '../push/push.module.js';
import { WhatsAppModule } from '../whatsapp/whatsapp.module.js';
import { SwitchesController } from './switches.controller.js';
import { SwitchesService } from './switches.service.js';

@Global()
@Module({
  imports: [PushModule, WhatsAppModule],
  controllers: [SwitchesController],
  providers: [SwitchesService],
  exports: [SwitchesService],
})
export class SwitchesModule {}
