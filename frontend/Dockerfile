FROM node:22-alpine AS builder

WORKDIR /app

# npm ci needs every workspace manifest listed in the lockfile
COPY package.json package-lock.json ./
COPY backend/package.json ./backend/
COPY frontend/package.json ./frontend/
COPY shared/package.json ./shared/
RUN npm ci

COPY frontend ./frontend
COPY shared ./shared

# Next.js bakes rewrite targets in at build time, so the API address must be known here.
# "backend" is the service name in compose.yml.
ARG BACKEND_URL=http://backend:3001
ENV BACKEND_URL=$BACKEND_URL
ENV NEXT_TELEMETRY_DISABLED=1
ENV DOCKER_BUILD=true
RUN npm run build:frontend

FROM node:22-alpine AS runner

WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1

RUN addgroup --system --gid 1001 nodejs
RUN adduser --system --uid 1001 nextjs

# Copy standalone output
COPY --from=builder /app/frontend/public ./frontend/public
COPY --from=builder --chown=nextjs:nodejs /app/frontend/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/frontend/.next/static ./frontend/.next/static

USER nextjs

EXPOSE 3000

ENV PORT=3000
# Without this the server listens only on the container's own hostname and health checks fail
ENV HOSTNAME=0.0.0.0

CMD ["node", "frontend/server.js"]
