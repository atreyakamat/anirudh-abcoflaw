import { Injectable } from '@nestjs/common';
import { DocumentsService } from '../documents/documents.service.js';

@Injectable()
export class FilesService {
  constructor(private readonly documents: DocumentsService) {}

  /** Same checks and the same private storage as every other upload. */
  async saveUpload(file: Express.Multer.File) {
    const { id, fileName, originalName, mimeType, fileSize } = await this.documents.upload(file);
    return { id, fileName, originalName, mimeType, fileSize };
  }
}
