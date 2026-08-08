# RELEASE NOTES — AB & CO. LEGAL PLATFORM v1.0.0

**Product:** AB & Co. Legal — SaaS Law Practice CRM Platform  
**Target Practice:** Advocate Anirudha Sinai Borkar, Porvorim, North Goa  
**Release Version:** `v1.0.0` (Production Release Candidate / MVP Release)  
**Date:** August 7, 2026  

---

## 1. NEW FUNCTIONALITY & CAPABILITIES

### Public Practice Website & Client Booking
- **Boutique Legal Website:** Modern responsive public pages (`/`, `/about`, `/services`, `/blog`, `/blog/[slug]`, `/faq`, `/contact`) adhering to Bar Council of India non-solicitation guidelines.
- **Local SEO & Schema Markup:** Embedded JSON-LD `LegalService` structured schema markup in root layout for Porvorim, Goa geographical coordinates, contact phone, and practice area definitions.
- **Visitor Intake & Slot Locking:** Public consultation scheduling (`/book`) with real-time slot conflict prevention enforcing strict database transaction locks (`HTTP 409 Conflict` on duplicate booking attempts).

### Practice Operations & Command Center
- **Executive Telemetry Dashboard (`/dashboard`):** Unified telemetry header displaying real-time system status (`OK`), PostgreSQL connection status (`Up`), outbox automation queue state, application version (`v1.0.0`), and restorable backup indicators.
- **Unified Client Matter Hub (`/clients/[id]`):** 6-stage case lifecycle tracker (`INITIAL_INTAKE` through `MATTER_CLOSED`) with a unified chronological activity timeline merging appointments, case notes, document vaults, invoice payments, and n8n outbox logs.
- **Legal Calendar (`/calendar`):** Interactive calendar with 4 view modes (`Month`, `Week`, `Day`, `Agenda`), practice area filtering, and appointment status indicators.
- **Client Portal (`/portal`):** Passwordless OTP authentication (`/portal/login`) with mobile-first client matter status tracking, document access, and appointment management.

### Platform Infrastructure & Observability
- **Event-Driven Outbox Pattern:** Outbox pattern (`AutomationEvent`) guarantees reliable delivery of webhooks and email notifications to local/cloud n8n workflows without dropping events.
- **Request Tracing & Correlation:** Middleware propagates unique `X-Request-Id` and `X-Correlation-Id` across frontend HTTP requests, NestJS microservice controllers, Prisma queries, and n8n webhook triggers.
- **Kubernetes-Ready Probes:** Dedicated health controller (`/api/v1/health`, `/health/live`, `/health/ready`, `/health/version`) executing active `SELECT 1` queries against PostgreSQL for container orchestrators.

---

## 2. FIXES & STABILIZATION REPAIRS

- **Environment Key Synchronization:** Unified root `.env` configuration resolving missing `JWT_SECRET` keys and aligning local/production environment variables.
- **Dynamic Diagnostics Tool:** Created `scripts/doctor.js` (`npm run doctor`) performing 10 diagnostic checks across Node runtime, npm CLI, Prisma schema, compiled dist files, Next.js build output, n8n workflows, Playwright config, and root npm scripts.
- **Database Backup & Restore Automation:** Implemented `scripts/db-backup.js` (`npm run db:backup`) and `scripts/db-restore.js` (`npm run db:restore`) providing schema dump validation and restorable database dumps.

---

## 3. KNOWN LIMITATIONS

- **n8n Telemetry Warning:** Running local n8n instances without an enterprise license key emits a non-fatal telemetry deprecation warning in stdout.
- **Supabase Pooler Migration Flag:** Schema migrations against Supabase connection poolers require `pgbouncer=true` query parameters in `DIRECT_URL`.

---

## 4. DEPLOYMENT REQUIREMENTS

- **Node.js:** `v18.0.0` or higher (Tested on Node `v24.14.0`)
- **Package Manager:** `npm v10+`
- **Database:** PostgreSQL 14+ (or Supabase PostgreSQL)
- **Background Engine:** n8n v1.0+ (or n8n Cloud / Docker container)

---

## 5. ENVIRONMENT VARIABLES (`.env`)

```env
# Database Connections
DATABASE_URL="postgresql://postgres:[password]@db.[project].supabase.co:5432/postgres?sslmode=require&pgbouncer=true"
DIRECT_URL="postgresql://postgres:[password]@db.[project].supabase.co:5432/postgres?sslmode=require"

# Application Config
NODE_ENV="production"
PORT=3001
JWT_SECRET="your-secure-jwt-secret-key"
JWT_EXPIRES_IN="7d"

# n8n Automation Engine
N8N_WEBHOOK_URL="http://localhost:5678/webhook/appointment-created"
N8N_API_KEY="n8n_api_key_placeholder"

# Frontend Config
NEXT_PUBLIC_API_URL="http://localhost:3001/api/v1"
```

---

## 6. DATABASE MIGRATIONS & SEEDING

To apply database migrations and seed default administrative credentials:

```bash
# Generate Prisma Client
npx prisma generate --schema=backend/prisma/schema.prisma

# Run Database Migrations
npx prisma migrate deploy --schema=backend/prisma/schema.prisma

# Seed Initial System Administrator (Admin / admin123)
npx prisma db seed
```

---

## 7. BACKUP & RESTORE PROCEDURES

### Automated Database Backup
To create a timestamped SQL schema snapshot:
```bash
npm run db:backup
# Output: backups/db-backup-YYYY-MM-DDTHH-mm-ss.sql
```

### Automated Database Restore Verification
To verify the structural integrity of the latest backup file:
```bash
npm run db:restore
```

---

## 8. UPGRADE PROCEDURE

To upgrade from a previous commit or release candidate:

```bash
# 1. Pull latest release code
git pull origin main

# 2. Install workspace dependencies
npm install

# 3. Regenerate Prisma Client & execute migrations
npx prisma generate --schema=backend/prisma/schema.prisma
npx prisma migrate deploy --schema=backend/prisma/schema.prisma

# 4. Build backend NestJS & frontend Next.js packages
npm run build

# 5. Run diagnostic health doctor
npm run doctor

# 6. Start production stack
npm run dev:all
```

---

## 9. FINAL TAGGING RECOMMENDATION

$$\mathbf{RECOMMENDATION:\ VERSION\ 1.0.0\ CAN\ BE\ TAGGED}$$

**MVP COMPLETE. READY FOR VERSION 1.0.0 TAGGING.**
