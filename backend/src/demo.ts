/**
 * Feature flags for things that exist only to demonstrate or test the flow.
 *
 * Same shape as `hoursEnforced()` in hours.ts: server-side only, and never
 * honoured when NODE_ENV is production. That pairing is the point — a demo
 * affordance that cannot be switched off in production is not a demo affordance,
 * it is a vulnerability with a friendly name.
 */

/**
 * `POST /api/orders/:id/advance` moves an order one step along the kitchen flow
 * without staff. It exists so the tracking UI and the smoke suite can be
 * exercised without a back-of-house app.
 *
 * It is off unless explicitly enabled, because its only real client was a demo
 * button that has since been removed: a customer who can advance their own order
 * can tell the restaurant — and the staff Telegram card — that food is ready when
 * it is not. Staff move orders from the Telegram buttons, which call advance()
 * in-process and never touch this route.
 */
export function advanceEnabled() {
  return process.env.DEMO_ADVANCE === '1' && process.env.NODE_ENV !== 'production';
}

/**
 * `POST /api/wallet/topup` credits the balance with no payment taken and no
 * ceiling on the number of calls — a customer could mint balance and pay for
 * orders with it. It exists so the wallet UI and the smoke suite have something
 * to move, and it is off unless explicitly enabled.
 *
 * The real replacement is a payment rail (ABA/Wing/card) that credits only on
 * a confirmed transaction; until that exists this flag must stay off in
 * production, and `/health` reports which it is.
 */
export function walletTopUpEnabled() {
  return process.env.WALLET_TOPUP_DEMO === '1' && process.env.NODE_ENV !== 'production';
}
