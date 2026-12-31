import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { Document as PrismaDocument, DocumentType } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service.js';
import type { Readable } from 'stream';
import { DocumentStorage } from './document-storage.js';

const ALLOWED_MIME: Record<string, DocumentType> = {
  'application/pdf': DocumentType.PDF,
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': DocumentType.DOCX,
  'image/jpeg': DocumentType.JPG,
  'image/png': DocumentType.PNG,
};
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

/** Some apps send file names percent-encoded; show "Sale deed.pdf", not "Sale%20deed.pdf". */
export function displayName(name: string): string {
  try {
    return decodeURIComponent(name);
  } catch {
    return name;
  }
}

/** True when the file's leading bytes match the type the client claimed (mimetype headers are spoofable). */
export function matchesDeclaredType(buffer: Buffer, type: DocumentType): boolean {
  const startsWith = (...bytes: number[]) => bytes.every((byte, i) => buffer[i] === byte);
  switch (type) {
    case DocumentType.PDF:
      return startsWith(0x25, 0x50, 0x44, 0x46); // %PDF
    case DocumentType.PNG:
      return startsWith(0x89, 0x50, 0x4e, 0x47);
    case DocumentType.JPG:
      return startsWith(0xff, 0xd8, 0xff);
    case DocumentType.DOCX:
      return startsWith(0x50, 0x4b, 0x03, 0x04); // zip container
    default:
      return false;
  }
}

@Injectable()
export class DocumentsService {
  constructor(
    private prisma: PrismaService,
    private storage: DocumentStorage,
  ) {}

  async findAll(clientId?: string, appointmentId?: string): Promise<PrismaDocument[]> {
    const where: any = { deletedAt: null };
    if (clientId) where.clientId = clientId;
    if (appointmentId) where.appointmentId = appointmentId;
    return this.prisma.document.findMany({ where, orderBy: { uploadedAt: 'desc' } });
  }

  async findOne(id: string): Promise<PrismaDocument> {
    const doc = await this.prisma.document.findFirst({ where: { id, deletedAt: null } });
    if (!doc) throw new NotFoundException('Document not found');
    return doc;
  }

  async upload(
    file: Express.Multer.File,
    clientId?: string,
    appointmentId?: string,
    userId?: string,
  ): Promise<PrismaDocument> {
    if (!file) {
      throw new BadRequestException('No file provided in request payload');
    }

    if (file.size > MAX_UPLOAD_BYTES) {
      throw new BadRequestException('File exceeds 10MB limit');
    }

    const docType = ALLOWED_MIME[file.mimetype];
    if (!docType) {
      throw new BadRequestException(
        `File type ${file.mimetype} not allowed. Allowed: PDF, DOCX, JPG, PNG`,
      );
    }

    if (!matchesDeclaredType(file.buffer, docType)) {
      throw new BadRequestException('File content does not match its declared type');
    }

    const { fileName, filePath } = await this.storage.save(clientId ?? 'unassigned', file.originalname, file.buffer, file.mimetype);

    return this.prisma.document.create({
      data: {
        clientId,
        userId,
        appointmentId,
        originalName: displayName(file.originalname),
        fileName,
        filePath,
        fileSize: file.size,
        mimeType: file.mimetype,
        documentType: docType,
      },
    });
  }

  async openForDownload(id: string): Promise<{ doc: PrismaDocument; stream: Readable }> {
    const doc = await this.findOne(id);
    return { doc, stream: await this.storage.open(doc.filePath) };
  }

  async softDelete(id: string): Promise<void> {
    await this.findOne(id);
    await this.prisma.document.update({ where: { id }, data: { deletedAt: new Date() } });
  }
}