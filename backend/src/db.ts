import { PrismaClient } from '@prisma/client';

/**
 * `PRISMA_QUERY_LOG=1` emits every SQL statement Prisma runs. Off by default so
 * a busy polling loop does not flood the terminal; used by scripts/ to prove how
 * many reads an answer actually costs (e.g. that the 60s menu cache works).
 */
export const db = new PrismaClient(
  process.env.PRISMA_QUERY_LOG === '1'
    ? { log: [{ emit: 'event' as const, level: 'query' as const }] }
    : undefined,
);

