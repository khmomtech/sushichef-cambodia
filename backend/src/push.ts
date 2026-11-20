/**
 * Push delivery over Firebase Cloud Messaging.
 *
 * This is the half SSE cannot cover: once Android kills the app process there is
 * no socket to write to, so a status change has to arrive through the OS.
 *
 * Requires a service-account key (Firebase console → Project settings → Service
 * accounts → Generate new private key), pointed at by
 * FIREBASE_SERVICE_ACCOUNT_PATH. Without it every send is skipped and logged —
 * the API keeps working, notifications just do not leave the server.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { initializeApp, cert, type App } from 'firebase-admin/app';
import { getMessaging } from 'firebase-admin/messaging';
import { db } from './db';

let app: App | null = null;
let initError: string | null = null;

function configuredPath() {
  return process.env.FIREBASE_SERVICE_ACCOUNT_PATH ?? path.join(process.cwd(), 'firebase-service-account.json');
}

function client() {
  if (app) return app;
  if (initError) return null;
  try {
    const raw = readFileSync(configuredPath(), 'utf8');
    const credentials = JSON.parse(raw);
    app = initializeApp({ credential: cert(credentials) });
    return app;
  } catch (error) {
    initError = error instanceof Error ? error.message : String(error);
    console.warn(`[push] disabled: ${initError}`);
    return null;
  }
}

export function pushStatus() {
  return { enabled: client() !== null, serviceAccountPath: configuredPath(), error: initError };
}

type OrderPush = {
  userId: string;
  orderId: string;
  code: string;
  status: string;
  title: string;
  body: string;
};

/** Best effort: a push failure must never fail the order request. */
export async function sendOrderPush(push: OrderPush) {
  if (!client()) return { sent: 0, reason: 'not_configured' as const };

  const devices = await db.deviceToken.findMany({ where: { userId: push.userId } });
  if (devices.length === 0) return { sent: 0, reason: 'no_devices' as const };

  try {
    const response = await getMessaging().sendEachForMulticast({
      tokens: devices.map((d) => d.token),
      notification: { title: push.title, body: push.body },
      data: {
        orderId: push.orderId,
        code: push.code,
        status: push.status,
      },
      android: {
        priority: 'high',
        notification: {
          // Reuse the channel the app already creates, so the customer sees one
          // "Order updates" group rather than two.
          channelId: 'order_status',
          icon: 'ic_notification',
        },
      },
    });

    // Tokens go stale when an app is uninstalled or the data is cleared.
    const dead: string[] = [];
    response.responses.forEach((result, index) => {
      const code = result.error?.code;
      if (code === 'messaging/registration-token-not-registered' || code === 'messaging/invalid-argument') {
        dead.push(devices[index].token);
      }
    });
    if (dead.length > 0) {
      await db.deviceToken.deleteMany({ where: { token: { in: dead } } });
    }

    return { sent: response.successCount, failed: response.failureCount, pruned: dead.length };
  } catch (error) {
    console.warn('[push] send failed:', error instanceof Error ? error.message : error);
    return { sent: 0, reason: 'send_failed' as const };
  }
}
