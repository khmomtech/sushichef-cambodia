/**
 * Copy the SQLite development database into MySQL, row for row.
 *
 * Run after `prisma db push` has created the MySQL schema and before you point
 * the API at the new database. It reads the old file with the `sqlite3` CLI
 * (Prisma's client can only talk to one provider at a time) and inserts through
 * the MySQL Prisma client, so every row is still type-checked.
 *
 *   npx tsx scripts/copy-sqlite-to-mysql.ts [--dry-run]
 *
 * Two SQLite quirks are handled here:
 * - Prisma stores DateTime as INTEGER milliseconds, so the numbers have to be
 *   turned back into Dates or MySQL receives 1970.
 * - Booleans are 0/1 integers; MySQL refuses them for a BIT/TINYINT(1) field
 *   read as boolean.
 *
 * Tables are inserted in dependency order, and every copy is followed by a
 * source/target count comparison — a silent partial copy is worse than none.
 */
import {execFileSync} from 'node:child_process';
import {existsSync} from 'node:fs';
import {PrismaClient} from '@prisma/client';

const SQLITE_FILE = process.env.SQLITE_FILE ?? 'prisma/dev.db';
const dryRun = process.argv.includes('--dry-run');
const prisma = new PrismaClient();

type Row = Record<string, unknown>;

const DATE_FIELDS = new Set([
  'createdAt',
  'updatedAt',
  'expiresAt',
  'startsAt',
  'endsAt',
]);
const BOOL_FIELDS = new Set([
  'consumed',
  'isDefault',
  'available',
  'paidWithBalance',
  'active',
  'enabled',
]);

/** Dependency order: a table only appears after everything it references. */
const TABLES = [
  'User',
  'Store',
  'Category',
  'Reward',
  'PageArt',
  'MenuItem',
  'Order',
  'OrderItem',
  'OrderCard',
  'WalletTransaction',
  'Redemption',
  'DeviceToken',
  'OtpCode',
] as const;

function readTable(table: string): Row[] {
  const out = execFileSync(
    'sqlite3',
    [SQLITE_FILE, '-json', `select * from "${table}"`],
    {encoding: 'utf8'},
  ).trim();
  return out === '' ? [] : (JSON.parse(out) as Row[]);
}

function convert(row: Row): Row {
  const out: Row = {};
  for (const [key, value] of Object.entries(row)) {
    if (value === null || value === undefined) {
      out[key] = null;
    } else if (DATE_FIELDS.has(key)) {
      out[key] = new Date(Number(value));
    } else if (BOOL_FIELDS.has(key)) {
      out[key] = value === 1 || value === true || value === '1';
    } else {
      out[key] = value;
    }
  }
  return out;
}

async function countIn(table: string): Promise<number> {
  // `$queryRaw` would need the table name interpolated; a count per model keeps
  // it type-safe and is plenty fast on a dev-sized database.
  const model = (prisma as unknown as Record<string, {count: () => Promise<number>}>)[
    table.charAt(0).toLowerCase() + table.slice(1)
  ];
  return model.count();
}

async function main() {
  if (!existsSync(SQLITE_FILE)) {
    throw new Error(`SQLite file not found: ${SQLITE_FILE}`);
  }

  for (const table of TABLES) {
    const rows = readTable(table).map(convert);
    if (rows.length === 0) {
      console.log(`  ${table.padEnd(18)} empty`);
      continue;
    }
    if (dryRun) {
      console.log(`  ${table.padEnd(18)} ${rows.length} rows (dry run)`);
      continue;
    }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const model = (prisma as any)[
      table.charAt(0).toLowerCase() + table.slice(1)
    ];
    const result = await model.createMany({data: rows, skipDuplicates: true});
    const target = await countIn(table);
    const expected = rows.length;
    const flag = target === expected ? 'ok' : `MISMATCH (target ${target})`;
    console.log(`  ${table.padEnd(18)} ${result.count}/${expected} ${flag}`);
    if (target !== expected) process.exitCode = 1;
  }
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
