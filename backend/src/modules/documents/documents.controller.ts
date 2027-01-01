import { Controller, Get, Post, Delete, Param, Query, UseGuards, UploadedFile, UseInterceptors, HttpCode, HttpStatus, Res, StreamableFile } from '@nestjs/common';
import type { Response } from 'express';
import { FileInterceptor } from '@nestjs/platform-express';
import { Throttle } from '@nestjs/throttler';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiConsumes } from '@nestjs/swagger';
import { DocumentsService, MAX_UPLOAD_BYTES } from './documents.service.js';
import { DocumentStorage } from './document-storage.js';
import { LargeFileInterceptor } from './large-file.interceptor.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import { RolesGuard, Roles } from '../../common/guards/roles.guard.js';
import { UserRole } from '@prisma/client';
import { Public } from '../../common/decorators/public.decorator.js';

@ApiTags('Documents')
@Controller('documents')
export class DocumentsController {
  constructor(
    private readonly documentsService: DocumentsService,
    private readonly storage: DocumentStorage,
  ) {}

  @Get()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.LAWYER, UserRole.RECEPTIONIST)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get all documents' })
  findAll(@Query('clientId') clientId?: string, @Query('appointmentId') appointmentId?: string) {
    return this.documentsService.findAll(clientId, appointmentId);
  }

  @Get(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.LAWYER, UserRole.RECEPTIONIST)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get document by ID' })
  findOne(@Param('id') id: string) {
    return this.documentsService.findOne(id);
  }

  @Get(':id/download')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.LAWYER, UserRole.RECEPTIONIST)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Download a document (authenticated, always as an attachment)' })
  async download(@Param('id') id: string, @Res({ passthrough: true }) res: Response) {
    const { doc, stream } = await this.documentsService.openForDownload(id);
    res.set({
      'Content-Type': doc.mimeType,
      'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(doc.originalName)}`,
      'Cache-Control': 'private, no-store',
    });
    return new StreamableFile(stream);
  }

  @Post('upload')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.LAWYER, UserRole.RECEPTIONIST)
  @ApiBearerAuth()
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: MAX_UPLOAD_BYTES } }), LargeFileInterceptor)
  @ApiConsumes('multipart/form-data')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Upload document' })
  upload(
    @UploadedFile() file: Express.Multer.File,
    @Query('clientId') clientId?: string,
    @Query('appointmentId') appointmentId?: string,
  ) {
    // Document.userId references portal (client) accounts, so staff uploads must not set it.
    return this.documentsService.upload(file, clientId, appointmentId, undefined);
  }

  // Anyone can call this one, so a visitor gets a handful of files a minute.
  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('upload/public')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: MAX_UPLOAD_BYTES } }), LargeFileInterceptor)
  @ApiConsumes('multipart/form-data')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Upload document (public - for booking form)' })
  uploadPublic(@UploadedFile() file: Express.Multer.File) {
    return this.documentsService.upload(file, undefined, undefined, undefined);
  }

  // Clients and visitors on the booking form send files too. The address takes one file and shows nothing.
  @Public()
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @Post('upload/link')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get a one-time address for a file too large to send through the API' })
  async uploadLink() {
    return { link: await this.storage.uploadLink() };
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.RECEPTIONIST)
  @ApiBearerAuth()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete document' })
  delete(@Param('id') id: string) {
    return this.documentsService.softDelete(id);
  }
}