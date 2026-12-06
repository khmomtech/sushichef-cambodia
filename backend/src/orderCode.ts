import { db } from './db';

/**
 * Order numbers.
 *
 * `SC-251206-007` — brand, Phnom Penh business day, and the position of the
 * order within that day. The old format was `SC-` plus six random characters:
 * the kitchen could not tell one day's orders from another's, and two orders
 * placed minutes apart could not be read in sequence.
 *
 * The number comes from one statement, so it is atomic: a single
 * `INSERT … ON DUPLICATE KEY UPDATE` takes the row lock, increments, and puts
 * the value it assigned into `LAST_INSERT_ID()`. The first attempt used
 * `INSERT IGNORE` followed by `SELECT … FOR UPDATE`, which deadlocked (MySQL
 * 1213) the moment ten checkouts arrived together — insert-ignore takes gap
 * locks that its neighbours' locks then wait on.
 */

export const CODE_PREFIX = 'SC';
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
 * The printed code. Three digits covers 999 orders a day per branch network;
 * past that the number simply grows rather than wrapping, because a wrapped
 * number would collide with one already printed.
 */
export function formatOrderCode(day: string, running: number, prefix: string = CODE_PREFIX): string {
  return `${prefix}-${day}-${String(running).padStart(3, '0')}`;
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

/** Takes the next number for `now`'s business day. */
export async function allocateOrderCode(now: Date = new Date(), prefix: string = CODE_PREFIX): Promise<string> {
  const day = dayKey(now);
  const running = await withDeadlockRetry(() =>
    db.$transaction(async (tx) => {
      // One statement: insert the day at 1, or increment it, and hand the value
      // back through LAST_INSERT_ID() — connection-scoped, so no other
      // transaction can read this caller's number.
      await tx.$executeRaw`
        INSERT INTO \`OrderCodeSequence\` (\`day\`, \`last\`) VALUES (${day}, LAST_INSERT_ID(1))
        ON DUPLICATE KEY UPDATE \`last\` = LAST_INSERT_ID(\`last\` + 1)
      `;
      const rows = await tx.$queryRaw<{ value: bigint | number }[]>`SELECT LAST_INSERT_ID() AS value`;
      const value = Number(rows[0]?.value ?? 0);
      if (!Number.isFinite(value) || value < 1) throw new Error('order counter did not return a number');
      return value;
    }),
  );
  return formatOrderCode(day, running, prefix);
}
