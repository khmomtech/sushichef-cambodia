/**
 * Page art — the seasonal decorations that float over the storefront.
 *
 * Everything here is pure so it can be tested without a database, and so the
 * panel and the public route agree on what a valid decoration is. SQLite has no
 * enums, so the allowed values live here rather than in the schema.
 */

export const ART_MOTIFS = ['sakura', 'lanterns', 'fireworks', 'confetti', 'gift', 'sparkle', 'boat', 'angkor', 'monument'] as const;
export const ART_PAGES = ['all', 'home', 'menu', 'cart', 'checkout', 'about', 'contact', 'orders'] as const;
// `corners`/`top`/`bottom`/`edges` float over the viewport; `logo` sits beside
// the brand mark in the header and `footer` decorates the footer, so a campaign
// can put art where the page has room for it instead of only over the content.
export const ART_PLACEMENTS = ['corners', 'top', 'bottom', 'edges', 'logo', 'footer'] as const;

/** Placements that belong to the fixed overlay rather than a host component. */
export const OVERLAY_PLACEMENTS: readonly string[] = ['corners', 'top', 'bottom', 'edges'];

/**
 * One event, several placements. The stored value is a comma-separated list; this
 * turns it into the keys the frontend draws and drops anything unknown, so a row
 * written by an older build cannot break the layer.
 */
export const parsePlacements = (value: string): string[] =>
  value
    .split(',')
    .map((entry) => entry.trim())
    .filter((entry): entry is (typeof ART_PLACEMENTS)[number] => (ART_PLACEMENTS as readonly string[]).includes(entry));

/** Serialises a selection back to the stored form, order preserved, no dupes. */
export const serialisePlacements = (values: string[]): string =>
  [...new Set(values.filter((value) => (ART_PLACEMENTS as readonly string[]).includes(value)))].join(',');
export const ART_INTENSITIES = ['subtle', 'medium', 'bold'] as const;

export type ArtMotif = (typeof ART_MOTIFS)[number];
export type ArtPage = (typeof ART_PAGES)[number];
export type ArtPlacement = (typeof ART_PLACEMENTS)[number];
export type ArtIntensity = (typeof ART_INTENSITIES)[number];

/** Route pathname → the page key a decoration can be scoped to. */
export const pageKeyFor = (pathname: string): ArtPage => {
  // `useLocation().pathname` never carries a query, but a caller may pass a full
  // URL, and "menu?category=rolls" must not fall through to home.
  const path = pathname.split(/[?#]/)[0];
  const first = path.split('/').filter(Boolean)[0] ?? '';
  switch (first) {
    case '':
      return 'home';
    case 'menu':
      return 'menu';
    case 'cart':
      return 'cart';
    case 'checkout':
      return 'checkout';
    case 'about':
      return 'about';
    case 'contact':
      return 'contact';
    case 'orders':
    case 'account':
      return 'orders';
    default:
      return 'home';
  }
};

type ArtWindow = {
  enabled: boolean;
  page: string;
  startsAt: Date | null;
  endsAt: Date | null;
};

/**
 * Is this decoration live right now, on this page?
 *
 * Boundaries are inclusive, so a campaign set to end on the 14th still shows all
 * day on the 14th when the panel sends end-of-day (which it does).
 */
export const isArtLive = (art: ArtWindow, page: ArtPage, now: Date = new Date()): boolean => {
  if (!art.enabled) return false;
  if (art.page !== 'all' && art.page !== page) return false;
  const timestamp = now.getTime();
  if (art.startsAt && timestamp < art.startsAt.getTime()) return false;
  if (art.endsAt && timestamp > art.endsAt.getTime()) return false;
  return true;
};

/** The Prisma filter equivalent of isArtLive, so the work happens in one query. */
export const liveArtWhere = (page: ArtPage, now: Date = new Date()) => ({
  enabled: true,
  page: { in: [page, 'all'] },
  AND: [
    { OR: [{ startsAt: null }, { startsAt: { lte: now } }] },
    { OR: [{ endsAt: null }, { endsAt: { gte: now } }] },
  ],
});

/**
 * An end date with no time should mean "the whole day", not "midnight at its
 * start" — otherwise a campaign that ends today vanishes at 00:00 and the panel
 * looks broken.
 */
export const endOfDay = (value: Date): Date => {
  const end = new Date(value);
  end.setHours(23, 59, 59, 999);
  return end;
};

export type ArtWindowInput = { startsAt: Date | null; endsAt: Date | null };

/**
 * Checks a date window and normalises the end to end-of-day.
 * Returns an error string instead of throwing so routes can reply 400.
 */
export const normaliseWindow = (input: ArtWindowInput): { ok: true; value: ArtWindowInput } | { ok: false; error: string } => {
  const { startsAt, endsAt } = input;
  const end = endsAt ? endOfDay(endsAt) : null;
  if (startsAt && end && end.getTime() < startsAt.getTime()) {
    return { ok: false, error: 'window_ends_before_start' };
  }
  return { ok: true, value: { startsAt, endsAt: end } };
};

/** Human label used by the panel's status column. */
export const artWindowLabel = (art: { startsAt: Date | null; endsAt: Date | null }, now: Date = new Date()): string => {
  const format = (date: Date) =>
    date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  if (!art.startsAt && !art.endsAt) return 'Always on';
  if (art.startsAt && art.endsAt) return `${format(art.startsAt)} → ${format(art.endsAt)}`;
  if (art.startsAt) return `From ${format(art.startsAt)}`;
  const ends = art.endsAt as Date;
  return ends.getTime() < now.getTime() ? `Ended ${format(ends)}` : `Until ${format(ends)}`;
};
