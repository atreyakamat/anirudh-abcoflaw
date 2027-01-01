import { Module } from '@nestjs/common';
import { DocumentsController } from './documents.controller.js';
import { DocumentStorage } from './document-storage.js';
import { DocumentsService } from './documents.service.js';

@Module({
  controllers: [DocumentsController],
  providers: [DocumentsService, DocumentStorage],
  exports: [DocumentsService, DocumentStorage],
})
export class DocumentsModule {}
