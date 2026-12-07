#!/usr/bin/env tsx
/**
 * Close-of-day summary to the owners' Telegram chats.
 *
 *   docker compose -f docker-compose.yml -f deploy/docker-compose.vps.yml \
 *     run --rm -v /opt/sushichef/backend/scripts:/app/scripts:ro \
 *     api npx tsx scripts/daily-summary.ts
 *
 * Cron: 15 22 * * *   (the branches close at 22:00)
 *
 * Revenue counts every order that was not cancelled, whatever its status — a
 * customer who ordered at 21:29 and is still waiting at 22:15 has still spent
 * the money. Cancelled orders are reported separately so the number is not
 * silently inflated.
 *
 * "Today" is the Phnom Penh business day, the same day the order numbers use.
 */
import { db } from '../src/db';

const TZ = 'Asia/Phnom_Penh';

function phnomPenhDate(now = new Date()) {
  // en-GB gives ISO-shaped parts; the site already formats dates this way.
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return { iso: `${get('year')}-${get('month')}-${get('day')}`, human: new Intl.DateTimeFormat('en-GB', {
    timeZone: TZ, day: 'numeric', month: 'short', year: 'numeric',
  }).format(now) };
}

const money = (cents: number) => `$${(cents / 100).toFixed(2)}`;

async function main() {
  const { iso, human } = phnomPenhDate();
  const start = new Date(`${iso}T00:00:00+07:00`);
  const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);

  const orders = await db.order.findMany({
    where: { createdAt: { gte: start, lt: end } },
    include: { store: true, items: true },
  });

  const live = orders.filter((o) => o.status !== 'CANCELLED');
  const cancelled = orders.length - live.length;
  const total = live.reduce((sum, o) => sum + o.totalCents, 0);
  const delivery = live.filter((o) => o.mode === 'DELIVERY');
  const pickup = live.filter((o) => o.mode === 'PICKUP');

  const lines: string[] = [
    `🍣 <b>Sushi Chef — ${human}</b>`,
    `<b>${money(total)}</b> · ${live.length} order${live.length === 1 ? '' : 's'}` +
      (cancelled ? ` · ${cancelled} cancelled` : ''),
  ];

  if (live.length) {
    lines.push(
      `🛵 Delivery ${money(delivery.reduce((s, o) => s + o.totalCents, 0))} (${delivery.length}) · ` +
      `🥡 Pickup ${money(pickup.reduce((s, o) => s + o.totalCents, 0))} (${pickup.length})`,
    );

    // Per branch. Khmer name is what the shop calls itself; code is what staff say.
    const byStore = new Map<string, { label: string; cents: number; count: number }>();
    for (const order of live) {
      const label = `${order.store.code ?? order.store.id} ${order.store.nameKm ?? order.store.name}`;
      const row = byStore.get(order.storeId) ?? { label, cents: 0, count: 0 };
      row.cents += order.totalCents;
      row.count += 1;
      byStore.set(order.storeId, row);
    }
    lines.push('');
    for (const row of [...byStore.values()].sort((a, b) => b.cents - a.cents)) {
      lines.push(`· ${row.label}: ${money(row.cents)} (${row.count})`);
    }

    const counts = new Map<string, number>();
    for (const order of live) {
      for (const item of order.items) {
        counts.set(item.nameSnapshot, (counts.get(item.nameSnapshot) ?? 0) + item.quantity);
      }
    }
    const top = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
    if (top) lines.push(`\n⭐ Top item: ${top[0]} ×${top[1]}`);
  } else {
    lines.push('No orders today.');
  }

  const stillOpen = live.length - live.filter((o) => o.status === 'COMPLETED').length;
  if (stillOpen > 0) {
    lines.push(`\n⏳ ${stillOpen} order${stillOpen === 1 ? '' : 's'} not marked complete — check Orders in the panel.`);
  }

  const text = lines.join('\n');
  const token = (process.env.TELEGRAM_BOT_TOKEN ?? '').trim();
  const chats = (process.env.TELEGRAM_CHAT_IDS ?? '')
    .split(',').map((c) => c.trim()).filter(Boolean);

  if (!token || !chats.length) {
    console.log('Telegram not configured — summary follows:\n' + text);
    return;
  }

  for (const chat of chats) {
    const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ chat_id: chat, text, parse_mode: 'HTML', disable_web_page_preview: true }),
    });
    const body = (await res.json().catch(() => ({}))) as { ok?: boolean; description?: string };
    console.log(`${chat}: ${body.ok ? 'sent' : 'FAILED ' + (body.description ?? res.status)}`);
  }
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
