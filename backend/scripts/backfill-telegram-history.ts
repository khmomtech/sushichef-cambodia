/**
 * Reconstructs the one order whose kitchen moves were never recorded.
 *
 * Until commit `44a7108`, a button pressed in a branch group changed the order's
 * status and wrote **no** `OrderEvent`, so the panel's History was empty. Orders
 * moved that way are the only ones this script is for.
 *
 * It deliberately does **not** sweep the table. 55 older rows have a status past
 * CONFIRMED with no history either — they are dev and smoke data from before
 * history existed at all, and inventing a time and a presser for them would put
 * fiction in an audit trail. This writes only what can be proved for one order:
 *
 *  - the statuses it passed through: CONFIRMED → its current status (one row,
 *    because only the final write has a timestamp worth trusting)
 *  - who pressed: the Telegram account that moved it, when known
 *  - when: `updatedAt`, the moment of that final status write
 *  - and it says so — the actor name carries "(reconstructed)" so nobody reads
 *    it as a first-hand record
 *
 *   cd backend && npx tsx scripts/backfill-telegram-history.ts --code=BKK1-261206-027 --telegram=246575332 --as=@sotheakhet
 *   cd backend && npx tsx scripts/backfill-telegram-history.ts --code=BKK1-261206-027 --telegram=246575332 --as=@sotheakhet --apply
 *
 * Without `--apply` it prints what it would write and changes nothing.
 */
import { db } from '../src/db';

const args = process.argv.slice(2);
const apply = args.includes('--apply');
const codeArg = args.find((arg) => arg.startsWith('--code='));
const code = codeArg?.slice('--code='.length).trim();
/**
 * The Telegram account that pressed the buttons. Verified from the order's own
 * card: every press arrives as a `callback_query` from this user. `--as` is what
 * the panel will show; without it the id is all there is.
 */
const telegramFrom = args.find((arg) => arg.startsWith('--telegram='))?.slice('--telegram='.length);
const telegramAs = args.find((arg) => arg.startsWith('--as='))?.slice('--as='.length);

async function main() {
  if (!code) {
    console.log('Usage: npx tsx scripts/backfill-telegram-history.ts --code=<ORDER> [--telegram=<user>] [--apply]');
    process.exitCode = 1;
    return;
  }

  const order = await db.order.findUnique({
    where: { code },
    include: { store: true, events: { orderBy: { createdAt: 'asc' } } },
  });
  if (!order) {
    console.log(`No order with code ${code}.`);
    process.exitCode = 1;
    return;
  }

  console.log(`${order.code} · ${order.status} · ${order.store.name} · updated ${order.updatedAt.toISOString()}`);

  if (order.events.length > 0) {
    console.log(`Already has ${order.events.length} history row(s) — nothing to reconstruct.`);
    return;
  }
  if (order.status === 'CONFIRMED') {
    console.log('Still CONFIRMED: nobody has moved it, so there is no history to reconstruct.');
    return;
  }

  const row = {
    orderId: order.id,
    actorId: telegramFrom ? `tg:${telegramFrom}` : 'telegram',
    // Reads as one label in the panel: "@sotheakhet · reconstructed (telegram)".
    actorName: `${telegramAs ?? (telegramFrom ? `tg:${telegramFrom}` : 'Telegram')} · reconstructed`,
    actorRole: 'TELEGRAM',
    fromStatus: 'CONFIRMED',
    toStatus: order.status,
    createdAt: order.updatedAt,
  };

  console.log('Would write:');
  console.log(`  ${row.fromStatus} → ${row.toStatus} · ${row.actorName} · ${row.createdAt.toISOString()}`);

  if (!apply) {
    console.log('\nDry run. Re-run with --apply to write it.');
    return;
  }

  await db.orderEvent.create({ data: row });
  const after = await db.orderEvent.findMany({ where: { orderId: order.id } });
  console.log(`\nWrote ${after.length} row. The panel's History now shows the reconstructed move.`);
}

main()
  .catch((error) => {
    console.error('Backfill failed:', error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => void db.$disconnect());
