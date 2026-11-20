/**
 * Money rules.
 *
 * Source of truth for the tax/fee math is `frontend/src/lib/cartTotals.ts`:
 *   deliveryFee = $2.00, tax = 8% of subtotal, total = subtotal + fee + tax
 *
 * One deliberate deviation: the web app adds the $2.00 delivery fee
 * unconditionally because it only models a delivery checkout. Pickup orders
 * here are charged no fee. Everything else matches cent for cent.
 */
export const DELIVERY_FEE_CENTS = 200;
export const TAX_RATE = 0.08;

export type OrderMode = 'PICKUP' | 'DELIVERY';

export function computeTotals(subtotalCents: number, mode: OrderMode) {
  const deliveryFeeCents = mode === 'DELIVERY' ? DELIVERY_FEE_CENTS : 0;
  // Round to the nearest cent, same as the browser's float math lands after toFixed(2).
  const taxCents = Math.round(subtotalCents * TAX_RATE);
  return {
    subtotalCents,
    deliveryFeeCents,
    taxCents,
    totalCents: subtotalCents + deliveryFeeCents + taxCents,
  };
}

/** 1 point per whole dollar spent, never rounds up. */
export function pointsFor(totalCents: number) {
  return Math.floor(totalCents / 100);
}

export function formatMoney(cents: number) {
  return `$${(cents / 100).toFixed(2)}`;
}
