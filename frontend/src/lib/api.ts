/**
 * Thin client for the Sushi Chef API.
 *
 * Two rules learned the hard way on the backend smoke test:
 * 1. Only send `content-type: application/json` when there IS a body. Fastify
 *    rejects a bodyless DELETE that declares JSON *before* the route runs, which
 *    looks exactly like a 400 from the handler.
 * 2. Never invent data when a request fails. Callers get a thrown ApiError and
 *    decide what to show — the storefront must not quietly fall back to the old
 *    hardcoded sample menu, because then nothing on the page is true.
 */

/** Base URL of the API. Exported so a "cannot reach" message can name it. */
export const API_BASE = (import.meta.env.VITE_API_URL as string | undefined) ?? 'http://localhost:4000/api';

const BASE = API_BASE;

/**
 * "Cannot reach the API at …" (thrown below) is usually a restart, not a wrong
 * URL: `tsx watch` rebinds port 4000 on every backend save, so a page loaded in
 * that window reports a refused connection and recovers on reload. Checked from
 * the browser on 2026-12-06 — `localhost:4000` answers 200 either side of it, and
 * only `[::1]:4000` is genuinely closed (the API binds IPv4).
 */

/**
 * Dish photos are served by the API (`/menu/sn9.png`), not by the Vite dev
 * server, so a bare path in `imageUrl` would 404 against the frontend origin.
 * This prefixes the API host and leaves absolute URLs alone.
 */
export const mediaUrl = (path: string | null | undefined): string | null => {
  if (!path) return null;
  if (/^(https?:)?\/\//i.test(path)) return path;
  // /branding/ is the storefront's own folder (frontend/public), not an API
  // asset — rewriting it to the API origin would 404.
  if (path.startsWith('/branding/')) return path;
  const origin = BASE.replace(/\/api\/?$/, '');
  return origin + (path.startsWith('/') ? path : `/${path}`);
};

export class ApiError extends Error {
  status: number;
  code: string;

  constructor(status: number, code: string, message?: string) {
    super(message ?? code);
    this.status = status;
    this.code = code;
  }
}

/**
 * A 401/403 on a request that *carried a token* means the session is dead, not
 * that this one call failed. Every page used to swallow that as "no data"
 * (`getOrders(...).catch(() => setOrders([]))` rendered "No orders yet"), and
 * checkout's redirect landed on a page that still thought it was signed in.
 * AuthProvider registers the session-clearing callback here so no call site has
 * to remember.
 */
type UnauthorizedHandler = () => void;
let unauthorizedHandler: UnauthorizedHandler | null = null;

export function setUnauthorizedHandler(handler: UnauthorizedHandler | null) {
  unauthorizedHandler = handler;
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = { ...(init.headers as Record<string, string> | undefined) };
  if (init.body !== undefined) headers['content-type'] = 'application/json';

  let response: Response;
  try {
    response = await fetch(BASE + path, { ...init, headers });
  } catch {
    // fetch only rejects on network/CORS failure, so this is "API unreachable",
    // not "bad request".
    throw new ApiError(0, 'network_error', 'Cannot reach the API at ' + BASE);
  }

  const text = await response.text();
  const body = text ? (JSON.parse(text) as any) : {};

  if (!response.ok) {
    // Only a request that presented a token can expire a session: a wrong OTP
    // code must not clear someone else's session.
    const carriedToken = Boolean(headers.Authorization ?? headers.authorization);
    if (carriedToken && (response.status === 401 || response.status === 403)) unauthorizedHandler?.();
    throw new ApiError(response.status, body.error ?? 'request_failed', body.hint ?? body.error);
  }
  return body as T;
}

// ---------- Public (storefront) ----------

export type ApiCategory = { id: string; name: string; nameKm?: string | null; slug: string };
export type ApiItem = {
  id: string;
  name: string;
  description: string;
  // Null until the kitchen types the Khmer copy; readers fall back to the
  // English above rather than showing a blank row.
  nameKm: string | null;
  descriptionKm: string | null;
  priceCents: number;
  pieces: number | null;
  imageKey: string;
  imageUrl: string | null;
  available: boolean;
  category: ApiCategory;
};
export type ApiStore = {
  id: string;
  name: string;
  /** Khmer label and street address; each falls back to the English. */
  nameKm: string | null;
  addressKm: string | null;
  city: string;
  address: string;
  phone: string | null;
  hours: string | null;
  /** Null when the branch has no verified map position. */
  lat: number | null;
  lng: number | null;
  isDefault: boolean;
  isOpen: boolean;
  acceptingOrders: boolean;
};

export const getMenu = (params: { category?: string; q?: string } = {}) => {
  const query = new URLSearchParams();
  if (params.category) query.set('category', params.category);
  if (params.q) query.set('q', params.q);
  const suffix = query.toString();
  return request<{ categories: ApiCategory[]; items: ApiItem[] }>(`/menu${suffix ? '?' + suffix : ''}`);
};

export const getStores = () => request<{ stores: ApiStore[] }>('/stores');

// ---------- Seasonal art ----------
//
// `placement` and `intensity` are keys the frontend maps to slots and opacity
// presets. `title` and the date window stay admin-side: the storefront only
// needs to know what to draw.

export type ApiPageArt = {
  id: string;
  motif: string;
  /** Every placement this one event is drawn in. */
  placements: string[];
  intensity: string;
  page: string;
};

export const getPageArt = (page: string) =>
  request<{ page: string; art: ApiPageArt[] }>('/page-art?page=' + encodeURIComponent(page));

export type AdminArt = ApiPageArt & {
  title: string;
  startsAt: string | null;
  endsAt: string | null;
  enabled: boolean;
  sortOrder: number;
};

export type ArtInput = {
  title: string;
  motif: string;
  page: string;
  placements: string[];
  intensity: string;
  startsAt?: string | null;
  endsAt?: string | null;
  enabled?: boolean;
  sortOrder?: number;
};

// ---------- Admin ----------

export type AdminCategory = ApiCategory & { sortOrder: number; itemCount: number };
export type AdminItem = Omit<ApiItem, 'category'> & { sortOrder: number; categoryId: string };
export type AdminOrder = {
  id: string;
  code: string;
  status: string;
  mode: string;
  totalCents: number;
  contactName: string;
  contactPhone: string;
  address: string | null;
  note: string | null;
  createdAt: string;
  store: { id: string; name: string };
  items: { name: string; quantity: number; unitPriceCents: number }[];
  /** Panel status changes, newest first, with the person who made them. */
  history: { from: string; to: string; actorName: string; actorRole: string; createdAt: string }[];
};

/**
 * Two kinds of credential reach this API: a staff JWT (three dot-parts) and the
 * shared ADMIN_TOKEN break-glass secret. Sending one in the other's header is an
 * instant 401, so the shape decides. Every admin call — including the session
 * probe — has to agree on this or the panel signs itself out right after login.
 */
const adminAuthHeaders = (token: string): Record<string, string> =>
  token.split('.').length === 3
    ? { authorization: `Bearer ${token}` }
    : { 'x-admin-token': token };

const admin = <T>(token: string, path: string, init: RequestInit = {}) =>
  request<T>(path, {
    ...init,
    headers: { ...(init.headers as Record<string, string>), ...adminAuthHeaders(token) },
  });

/** Who is signed in: STAFF sees their branches, MANAGER/OWNER see everything. */
export type AdminRole = 'STAFF' | 'MANAGER' | 'OWNER';

export type AdminStaff = {
  id: string;
  name: string;
  phone: string;
  role: AdminRole;
  /** Branch ids. Empty for MANAGER/OWNER, which mean every branch. */
  stores: string[];
  /** Same order as `stores`, for display ("BKK1", not "bkk1"). */
  storeNames?: string[];
  active: boolean;
  lastLoginAt: string | null;
  createdAt: string;
  /** True when this is the shared ADMIN_TOKEN rather than a person. */
  viaToken?: boolean;
};

export const adminLogin = (phone: string, password: string) =>
  request<{ token: string; staff: AdminStaff }>('/admin/login', {
    method: 'POST',
    body: JSON.stringify({ phone, password }),
  });

export const adminMe = (token: string) => admin<{ staff: AdminStaff }>(token, '/admin/me');

/**
 * Change your own password. Returns a fresh token because the old one is
 * invalidated the moment the change lands.
 */
export const adminChangePassword = (token: string, currentPassword: string, newPassword: string) =>
  admin<{ token: string }>(token, '/admin/me/password', {
    method: 'POST',
    body: JSON.stringify({ currentPassword, newPassword }),
  });

export type StaffInput = {
  name: string;
  phone: string;
  role: AdminRole;
  stores: string[];
  password?: string;
  active?: boolean;
};

export const adminStaffList = (token: string) => admin<{ staff: AdminStaff[] }>(token, '/admin/staff');
export const adminCreateStaff = (token: string, body: StaffInput) =>
  admin<{ staff: AdminStaff }>(token, '/admin/staff', { method: 'POST', body: JSON.stringify(body) });
export const adminUpdateStaff = (token: string, id: string, body: Partial<StaffInput>) =>
  admin<{ staff: AdminStaff }>(token, `/admin/staff/${id}`, { method: 'PATCH', body: JSON.stringify(body) });

/** Owner-issued, single-use, one hour. Returned once — nothing can read it back. */
export const adminResetLink = (token: string, id: string) =>
  admin<{ token: string; expiresAt: string }>(token, `/admin/staff/${id}/reset-link`, { method: 'POST' });

/** Public: whose password is this link for? */
export const getPasswordReset = (token: string) =>
  request<{ name: string }>(`/admin/reset/${encodeURIComponent(token)}`);

/** Public: spend the link and set the password. */
export const submitPasswordReset = (token: string, newPassword: string) =>
  request<{ ok: true }>(`/admin/reset/${encodeURIComponent(token)}`, {
    method: 'POST',
    body: JSON.stringify({ newPassword }),
  });

export const adminSession = (token?: string) =>
  request<{ enabled: boolean; authenticated: boolean }>('/admin/session', {
    headers: token ? adminAuthHeaders(token) : undefined,
  });

export const adminSummary = (token: string) =>
  admin<{ categories: number; items: number; available: number; stores: number; orders: number; openOrders: number }>(
    token,
    '/admin/summary',
  );

export const adminCategories = (token: string) => admin<{ categories: AdminCategory[] }>(token, '/admin/categories');
export const adminCreateCategory = (token: string, body: { name: string; nameKm?: string | null; slug?: string; sortOrder?: number }) =>
  admin<{ category: AdminCategory }>(token, '/admin/categories', { method: 'POST', body: JSON.stringify(body) });
export const adminUpdateCategory = (
  token: string,
  id: string,
  body: { name?: string; nameKm?: string | null; slug?: string; sortOrder?: number },
) => admin<{ category: AdminCategory }>(token, `/admin/categories/${id}`, { method: 'PATCH', body: JSON.stringify(body) });
export const adminDeleteCategory = (token: string, id: string) =>
  admin<{ ok: true }>(token, `/admin/categories/${id}`, { method: 'DELETE' });

export const adminItems = (token: string, params: { categoryId?: string; q?: string } = {}) => {
  const query = new URLSearchParams();
  if (params.categoryId) query.set('categoryId', params.categoryId);
  if (params.q) query.set('q', params.q);
  const suffix = query.toString();
  return admin<{ items: AdminItem[] }>(token, `/admin/items${suffix ? '?' + suffix : ''}`);
};

export type ItemInput = {
  name: string;
  description: string;
  /** Khmer copy. Optional: a dish without it falls back to the English above. */
  nameKm?: string | null;
  descriptionKm?: string | null;
  priceCents: number;
  categoryId: string;
  pieces?: number | null;
  available?: boolean;
  sortOrder?: number;
  /** `/menu/<code>.png` on this API, or an absolute http(s) URL. Null = no photo. */
  imageUrl?: string | null;
};

export const adminCreateItem = (token: string, body: ItemInput) =>
  admin<{ item: AdminItem }>(token, '/admin/items', { method: 'POST', body: JSON.stringify(body) });
export const adminUpdateItem = (token: string, id: string, body: Partial<ItemInput>) =>
  admin<{ item: AdminItem }>(token, `/admin/items/${id}`, { method: 'PATCH', body: JSON.stringify(body) });
export const adminDeleteItem = (token: string, id: string) =>
  admin<{ ok: true }>(token, `/admin/items/${id}`, { method: 'DELETE' });

export type StoreRow = ApiStore & {
  /**
   * Prefix at the front of this branch's order numbers, e.g. BKK1 in
   * `BKK1-251206-007`. Null on a branch nobody has named: numbering falls back
   * to `SC`. Admin-only — the storefront's branch list does not carry it.
   */
  code: string | null;
  /**
   * This branch's Telegram staff group. Orders from this branch are announced
   * there and nowhere else. Null means the branch falls back to the owners'
   * group(s) in `TELEGRAM_CHAT_IDS`.
   */
  telegramChatId: string | null;
  /**
   * What Telegram says about that group: its name, and whether the bot is
   * actually in it. Null when the branch has no group configured. Cached for a
   * minute server-side.
   */
  telegram: { title: string | null; exists: boolean; botIsMember: boolean } | null;
  openMinutes: number;
  closeMinutes: number;
  lastOrderMinutes: number;
};

export const adminStores = (token: string) => admin<{ stores: StoreRow[] }>(token, '/admin/stores');

export type StoreInput = {
  name: string;
  /**
   * Prefix for this branch's order numbers: 2–6 letters or digits. Null lets
   * the branch number under the generic `SC`.
   */
  code?: string | null;
  /** The branch's Telegram group id, e.g. -1001234567890. Null clears it. */
  telegramChatId?: string | null;
  /** Khmer label and street address; optional, each falls back on the site. */
  nameKm?: string | null;
  addressKm?: string | null;
  city: string;
  address: string;
  phone?: string | null;
  hours?: string | null;
  openMinutes: number;
  closeMinutes: number;
  lastOrderMinutes: number;
  isDefault?: boolean;
  /** Map pin. Send both, or null for both — a branch with no pin is valid. */
  lat?: number | null;
  lng?: number | null;
};

export const adminCreateStore = (token: string, body: StoreInput) =>
  admin<{ store: StoreRow }>(token, '/admin/stores', { method: 'POST', body: JSON.stringify(body) });
export const adminUpdateStore = (token: string, id: string, body: Partial<StoreInput>) =>
  admin<{ store: StoreRow }>(token, `/admin/stores/${id}`, { method: 'PATCH', body: JSON.stringify(body) });
export const adminDeleteStore = (token: string, id: string) =>
  admin<{ ok: true }>(token, `/admin/stores/${id}`, { method: 'DELETE' });

export const adminOrders = (token: string, params: { status?: string; storeId?: string; limit?: number; offset?: number } = {}) => {
  const query = new URLSearchParams();
  if (params.status) query.set('status', params.status);
  if (params.storeId) query.set('storeId', params.storeId);
  if (params.limit) query.set('limit', String(params.limit));
  if (params.offset) query.set('offset', String(params.offset));
  const suffix = query.toString();
  return admin<{
    orders: AdminOrder[];
    openByStore: Record<string, number>;
    /** Orders matching the current branch + status filter, for the pager. */
    total: number;
    /** Today in Phnom Penh, scoped to the same branches as the list. */
    today: { day: string; orders: number; cancelled: number; revenueCents: number };
  }>(
    token,
    `/admin/orders${suffix ? '?' + suffix : ''}`,
  );
};

export const adminSetOrderStatus = (token: string, id: string, status: string) =>
  admin<{ order: { id: string; code: string; status: string; mode: string } }>(token, `/admin/orders/${id}/status`, {
    method: 'POST',
    body: JSON.stringify({ status }),
  });

/** A customer as the back office sees them. Read-only: no money edits here. */
export type AdminCustomer = {
  id: string;
  name: string | null;
  phone: string | null;
  email: string | null;
  points: number;
  balanceCents: number;
  createdAt: string;
  deletedAt: string | null;
  channels: string[];
  verifiedChannels: string[];
  devices: number;
  orders: number;
  spendCents: number;
  lastOrderAt: string | null;
  lastLoginAt: string | null;
};

export type AdminCustomerDetail = {
  customer: AdminCustomer & {
    updatedAt: string;
    paidOrders: number;
    identities: { provider: string; verified: boolean; lastLoginAt: string }[];
    devices: { platform: string; updatedAt: string }[];
  };
  orders: { id: string; code: string; status: string; mode: string; totalCents: number; createdAt: string; store: string }[];
  wallet: { id: string; kind: string; amountCents: number; note: string; createdAt: string }[];
  redemptions: { id: string; code: string; title: string; pointsCost: number; createdAt: string }[];
};

export const adminCustomers = (token: string, params: { q?: string; limit?: number } = {}) => {
  const query = new URLSearchParams();
  if (params.q) query.set('q', params.q);
  if (params.limit) query.set('limit', String(params.limit));
  const suffix = query.toString();
  return admin<{ customers: AdminCustomer[] }>(token, `/admin/customers${suffix ? '?' + suffix : ''}`);
};

export const adminCustomer = (token: string, id: string) =>
  admin<AdminCustomerDetail>(token, `/admin/customers/${id}`);

// ---------- Uploads ----------
//
// Photos are sent as base64 JSON: one screen needs an upload, and adding a
// multipart plugin for that is a dependency plus a second body-size limit.

export const fileToBase64 = (file: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result ?? '');
      // Data URL is "data:image/png;base64,AAAA…"; the API wants only the tail.
      resolve(result.includes(',') ? result.slice(result.indexOf(',') + 1) : result);
    };
    reader.onerror = () => reject(reader.error ?? new Error('read_failed'));
    reader.readAsDataURL(file);
  });

/** Stores the image and returns a path (`/uploads/<file>`) — never an absolute URL. */
export const adminUpload = (token: string, file: { name: string; type: string; base64: string }) =>
  admin<{ url: string; bytes: number }>(token, '/admin/uploads', {
    method: 'POST',
    body: JSON.stringify({ filename: file.name, contentType: file.type, dataBase64: file.base64 }),
  });

/** One recorded staff change. Order status changes live on the order itself. */export type AuditEntry = {
  id: string;
  entity: string;
  entityId: string;
  action: string;
  summary: string;
  actorName: string;
  actorRole: string;
  createdAt: string;
};

export const adminAudit = (token: string, limit = 200) =>
  admin<{ entries: AuditEntry[] }>(token, `/admin/audit?limit=${limit}`);

/** Homepage hero slides. Text lives in the database; the photo is a path or URL. */
export type ApiHeroSlide = {
  id: string;
  layout: 'split' | 'cover' | 'brand';
  eyebrow: string;
  /** Newline-separated headline lines. */
  title: string;
  copy: string;
  /** Khmer copy; each field falls back to its English twin when null. */
  eyebrowKm: string | null;
  titleKm: string | null;
  copyKm: string | null;
  primaryLabelKm: string | null;
  secondaryLabelKm: string | null;
  image: string | null;
  imageAlt: string | null;
  primaryLabel: string;
  primaryTo: string;
  secondaryLabel: string | null;
  secondaryTo: string | null;
  active: boolean;
  sortOrder: number;
  updatedAt: string;
};

export const getHeroSlides = () => request<{ slides: ApiHeroSlide[] }>('/hero-slides');

export type HeroSlideInput = Omit<ApiHeroSlide, 'id' | 'updatedAt'>;

export const adminHeroSlides = (token: string) =>
  admin<{ slides: ApiHeroSlide[] }>(token, '/admin/hero-slides');
export const adminCreateHeroSlide = (token: string, body: HeroSlideInput) =>
  admin<{ slide: ApiHeroSlide }>(token, '/admin/hero-slides', { method: 'POST', body: JSON.stringify(body) });
export const adminUpdateHeroSlide = (token: string, id: string, body: Partial<HeroSlideInput>) =>
  admin<{ slide: ApiHeroSlide }>(token, `/admin/hero-slides/${id}`, { method: 'PATCH', body: JSON.stringify(body) });
export const adminDeleteHeroSlide = (token: string, id: string) =>
  admin<{ ok: true }>(token, `/admin/hero-slides/${id}`, { method: 'DELETE' });

/** Whole visible order; the server refuses a set that does not match. */
export const adminReorderHeroSlides = (token: string, ids: string[]) =>
  admin<{ slides: ApiHeroSlide[] }>(token, '/admin/hero-slides/reorder', {
    method: 'POST',
    body: JSON.stringify({ ids }),
  });

export const adminPageArt = (token: string) => admin<{ art: AdminArt[] }>(token, '/admin/page-art');

export const adminCreateArt = (token: string, body: ArtInput) =>
  admin<{ art: AdminArt }>(token, '/admin/page-art', { method: 'POST', body: JSON.stringify(body) });

export const adminUpdateArt = (token: string, id: string, body: Partial<ArtInput>) =>
  admin<{ art: AdminArt }>(token, `/admin/page-art/${id}`, { method: 'PATCH', body: JSON.stringify(body) });

export const adminDeleteArt = (token: string, id: string) =>
  admin<{ ok: true }>(token, `/admin/page-art/${id}`, { method: 'DELETE' });

// ---------- Customer auth ----------
//
// The ordering endpoints need a customer JWT. Until now the frontend had no
// sign-in at all, which is why checkout could only be a preview.

/**
 * `phone` is null for an account created with Telegram that has not given a
 * number yet — the app has the same shape, and `hasPhone` saves every caller
 * from re-deriving it.
 */
export type ApiUser = {
  id: string;
  phone: string | null;
  hasPhone?: boolean;
  name: string | null;
  email: string | null;
  balanceCents: number;
  points: number;
};

/** Which sign-in methods this deployment can actually finish. */
export type AuthAvailability = { phone: boolean; telegram: boolean; google: boolean; facebook: boolean; apple: boolean; reviewOnly?: boolean };

/** `/health` sits on the API origin, not under `/api`. */
const ORIGIN = BASE.replace(/\/api\/?$/, '');

/**
 * Never throws: a failed probe means "phone only", so the page still works while
 * the health endpoint is down.
 */
export const authAvailability = async (): Promise<AuthAvailability> => {
  const none = { phone: false, telegram: false, google: false, facebook: false, apple: false };
  try {
    const response = await fetch(ORIGIN + '/health');
    if (!response.ok) return none;
    const body = (await response.json()) as { auth?: Partial<AuthAvailability> };
    return { ...none, ...(body.auth ?? {}) };
  } catch {
    return none;
  }
};

export const requestOtp = (phone: string) =>
  request<{ ok: true; phone: string; devCode?: string }>('/auth/request-otp', {
    method: 'POST',
    body: JSON.stringify({ phone }),
  });

export const verifyOtp = (phone: string, code: string) =>
  request<{ token: string; user: ApiUser }>('/auth/verify', {
    method: 'POST',
    body: JSON.stringify({ phone, code }),
  });

/** One Telegram sign-in attempt: the deep link completes it, the nonce polls it. */
export const telegramStart = () =>
  request<{ nonce: string; deepLink: string; webLink: string; expiresIn: number }>('/auth/telegram/start', {
    method: 'POST',
  });

export const telegramPoll = (nonce: string) =>
  request<{ status: 'pending' | 'linked'; token?: string; user?: ApiUser; needsPhone?: boolean; needsProfile?: boolean }>(
    '/auth/telegram/poll?nonce=' + encodeURIComponent(nonce),
  );

export const getMe = (token: string) => request<{ user: ApiUser }>('/me', { headers: { authorization: `Bearer ${token}` } });

export const updateMe = (token: string, patch: { name?: string; email?: string; phone?: string }) =>
  request<{ user: ApiUser }>('/me', {
    method: 'PATCH',
    headers: { authorization: `Bearer ${token}` },
    body: JSON.stringify(patch),
  });

export const deleteMe = (token: string) =>
  request<void>('/me', { method: 'DELETE', headers: { authorization: `Bearer ${token}` } });

// ---------- Orders ----------

export type OrderLine = { id: string; menuItemId: string; name: string; unitPriceCents: number; quantity: number; note: string | null };
export type ApiOrder = {
  id: string;
  code: string;
  status: string;
  mode: string;
  subtotalCents: number;
  deliveryFeeCents: number;
  taxCents: number;
  totalCents: number;
  contactName: string;
  contactPhone: string;
  address: string | null;
  note: string | null;
  createdAt: string;
  store: { id: string; name: string };
  items: OrderLine[];
};

export type NewOrder = {
  mode: 'PICKUP' | 'DELIVERY';
  storeId: string;
  contactName: string;
  contactPhone: string;
  address?: string;
  note?: string;
  items: { menuItemId: string; quantity: number }[];
};

/**
 * `idempotencyKey` matters: a retried submit must return the original order
 * rather than charging twice. The caller keeps one key per checkout attempt.
 */
export const createOrder = (token: string, order: NewOrder, idempotencyKey: string) =>
  request<{ order: ApiOrder; replayed?: boolean }>('/orders', {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'idempotency-key': idempotencyKey },
    body: JSON.stringify(order),
  });

export const getOrders = (token: string) =>
  request<{ orders: ApiOrder[] }>('/orders', { headers: { authorization: `Bearer ${token}` } });

/**
 * Cancelling is only allowed while the order is still CONFIRMED — the server
 * answers 400 `too_late_to_cancel` once the kitchen has started, which is why
 * the button is only rendered for that one status.
 */
export const cancelOrder = (token: string, id: string) =>
  request<{ order: ApiOrder }>('/orders/' + encodeURIComponent(id) + '/cancel', {
    method: 'POST',
    headers: { authorization: `Bearer ${token}` },
  });

// ---------- Wallet + rewards ----------
// Both are already served to the app; the website simply never called them, so
// the customer portal had no balance, no history and no way to spend points.

export type WalletTxn = { id: string; kind: string; amountCents: number; note: string; createdAt: string };

export const getWallet = (token: string) =>
  request<{ balanceCents: number; points: number; transactions: WalletTxn[] }>('/wallet', {
    headers: { authorization: `Bearer ${token}` },
  });

export type ApiReward = {
  id: string;
  title: string;
  description: string | null;
  pointsCost: number;
  kind: string;
  valueCents: number | null;
  affordable: boolean;
};

export type ApiRedemption = { id: string; code: string; title: string; pointsCost: number; createdAt: string };

export const getRewards = (token: string) =>
  request<{ points: number; rewards: ApiReward[]; redemptions: ApiRedemption[] }>('/rewards', {
    headers: { authorization: `Bearer ${token}` },
  });

export const redeemReward = (token: string, id: string) =>
  request<{ user: ApiUser; redemption: ApiRedemption }>(`/rewards/${id}/redeem`, {
    method: 'POST',
    headers: { authorization: `Bearer ${token}` },
  });

// ---------- Live order updates ----------
//
// GET /orders/stream is Server-Sent Events, but `EventSource` cannot send an
// Authorization header and the stream is JWT-protected. So it is read with
// fetch + a streaming body reader, which can send the header.
//
// The payload shape is deliberately loose: the kitchen (and the admin panel)
// publish `{ type, order }` where `order` is sometimes the full serialized
// order and sometimes only `{id, code, status, mode}`. Callers merge what they
// get rather than replacing a whole order with a partial one.
export type OrderEvent = { type: string; order: { id: string; code?: string; status?: string; mode?: string } };

export function watchOrderEvents(token: string, onEvent: (event: OrderEvent) => void, onError?: () => void) {
  const controller = new AbortController();

  void (async () => {
    try {
      const response = await fetch(BASE + '/orders/stream', {
        headers: { authorization: `Bearer ${token}`, accept: 'text/event-stream' },
        signal: controller.signal,
      });
      if (!response.ok || !response.body) {
        onError?.();
        return;
      }
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        // Frames are separated by a blank line.
        let boundary = buffer.indexOf('\n\n');
        while (boundary !== -1) {
          const frame = buffer.slice(0, boundary);
          buffer = buffer.slice(boundary + 2);
          for (const line of frame.split('\n')) {
            if (!line.startsWith('data:')) continue;
            try {
              onEvent(JSON.parse(line.slice(5).trim()) as OrderEvent);
            } catch {
              // A malformed frame must not kill the stream.
            }
          }
          boundary = buffer.indexOf('\n\n');
        }
      }
    } catch {
      // Abort is the normal path on unmount; anything else surfaces as onError.
      if (!controller.signal.aborted) onError?.();
    }
  })();

  return () => controller.abort();
}
