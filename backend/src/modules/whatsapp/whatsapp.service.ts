import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HttpService } from '@nestjs/axios';
import { createHmac } from 'node:crypto';
import { firstValueFrom } from 'rxjs';

export interface InboundWhatsAppMessage {
  from: string;
  messageId: string;
  type: string;
  text?: string;
  timestamp: string;
  profileName?: string;
}

/** Official WhatsApp Business Cloud API (Meta). Replaces the unofficial WAHA bridge. */
@Injectable()
export class WhatsAppService {
  private readonly logger = new Logger(WhatsAppService.name);

  constructor(
    private readonly config: ConfigService,
    private readonly http: HttpService,
  ) {}

  get verifyToken(): string {
    return this.config.get<string>('META_WHATSAPP_VERIFY_TOKEN', '');
  }

  get appSecret(): string {
    return this.config.get<string>('META_APP_SECRET', '');
  }

  get isConfigured(): boolean {
    return Boolean(this.config.get('META_WHATSAPP_TOKEN') && this.config.get('META_WHATSAPP_PHONE_NUMBER_ID'));
  }

  /** Flattens Meta's nested change payload into the messages we care about. */
  extractMessages(payload: any): InboundWhatsAppMessage[] {
    const messages: InboundWhatsAppMessage[] = [];
    for (const entry of payload?.entry ?? []) {
      for (const change of entry?.changes ?? []) {
        const value = change?.value;
        const names = new Map<string, string>((value?.contacts ?? []).map((c: any) => [c.wa_id, c.profile?.name]));
        for (const message of value?.messages ?? []) {
          messages.push({
            from: message.from,
            messageId: message.id,
            type: message.type,
            text: message.text?.body ?? message.button?.text ?? message.interactive?.button_reply?.title,
            timestamp: message.timestamp,
            profileName: names.get(message.from),
          });
        }
      }
    }
    return messages;
  }

  /** Hands an inbound message to n8n (conversation logic lives there), signed like outbox events. */
  async forwardToAutomation(message: InboundWhatsAppMessage): Promise<void> {
    const url = this.config.get<string>('N8N_WHATSAPP_WEBHOOK_URL', 'http://localhost:5678/webhook/whatsapp-inbound');
    const secret = this.config.get<string>('N8N_WEBHOOK_SECRET', 'dev-webhook-secret');
    const body = JSON.stringify(message);
    const signature = createHmac('sha256', secret).update(body).digest('hex');

    await firstValueFrom(
      this.http.post(url, body, {
        headers: {
          'Content-Type': 'application/json',
          'X-Event-Id': message.messageId,
          'X-Webhook-Signature': signature,
          'X-Webhook-Timestamp': new Date().toISOString(),
        },
        timeout: 5000,
      }),
    );
  }

  /** Free-form reply; Meta only allows these inside the 24h customer-service window. */
  sendText(to: string, body: string): Promise<boolean> {
    return this.send(to, { type: 'text', text: { preview_url: false, body } });
  }

  /** Pre-approved template, required to open a conversation (e.g. appointment reminders). */
  sendTemplate(to: string, name: string, languageCode = 'en', bodyParams: string[] = []): Promise<boolean> {
    return this.send(to, {
      type: 'template',
      template: {
        name,
        language: { code: languageCode },
        components: bodyParams.length
          ? [{ type: 'body', parameters: bodyParams.map((text) => ({ type: 'text', text })) }]
          : undefined,
      },
    });
  }

  /** One-time code through an approved "authentication" template, whose copy button repeats the code. */
  sendLoginCode(to: string, templateName: string, languageCode: string, code: string): Promise<boolean> {
    return this.send(to, {
      type: 'template',
      template: {
        name: templateName,
        language: { code: languageCode },
        components: [
          { type: 'body', parameters: [{ type: 'text', text: code }] },
          { type: 'button', sub_type: 'url', index: '0', parameters: [{ type: 'text', text: code }] },
        ],
      },
    });
  }

  private async send(to: string, message: Record<string, unknown>): Promise<boolean> {
    if (!this.isConfigured) {
      this.logger.warn('WhatsApp Cloud API is not configured (META_WHATSAPP_TOKEN / META_WHATSAPP_PHONE_NUMBER_ID); message not sent');
      return false;
    }
    const version = this.config.get<string>('META_GRAPH_API_VERSION', 'v21.0');
    const phoneNumberId = this.config.get<string>('META_WHATSAPP_PHONE_NUMBER_ID');
    try {
      await firstValueFrom(
        this.http.post(
          `https://graph.facebook.com/${version}/${phoneNumberId}/messages`,
          { messaging_product: 'whatsapp', to: to.replace(/\D/g, ''), ...message },
          { headers: { Authorization: `Bearer ${this.config.get('META_WHATSAPP_TOKEN')}` }, timeout: 10000 },
        ),
      );
      return true;
    } catch (error: any) {
      // Never log the token or the message body; the Graph error code is enough to diagnose.
      this.logger.error(`WhatsApp send failed: ${error?.response?.data?.error?.message ?? error.message}`);
      return false;
    }
  }
}
