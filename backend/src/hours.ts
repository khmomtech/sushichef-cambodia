/**
 * Branch opening hours.
 *
 * Times live on the Store row as minutes since local midnight. They are
 * deliberately NOT parsed out of `Store.hours`: that field is human-facing copy
 * ('11:00–22:00 · last order 21:30') and the moment someone rewrites it for
 * marketing, a parser silently starts rejecting real orders.
 */

export const STORE_TIME_ZONE = 'Asia/Phnom_Penh';
export const MINUTES_PER_DAY = 24 * 60;

export type StoreHours = {
  openMinutes: number;
  closeMinutes: number;
  lastOrderMinutes: number;
};

export type StoreStatus = {
  /** Inside trading hours. */
  open: boolean;
  /** Inside trading hours AND before the last-order cut-off. */
  acceptingOrders: boolean;
  /** Why an order would be refused right now. */
  reason: 'open' | 'closed' | 'last_order_passed';
  opensAt: string;
  closesAt: string;
  lastOrderAt: string;
  /** Minutes since local midnight at evaluation time — useful in diagnostics. */
  minutesNow: number;
};

const formatters = new Map<string, Intl.DateTimeFormat>();

function clockFor(timeZone: string) {
  let formatter = formatters.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-GB', {
      timeZone,
      hourCycle: 'h23',
      hour: '2-digit',
      minute: '2-digit',
    });
    formatters.set(timeZone, formatter);
  }
  return formatter;
}

/** Minutes since midnight in the store's local time zone (Cambodia is UTC+7). */
export function minutesSinceMidnight(now: Date, timeZone: string = STORE_TIME_ZONE) {
  const parts = clockFor(timeZone).formatToParts(now);
  const hour = Number(parts.find((p) => p.type === 'hour')?.value ?? '0');
  const minute = Number(parts.find((p) => p.type === 'minute')?.value ?? '0');
  // Some ICU builds render midnight as 24 even with hourCycle 'h23'.
  return (hour % 24) * 60 + minute;
}

/** 1290 -> '21:30'. Wraps out-of-range values instead of throwing. */
export function formatMinutes(minutes: number) {
  const normalized = ((Math.round(minutes) % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
  const hours = Math.floor(normalized / 60);
  const mins = normalized % 60;
  return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
}

export function storeStatus(hours: StoreHours, now: Date = new Date()): StoreStatus {
  const minutesNow = minutesSinceMidnight(now);
  const sameDay = hours.closeMinutes > hours.openMinutes;

  // Overnight branches (close < open, e.g. 18:00–02:00) are supported for
  // trading hours. `lastOrder` is only honoured for same-day ranges: for an
  // overnight range the close time already bounds the order window, and
  // guessing a cut-off that lands after midnight would be worse than leaving
  // it to close.
  const open = sameDay
    ? minutesNow >= hours.openMinutes && minutesNow < hours.closeMinutes
    : minutesNow >= hours.openMinutes || minutesNow < hours.closeMinutes;
  const lastOrderPassed = sameDay ? minutesNow >= hours.lastOrderMinutes : false;
  const acceptingOrders = open && !lastOrderPassed;

  return {
    open,
    acceptingOrders,
    reason: acceptingOrders ? 'open' : open ? 'last_order_passed' : 'closed',
    opensAt: formatMinutes(hours.openMinutes),
    closesAt: formatMinutes(hours.closeMinutes),
    lastOrderAt: formatMinutes(hours.lastOrderMinutes),
    minutesNow,
  };
}

/**
 * Escape hatch for demos and for running the smoke suite outside business
 * hours. Server-side only, and never honoured when NODE_ENV is production.
 */
export function hoursEnforced() {
  return !(process.env.ORDERS_IGNORE_HOURS === '1' && process.env.NODE_ENV !== 'production');
}
