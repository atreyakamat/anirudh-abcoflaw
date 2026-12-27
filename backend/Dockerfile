FROM node:22-alpine AS builder

WORKDIR /app

# Prisma picks its query engine from the OpenSSL version it finds
RUN apk add --no-cache openssl

# npm ci needs every workspace manifest listed in the lockfile
COPY package.json package-lock.json ./
COPY backend/package.json ./backend/
COPY frontend/package.json ./frontend/
COPY shared/package.json ./shared/
RUN npm ci

COPY backend ./backend
COPY shared ./shared

# The TypeScript build imports types that only exist once the Prisma client has been generated
RUN npm run db:generate
RUN npm run build:backend

FROM node:22-alpine AS runner

WORKDIR /app

RUN apk add --no-cache openssl

# Dev dependencies stay in: `prisma migrate deploy` and `tsx prisma/seed.ts` run at startup
COPY --from=builder /app/package.json ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/shared ./shared
COPY --from=builder /app/backend/package.json ./backend/
COPY --from=builder /app/backend/node_modules ./backend/node_modules
COPY --from=builder /app/backend/prisma ./backend/prisma
COPY --from=builder /app/backend/dist ./backend/dist

WORKDIR /app/backend

EXPOSE 3001

# The seed skips itself in production unless SEED_DEMO_DATA=true
CMD ["sh", "-c", "npx prisma migrate deploy && npx tsx prisma/seed.ts && exec node dist/main.js"]
