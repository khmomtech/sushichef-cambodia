import { publish } from './realtime';
import { sendOrderPush } from './push';

/**
 * Customer-facing wording for a push notification.
 *
 * These two helpers used to live inside routes/orders.ts. The admin panel now
 * changes order status too, and its updates have to reach an open app (SSE) and
 * a closed one (FCM) exactly the same way a staff button press does — otherwise
 * the panel would silently move an order the customer never hears about.
 */

export function pushBody(status: string, mode: string) {
  switch (status) {
    case 'CONFIRMED':
      return 'The store has your order.';
    case 'PREPARING':
      return 'Our chefs are rolling it now.';
    case 'READY':
      return mode === 'DELIVERY' ? 'Packed and waiting for the rider.' : 'Ready for pickup — show your code.';
    case 'DELIVERING':
      return 'Your rider is on the way.';
    case 'COMPLETED':
      return mode === 'DELIVERY' ? 'Delivered. Enjoy!' : 'Collected. Enjoy!';
    case 'CANCELLED':
      return 'Your order was cancelled.';
    default:
      return 'Your order was updated.';
  }
}

/** One place that fans a change out to both transports: SSE for an app that is
 *  open, FCM for one that Android has shut down. */
export function notifyOrder(
  userId: string,
  order: { id: string; code: string; status: string; mode: string },
  type: 'order.updated' | 'order.cancelled' = 'order.updated',
) {
  publish(userId, { type, order });
  // Best-effort: push failures must never reject this fire-and-forget call
  // (an unhandled rejection exits the process on modern Node).
  void sendOrderPush({
    userId,
    orderId: order.id,
    code: order.code,
    status: order.status,
    title: order.code,
    body: pushBody(order.status, order.mode),
  }).catch((error: unknown) => {
    console.warn('[push] send failed', error instanceof Error ? error.message : error);
  });
}
