import Fastify from 'fastify';
import cors from '@fastify/cors';
import jwt from '@fastify/jwt';
import fastifyStatic from '@fastify/static';
import path from 'node:path';
import authRoutes from './routes/auth';
import menuRoutes from './routes/menu';
import orderRoutes from './routes/orders';
import loyaltyRoutes from './routes/loyalty';
import adminRoutes from './routes/admin';
import artRoutes from './routes/art';
import slidesRoutes from './routes/slides';
import uploadRoutes from './routes/uploads';
import { hoursEnforced } from './hours';
import { adminEnabled } from './adminAuth';
import { advanceEnabled, walletTopUpEnabled } from './demo';
import { authStatus } from './auth/status';
import { pushStatus } from './push';
import { startTelegramPolling, telegramStatus } from './telegram';
import { subscriberCount } from './realtime';
import { supportChats } from './support';
import { aiEnabled } from './ai';
import { sttEnabled } from './stt';

const PORT = Number(process.env.PORT ?? 4000);
// IPv4 wildcard by default, which is what the phone and the Caddy container need.
// Note this leaves ::1 (IPv6 loopback) closed: `http://[::1]:4000` is refused, while
// `localhost` and `127.0.0.1` both work because clients fall back to IPv4. Set
// HOST=:: only if you specifically need the IPv6 loopback as well.
const HOST = process.env.HOST ?? '0.0.0.0';

/**
 * Fail safe, not fail open. An unset NODE_ENV used to mean "development", so a
 * deploy that ran `tsx src/server.ts` (or `npm start`, which set nothing) got the
 * dev JWT secret and a reflect-any-origin CORS policy. It now defaults to
 * production; `npm run dev` sets NODE_ENV=development explicitly.
 */
const NODE_ENV = process.env.NODE_ENV ?? 'production';
const isProduction = NODE_ENV === 'production';

const app = Fastify({
  logger: {
    level: process.env.LOG_LEVEL ?? 'info',
  },
});

/**
 * Fastify's default handler serialises `error.message`, and a thrown Prisma
 * error carries table names and query fragments. Log the detail server-side and
 * answer with a stable code when running for real.
 */
app.setErrorHandler((error, request, reply) => {
  const status = (error as { statusCode?: number }).statusCode ?? 500;
  const message = error instanceof Error ? error.message : 'request_failed';
  if (status >= 500) {
    request.log.error(error);
    return reply.code(500).send({ error: isProduction ? 'internal_error' : message });
  }
  const code = (error as { code?: string }).code;
  return reply.code(status).send({ error: code ?? message });
});

// A default secret in production means anyone can forge a 30-day token for any
// user, so the server refuses to start rather than quietly being insecure.
const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET && isProduction) {
  throw new Error('JWT_SECRET is required when NODE_ENV=production');
}

const corsOrigins = (process.env.CORS_ORIGINS ?? '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

await app.register(cors, {
  // Comma-separated allowlist. Unset in development reflects any origin (Vite
  // picks a random port); unset in production allows no cross-origin browser
  // access at all. The Android app does not use CORS.
  origin: corsOrigins.length > 0 ? corsOrigins : !isProduction,
});

// Menu photography downloaded by scripts/fetch-menu-images.sh.
await app.register(fastifyStatic, {
  root: path.join(process.cwd(), 'public'),
  prefix: '/',
});

await app.register(jwt, {
  secret: JWT_SECRET ?? 'sushichef-dev-secret-not-for-production',
});

/**
 * Shared Bearer-token guard. Applied as a route preHandler:
 *   app.get('/x', { preHandler: app.authed }, handler)
 */
app.decorate('authed', async (request: any, reply: any) => {
  try {
    await request.jwtVerify();
  } catch {
    return reply.code(401).send({ error: 'unauthorized' });
  }
});

await app.register(authRoutes, { prefix: '/api' });
await app.register(menuRoutes, { prefix: '/api' });
await app.register(orderRoutes, { prefix: '/api' });
await app.register(loyaltyRoutes, { prefix: '/api' });
// Seasonal decorations: a public read (active art for one page) plus the
// token-guarded CRUD the admin panel writes through.
await app.register(artRoutes, { prefix: '/api' });
await app.register(slidesRoutes, { prefix: '/api' });
await app.register(uploadRoutes, { prefix: '/api' });
// Write surface for the admin panel. Its routes answer 503 until ADMIN_TOKEN is
// set, so registering it unconditionally cannot leave an anonymous admin API.
await app.register(adminRoutes, { prefix: '/api' });

app.get('/health', async () => ({
  ok: true,
  service: 'sushichef-api',
  // false means ORDERS_IGNORE_HOURS=1 is set: orders are accepted 24h. Surfaced
  // here so a demo run can never be mistaken for real opening-hours behaviour.
  hoursEnforced: hoursEnforced(),
  // True when a Firebase service account loaded, so push can leave the server.
  pushEnabled: pushStatus().enabled,
  // True when a bot token is set; staffChats is 0 until TELEGRAM_CHAT_IDS is set,
  // and with no staff chats the bot refuses to move any order.
  telegram: telegramStatus(),
  // Open live order streams, one per connected app. A customer whose phone is
  // "not updating" is either here (the server is holding a stream, so the event
  // went out) or not (the socket never landed, so nothing can be pushed).
  streams: subscriberCount(),
  // Customer auto-replies: `chats` is 0 until TELEGRAM_SUPPORT_CHAT_IDS is set,
  // `ai` is false when no AI_CHAT_URL/AI_API_KEY pair is configured, which means
  // only the written answers are available, and `voice` is false until an
  // AI_STT_URL/AI_STT_KEY pair is set, which means voice notes get the
  // "please type it" notice instead of an answer.
  support: { chats: supportChats().length, ai: aiEnabled(), voice: sttEnabled() },
  // Demo escape hatches. All must read false in a production deployment; a true
  // here means the server is accepting orders outside hours, letting a customer
  // advance their own order, or handing out wallet balance with no payment.
  demoAdvance: advanceEnabled(),
  wallet: { topUp: walletTopUpEnabled() },
  // True when ADMIN_TOKEN is set. False means every /api/admin route answers 503.
  admin: { enabled: adminEnabled() },
  // Which sign-in methods this deployment can actually complete. The app renders
  // only these buttons, so a missing credential is a hidden button rather than a
  // dead one.
  auth: authStatus(),
}));

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, async () => {
    app.log.info({ signal }, 'shutting down');
    await app.close();
    process.exit(0);
  });
}

try {
  await app.listen({ port: PORT, host: HOST });
  // Long-polls Telegram for staff button presses; no public webhook needed.
  startTelegramPolling();
} catch (error) {
  app.log.error(error);
  process.exit(1);
}
