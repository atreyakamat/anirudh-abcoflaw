import { Global, Module } from '@nestjs/common';
import { ExtrasController } from './extras.controller.js';
import { ExtrasService } from './extras.service.js';

@Global()
@Module({
  controllers: [ExtrasController],
  providers: [ExtrasService],
  exports: [ExtrasService],
})
export class ExtrasModule {}
