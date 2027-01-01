import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  Param,
  Post,
  Query,
  Res,
  StreamableFile,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { IsBoolean, IsDateString, IsEmail, IsOptional, IsString, Matches, MinLength, validateSync } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { FileInterceptor } from '@nestjs/platform-express';
import { Response } from 'express';
import { ConfigService } from '@nestjs/config';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Public } from '../../common/decorators/public.decorator.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import { MAX_UPLOAD_BYTES } from '../documents/documents.service.js';
import { LargeFileInterceptor } from '../documents/large-file.interceptor.js';
import { PortalService } from './portal.service.js';

// ---------------------------------------------------------------------------
// DTOs — defined here for locality. These are portal-specific and not shared
// with the staff-side API, so co-location with the controller is intentional.
// ---------------------------------------------------------------------------

class SendOtpDto {
  @IsString()
  @MinLength(7)
  phone!: string;

  @IsOptional()
  @IsEmail()
  email?: string;
}

class VerifyOtpDto {
  @IsString()
  @MinLength(7)
  phone!: string;

  @IsString()
  @MinLength(6)
  code!: string;

  /** Set by the phone app, which keeps the token in the device keystore. */
  @IsOptional()
  @IsBoolean()
  native?: boolean;
}

class BookDto {
  @IsString()
  @MinLength(10)
  description!: string;

  @IsDateString()
  preferredDate!: string;

  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/)
  preferredTime!: string;
}

class CancelDto {
  @IsString()
  appointmentId!: string;

  @IsOptional()
  @IsString()
  reason?: string;
}

class RescheduleDto {
  @IsString()
  appointmentId!: string;

  @IsString()
  preferredDate!: string;

  @IsString()
  preferredTime!: string;

  @IsOptional()
  reason?: string;
}

function assertValid<T extends object>(cls: new () => T, body: unknown) {
  const instance = plainToInstance(cls, body);
  const errors = validateSync(instance, { whitelist: true, forbidUnknownValues: true });
  if (errors.length > 0) {
    throw new BadRequestException('Invalid portal payload');
  }
  return instance;
}

// ---------------------------------------------------------------------------
// Guard helper — enforces CLIENT role on portal-specific endpoints without
// relying on the staff RolesGuard (which only knows about UserRole enum values).
// ---------------------------------------------------------------------------
function assertClientRole(user: { id: string; role: string }) {
  if (user.role !== 'CLIENT') {
    throw new ForbiddenException('Client portal access required');
  }
}

@Controller('portal')
export class PortalController {
  constructor(
    private readonly portalService: PortalService,
    private readonly configService: ConfigService,
  ) {}

  @Public()
  @Post('send-otp')
  async sendOtp(@Body() body: unknown) {
    const payload = assertValid(SendOtpDto, body);
    return this.portalService.sendOtp(payload.phone);
  }

  @Public()
  @Post('verify-otp')
  async verifyOtp(
    @Body() body: unknown,
    @Res({ passthrough: true }) response: Response,
  ) {
    const payload = assertValid(VerifyOtpDto, body);
    const result = await this.portalService.verifyOtp(payload.phone, payload.code, payload.native);

    if (payload.native) return { ok: true, token: result.token, user: result.user };

    const isProduction = this.configService.get<string>('NODE_ENV') === 'production';

    response.cookie('session', result.token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: isProduction,
      path: '/',
      // Align cookie lifetime with token expiry (default 1 hour for portal)
      maxAge: 60 * 60 * 1000,
    });

    // token is returned in body so SPA clients that cannot read httpOnly cookies
    // (e.g. React Native) can store it themselves. Staff-side dashboard uses
    // the cookie exclusively.
    return { ok: true, token: result.token, user: result.user };
  }

  @Public()
  @Post('logout')
  logout(@Res({ passthrough: true }) response: Response) {
    response.clearCookie('session', { path: '/' });
    return { ok: true };
  }

  @UseGuards(JwtAuthGuard)
  @Get('me')
  async me(@CurrentUser() user: { id: string; role: string }) {
    assertClientRole(user);
    return { ok: true, client: await this.portalService.me(user.id) };
  }

  @UseGuards(JwtAuthGuard)
  @Post('delete-account')
  async askForDeletion(@CurrentUser() user: { id: string; role: string }) {
    assertClientRole(user);
    return this.portalService.askForDeletion(user.id);
  }

  @UseGuards(JwtAuthGuard)
  @Get('summary')
  async summary(@CurrentUser() user: { id: string; role: string }) {
    assertClientRole(user);
    return this.portalService.summary(user.id);
  }

  @UseGuards(JwtAuthGuard)
  @Get('documents')
  async getDocuments(@CurrentUser() user: { id: string; role: string }) {
    assertClientRole(user);
    return { ok: true, documents: await this.portalService.getDocuments(user.id) };
  }

  @UseGuards(JwtAuthGuard)
  @Get('documents/:id/download')
  async downloadDocument(
    @CurrentUser() user: { id: string; role: string },
    @Param('id') id: string,
    @Res({ passthrough: true }) response: Response,
  ) {
    assertClientRole(user);
    const { doc, stream } = await this.portalService.openDocument(user.id, id);
    response.set({
      'Content-Type': doc.mimeType,
      'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(doc.originalName)}`,
      'Cache-Control': 'private, no-store',
    });
    return new StreamableFile(stream);
  }

  @UseGuards(JwtAuthGuard)
  @Post('appointments')
  async bookAppointment(@CurrentUser() user: { id: string; role: string }, @Body() body: unknown) {
    assertClientRole(user);
    return this.portalService.bookAppointment(user.id, assertValid(BookDto, body));
  }

  @UseGuards(JwtAuthGuard)
  @Post('appointments/cancel')
  async cancelAppointment(@CurrentUser() user: { id: string; role: string }, @Body() body: unknown) {
    assertClientRole(user);
    const payload = assertValid(CancelDto, body);
    const updated = await this.portalService.cancelAppointment(user.id, payload.appointmentId, payload.reason);
    return { ok: true, appointment: updated };
  }

  @UseGuards(JwtAuthGuard)
  @Get('appointments')
  async getAppointments(@CurrentUser() user: { id: string; role: string }) {
    assertClientRole(user);
    return { ok: true, appointments: await this.portalService.getAppointments(user.id) };
  }

  @UseGuards(JwtAuthGuard)
  @Post('documents/upload')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: MAX_UPLOAD_BYTES } }), LargeFileInterceptor)
  async uploadDocument(
    @CurrentUser() user: { id: string; role: string },
    @UploadedFile() file: Express.Multer.File,
    @Query('appointmentId') appointmentId?: string,
  ) {
    assertClientRole(user);
    return { ok: true, document: await this.portalService.uploadDocument(user.id, file, appointmentId) };
  }

  @UseGuards(JwtAuthGuard)
  @Post('appointments/reschedule')
  async rescheduleAppointment(
    @CurrentUser() user: { id: string; role: string },
    @Body() body: unknown,
  ) {
    assertClientRole(user);
    const payload = assertValid(RescheduleDto, body);
    const updated = await this.portalService.rescheduleAppointment(
      user.id,
      payload.appointmentId,
      payload.preferredDate,
      payload.preferredTime,
      payload.reason,
    );
    return { ok: true, appointment: updated };
  }
}