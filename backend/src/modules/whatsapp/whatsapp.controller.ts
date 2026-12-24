import {
  Controller, ForbiddenException, Get, Headers, HttpCode, HttpStatus, Logger, Post, Query, Req, UnauthorizedException,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import { timingSafeEqual } from 'node:crypto';
import { Public } from '../../common/decorators/public.decorator.js';
import { WhatsAppService } from './whatsapp.service.js';
import { isValidMetaSignature } from './whatsapp-signature.js';

const safeEquals = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

@ApiTags('Webhooks')
@Controller('webhooks/whatsapp')
export class WhatsAppController {
  private readonly logger = new Logger(WhatsAppController.name);

  constructor(private readonly whatsapp: WhatsAppService) {}

  /** One-time subscription handshake from the Meta developer dashboard. */
  @Public()
  @Get()
  @ApiOperation({ summary: 'Meta webhook verification handshake' })
  verify(
    @Query('hub.mode') mode: string,
    @Query('hub.verify_token') token: string,
    @Query('hub.challenge') challenge: string,
  ): string {
    const expected = this.whatsapp.verifyToken;
    if (mode !== 'subscribe' || !expected || !token || !safeEquals(token, expected)) {
      throw new ForbiddenException('Webhook verification failed');
    }
    return challenge;
  }

  @Public()
  @SkipThrottle()
  @Post()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Inbound WhatsApp messages and delivery statuses (signature verified)' })
  async receive(@Req() req: { rawBody?: Buffer; body: unknown }, @Headers('x-hub-signature-256') signature?: string) {
    if (!isValidMetaSignature(req.rawBody, signature, this.whatsapp.appSecret)) {
      throw new UnauthorizedException('Invalid signature');
    }

    // Acknowledge fast: Meta retries aggressively on non-200, so one failing message must not reject the batch.
    for (const message of this.whatsapp.extractMessages(req.body)) {
      try {
        await this.whatsapp.forwardToAutomation(message);
      } catch (error: any) {
        this.logger.error(`Could not hand message ${message.messageId} to automation: ${error.message}`);
      }
    }
    return { received: true };
  }
}
