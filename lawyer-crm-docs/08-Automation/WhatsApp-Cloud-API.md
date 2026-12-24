# WhatsApp — Meta Cloud API

Official WhatsApp Business Cloud API integration (replaces the unofficial WAHA bridge, which risks number bans in production).

## Flow

```
Client → WhatsApp → Meta ──POST (signed)──▶ NestJS /api/v1/webhooks/whatsapp
                                              │ verify X-Hub-Signature-256 (raw body, app secret)
                                              ▼
                                        n8n  /webhook/whatsapp-inbound   (HMAC-signed, same scheme as outbox events)
                                              │ conversation logic, booking, AI
                                              ▼
                              NestJS WhatsAppService.sendText / sendTemplate → Graph API → client
```

Business rules stay in NestJS and conversation orchestration in n8n, as in the rest of the platform.

## Setup (Meta side)

1. developers.facebook.com → create a **Business** app → add the **WhatsApp** product.
2. Copy the **temporary/system-user access token** and the **Phone number ID** → `META_WHATSAPP_TOKEN`, `META_WHATSAPP_PHONE_NUMBER_ID`. Use a permanent system-user token in production.
3. App settings → Basic → **App secret** → `META_APP_SECRET` (used to verify every delivery).
4. WhatsApp → Configuration → webhook callback `https://<domain>/api/v1/webhooks/whatsapp`, verify token = your `META_WHATSAPP_VERIFY_TOKEN`; subscribe to the **messages** field. Meta needs a public https URL (use a tunnel such as ngrok in development).
5. Create and get approved the **message templates** you will send outside the 24-hour window (e.g. `appointment_reminder`).

## Behaviour

- `GET /webhooks/whatsapp` answers the handshake only for the configured verify token (constant-time compare).
- `POST /webhooks/whatsapp` rejects any request whose signature does not match (401) and is exempt from the rate limiter. It always acknowledges verified batches with 200, even if n8n is down, so Meta does not retry-storm; failures are logged with the message id.
- Outbound sends no-op with a warning when the Meta variables are unset, so the app runs without credentials in development. Tokens and message bodies are never logged.
- Free-form `sendText` only works inside the 24-hour customer-service window; use `sendTemplate` to start conversations.

## Still to build

- An n8n workflow `whatsapp-inbound` (webhook → intent → booking / FAQ answer → reply through the API).
- Persisting conversations against `Client` records and delivery-status tracking.
- Moving appointment reminders from the n8n/Telegram flow to approved templates.
