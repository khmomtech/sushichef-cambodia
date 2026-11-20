/**
 * Order state machine, in one place so the HTTP routes and the Telegram bot
 * cannot drift apart. Previously these arrays lived inside routes/orders.ts.
 */

export const PICKUP_FLOW = ['CONFIRMED', 'PREPARING', 'READY', 'COMPLETED'] as const;
export const DELIVERY_FLOW = ['CONFIRMED', 'PREPARING', 'READY', 'DELIVERING', 'COMPLETED'] as const;

/** Cancelling is only possible before the kitchen starts. */
export const CANCELLABLE = ['CONFIRMED'];

export function flowFor(mode: string) {
  return mode === 'DELIVERY' ? DELIVERY_FLOW : PICKUP_FLOW;
}

/** Next status after `status`, or null when the order is already finished. */
export function nextStatus(mode: string, status: string): string | null {
  const flow = flowFor(mode) as readonly string[];
  const index = flow.indexOf(status);
  if (index === -1 || index === flow.length - 1) return null;
  return flow[index + 1];
}

/** Customer-facing wording, shared by push notifications and the bot. */
export function statusLabel(status: string, mode = 'PICKUP') {
  switch (status) {
    case 'CONFIRMED':
      return 'Order confirmed';
    case 'PREPARING':
      return 'In the kitchen';
    case 'READY':
      return mode === 'DELIVERY' ? 'Packed' : 'Ready for pickup';
    case 'DELIVERING':
      return 'On the way';
    case 'COMPLETED':
      return mode === 'DELIVERY' ? 'Delivered' : 'Collected';
    case 'CANCELLED':
      return 'Cancelled';
    default:
      return status;
  }
}
