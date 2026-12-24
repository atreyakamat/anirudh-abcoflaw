import { createHmac } from 'node:crypto';
import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { WhatsAppController } from './whatsapp.controller.js';
import { WhatsAppService } from './whatsapp.service.js';
import { isValidMetaSignature } from './whatsapp-signature.js';

const SECRET = 'app-secret';
const sign = (body: Buffer) => `sha256=${createHmac('sha256', SECRET).update(body).digest('hex')}`;

const inbound = {
  entry: [{
    changes: [{
      value: {
        contacts: [{ wa_id: '919876543210', profile: { name: 'Asha' } }],
        messages: [{ from: '919876543210', id: 'wamid.1', type: 'text', timestamp: '1', text: { body: 'Book a consultation' } }],
      },
    }],
  }],
};

describe('isValidMetaSignature', () => {
  const body = Buffer.from(JSON.stringify(inbound));

  it('accepts a correct signature', () => {
    expect(isValidMetaSignature(body, sign(body), SECRET)).toBe(true);
  });

  it('rejects a tampered body, wrong secret, wrong scheme and malformed headers', () => {
    expect(isValidMetaSignature(Buffer.from('{}'), sign(body), SECRET)).toBe(false);
    expect(isValidMetaSignature(body, sign(body), 'other')).toBe(false);
    expect(isValidMetaSignature(body, sign(body).replace('sha256', 'sha1'), SECRET)).toBe(false);
    expect(isValidMetaSignature(body, 'sha256=zz', SECRET)).toBe(false);
    expect(isValidMetaSignature(body, undefined, SECRET)).toBe(false);
    expect(isValidMetaSignature(undefined, sign(body), SECRET)).toBe(false);
    expect(isValidMetaSignature(body, sign(body), '')).toBe(false);
  });
});

describe('WhatsAppController', () => {
  const body = Buffer.from(JSON.stringify(inbound));
  let service: jest.Mocked<Pick<WhatsAppService, 'extractMessages' | 'forwardToAutomation'>> & { verifyToken: string; appSecret: string };
  let controller: WhatsAppController;

  beforeEach(() => {
    const real = new WhatsAppService({ get: jest.fn() } as any, {} as any);
    service = {
      verifyToken: 'verify-me',
      appSecret: SECRET,
      extractMessages: jest.fn((p) => real.extractMessages(p)),
      forwardToAutomation: jest.fn().mockResolvedValue(undefined),
    };
    controller = new WhatsAppController(service as unknown as WhatsAppService);
  });

  it('answers the verification handshake with the challenge', () => {
    expect(controller.verify('subscribe', 'verify-me', 'abc123')).toBe('abc123');
  });

  it('refuses a handshake with the wrong token or mode', () => {
    expect(() => controller.verify('subscribe', 'nope', 'c')).toThrow(ForbiddenException);
    expect(() => controller.verify('unsubscribe', 'verify-me', 'c')).toThrow(ForbiddenException);
  });

  it('rejects unsigned deliveries without touching automation', async () => {
    await expect(controller.receive({ rawBody: body, body: inbound }, undefined)).rejects.toThrow(UnauthorizedException);
    expect(service.forwardToAutomation).not.toHaveBeenCalled();
  });

  it('forwards verified messages to automation', async () => {
    await expect(controller.receive({ rawBody: body, body: inbound }, sign(body))).resolves.toEqual({ received: true });
    expect(service.forwardToAutomation).toHaveBeenCalledWith(
      expect.objectContaining({ from: '919876543210', text: 'Book a consultation', profileName: 'Asha' }),
    );
  });

  it('still acknowledges when automation is down so Meta does not retry-storm', async () => {
    service.forwardToAutomation.mockRejectedValue(new Error('n8n offline'));
    await expect(controller.receive({ rawBody: body, body: inbound }, sign(body))).resolves.toEqual({ received: true });
  });
});
