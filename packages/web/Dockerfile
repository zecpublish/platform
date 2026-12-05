FROM node:22-bookworm-slim AS deps
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ ca-certificates && rm -rf /var/lib/apt/lists/*
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

FROM deps AS dev
COPY . .
CMD ["npm", "run", "dev"]

FROM dev AS builder
ENV NEXT_TELEMETRY_DISABLED=1 BOARD_LIVE_ORIGIN=http://board-indexer:3101
RUN npm run build

FROM node:22-bookworm-slim AS runtime
WORKDIR /app
RUN mkdir -p /app/db && chown node:node /app/db
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1

FROM runtime AS worker
COPY --from=deps /app/node_modules ./node_modules
COPY package.json tsconfig.json ./
COPY data ./data
COPY public/board-policy.json ./public/board-policy.json
COPY lib/board.ts lib/board-events.ts ./lib/
COPY scripts/sync-wallet.ts scripts/provision-board.ts ./scripts/
USER node
CMD ["node", "--import", "tsx", "scripts/sync-wallet.ts"]

FROM runtime AS web
COPY --from=builder --chown=node:node /app/.next/standalone ./
COPY --from=builder --chown=node:node /app/.next/static ./.next/static
COPY --from=builder --chown=node:node /app/public ./public
ENV HOSTNAME=0.0.0.0 PORT=3000
USER node
EXPOSE 3000
CMD ["node", "server.js"]
