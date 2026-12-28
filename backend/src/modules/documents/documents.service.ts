import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { Document as PrismaDocument, DocumentType } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service.js';
import * as path from 'path';
import * as fs from 'fs/promises';
import { createReadStream, ReadStream } from 'fs';

const ALLOWED_MIME: Record<string, DocumentType> = {
  'application/pdf': DocumentType.PDF,
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': DocumentType.DOCX,
  'image/jpeg': DocumentType.JPG,
  'image/png': DocumentType.PNG,
};
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
const UPLOAD_DIR = process.env.UPLOAD_DESTINATION || './uploads';

/**
 * Sanitises a path segment to prevent directory traversal.
 * Strips any path separators and dots that could be used to escape
 * the intended upload directory.
 */
function sanitisePathSegment(segment: string): string {
  // Remove any path separators and dots sequences; keep only alphanumeric,
  // hyphens, and underscores.
  return segment.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64);
}

/**
 * Sanitises an original filename for safe use on the filesystem.
 * Preserves the file extension while stripping dangerous characters.
 */
function sanitiseFilename(originalName: string): string {
  const ext = path.extname(originalName).toLowerCase();
  const base = path.basename(originalName, ext);
  const safeBase = base.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 100);
  return `${safeBase}${ext}`;
}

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

/** Resolves a stored path and refuses anything outside the upload directory. */
export function resolveInsideUploads(storedPath: string, uploadDir = UPLOAD_DIR): string {
  const root = path.resolve(uploadDir);
  const resolved = path.resolve(storedPath);
  if (resolved !== root && !resolved.startsWith(root + path.sep)) {
    throw new NotFoundException('Document file not found');
  }
  return resolved;
}

@Injectable()
export class DocumentsService {
  constructor(private prisma: PrismaService) {}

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

    // Sanitise both the directory segment and the filename to prevent
    // path traversal attacks. clientId comes from a validated JWT, but we
    // sanitise defensively since the value ultimately controls a filesystem path.
    const dirSegment = sanitisePathSegment(clientId || 'unassigned');
    const dir = path.join(UPLOAD_DIR, dirSegment);
    await fs.mkdir(dir, { recursive: true });

    const safeOriginalName = sanitiseFilename(file.originalname);
    const fileName = `${Date.now()}-${safeOriginalName}`;
    const filePath = path.join(dir, fileName);
    await fs.writeFile(filePath, file.buffer);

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

  async openForDownload(id: string): Promise<{ doc: PrismaDocument; stream: ReadStream }> {
    const doc = await this.findOne(id);
    const fullPath = resolveInsideUploads(doc.filePath);
    try {
      await fs.access(fullPath);
    } catch {
      throw new NotFoundException('Document file not found');
    }
    return { doc, stream: createReadStream(fullPath) };
  }

  async softDelete(id: string): Promise<void> {
    await this.findOne(id);
    await this.prisma.document.update({ where: { id }, data: { deletedAt: new Date() } });
  }
}