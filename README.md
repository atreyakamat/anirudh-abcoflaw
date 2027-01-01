# AB & Co. Legal: website, practice CRM and client portal

The platform behind AB & Co. Legal, the law practice of Adv. Anirudha Sinai Borkar in Porvorim, Goa. It has four parts on one NestJS API; the first three are one Next.js app:

- **Public website:** practice areas, blog, FAQ, contact form and a three-step consultation booking form.
- **Staff dashboard:** appointments, clients, documents, payments, calendar, blog, staff accounts and settings. It installs as a phone app (PWA), and `mobile/` wraps it as an Android APK.
- **Client portal:** clients see their consultations, request a new date and upload documents.
- **Phone app:** `native/` is a React Native app for staff and clients, with a demo that needs no server. GitHub builds the APK and tries it on an emulator. See [native/README.md](native/README.md).

### Not finished yet

| Area | State |
|---|---|
| Hosting | The website is on Netlify. The API and its database have no host yet, so booking, sign-in and the phone app need one first. |
| Client sign-in | The code goes out on WhatsApp once the firm's Meta account and an approved login template are set. Until then production answers "not available yet". |
| Messages to clients | Confirmations, changes and reminders are sent on WhatsApp once their templates are set. Staff alerts work without it. See `lawyer-crm-docs/08-Automation/WhatsApp-Cloud-API.md`. |
| Email and SMS | Not built. |
| Availability slots | Staff can create them through the API, but no booking form reads them. Office hours and existing bookings decide what is free. |
| Phone app | Test builds only. A release needs the firm's own signing key. iPhone is not set up. |

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                     Monorepo Structure                       │
├──────────────┬──────────────┬──────────┬────────────────────┤
│   frontend   │   backend    │  shared  │      docker        │
│  (Next.js)   │  (NestJS)    │ (Types)  │  (Compose/Files)   │
└──────────────┴──────────────┴──────────┴────────────────────┘
```

## 🚀 Quick Start (Docker-Free Local Development)

### Prerequisites

- **Node.js**: 20+ LTS (`v20.x` or `v22.x`)
- **npm**: 10+
- **PostgreSQL**: PostgreSQL 16+ (Local system service on port 5432 or Supabase)

### One-Command Setup & Launch

```bash
# 1. Clone and install workspace dependencies
npm install

# 2. Configure environment file from template
cp .env.example .env

# 3. Run automated setup (Prisma generate, migrations, seed, env sync)
npm run setup

# 4. Verify system diagnostics
npm run doctor

# 5. Launch all services concurrently (Frontend, Backend, n8n)
npm run dev:all
```

### Access Points

- **Frontend (Website + Portal + Dashboard)**: http://localhost:3000
- **Backend API**: http://localhost:3001/api/v1
- **Health Check**: http://localhost:3001/api/v1/health
- **Readiness Check**: http://localhost:3001/api/v1/health/ready
- **API Documentation (Swagger)**: http://localhost:3001/docs
- **n8n Automation Editor**: http://localhost:5678
- **Prisma Studio**: `npm run db:studio`

### Default Credentials (Development Only)

- **Admin Login**: `admin` / `admin123`
- **Lawyer Login**: `lawyer` / `lawyer123`
- **Receptionist Login**: `receptionist` / `receptionist123`
- **Client Portal Login**: Phone: `9876543210`, Dev OTP: `123456`

## 📁 Project Structure

```
law-practice-crm/
├── frontend/                 # Next.js 15 (App Router) + React 19
│   ├── src/
│   │   ├── app/             # App Router pages
│   │   │   ├── (public)/    # Public website routes
│   │   │   ├── (dashboard)/ # Protected dashboard routes
│   │   │   └── (auth)/      # Auth routes
│   │   ├── components/      # Shared components
│   │   ├── lib/             # Utilities, hooks, configs
│   │   └── types/           # TypeScript types
│   └── ...
├── backend/                  # NestJS + Prisma + PostgreSQL
│   ├── src/
│   │   ├── common/          # Shared utilities (guards, pipes, etc.)
│   │   ├── config/          # Configuration modules
│   │   ├── modules/         # Feature modules
│   │   └── prisma/          # Prisma service & extensions
│   └── prisma/
│       └── schema.prisma    # Database schema
├── shared/                   # Shared TypeScript types & utilities
├── docker/                   # Docker configuration
├── docs/                     # Documentation
└── scripts/                  # Utility scripts
```

## 🛠️ Tech Stack

### Frontend
- **Framework**: Next.js 15 (App Router)
- **Language**: TypeScript 5+
- **UI**: React 19, Tailwind CSS v4, shadcn/ui (New York style)
- **Forms**: React Hook Form + Zod
- **State**: TanStack Query (React Query)
- **Auth**: Modular auth client (Firebase-ready)

### Backend
- **Framework**: NestJS 11
- **Language**: TypeScript 5+
- **Database**: PostgreSQL 16
- **ORM**: Prisma 5+
- **Auth**: JWT + Passport (Static → Firebase ready)
- **Validation**: class-validator + class-transformer
- **API Docs**: Swagger/OpenAPI

### Infrastructure
- **Containerization**: Docker + Docker Compose
- **Database**: PostgreSQL 16 (Alpine)
- **Reverse Proxy**: Nginx (production)
- **Monitoring**: Uptime Kuma, Portainer

## 📦 Available Scripts

### Root Level
```bash
npm run dev              # Start frontend dev server
npm run dev:backend      # Start backend dev server
npm run dev:frontend     # Start frontend dev server
npm run build            # Build all workspaces
npm run lint             # Lint all workspaces
npm run typecheck        # Type check all workspaces
npm run test             # Run all tests
```

### Database
```bash
npm run db:generate      # Generate Prisma client
npm run db:push          # Push schema changes (dev)
npm run db:migrate       # Run migrations (prod)
npm run db:migrate:dev   # Create & run migration (dev)
npm run db:studio        # Open Prisma Studio
npm run db:seed          # Seed database
npm run db:reset         # Reset database (dev only)
```

### Backups
```bash
npm run db:backup        # Full dump, tables and data (needs pg_dump). Holds client records: keep it private.
npm run db:restore       # Check that the latest backup file contains data
```

### Docker
```bash
npm run docker:up        # Start all services
npm run docker:down      # Stop all services
npm run docker:logs      # View logs
npm run docker:build     # Build images
```

## 🔐 Authentication

### Staff
- The first admin signs in with `ADMIN_USERNAME` / `ADMIN_PASSWORD` from the environment; other accounts are created on the Staff page
- In production the API refuses to start while `ADMIN_PASSWORD`, `JWT_SECRET` or `JWT_REFRESH_SECRET` is missing or still an example value
- JWT-based sessions (15 minutes) with refresh token rotation (7 days)
- HttpOnly cookies for token storage
- Role-based access: `RECEPTIONIST`, `LAWYER`, `CLIENT`

### Future (Firebase)
- Modular auth strategy pattern implemented
- Firebase Auth strategy scaffolded
- Seamless migration path

## 🗄️ Database Schema

Key models:
- **User** - Internal users (receptionist, lawyer)
- **Client** - External clients
- **Appointment** - Core consultation entity with 10 statuses
- **AppointmentHistory** - Immutable audit trail
- **Document** - File uploads (PDF, DOCX, JPG, PNG ≤10MB)
- **BlogPost** - CMS with SEO, categories, tags
- **FAQ** - Categorized, ordered, toggleable
- **Payment** - Offline payments (Cash, GPay, Bank Transfer)
- **Notification** - In-app notifications
- **AuditLog** - Immutable system audit trail
- **Setting** - Key-value system configuration
- **AvailabilitySlot** - Lawyer calendar availability

## 🎯 Features (V1)

### Public Website
- Modern landing page (Stripe/Vercel/Linear aesthetic)
- Consultation booking with file upload
- AI Chatbot for FAQs & booking guidance
- Blog with SEO, categories, tags
- Dark/Light mode

### CRM extras
- Enquiries: website messages, calls and walk-ins, with status, follow-up day, history and one step to a client record
- Staff tasks and attendance (times only), off until the lawyer or admin adds them

### Receptionist Dashboard
- Appointment management (CRUD + status workflow)
- Client management with timeline
- Blog CMS (TipTap editor)
- FAQ management
- Payment recording
- Calendar (Month/Week/Agenda)
- Analytics & Reports
- Audit logs
- Settings

### Lawyer Workspace
- Appointment confirm/reject/reschedule
- Availability management
- Blog publishing
- Consultation notes

### Client Portal
- View appointments
- Request reschedule/cancel
- Upload documents
- View history

## 🔧 Development

### Code Quality
```bash
# Pre-commit hooks (husky + lint-staged)
npm run lint        # ESLint
npm run typecheck   # TypeScript strict mode
npm run test        # Jest (backend)
```

### Conventional Commits
```bash
# Commit message format
<type>(<scope>): <subject>

# Examples
feat(appointments): add conflict detection
fix(auth): resolve refresh token rotation
docs(api): update swagger annotations
```

### Database Migrations
```bash
# Create migration
npm run db:migrate:dev -- --name add_appointment_notes

# Apply in production
npm run db:migrate
```

## 🐳 Docker Deployment

```bash
cp backend/.env.example backend/.env   # then set real secrets
docker compose up -d --build
```

The API container runs migrations on start. It does **not** load demo data in production; set `SEED_DEMO_DATA=true` only on a throwaway install, because the seed creates accounts with published passwords and replaces every blog post and FAQ.

Servers started with an earlier image already ran that seed. Change the `admin`, `lawyer` and `receptionist` passwords on them.

### Environment Variables
Copy `.env.example` to `.env` in each workspace:
- `backend/.env` - Database, JWT, App config
- `frontend/.env.local` - API URL, Feature flags

## 📚 Documentation

- [Local development](./LOCAL_DEVELOPMENT.md)
- [Supabase and Netlify: setup](./docs/SUPABASE_SETUP.md)
- [Architecture](./docs/architecture.md)
- [Secrets and environment variables](./docs/SECRETS.md)
- [Facts the lawyer must confirm before launch](./PUBLIC_FACT_VERIFICATION.md)
- [Product and design notes](./lawyer-crm-docs/README.md)

## 🔒 Security

- Helmet.js for HTTP headers
- CORS configured for specific origins
- Rate limiting per visitor address
- Input validation on all endpoints
- Soft deletes (audit trail)
- Secure file uploads (type/size validation)

## 🧪 Testing

- **Unit and integration:** `npm test` (Jest, backend)
- **Browser:** `npm run test:e2e` (Playwright). Needs a migrated, seeded database and the API on port 3001; raise `THROTTLE_LIMIT` for it.

Every pull request runs both against a fresh PostgreSQL database, runs the API against a real local Supabase (`scripts/check-supabase.mjs`), and builds and starts the Docker images. A push to `main` also publishes the images to GitHub's container registry, and Netlify deploys the website from it (project `abcoflaw`). The API runs in that same project as a Netlify function. Until Supabase is connected to it (see the setup guide), booking, the contact form and every sign-in fail on the deployed site.

## 📄 License

Private - All Rights Reserved

---

**Built with discipline for Version 1, architected for Version 10.**