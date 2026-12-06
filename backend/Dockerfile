# API image.
#
# `tsx` runs the TypeScript directly — the same entry point as `npm start` in the
# repo — so there is no separate compile step that could drift from the source.
# Prisma needs its client generated at install time, so that happens in the
# first stage and the generated client is copied across.

FROM node:22-bookworm-slim AS deps
WORKDIR /app
# Installed here too, so `prisma generate` probes the same openssl the runtime
# stage has. Without it the client is generated for the 1.1.x engine.
RUN apt-get update \
 && apt-get install -y --no-install-recommends openssl \
 && rm -rf /var/lib/apt/lists/*
COPY package.json package-lock.json* ./
# firebase-admin/ffmpeg-static are native-ish; a plain install is enough.
RUN npm ci --omit=dev 2>/dev/null || npm install --omit=dev
COPY prisma ./prisma
RUN npx prisma generate

FROM node:22-bookworm-slim
ENV NODE_ENV=production
# Prisma's engine probe needs the openssl binary, not just libssl. Without it
# every query logs "failed to detect the libssl/openssl version" and the client
# falls back to the 1.1.x engine, which is a latent break on the next upgrade.
RUN apt-get update \
 && apt-get install -y --no-install-recommends openssl \
 && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY package.json ./
COPY prisma ./prisma
COPY src ./src
COPY public ./public
# 4000 is the app's own default; the container is only reachable from the proxy.
EXPOSE 4000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s \
  CMD node -e "fetch('http://127.0.0.1:4000/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["npx", "tsx", "src/server.ts"]
