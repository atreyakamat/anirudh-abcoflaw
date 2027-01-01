import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { IsString } from 'class-validator';
import { Public } from '../../common/decorators/public.decorator.js';
import { AuthService } from './auth.service.js';
import { LoginDto } from './dto/login.dto.js';

class RefreshTokenDto {
  @IsString()
  refreshToken!: string;
}

/**
 * Staff sign-in for the native app. A phone app has no cookie jar, so tokens travel in the body and the app keeps
 * them in the device keystore. The website keeps using httpOnly cookies and is never handed a readable token.
 */
@ApiTags('Authentication')
@Controller('auth/mobile')
export class MobileAuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Staff sign-in for the native app (tokens in the body)' })
  async login(@Body() dto: LoginDto) {
    const { tokens, user } = await this.authService.login(dto);
    return { user, ...tokens };
  }

  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Exchange a refresh token for a new pair' })
  async refresh(@Body() dto: RefreshTokenDto) {
    const { tokens, user } = await this.authService.refreshTokens(dto.refreshToken);
    return { user, ...tokens };
  }

  @Public()
  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'End the session that owns this refresh token' })
  async logout(@Body() dto: RefreshTokenDto) {
    await this.authService.revokeRefreshToken(dto.refreshToken);
    return { ok: true };
  }
}
