import { db } from './db';

/**
 * Order numbers.
 *
 * `BKK1-251206-007` — the branch that took the order, the Phnom Penh business
 * day, and the position of the order within that branch's day. It started as
 * `SC-` plus six random characters, which told the kitchen nothing; then
 * `SC-YYMMDD-NNN`, which told it the day but forced every branch to share one
 * running number, so BKK1's seventh order said nothing about BKK1.
 *
 * Prefixing the branch also makes a code self-routing: a phone order read out
 * as `TLK-…` belongs to Toul Kok before anyone asks.
 *
 * The number comes from one statement, so it is atomic: a single
 * `INSERT … ON DUPLICATE KEY UPDATE` takes the row lock, increments, and puts
 * the value it assigned into `LAST_INSERT_ID()`. The first attempt used
 * `INSERT IGNORE` followed by `SELECT … FOR UPDATE`, which deadlocked (MySQL
 * 1213) the moment ten checkouts arrived together — insert-ignore takes gap
 * locks that its neighbours' locks then wait on.
 */

/** Fallback prefix for a branch nobody has given a code yet. */
export const CODE_PREFIX = 'SC';

/**
 * The shapes a branch code may take, enforced again in the admin route. Both
 * cases pass: someone typing `bkk1` means BKK1, and it is upper-cased on the way
 * in rather than rejected — the printed code is always upper case.
 */
export const BRANCH_CODE = /^[A-Za-z0-9]{2,6}$/;

const TIME_ZONE = 'Asia/Phnom_Penh';

/** `YYMMDD` for the business day a Phnom Penh customer is ordering in. */
export function dayKey(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: TIME_ZONE,
    year: '2-digit',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const value = (type: string) => parts.find((part) => part.type === type)?.value ?? '';
  return `${value('year')}${value('month')}${value('day')}`;
}

/**
 * The printed code. Three digits covers 999 orders a day at one branch; past
 * that the number simply grows rather than wrapping, because a wrapped number
 * would collide with one already printed.
 */
export function formatOrderCode(branch: string, day: string, running: number): string {
  return `${branch}-${day}-${String(running).padStart(3, '0')}`;
}

/** A branch's prefix for printing, or `SC` when nobody has named it yet. */
export function branchPrefix(code: string | null | undefined): string {
  const value = (code ?? '').trim().toUpperCase();
  return BRANCH_CODE.test(value) ? value : CODE_PREFIX;
}

/** Retries the one error MySQL guarantees is safe to retry. */
async function withDeadlockRetry<T>(run: () => Promise<T>, attempts = 4): Promise<T> {
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await run();
    } catch (error) {
      const retryable =
        attempt < attempts - 1 && /\b(1213|1205)\b|deadlock|lock wait timeout/i.test(String(error));
      if (!retryable) throw error;
      await new Promise((resolve) => setTimeout(resolve, 10 * (attempt + 1)));
    }
  }
}

/**
 * Takes the next number for `branch` on `now`'s business day.
 *
 * Each branch counts separately, so the first order BKK1 takes is
 * `BKK1-251206-001` even if Toul Kok has already taken forty.
 */
export async function allocateOrderCode(
  branch: string | null | undefined,
  now: Date = new Date(),
): Promise<string> {
  const prefix = branchPrefix(branch);
  const day = dayKey(now);
  const running = await withDeadlockRetry(() =>
    db.$transaction(async (tx) => {
      // One statement: insert the branch's day at 1, or increment it, and hand
      // the value back through LAST_INSERT_ID() — connection-scoped, so no
      // other transaction can read this caller's number.
      await tx.$executeRaw`
        INSERT INTO \`OrderCodeSequence\` (\`branch\`, \`day\`, \`last\`)
        VALUES (${prefix}, ${day}, LAST_INSERT_ID(1))
        ON DUPLICATE KEY UPDATE \`last\` = LAST_INSERT_ID(\`last\` + 1)
      `;
      const rows = await tx.$queryRaw<{ value: bigint | number }[]>`SELECT LAST_INSERT_ID() AS value`;
      const value = Number(rows[0]?.value ?? 0);
      if (!Number.isFinite(value) || value < 1) throw new Error('order counter did not return a number');
      return value;
    }),
  );
  return formatOrderCode(prefix, day, running);
}
