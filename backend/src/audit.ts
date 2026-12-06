import type { Prisma } from '@prisma/client';
import type { AdminPrincipal } from './adminAuth';
import { db } from './db';

/**
 * Write-audit for the back office.
 *
 * Every configuration change runs through `audited`, which performs the write
 * and the log entry in **one transaction**: a price change cannot commit while
 * its record of who changed it rolls back. Order status changes are not here —
 * they belong to the order (`OrderEvent`) and are read with it.
 */

export type AuditEntity = 'item' | 'category' | 'store' | 'slide' | 'staff';
export type AuditAction = 'create' | 'update' | 'delete' | 'reorder';

export async function audited<T>(
  principal: AdminPrincipal,
  entity: AuditEntity,
  // A create does not know the row's id until it exists, so both of these may be
  // derived from the result.
  entityId: string | ((result: T) => string),
  action: AuditAction,
  summary: string | ((result: T) => string),
  run: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<T> {
  return db.$transaction(async (tx) => {
    const result = await run(tx);
    const text = (typeof summary === 'function' ? summary(result) : summary).trim();
    await tx.auditLog.create({
      data: {
        entity,
        entityId: typeof entityId === 'function' ? entityId(result) : entityId,
        action,
        // An empty diff is not worth a row, but the callers only get here when
        // something was sent, so keep whatever they produced.
        summary: text || `${action} ${entity}`,
        actorId: principal.id,
        actorName: principal.name,
        actorRole: principal.role,
      },
    });
    return result;
  });
}

/** `$6.90` — money reads as money in a log, not as 690. */
export const moneyText = (cents: number) => `$${(cents / 100).toFixed(2)}`;

const show = (value: unknown): string => {
  if (value === null || value === undefined || value === '') return 'empty';
  if (typeof value === 'boolean') return value ? 'on' : 'off';
  return String(value);
};

/**
 * "Price $6.90 → $7.20; Visible off"
 *
 * Callers pass only the fields that matter, already formatted for a human, so a
 * log line about a price does not read "$6.9 → $7.2" or a category by its id.
 * Returns an empty string when nothing differs, which callers turn into a
 * coarser description.
 */
export function describeChanges(
  before: Record<string, unknown>,
  after: Record<string, unknown>,
  labels: Record<string, string> = {},
): string {
  return Object.keys(after)
    .filter((key) => show(before[key]) !== show(after[key]))
    .map((key) => `${labels[key] ?? key} ${show(before[key])} → ${show(after[key])}`)
    .join('; ');
}
