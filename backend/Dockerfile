# API image.
#
# `tsx` runs the TypeScript directly — the same entry point as `npm start` in the
# repo — so there is no separate compile step that could drift from the source.
# Prisma needs its client generated at install time, so that happens in the
# first stage and the generated client is copied across.

FROM node:22-bookworm-slim AS deps
WORKDIR /app
COPY package.json package-lock.json* ./
# firebase-admin/ffmpeg-static are native-ish; a plain install is enough.
RUN npm ci --omit=dev 2>/dev/null || npm install --omit=dev
COPY prisma ./prisma
RUN npx prisma generate

FROM node:22-bookworm-slim
ENV NODE_ENV=production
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
