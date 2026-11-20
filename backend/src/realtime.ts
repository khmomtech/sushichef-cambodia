/**
 * Per-user order event fan-out for the SSE stream.
 *
 * In-process only: one API instance, subscribers held in memory. That is honest
 * for a single-server deployment; multiple instances would need Redis pub/sub or
 * a message broker, and a restart drops every open stream (clients reconnect).
 */

export type OrderEvent = {
  type: 'order.created' | 'order.updated' | 'order.cancelled';
  order: unknown;
};

type Listener = (event: OrderEvent) => void;

const subscribers = new Map<string, Set<Listener>>();

/** Registers a listener for one user. Returns the unsubscribe function. */
export function subscribe(userId: string, listener: Listener) {
  let listeners = subscribers.get(userId);
  if (!listeners) {
    listeners = new Set();
    subscribers.set(userId, listeners);
  }
  listeners.add(listener);

  return () => {
    const current = subscribers.get(userId);
    if (!current) return;
    current.delete(listener);
    if (current.size === 0) subscribers.delete(userId);
  };
}

export function publish(userId: string, event: OrderEvent) {
  const listeners = subscribers.get(userId);
  if (!listeners) return;
  for (const listener of listeners) {
    try {
      listener(event);
    } catch {
      // A broken socket must not stop the others from receiving the event.
    }
  }
}

/** Diagnostics for tests and /health. */
export function subscriberCount() {
  let total = 0;
  for (const listeners of subscribers.values()) total += listeners.size;
  return total;
}
