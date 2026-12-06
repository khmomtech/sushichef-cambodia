/**
 * Staff operations bot.
 *
 * The app has no back-of-house UI, so the "advance kitchen step" button in the
 * customer app is demo scaffolding. This bot is the real equivalent: a new order
 * lands in the staff chat with a button that moves it forward, and every press
 * goes through the same state machine the API uses.
 *
 * Deliberately **advance only**. Cancelling refunds money, and that path lives in
 * routes/orders.ts; duplicating it here would be a second implementation of a
 * refund to keep in sync.
 */
import { db } from './db';
import { nextStatus, statusLabel } from './flow';
import { publish } from './realtime';
import { sendOrderPush } from './push';
import { recallTurns, rememberTurn } from './chatHistory';
import { sttEnabled, transcribe } from './stt';
import { isSupportChat, MEDIA_REPLY, replyTo as supportReply, withTranscript } from './support';
import { confirmLoginStart, isLoginPayload, type TelegramSender } from './auth/telegramLogin';
import { recordSharedPhone, sharedPhoneReply } from './auth/telegramPhone';

const API = 'https://api.telegram.org';

/** How many active orders `/orders` prints before it says "and N more". */
const ORDERS_LIST_LIMIT = 15;

function token() {
  return process.env.TELEGRAM_BOT_TOKEN?.trim() ?? '';
}

/**
 * The owners' chats, from TELEGRAM_CHAT_IDS. They hear about every branch and
 * may act on every branch's orders — the shop owner's own groups.
 */
function ownerChats() {
  return (process.env.TELEGRAM_CHAT_IDS ?? '')
    .split(',')
    .map((id) => id.trim())
    .filter(Boolean);
}

/**
 * The chats that should hear about one branch's orders: that branch's own group
 * plus the owners' groups.
 *
 * A branch with no group of its own falls back to the owners' list, which is how
 * the bot worked before branches had groups — adding a group to one branch must
 * not leave the others unannounced. Printed rather than logged so the fallback
 * is visible in one place.
 */
export function chatsForBranch(
  branchChatId: string | null | undefined,
  owners: string[] = ownerChats(),
): string[] {
  const branch = (branchChatId ?? '').trim();
  const chats = branch ? [branch, ...owners] : owners;
  return [...new Set(chats.filter(Boolean))];
}

/** The branch a chat speaks for, if it is a branch's group. */
export async function branchForChat(chatId: string) {
  if (!chatId) return null;
  return db.store.findUnique({
    where: { telegramChatId: chatId },
    select: {
      id: true,
      name: true,
      code: true,
      telegramChatId: true,
      address: true,
      phone: true,
      openMinutes: true,
      closeMinutes: true,
      lastOrderMinutes: true,
    },
  });
}

type BranchChat = NonNullable<Awaited<ReturnType<typeof branchForChat>>>;

/**
 * What this chat may do. Owners may act on any order; a branch group may act
 * only on its own branch's orders, which is the whole point of giving each
 * branch a group — the BKK1 kitchen cannot advance a Toul Kok ticket.
 */
async function chatScope(chatId: string): Promise<{
  owners: string[];
  branch: BranchChat | null;
  mayAct: boolean;
}> {
  const owners = ownerChats();
  const branch = await branchForChat(chatId);
  return { owners, branch, mayAct: owners.includes(chatId) || branch !== null };
}

export function telegramEnabled() {
  return token().length > 0;
}

/** Cached: `getMe` is needed once per process to build sign-in deep links. */
let cachedUsername: string | null = null;

export async function botUsername(): Promise<string | null> {
  if (cachedUsername) return cachedUsername;
  const configured = process.env.TELEGRAM_LOGIN_BOT?.trim().replace(/^@/, '');
  if (configured) {
    cachedUsername = configured;
    return cachedUsername;
  }
  const result = (await call('getMe', {})) as { result?: { username?: string } } | null;
  const username = result?.result?.username;
  if (username) cachedUsername = username;
  return username ?? null;
}

/**
 * `/start [payload]`. With an `auth_` payload this completes a sign-in; without
 * one it is a normal greeting, so a customer who found the bot by search is not
 * answered with "invalid link".
 */
async function handleStart(
  chatId: string,
  payload: string | undefined,
  from: TelegramSender | undefined,
) {
  if (!payload || !isLoginPayload(payload)) {
    await call('sendMessage', {
      chat_id: chatId,
      text: 'Welcome to Sushi Chef 🍣\n\nOrder from the app — this chat is for questions and order updates.',
    });
    return;
  }

  const result = from
    ? await confirmLoginStart(payload, from)
    : ('unknown' as const);

  if (result === 'linked') {
    // The Bot API has no phone number on a user object — the only way to get one
    // is this button, which sends `message.contact` with the number Telegram
    // itself attests. Offered right after sign-in, when the customer is looking
    // at the chat anyway.
    await call('sendMessage', {
      chat_id: chatId,
      text:
        '✅ Signed in. Go back to the app — it will continue on its own.\n\n' +
        'Want your number on the account? Tap the button below so the driver ' +
        'and the kitchen can reach you.',
      reply_markup: {
        keyboard: [[{ text: '📱 Share my phone number', request_contact: true }]],
        resize_keyboard: true,
        one_time_keyboard: true,
      },
    });
    console.log(`[telegram] login payload ${result} from chat ${chatId}`);
    return;
  }

  const text =
    result === 'expired'
      ? 'This sign-in link has expired. Tap “Continue with Telegram” in the app again.'
      : result === 'used'
        ? 'This link was already used. Start again from the app.'
        : 'This sign-in link is not valid. Open the app and tap “Continue with Telegram”.';
  await call('sendMessage', { chat_id: chatId, text });
  console.log(`[telegram] login payload ${result} from chat ${chatId}`);
}

/**
 * `message.contact` — sent only when someone taps a `request_contact` button.
 * Telegram attests the owner, so the number is stored as verified.
 */
async function handleContact(
  chatId: string,
  from: TelegramSender | undefined,
  contact: { phone_number?: string; user_id?: number } | undefined,
) {
  if (!from || !contact?.phone_number) return;

  const result = await recordSharedPhone({
    telegramUserId: String(from.id),
    contactUserId: contact.user_id ?? null,
    phoneNumber: contact.phone_number,
  });

  const reply = sharedPhoneReply(result);
  await call('sendMessage', {
    chat_id: chatId,
    text: reply.text,
    ...(reply.removeKeyboard ? { reply_markup: { remove_keyboard: true } } : {}),
  });
  console.log(`[telegram] shared contact ${result.status} from chat ${chatId}`);
}

/** What the panel needs to know about a branch's group. */
export type ChatInfo = {
  /** The group's name, as Telegram shows it. Null when the chat cannot be read. */
  title: string | null;
  exists: boolean;
  /** False means orders would be lost: the bot was removed from the group. */
  botIsMember: boolean;
};

const chatInfoCache = new Map<string, { at: number; info: ChatInfo }>();
const CHAT_INFO_TTL_MS = 60_000;

/** The bot's own user id, needed to ask "am I a member here?". */
let cachedBotId: number | null = null;
async function botId(): Promise<number | null> {
  if (cachedBotId !== null) return cachedBotId;
  const me = (await call('getMe', {})) as { result?: { id?: number } } | null;
  const id = me?.result?.id;
  if (typeof id === 'number') cachedBotId = id;
  return cachedBotId;
}

/**
 * Looks up a chat so the panel can show a branch's group by name, and can tell
 * the difference between "configured" and "will actually receive orders".
 *
 * A chat id typed by hand is easy to get wrong and the failure is silent: the
 * order is created, the announcement is dropped, and nobody learns until a
 * ticket goes missing. Cached for a minute because the panel asks on every load
 * and Telegram rate-limits.
 */
export async function chatInfo(chatId: string): Promise<ChatInfo> {
  const cached = chatInfoCache.get(chatId);
  if (cached && Date.now() - cached.at < CHAT_INFO_TTL_MS) return cached.info;

  const unknown: ChatInfo = { title: null, exists: false, botIsMember: false };
  if (!telegramEnabled() || !chatId.trim()) return unknown;

  const chat = (await call('getChat', { chat_id: chatId })) as
    | { ok?: boolean; result?: { title?: string; username?: string; first_name?: string } }
    | null;
  if (!chat?.ok) {
    chatInfoCache.set(chatId, { at: Date.now(), info: unknown });
    return unknown;
  }

  const title = chat.result?.title ?? chat.result?.username ?? chat.result?.first_name ?? null;
  const id = await botId();
  const member = id
    ? ((await call('getChatMember', { chat_id: chatId, user_id: id })) as {
        ok?: boolean;
        result?: { status?: string };
      } | null)
    : null;
  // getChatMember answers "member", "administrator", "creator" — or fails when
  // the bot is not in the chat at all.
  const botIsMember = Boolean(member?.ok && member.result?.status && member.result.status !== 'left');

  const info: ChatInfo = { title, exists: true, botIsMember };
  chatInfoCache.set(chatId, { at: Date.now(), info });
  return info;
}

// Telegram's inline keyboard field is `callback_data`; `data` is rejected with
// "can't parse InlineKeyboardButton: Text buttons are not allowed".
type Button = { text: string; callback_data: string };
type Keyboard = { inline_keyboard: Button[][] };

async function call(method: string, body: Record<string, unknown>) {
  if (!telegramEnabled()) return null;
  try {
    const response = await fetch(`${API}/bot${token()}/${method}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
    const data = (await response.json()) as { ok?: boolean; result?: unknown; description?: string };
    if (!data.ok) console.warn(`[telegram] ${method} failed: ${data.description ?? 'unknown'}`);
    return data;
  } catch (error) {
    console.warn(`[telegram] ${method} unreachable:`, error instanceof Error ? error.message : error);
    return null;
  }
}

function money(cents: number) {
  return `$${(cents / 100).toFixed(2)}`;
}

function nextButton(orderId: string, mode: string, status: string): Keyboard | undefined {
  const next = nextStatus(mode, status);
  if (!next) return undefined;
  // A pickup order has no "out for delivery" step, so the labels are explicit.
  const label =
    next === 'PREPARING'
      ? '🍳 Start preparing'
      : next === 'READY'
        ? mode === 'DELIVERY'
          ? '📦 Packed'
          : '✅ Ready for pickup'
        : next === 'DELIVERING'
          ? '🛵 Out for delivery'
          : '🏁 Complete';
  return { inline_keyboard: [[{ text: label, callback_data: `adv:${orderId}` }]] };
}

function cardText(order: {
  code: string;
  mode: string;
  status: string;
  totalCents: number;
  contactName: string;
  contactPhone: string;
  address: string | null;
  items: { quantity: number; nameSnapshot: string }[];
  store: { name: string };
}) {
  const lines = [
    `<b>${order.code}</b> · ${order.mode} · ${money(order.totalCents)}`,
    `${statusLabel(order.status, order.mode)}${order.status === 'CANCELLED' ? '' : ''}`,
    '',
    ...order.items.map((i) => `${i.quantity}× ${i.nameSnapshot}`),
    '',
    `👤 ${order.contactName} · ${order.contactPhone}`,
    `🏪 ${order.store.name}`,
  ];
  if (order.address) lines.push(`📍 ${order.address}`);
  return lines.join('\n');
}

type OrderForCard = Parameters<typeof cardText>[0];
// cardText() reads neither the id nor the branch's chat id, so neither is in its
// parameter type; posting a card needs the id to address the button and the
// OrderCard row, and the chat id to pick the room.
type CardOrder = OrderForCard & {
  id: string;
  store: OrderForCard['store'] & { telegramChatId: string | null };
};

/**
 * Sends a card to each chat and records the message id against the order.
 *
 * The ids go in the database, not a Map: a Map is emptied by every restart and
 * deploy, which used to leave the previous card in the chat with its old button
 * still live while a fresh card was posted beside it.
 */
async function postCard(order: CardOrder, chats: string[], heading = '🆕 <b>New order</b>') {
  const body = {
    text: `${heading}\n\n${cardText(order)}`,
    parse_mode: 'HTML',
    reply_markup: nextButton(order.id, order.mode, order.status) ?? { inline_keyboard: [] },
  };

  for (const chatId of chats) {
    const result = (await call('sendMessage', { chat_id: chatId, ...body })) as {
      result?: { message_id?: number };
    } | null;

    const messageId = result?.result?.message_id;
    if (!messageId) continue;

    await db.orderCard.upsert({
      where: { orderId_chatId: { orderId: order.id, chatId } },
      create: { orderId: order.id, chatId, messageId },
      update: { messageId },
    });
  }
}

/**
 * Rewrites every card this order already has so the staff chat shows its
 * current status, and drops the advance button when the flow is over (a
 * completed **or cancelled** order gets an empty keyboard).
 *
 * Posts a fresh card only when none is on record — a card that never posted, or
 * rows lost across a restart.
 */
async function syncCards(order: CardOrder): Promise<void> {
  const body = {
    text: cardText(order as OrderForCard),
    parse_mode: 'HTML',
    // An empty keyboard removes the button on the final step, so a completed
    // order cannot be advanced again from a stale card.
    reply_markup: nextButton(order.id, order.mode, order.status) ?? { inline_keyboard: [] },
  };

  const existing = await db.orderCard.findMany({ where: { orderId: order.id } });
  if (existing.length === 0) {
    const chats = chatsForBranch(order.store.telegramChatId);
    if (chats.length > 0) await postCard(order, chats, '<b>Order updated</b>');
    return;
  }

  for (const card of existing) {
    const result = await call('editMessageText', {
      chat_id: card.chatId,
      message_id: card.messageId,
      ...body,
    });

    // "message is not modified" is what a second press on an already-correct
    // card returns; it is not a failure and must not spawn a duplicate card.
    const harmless = result?.description === 'Bad Request: message is not modified';
    if (!result?.ok && !harmless) {
      // The message was deleted, or the bot was removed from that chat.
      await postCard(order, [card.chatId], '<b>Order updated</b>');
    }
  }
}

/**
 * Posts a new order into its branch's group. Best effort: never fails the
 * request.
 *
 * The branch decides the room, so the BKK1 kitchen is not woken by a Toul Kok
 * ticket — it used to read every branch's orders and pick out its own.
 */
export async function announceOrder(orderId: string) {
  if (!telegramEnabled()) return;

  const order = await db.order.findUnique({
    where: { id: orderId },
    include: { items: true, store: true },
  });
  if (!order) return;

  const chats = chatsForBranch(order.store.telegramChatId);
  if (chats.length === 0) return;

  await postCard(order as CardOrder, chats);
}

/**
 * Rewrites the staff card after something other than the bot moved the order —
 * today, a customer cancelling from the app.
 *
 * Without this the kitchen keeps a ticket that still reads "Order confirmed"
 * with a live **🍳 Start preparing** button, so food the customer already
 * cancelled can still be cooked. Best effort: never fails the request.
 */
export async function announceOrderUpdate(orderId: string) {
  if (!telegramEnabled()) return;

  const order = await db.order.findUnique({
    where: { id: orderId },
    include: { items: true, store: true },
  });
  if (!order) return;

  await syncCards(order as CardOrder);
}

/**
 * Handles one button press. Returns a short reply for the callback toast.
 *
 * `scope` is the chat that pressed. An owner's chat may move any branch's order;
 * a branch group only its own, because that group is the kitchen of one shop.
 */
async function advance(
  orderId: string,
  scope: { branch: BranchChat | null; isOwner: boolean },
  pressedBy?: { id: number; name?: string },
): Promise<string> {
  const order = await db.order.findUnique({ where: { id: orderId } });
  if (!order) return 'Order not found';

  if (!scope.isOwner) {
    if (!scope.branch) return 'Not authorised';
    if (order.storeId !== scope.branch.id) {
      return `${order.code} belongs to another branch`;
    }
  }

  const next = nextStatus(order.mode, order.status);
  if (!next) return `Already ${statusLabel(order.status, order.mode).toLowerCase()}`;

  // The move and its history entry commit together, exactly like the panel's
  // route: without this an order walked through the kitchen from a branch group
  // had nothing in its History, so "who moved it" was unanswerable for the
  // orders that are actually moved this way.
  const updated = await db.$transaction(async (tx) => {
    const row = await tx.order.update({
      where: { id: order.id },
      data: { status: next },
      include: { items: true, store: true },
    });
    await tx.orderEvent.create({
      data: {
        orderId: row.id,
        // Telegram ids are not AdminUser ids; the prefix keeps them apart.
        actorId: pressedBy ? `tg:${pressedBy.id}` : 'telegram',
        actorName: pressedBy?.name ?? 'Telegram',
        actorRole: 'TELEGRAM',
        fromStatus: order.status,
        toStatus: next,
      },
    });
    return row;
  });

  // Same two transports the HTTP route uses, so the customer's app and phone
  // update no matter which surface moved the order.
  publish(order.userId, { type: 'order.updated', order: updated });
  void sendOrderPush({
    userId: order.userId,
    orderId: updated.id,
    code: updated.code,
    status: updated.status,
    title: updated.code,
    body: statusLabel(updated.status, updated.mode),
  });

  await syncCards(updated as CardOrder);

  return statusLabel(updated.status, updated.mode);
}

/**
 * Answers a customer message. `asked` strips the addressing Telegram requires in
 * a group whose bot still has privacy mode on (`/ask@sushichef_ops_bot ...`).
 */
const supportWindow = new Map<string, { start: number; count: number }>();
const SUPPORT_MAX_PER_MINUTE = 8;

/**
 * True when this chat may still be answered this minute.
 *
 * A single chat cannot be allowed to flood the group; over the limit the bot
 * stays quiet rather than replying to everything or getting rate-limited by
 * Telegram for the whole restaurant. Shared by text and media replies, so a
 * sticker storm cannot spend the budget twice.
 */
function allowReply(chatId: string): boolean {
  const now = Date.now();
  const window = supportWindow.get(chatId);
  if (window && now - window.start < 60_000) {
    if (window.count >= SUPPORT_MAX_PER_MINUTE) return false;
    window.count += 1;
    return true;
  }
  supportWindow.set(chatId, { start: now, count: 1 });
  return true;
}

async function handleSupport(
  chatId: string,
  text: string,
  inGroup: boolean,
  messageId?: number,
  heardFrom?: string,
) {
  if (!allowReply(chatId)) return;

  const asked = text
    .replace(/^\/ask(@\w+)?\s*/i, '')
    .replace(/^@\w+\s*/i, '')
    .trim();
  if (asked.length === 0) return;

  // History makes a follow-up work: "and how much is that?" needs to know what
  // "that" was. It is also billed on every AI call, so it stays short.
  const reply = await supportReply(asked, {
    inGroup,
    branch: await branchForChat(chatId),
    history: recallTurns(chatId),
  });
  rememberTurn(chatId, { role: 'user', content: asked });
  // Tags are for Telegram, not for the model.
  rememberTurn(chatId, { role: 'assistant', content: reply.text.replace(/<[^>]+>/g, '') });
  await call('sendMessage', {
    chat_id: chatId,
    text: withTranscript(reply.text, heardFrom),
    parse_mode: 'HTML',
    reply_to_message_id: messageId,
    allow_sending_without_reply: true,
  });
}

/**
 * A customer sent a voice note, photo or file.
 *
 * A voice note is transcribed and answered like typed text, so the customer can
 * just speak. Anything else — or a failed transcription — gets the written
 * notice, because staying silent reads as "nobody is there".
 */
async function handleMedia(
  chatId: string,
  messageId: number | undefined,
  media: string,
  message: Record<string, unknown>,
  inGroup: boolean,
) {
  if (media === 'voice' || media === 'audio') {
    const clip = message[media] as { file_id?: string } | undefined;
    if (clip?.file_id && sttEnabled()) {
      const audio = await downloadVoice(clip.file_id);
      const heard = audio ? await transcribe(audio.bytes, 'voice.ogg', audio.mimeType) : null;
      if (heard) {
        console.log(`[telegram] transcribed voice (${heard.length} chars): ${heard.slice(0, 80)}`);
        await handleSupport(chatId, heard, inGroup, messageId, heard);
        return;
      }
    }
  }

  if (!allowReply(chatId)) return;
  await call('sendMessage', {
    chat_id: chatId,
    text: MEDIA_REPLY,
    reply_to_message_id: messageId,
    allow_sending_without_reply: true,
  });
}

/** Fetch a Telegram-hosted file's bytes (`getFile` gives a temporary path). */
async function downloadVoice(fileId: string): Promise<{ bytes: Uint8Array; mimeType: string } | null> {
  const info = await call('getFile', { file_id: fileId });
  const path = (info?.result as { file_path?: string } | undefined)?.file_path;
  if (!path) return null;
  try {
    const response = await fetch(`${API}/file/bot${token()}/${path}`);
    if (!response.ok) {
      console.warn(`[telegram] download failed: ${response.status}`);
      return null;
    }
    return {
      bytes: new Uint8Array(await response.arrayBuffer()),
      mimeType: response.headers.get('content-type') ?? 'audio/ogg',
    };
  } catch (error) {
    console.warn('[telegram] download unreachable:', error instanceof Error ? error.message : error);
    return null;
  }
}

/** The message fields that carry something the bot cannot read. */
const MEDIA_FIELDS = [
  'voice',
  'audio',
  'video',
  'video_note',
  'photo',
  'document',
  'location',
  'contact',
] as const;

function mediaKind(message: Record<string, unknown>): string | null {
  for (const field of MEDIA_FIELDS) if (message[field]) return field;
  return null;
}

async function handleUpdate(update: {
  update_id: number;
  message?: {
    message_id: number;
    chat: { id: number; type?: string };
    from?: TelegramSender & { is_bot?: boolean };
    text?: string;
    voice?: unknown;
    audio?: unknown;
    video?: unknown;
    video_note?: unknown;
    photo?: unknown;
    document?: unknown;
    location?: unknown;
    contact?: { phone_number?: string; first_name?: string; user_id?: number };
  };
  callback_query?: {
    id: string;
    data?: string;
    message?: { chat: { id: number } };
    from: { id: number; first_name?: string; username?: string };
  };
}) {
  // Owners see every branch; a branch group sees only its own. Resolved once per
  // update, because everything below — the /orders list, the button press, the
  // support answer — has to agree on which shop this chat is.
  const { owners: chats, branch, mayAct } = await chatScope(
    update.callback_query
      ? String(update.callback_query.message?.chat.id ?? '')
      : String(update.message?.chat.id ?? ''),
  );

  // Log every update with its chat id and kind. Without this a button press that
  // never reaches the process looks identical to one that was handled and failed.
  const chatId =
    update.callback_query
      ? String(update.callback_query.message?.chat.id ?? '')
      : String(update.message?.chat.id ?? '');
  const kind = update.callback_query
    ? `callback ${update.callback_query.data ?? ''}`
    : `message ${update.message?.text?.trim().split(/\s+/)[0] ?? mediaKind(update.message ?? {}) ?? '(no text)'}`;
  console.log(`[telegram] ${kind} from chat ${chatId}`);

  // A shared phone number arrives as a contact message with no text. Handled
  // before the media branch, which would otherwise answer "I can't read that".
  if (update.message?.contact) {
    if (update.message.from?.is_bot) return;
    await handleContact(chatId, update.message.from, update.message.contact);
    return;
  }

  // Voice notes, photos and files reach this point with no text. Dropping them
  // silently looked like the bot was offline — answer with the written notice.
  // Stickers are deliberately excluded: they are how people say hello here.
  if (update.message && !update.message.text) {
    if (update.message.from?.is_bot) return;
    const media = mediaKind(update.message as Record<string, unknown>);
    if (!media) return;
    const chatType = update.message.chat.type ?? 'private';
    // Private chats always get an answer; a group only if it is a support chat.
    if (!isSupportChat(chatId) && chatType !== 'private') return;
    await handleMedia(
      chatId,
      update.message.message_id,
      media,
      update.message as Record<string, unknown>,
      chatType !== 'private',
    );
    return;
  }

  if (update.message?.text) {
    const text = update.message.text.trim();
    const chatType = update.message.chat.type ?? 'private';

    // Never answer a bot: two bots in one group that reply to each other would
    // loop until Telegram rate-limits the account.
    if (update.message.from?.is_bot) return;

    // Telegram sign-in rides on the same poller. Handled before the support
    // brain so a sign-in payload is never answered as a product question.
    const startCommand = /^\/start(?:@\w+)?(?:\s+(\S+))?$/i.exec(text);
    if (startCommand) {
      await handleStart(chatId, startCommand[1], update.message.from);
      return;
    }

    // Public support: the configured support group, or any private chat that is
    // not one of the staff chats (a customer who found the bot directly).
    //
    // A staff *private* chat is a special case: `/orders` and `/whoami` still work
    // there, but anything else is answered by the support brain. Without this the
    // owner's own DM — the one place the customer experience is easy to try —
    // answered every question with the staff help line.
    const isStaffCommand = /^\/(orders|whoami)\b/i.test(text);
    const isSupport =
      isSupportChat(chatId) ||
      (chatType === 'private' && (!chats.includes(chatId) || !isStaffCommand));
    if (isSupport) {
      await handleSupport(chatId, text, chatType !== 'private', update.message.message_id);
      return;
    }
    // /whoami works from any chat so setup is possible before the allowlist is
    // filled in; everything else requires membership of it.
    if (text.startsWith('/whoami')) {
      await call('sendMessage', {
        chat_id: chatId,
        text: [
          `This chat id is <code>${chatId}</code>.`,
          branch
            ? `It is the group for <b>${branch.name}</b>${branch.code ? ` (${branch.code})` : ''} — orders from this branch are announced here.`
            : `Owners' chats: <code>${chats.join('</code>, <code>') || 'none set'}</code>.`,
          '',
          branch
            ? 'Commands: /orders — this branch\'s active orders · /whoami — this chat id'
            : 'Commands: /orders — every branch\'s active orders · /whoami — this chat id',
          branch
            ? ''
            : 'To give a branch its own group, put the bot in that group, send /whoami there, and paste the id into Branches → Telegram group in the admin panel.',
        ]
          .filter((line) => line !== '')
          .join('\n'),
        parse_mode: 'HTML',
      });
      return;
    }
    if (!mayAct) {
      await call('sendMessage', { chat_id: chatId, text: 'This chat is not authorised for this restaurant.' });
      return;
    }
    if (text.startsWith('/orders')) {
      const active = await db.order.findMany({
        where: {
          status: { in: ['CONFIRMED', 'PREPARING', 'READY', 'DELIVERING'] },
          // A branch group asks "what is on our pass", not "what is on everyone's".
          ...(branch ? { storeId: branch.id } : {}),
        },
        orderBy: { createdAt: 'asc' },
        include: { items: true, store: true },
      });
      const where = branch ? branch.name : 'All branches';
      // The oldest first, capped: a board with fifty stale tickets used to arrive
      // as fifty lines, which Telegram cuts off mid-message and nobody reads.
      // "… and N more" keeps the list a glance and still admits the backlog.
      const shown = active.slice(0, ORDERS_LIST_LIMIT);
      const hidden = active.length - shown.length;
      const body = active.length
        ? [
            ...shown.map((o) => `${o.code} · ${statusLabel(o.status, o.mode)} · ${money(o.totalCents)}`),
            ...(hidden > 0 ? [`… and ${hidden} more`] : []),
          ].join('\n')
        : `No active orders at ${where}.`;
      await call('sendMessage', { chat_id: chatId, text: branch ? `<b>${where}</b>\n${body}` : body, ...(branch ? { parse_mode: 'HTML' } : {}) });
      return;
    }
    // In a branch group the staff talk to each other; answering every line with
    // a help message makes the kitchen's own chat unusable. Owners' chats keep
    // the hint, because that is where the bot is set up.
    if (branch) return;
    await call('sendMessage', {
      chat_id: chatId,
      text: 'Commands: /orders — active orders · /whoami — this chat id',
    });
    return;
  }

  if (update.callback_query) {
    const query = update.callback_query;
    if (!mayAct) {
      await call('answerCallbackQuery', { callback_query_id: query.id, text: 'Not authorised' });
      return;
    }
    const data = query.data ?? '';
    if (!data.startsWith('adv:')) {
      await call('answerCallbackQuery', { callback_query_id: query.id, text: 'Unknown action' });
      return;
    }
    const presser = query.from;
    const reply = await advance(data.slice(4), { branch, isOwner: chats.includes(chatId) }, {
      id: presser.id,
      // A username is what staff recognise in a group; the display name is the
      // fallback for accounts that never set one.
      name: presser.username ? `@${presser.username}` : presser.first_name,
    });
    await call('answerCallbackQuery', { callback_query_id: query.id, text: reply });
  }
}

let polling = false;
let offset = 0;

/**
 * Long-polling instead of a webhook: no public HTTPS endpoint is required, so
 * this works on a laptop on the restaurant wifi.
 */
export function startTelegramPolling() {
  if (!telegramEnabled() || polling) return;
  // Telegram allows one getUpdates consumer per bot token. If a deployed
  // instance shares this token, both pollers get 409 "Conflict" forever, so
  // let a laptop opt out: outbound notifications still work, staff button
  // presses are consumed by the environment that owns the token.
  if (process.env.TELEGRAM_POLL === '0') {
    console.log('[telegram] polling disabled (TELEGRAM_POLL=0)');
    return;
  }
  polling = true;

  const loop = async () => {
    while (polling) {
      const response = (await call('getUpdates', {
        offset,
        timeout: 25,
        allowed_updates: ['message', 'callback_query'],
      })) as { result?: { update_id: number }[] } | null;

      for (const update of response?.result ?? []) {
        offset = update.update_id + 1;
        try {
          await handleUpdate(update as Parameters<typeof handleUpdate>[0]);
        } catch (error) {
          console.warn('[telegram] update failed:', error instanceof Error ? error.message : error);
        }
      }
      if (!response) await new Promise((resolve) => setTimeout(resolve, 5000));
    }
  };

  void loop();
  console.log('[telegram] polling for staff updates');
}

export function telegramStatus() {
  return { enabled: telegramEnabled(), staffChats: ownerChats().length };
}
