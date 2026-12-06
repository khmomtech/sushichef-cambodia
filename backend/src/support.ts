/**
 * Customer auto-replies for the public Telegram group.
 *
 * This is the customer-facing counterpart to the staff bot in telegram.ts. It
 * answers only from data the app itself uses — branch rows, the opening-hours
 * helper, the delivery fee constant and the order table — so the bot cannot
 * quote a price or a closing time the app disagrees with.
 *
 * Deliberate limits:
 *  - It never invents an answer. No match means "a staff member will reply".
 *  - In a group it never reveals the customer's name, phone or address. Order
 *    codes are short enough to guess, so a stranger must not be able to look up
 *    somebody else's delivery address by typing codes at the bot.
 *  - It never replies to another bot, so two bots in one group cannot loop.
 */
import { db } from './db';
import { aiAnswer, aiEnabled } from './ai';
import { DELIVERY_FEE_CENTS } from './money';
import { statusLabel } from './flow';
import { storeStatus } from './hours';

export type Intent =
  | 'greeting'
  | 'hours'
  | 'branches'
  | 'delivery'
  | 'menu'
  | 'dietary'
  | 'order'
  | 'human'
  | 'thanks'
  | 'unknown';

export type Reply = {
  text: string;
  /** Only set when an order code was found, so the keyboard is never noise. */
  buttons?: { text: string; callback_data: string }[][];
};

/** The branch a chat belongs to: enough to answer for that shop. */
export type BranchScope = {
  id: string;
  name: string;
  address: string;
  phone: string | null;
  openMinutes: number;
  closeMinutes: number;
  lastOrderMinutes: number;
};

/** Chats the bot treats as public, from TELEGRAM_SUPPORT_CHAT_IDS. */
export function supportChats(): string[] {
  return (process.env.TELEGRAM_SUPPORT_CHAT_IDS ?? '')
    .split(',')
    .map((id) => id.trim())
    .filter(Boolean);
}

export function isSupportChat(chatId: string): boolean {
  return supportChats().includes(chatId);
}

/**
 * Sent when a customer writes with a voice note, photo or file.
 *
 * There is no text to detect a language from, so it is written in both. Silence
 * is the one thing this bot must never do: a customer who gets no answer reads
 * it as "the restaurant is not there", not as "the bot cannot hear audio".
 */
export const MEDIA_REPLY = [
  "I can't listen to voice messages or open photos and files yet — please type your question and I will answer right away. 🙏",
  'ខ្ញុំមិនអាចស្តាប់សារសំឡេង ឬបើករូបភាព និងឯកសារបានទេ — សូមវាយសំណួររបស់អ្នក ហើយខ្ញុំនឹងឆ្លើយភ្លាមៗ។ 🙏',
].join('\n\n');

// Three shapes resolve, because a customer may be reading any of them off a
// receipt: `BKK1-251206-007` (branch · business day · running number), the
// same shape from before branches were prefixed (`SC-` instead of a branch),
// and the original random suffix (`SC-ETT7MW`).
const ORDER_CODE = /\b(?:[A-Z0-9]{2,6}-\d{6}-\d{3,5}|SC-[A-Z0-9]{6})\b/i;

/**
 * Keyword classification, kept pure so it can be unit-tested without a database.
 * Matching is on lower-cased substrings because customers do not phrase things
 * consistently; order beats every other intent because a code is unambiguous.
 */
export function classify(raw: string): { intent: Intent; orderCode?: string } {
  const text = raw.toLowerCase();
  const code = raw.match(ORDER_CODE)?.[0]?.toUpperCase();
  if (code) return { intent: 'order', orderCode: code };

  const has = (...words: string[]) => words.some((word) => text.includes(word));

  // Dietary questions are answered without the model: the menu has no dietary
  // labels, so any "this one is vegetarian" claim would be an invention about
  // ingredients — a food-safety claim, not a style preference.
  if (has('vegetarian', 'vegan', 'halal', 'gluten', 'allerg', 'dairy', 'lactose', 'pork', 'បួស', 'អាឡែស៊ី')) {
    return { intent: 'dietary' };
  }

  // Khmer keywords are included because customers here mix scripts freely.
  if (has('open', 'close', 'hour', 'time', 'បើក', 'បិទ', 'ម៉ោង')) return { intent: 'hours' };
  if (has('where', 'branch', 'address', 'location', 'map', 'សាខា', 'អាសយដ្ឋាន', 'ទីតាំង')) {
    return { intent: 'branches' };
  }
  if (has('deliver', 'fee', 'ship', 'ដឹក', 'ថ្លៃដឹក')) return { intent: 'delivery' };
  if (has('menu', 'price', 'order food', 'what do you have', 'ម៉ឺនុយ', 'តម្លៃ')) return { intent: 'menu' };
  if (has('staff', 'human', 'agent', 'manager', 'complain', 'មនុស្ស', 'បុគ្គលិក')) return { intent: 'human' };
  if (has('thank', 'thanks', 'awesome', 'great', 'អរគុណ')) return { intent: 'thanks' };
  if (has('hello', 'hi ', 'hey', 'good morning', 'good evening', 'សួស្តី')) return { intent: 'greeting' };
  return { intent: 'unknown' };
}

function money(cents: number) {
  return `$${(cents / 100).toFixed(2)}`;
}

export type Lang = 'en' | 'km';

/**
 * Khmer script in the message means the customer writes Khmer, so answer in Khmer.
 * Deliberately script-based rather than model-based: it costs nothing and cannot
 * be wrong about which language the customer used.
 */
export function detectLanguage(text: string): Lang {
  return /[\u1780-\u17FF]/.test(text) ? 'km' : 'en';
}

/** Khmer labels for the order states the bot can show. */
const KM_STATUS: Record<string, string> = {
  CONFIRMED: 'បានបញ្ជាក់',
  PREPARING: 'កំពុងចម្អិន',
  READY: 'រួចរាល់',
  DELIVERING: 'កំពុងដឹកជញ្ជូន',
  COMPLETED: 'បានបញ្ចប់',
  CANCELLED: 'បានបោះបង់',
};

const STRINGS = {
  en: {
    openNow: '<b>We are open now.</b>',
    closedNow: '<b>We are closed right now.</b>',
    lastOrderNote: 'Last order is 30 minutes before closing.',
    openUntil: (closesAt: string) => `open until ${closesAt}`,
    closedOpens: (opensAt: string) => `closed — opens at ${opensAt}`,
    noHours: 'Opening hours are not set up yet.',
    branchesTitle: '<b>Our branches</b>',
    noBranches: 'Branch details are not set up yet.',
    deliveryTitle: '<b>Delivery</b>',
    deliveryIntro: (fee: string) => `${fee} within Phnom Penh.`,
    pickupFree: 'Pickup is free — you collect at the branch you choose.',
    deliveryNote: 'Orders are accepted while the branch is open. Delivery time depends on distance.',
    menuTitle: '<b>Our menu</b> is in the app, with photos and prices:',
    menuFooter: 'Open the app → Menu. Prices there are always current.',
    itemManyTitle: '<b>We have these:</b>',
    itemFooter: 'Order in the app → Menu.',
    dietaryIntro:
      "Our menu doesn't label ingredients, so I can't confirm which items are vegetarian, vegan, halal or gluten-free — I don't want to guess about food.",
    dietaryStaff:
      'Our staff can check the exact ingredients for you. Please tell us which branch you are ordering from, or call:',
    humanReply: 'I will pass this to our staff — someone replies here as soon as they are free.',
    humanHint: 'If it is about an order, please include the code (BKK1-251206-007).',
    thanks: 'Thank you! 🙏 Anything else I can help with?',
    greeting: 'Hello! Welcome to <b>Sushi Chef Cambodia</b> 🍣',
    askAbout: 'Ask me about:',
    fallbackIntro: "I'm not sure about that one — I can answer these right away:",
    fallbackStaff: 'For anything else, type <b>staff</b> and a person will reply.',
    orderMissing: (code: string) =>
      `I can't find an order with the code <code>${code}</code>.\nPlease check the code in the app — it looks like BKK1-251206-007.`,
    orderElsewhere: (branch: string) =>
      `That order belongs to another branch — please ask in that branch's group, or message us from the app.\nThis chat answers for <b>${branch}</b>.`,
    modeDelivery: 'Delivery',
    modePickup: 'Pickup',
    topics: [
      'hours — when we are open',
      'branches — address and phone',
      'delivery — fee and area',
      'menu — what we serve',
      'order — paste your code, e.g. BKK1-251206-007',
      'staff — anything else',
    ],
  },
  km: {
    openNow: '<b>ឥឡូវហាងបើកហើយ។</b>',
    closedNow: '<b>ឥឡូវហាងបិទ។</b>',
    lastOrderNote: 'ការកុម្ម៉ង់ចុងក្រោយ គឺ ៣០ នាទីមុនពេលបិទហាង។',
    openUntil: (closesAt: string) => `បើកដល់ម៉ោង ${closesAt}`,
    closedOpens: (opensAt: string) => `បិទ — បើកវិញម៉ោង ${opensAt}`,
    noHours: 'ម៉ោងបើកបិទមិនទាន់បានកំណត់ទេ។',
    branchesTitle: '<b>សាខារបស់យើង</b>',
    noBranches: 'ព័ត៌មានសាខាមិនទាន់បានកំណត់ទេ។',
    deliveryTitle: '<b>ការដឹកជញ្ជូន</b>',
    deliveryIntro: (fee: string) => `គិតថ្លៃ ${fee} ក្នុងភ្នំពេញ។`,
    pickupFree: 'មកយកដោយខ្លួនឯង គឺឥតគិតថ្លៃ — អ្នកមកយកនៅសាខាដែលអ្នកជ្រើសរើស។',
    deliveryNote: 'យើងទទួលការកុម្ម៉ង់ ខណៈពេលសាខាបើក។ រយៈពេលដឹកជញ្ជូនអាស្រ័យលើចម្ងាយ។',
    menuTitle: '<b>ម៉ឺនុយរបស់យើង</b> មាននៅក្នុងកម្មវិធី ជាមួយរូបភាព និងតម្លៃ៖',
    menuFooter: 'បើកកម្មវិធី → Menu។ តម្លៃនៅទីនោះ គឺទាន់សម័យជានិច្ច។',
    itemManyTitle: '<b>យើងមាន៖</b>',
    itemFooter: 'កុម្ម៉ង់នៅក្នុងកម្មវិធី → Menu។',
    dietaryIntro:
      'ម៉ឺនុយរបស់យើងមិនបានចំណាំគ្រឿងផ្សំទេ ដូច្នេះខ្ញុំមិនអាចបញ្ជាក់បានថា មុខណាជាអាហារបួស ឬគ្មាន gluten ទេ — ខ្ញុំមិនចង់ទាយអំពីអាហារទេ។',
    dietaryStaff:
      'បុគ្គលិករបស់យើងអាចពិនិត្យគ្រឿងផ្សំជូនអ្នកបាន។ សូមប្រាប់ថាអ្នកកុម្ម៉ង់ពីសាខាណា ឬទូរស័ព្ទមក៖',
    humanReply: 'ខ្ញុំនឹងផ្ដល់ព័ត៌មាននេះទៅបុគ្គលិក — នរណាម្នាក់នឹងឆ្លើយតបនៅទីនេះឆាប់ៗ។',
    humanHint: 'ប្រសិនបើអំពីការកុម្ម៉ង់ សូមផ្ញើលេខកូដ (BKK1-251206-007) មកជាមួយ។',
    thanks: 'អរគុណ! 🙏 មានអ្វីទៀតទេ?',
    greeting: 'សួស្តី! សូមស្វាគមន៍មកកាន់ <b>Sushi Chef Cambodia</b> 🍣',
    askAbout: 'អ្នកអាចសួរខ្ញុំអំពី៖',
    fallbackIntro: 'ខ្ញុំមិនច្បាស់អំពីរឿងនេះទេ — ខ្ញុំអាចឆ្លើយបានភ្លាមៗ៖',
    fallbackStaff: 'សម្រាប់រឿងផ្សេង សូមវាយ <b>staff</b> ហើយបុគ្គលិកនឹងឆ្លើយតប។',
    orderMissing: (code: string) =>
      `ខ្ញុំរកមិនឃើញការកុម្ម៉ង់ដែលមានលេខកូដ <code>${code}</code> ទេ។\nសូមពិនិត្យលេខកូដក្នុងកម្មវិធី — វាមានទម្រង់ដូច BKK1-251206-007។`,
    orderElsewhere: (branch: string) =>
      `ការកុម្ម៉ង់នេះជារបស់សាខាមួយផ្សេង — សូមសួរនៅក្រុមរបស់សាខានោះ ឬផ្ញើសារមកយើងតាមកម្មវិធី។\nក្រុមនេះឆ្លើយសម្រាប់ <b>${branch}</b>។`,
    modeDelivery: 'ដឹកជញ្ជូន',
    modePickup: 'មកយកខ្លួនឯង',
    topics: [
      'ម៉ោងបើកបិទ',
      'សាខា — អាសយដ្ឋាន និងទូរស័ព្ទ',
      'ការដឹកជញ្ជូន — ថ្លៃ និងតំបន់',
      'ម៉ឺនុយ — អ្វីដែលយើងមាន',
      'ការកុម្ម៉ង់ — ផ្ញើលេខកូដ ដូចជា BKK1-251206-007',
      'staff — រឿងផ្សេងៗ',
    ],
  },
} as const;

function branchLine(
  store: {
    name: string;
    address: string;
    phone: string | null;
    openMinutes: number;
    closeMinutes: number;
    lastOrderMinutes: number;
  },
  lang: Lang,
  now: Date = new Date(),
) {
  const s = STRINGS[lang];
  const status = storeStatus(store, now);
  const when = status.open ? s.openUntil(status.closesAt) : s.closedOpens(status.opensAt);
  const phone = store.phone ? ` · ${store.phone}` : '';
  return `${store.name} — ${store.address}${phone}\n   ${when}`;
}

// A branch as the facts builder and the branch-scoped answers need it. `id` is
// here so a branch's group can be narrowed to its own row.
type StoreRow = BranchScope;

type MenuCategoryRow = {
  name: string;
  items: { name: string; priceCents: number }[];
};

export type ItemRow = { name: string; priceCents: number };

/**
 * Words too common to identify a dish on their own. Kept out of the token match
 * so "do you have sushi" does not resolve to all thirty sushi items, while
 * "maki cheese" still resolves to exactly one.
 */
const GENERIC_TOKENS = new Set([
  'sushi', 'roll', 'rolls', 'maki', 'sashimi', 'temaki', 'set', 'sets',
  'combo', 'bowl', 'rice', 'noodle', 'noodles', 'drink', 'drinks', 'tea',
  'juice', 'salad', 'soup', 'side', 'sides', 'small', 'large', 'regular',
  'special', 'fresh', 'spicy', 'hot', 'cold', 'ice', 'deep', 'fried',
  'grill', 'grilled', 'the', 'and', 'with', 'of', 'a', 'an',
]);

const words = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .split(' ')
    .filter(Boolean);

/**
 * True when two words differ by at most one insertion, deletion or substitution.
 *
 * One edit is the size of a typical speech-to-text slip — "make up" for "maki",
 * "samon" for "salmon". Two edits would start guessing ("chess" is not
 * "cheese"), and a guess about a dish is a guess about a price.
 */
export function withinOneEdit(a: string, b: string): boolean {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1) return false;
  let left = 0;
  let right = 0;
  let edits = 0;
  while (left < a.length && right < b.length) {
    if (a[left] === b[right]) {
      left += 1;
      right += 1;
      continue;
    }
    edits += 1;
    if (edits > 1) return false;
    if (a.length > b.length) left += 1;
    else if (a.length < b.length) right += 1;
    else {
      left += 1;
      right += 1;
    }
  }
  return edits + (a.length - left) + (b.length - right) <= 1;
}

/**
 * Khmer food words → the English token the menu actually uses.
 *
 * Needed because the menu is written in English and Khmer is written without
 * spaces: "តើមានត្រីសាម៉ុងទេ" arrives as a single token, so there is no word to
 * fuzzy-match against "Salmon". Measured live — that question routed to the AI
 * while the same question with "Maki Cheese" in Latin hit the database.
 *
 * Deliberately a hand-made list, not a translator: a wrong translation here is a
 * wrong price. Terms are matched as substrings of the whole message, which is why
 * both spellings of salmon are listed — speech-to-text produced សាម៉ុង for សាម៉ុន.
 */
const KHMER_DISH_TERMS: Record<string, string[]> = {
  សាម៉ុន: ['salmon'],
  សាម៉ុង: ['salmon'],
  ត្រីគល់រាំង: ['tuna'],
  ធូណា: ['tuna'],
  បង្គា: ['shrimp'],
  មឹក: ['squid'],
  ពងត្រី: ['ebiko', 'roe'],
  ជ្រូក: ['pork', 'bacon'],
  មាន់: ['chicken'],
  ទា: ['duck'],
  គោ: ['beef'],
  អាវ៉ូកាដូ: ['avocado'],
  ឈីស: ['cheese'],
  បន្លែ: ['vegetable'],
  ផ្សិត: ['mushroom'],
  ពោត: ['corn'],
  អង្ករ: ['rice'],
  មី: ['noodle'],
  តែ: ['tea'],
  ស៊ុស៊ី: ['sushi'],
  សាស៊ីមី: ['sashimi'],
  ម៉ាគី: ['maki'],
};

/**
 * Append the English equivalent of any Khmer dish word found in the message.
 *
 * "តើមានត្រីសាម៉ុងទេ" becomes "តើមានត្រីសាម៉ុងទេ salmon", so the item matcher sees a
 * word it can look up. The Khmer is left in place — `classify()` still needs it.
 */
export function expandKhmer(text: string): string {
  const found: string[] = [];
  for (const [khmer, english] of Object.entries(KHMER_DISH_TERMS)) {
    if (text.includes(khmer)) found.push(...english);
  }
  return found.length > 0 ? `${text} ${[...new Set(found)].join(' ')}` : text;
}

/**
 * Find the dishes a message is actually asking about.
 *
 * This exists so the most common question in the inbox — "how much is the maki
 * cheese?" — is answered from the database instead of the model. That is both
 * cheaper (no API call) and stricter: a row cannot invent a price.
 *
 * Deliberately conservative. Returning nothing is a safe outcome, because the
 * caller then falls through to the model, which still sees the full menu. So
 * every uncertain case resolves to "no match" rather than to a list of guesses:
 *   - a whole item name in the message is a certain match;
 *   - otherwise every distinctive word of a name must appear in the message,
 *     exactly or within one edit, which is what makes voice notes work;
 *   - with no certain match only the best-scoring group survives, so one
 *     mis-heard word cannot turn a one-dish price into a list of dishes;
 *   - more than `limit` fuzzy hits means the question was generic ("do you have
 *     sushi") and is left to the model, which can summarise a long list. Certain
 *     matches are never dropped by that cap.
 */
export function matchItems(question: string, items: ItemRow[], limit = 6): ItemRow[] {
  // Khmer dish words are translated to the menu's own vocabulary first; without
  // this a Khmer-only dish name can never match an English item.
  const expanded = expandKhmer(question);
  const normalised = ` ${words(expanded).join(' ')} `;
  if (normalised.trim() === '') return [];

  const byName = new Map<string, ItemRow>();
  for (const item of items) byName.set(item.name, item);
  const unique = [...byName.values()];

  // A name said in full is certain. "maki avocado salmon" also contains "maki
  // avocado", and only the longer one is meant, so a name that sits inside
  // another match is dropped below.
  const exact = unique.filter((item) => normalised.includes(` ${words(item.name).join(' ')} `));

  // Fuzzy matches exist so "cheese maki" and "the snak roll" (said as "snak
  // roll") still work. Only the distinctive words count, so a shared word like
  // "sushi" cannot drag the whole menu in.
  const said = new Set(words(expanded));
  const exactWords = new Set(exact.flatMap((item) => words(item.name)));

  const scored: { item: ItemRow; score: number }[] = [];
  for (const item of unique) {
    if (exact.includes(item)) continue;
    const distinctive = words(item.name).filter(
      (word) => word.length >= 3 && !GENERIC_TOKENS.has(word),
    );
    if (distinctive.length === 0) continue;
    // A vaguer dish must not join one that was named outright: asking for the
    // Maki Cheese must not also return the Fresh Cheese just for "cheese".
    if (exact.length > 0 && distinctive.every((word) => exactWords.has(word))) continue;

    // Two points for the word as spoken, one for a near miss. Every distinctive
    // word is required; the score is what decides between two dishes when the
    // question was mis-transcribed.
    let score = 0;
    let matchedEveryWord = true;
    for (const word of distinctive) {
      if (said.has(word)) {
        score += 2;
      } else if ([...said].some((candidate) => withinOneEdit(word, candidate))) {
        score += 1;
      } else {
        matchedEveryWord = false;
        break;
      }
    }
    if (!matchedEveryWord) continue;

    // Generic words are weak evidence alone — that is why they cannot qualify a
    // match — but they decide between two dishes that differ only by them:
    // "maki" against "fresh" is the whole difference between Maki Cheese and
    // Fresh Cheese, so a near-missed generic word has to count or the score ties.
    for (const word of words(item.name)) {
      if (distinctive.includes(word)) continue;
      if (said.has(word)) score += 2;
      else if (word.length >= 3 && [...said].some((candidate) => withinOneEdit(word, candidate))) {
        score += 1;
      }
    }

    scored.push({ item, score });
  }

  // With no certain match, keep only the best-scoring group. Without this, one
  // mis-heard word turns a one-dish price into a list: "make up cheese" matched
  // both Maki Cheese and Fresh Cheese, because "maki" is a generic token and
  // the two names then differed only by a word the customer never said.
  const best = exact.length > 0 ? null : Math.max(0, ...scored.map((entry) => entry.score));
  const fuzzy = scored
    .filter((entry) => best === null || entry.score === best)
    .map((entry) => entry.item);
  // Too many fuzzy hits means the question named nothing in particular.
  const useful = fuzzy.length > limit ? [] : fuzzy;

  return [...exact, ...useful]
    .sort((a, b) => b.name.length - a.name.length)
    .filter(
      (item, index, all) =>
        !all.some(
          (other, otherIndex) =>
            otherIndex < index && other.name.toLowerCase().includes(item.name.toLowerCase()),
        ),
    )
    .slice(0, limit);
}

/**
 * One cached snapshot of the menu and branches, shared by the FACTS block and
 * the item matcher so a single AI answer costs one query instead of two.
 *
 * 60 seconds is short enough that a price edit or a branch closing is never
 * stale for long, and long enough that a burst of messages reuses one read.
 */
type Snapshot = { at: number; stores: StoreRow[]; categories: MenuCategoryRow[] };
const SNAPSHOT_TTL_MS = 60_000;
let snapshot: Snapshot | null = null;

/** Test hook — forget the cached snapshot. */
export function resetMenuCache() {
  snapshot = null;
}

async function loadSnapshot(): Promise<Snapshot> {
  if (snapshot && Date.now() - snapshot.at < SNAPSHOT_TTL_MS) return snapshot;
  const [stores, categories] = await Promise.all([
    db.store.findMany({ orderBy: { isDefault: 'desc' } }),
    db.category.findMany({
      orderBy: { sortOrder: 'asc' },
      include: {
        items: {
          where: { available: true },
          orderBy: { sortOrder: 'asc' },
          select: { name: true, priceCents: true },
        },
      },
    }),
  ]);
  snapshot = { at: Date.now(), stores, categories };
  return snapshot;
}

/**
 * The only facts the AI is allowed to use. Rebuilt from the database, so a price
 * change is reflected within a minute rather than being contradicted by a cached
 * answer.
 *
 * Without `options.question` this lists every item with its exact price — the
 * documented behaviour, and what the tests pin. With a question it sends only
 * the matching categories, which is most of the prompt saving: the full menu is
 * ~1,800 tokens on every call, and the model answers a parking question just as
 * well without it. Omitted items can only ever cost a "the full menu is in the
 * app" reply, never a wrong price — and `pricesAreGrounded()` gets stricter,
 * because it validates against exactly what was sent.
 *
 * Kept as a pure function of its inputs so it can be tested without a database.
 */
export function buildFacts(
  stores: StoreRow[],
  categories: MenuCategoryRow[],
  now: Date = new Date(),
  options: { question?: string } = {},
): string {
  const branches = stores.map((store) => {
    const status = storeStatus(store, now);
    const phone = store.phone ? `, phone ${store.phone}` : '';
    const state = status.open
      ? `open now until ${status.closesAt}`
      : `closed now, opens ${status.opensAt}`;
    return `- ${store.name}: ${store.address}${phone}; ${state}; hours ${status.opensAt}-${status.closesAt}, last order ${status.lastOrderAt}`;
  });

  const menu = options.question ? relevantMenu(categories, options.question) : fullMenu(categories);

  return [
    'BRANCHES:',
    ...branches,
    '',
    `DELIVERY: ${money(DELIVERY_FEE_CENTS)} within Phnom Penh. Pickup is free.`,
    'PAYMENT: pay at the counter, or with the wallet balance in the app.',
    'ORDERING: only through the Sushi Chef Cambodia app. Tell customers to use the app to order.',
    'ORDER CODES: branch, then the business day, then a running number, e.g. BKK1-251206-007. The assistant cannot read or change orders.',
    '',
    'MENU (prices in USD):',
    ...menu,
    '',
    `TIME NOW: ${now.toISOString()} (Asia/Phnom_Penh is +07:00).`,
  ].join('\n');
}

function fullMenu(categories: MenuCategoryRow[]): string[] {
  return categories.map((category) => {
    if (category.items.length === 0) return `- ${category.name}: (nothing available right now)`;
    // Every item is listed with its exact price. An earlier version gave only a
    // category price range, and the model filled the gap by inventing a
    // "Vegetable California Roll" at a price that does not exist.
    const items = category.items.map((item) => `${item.name} ${money(item.priceCents)}`).join(', ');
    return `- ${category.name}: ${items}`;
  });
}

/** Caps that bound the prompt no matter how large the menu grows. */
const CATEGORY_LIMIT = 3;
const ITEMS_PER_CATEGORY = 12;

/**
 * The menu section for a specific question: the categories that mention what the
 * customer asked about, plus a one-line index of everything else so the model can
 * still point at the right category.
 */
function relevantMenu(categories: MenuCategoryRow[], question: string): string[] {
  const said = new Set(words(question).filter((word) => word.length >= 3));

  const scored = categories
    .filter((category) => category.items.length > 0)
    .map((category) => {
      let score = 0;
      // A category named in the question is a stronger signal than one item word.
      for (const word of words(category.name)) if (said.has(word)) score += 2;
      for (const item of category.items) {
        if (words(item.name).some((word) => word.length >= 3 && said.has(word))) score += 1;
      }
      return { category, score };
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, CATEGORY_LIMIT);

  const index = `ALL CATEGORIES (item count): ${categories
    .map((category) => `${category.name} (${category.items.length})`)
    .join(', ')}`;

  if (scored.length === 0) {
    return ['(No category matched this question — prices are in the app.)', '', index];
  }

  const lines = scored.map(({ category }) => {
    const shown = category.items.slice(0, ITEMS_PER_CATEGORY);
    const hidden = category.items.length - shown.length;
    const list = shown.map((item) => `${item.name} ${money(item.priceCents)}`).join(', ');
    return `- ${category.name}: ${list}${hidden > 0 ? ` (+${hidden} more, price in the app)` : ''}`;
  });
  return [...lines, '', index];
}

async function factsFromDb(now: Date, question?: string, branch?: BranchScope | null) {
  const { stores, categories } = await loadSnapshot();
  // A branch's group gets that branch as the only branch in the facts, so the
  // model cannot answer "we are open until 22:00" while quoting another shop's
  // clock. The menu is the same everywhere, so it stays whole.
  const scoped = branch ? stores.filter((store) => store.id === branch.id) : stores;
  return buildFacts(scoped.length > 0 ? scoped : stores, categories, now, { question });
}

async function itemsFrom(question: string): Promise<ItemRow[]> {
  const { categories } = await loadSnapshot();
  return matchItems(
    question,
    categories.flatMap((category) => category.items),
  );
}

/**
 * True when every amount the model mentions actually appears in the FACTS.
 *
 * This is the cheapest reliable guard against a model quoting a price we never
 * gave it: the first live answer invented "$3.00 to $3.50" for California rolls
 * that cost $5.90 and $6.90. A wrong price is worse than "a staff member will
 * reply", so anything unverified is discarded.
 */
export function pricesAreGrounded(answer: string, facts: string): boolean {
  const quoted = answer.match(/\$\d+(?:\.\d{1,2})?/g) ?? [];
  for (const amount of quoted) {
    const normalised = `$${Number(amount.slice(1)).toFixed(2)}`;
    if (!facts.includes(normalised)) return false;
  }
  return true;
}

/**
 * A Khmer answer must be written in Khmer script only.
 *
 * The model has already produced `ណິហ្គិរី` — a Khmer word with Lao vowel and
 * consonant marks inside it — and `បas!` mixing Latin. That reads as broken
 * script to a Cambodian customer, so it is discarded rather than sent.
 */
export function scriptIsClean(answer: string, lang: Lang): boolean {
  if (lang !== 'km') return true;
  // U+0E00–U+0EFF covers Thai and Lao, which must never appear inside Khmer.
  return !/[\u0E00-\u0EFF]/.test(answer);
}

/** Telegram HTML mode chokes on a bare `&`, and two dish names contain one. */
function escapeHtml(text: string) {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/**
 * The answer for a question that named a specific dish. Prices come from the
 * row, so this path cannot quote something the app does not charge.
 */
export function itemsReply(items: ItemRow[], lang: Lang): Reply {
  const s = STRINGS[lang];
  const line = (item: ItemRow) => `${escapeHtml(item.name)} — ${money(item.priceCents)}`;
  if (items.length === 1) {
    return { text: [line(items[0]), s.itemFooter].join('\n') };
  }
  return {
    text: [
      s.itemManyTitle,
      ...items.map((item) => `- ${line(item)}`),
      '',
      s.itemFooter,
    ].join('\n'),
  };
}

/**
 * Append what the bot heard to an answer, so a voice transcript is visible.
 *
 * A mis-heard word is invisible otherwise: the customer gets a confident answer
 * to a question they did not ask and has no way to see why. Echoing the
 * transcript also makes the answer's language self-evident, which is what people
 * mean when they ask why a reply came back in the wrong language.
 *
 * Language-neutral on purpose — a mic emoji and a quote need no translation.
 */
export function withTranscript(text: string, transcript?: string): string {
  const heard = transcript?.trim();
  if (!heard) return text;
  const escaped = heard.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return `${text}\n\n<i>🎤 ${escaped.slice(0, 300)}</i>`;
}

/**
 * Builds the reply for one customer message.
 *
 * `inGroup` decides how much about an order is disclosed: a private chat is
 * assumed to be its owner, a group is not.
 */
export async function replyTo(
  text: string,
  options: {
    now?: Date;
    inGroup?: boolean;
    lang?: Lang;
    /**
     * The branch this chat belongs to, when it is a branch's own group. Answers
     * then speak for that shop — its hours, its phone, its orders — instead of
     * listing all four and leaving the customer to work out which is theirs.
     */
    branch?: BranchScope | null;
    /** Recent turns, oldest first. Only the AI branch uses them. */
    history?: { role: 'user' | 'assistant'; content: string }[];
  } = {},
): Promise<Reply> {
  const now = options.now ?? new Date();
  const branch = options.branch ?? null;
  // The customer's own language decides the answer, not the restaurant's.
  const lang = options.lang ?? detectLanguage(text);
  const s = STRINGS[lang];
  const topics = s.topics.join('\n');
  const { intent, orderCode } = classify(text);

  switch (intent) {
    case 'order': {
      const order = await db.order.findUnique({
        where: { code: orderCode },
        include: { store: true },
      });
      if (!order) {
        return { text: s.orderMissing(orderCode ?? '') };
      }
      // A branch's group answers for its own orders. Confirming that somebody
      // else's order exists is not this chat's business, and a customer who
      // asks in the wrong group needs to be told, not confused.
      if (branch && order.storeId !== branch.id) {
        return { text: s.orderElsewhere(branch.name) };
      }
      const status =
        lang === 'km'
          ? (KM_STATUS[order.status] ?? order.status)
          : statusLabel(order.status, order.mode);
      const lines = [
        `<b>${order.code}</b> — ${status}`,
        `${order.mode === 'DELIVERY' ? s.modeDelivery : s.modePickup} · ${money(order.totalCents)}`,
        `🏪 ${order.store.name}`,
      ];
      // A group is public: never print the customer's name, number or address.
      if (!options.inGroup) {
        lines.push(`👤 ${order.contactName} · ${order.contactPhone}`);
        if (order.address) lines.push(`📍 ${order.address}`);
      }
      return { text: lines.join('\n') };
    }

    case 'hours': {
      // In a branch's group the answer is that branch: its clock decided whether
      // this shop is open, and the other three are not what was asked.
      if (branch) {
        const status = storeStatus(branch, now);
        return {
          text: [
            status.open ? s.openNow : s.closedNow,
            '',
            branchLine(branch, lang, now),
            '',
            s.lastOrderNote,
          ].join('\n'),
        };
      }
      const stores = await db.store.findMany({ orderBy: { isDefault: 'desc' } });
      if (stores.length === 0) return { text: s.noHours };
      const anyOpen = stores.some((store) => storeStatus(store, now).open);
      return {
        text: [
          anyOpen ? s.openNow : s.closedNow,
          '',
          ...stores.map((store) => branchLine(store, lang)),
          '',
          s.lastOrderNote,
        ].join('\n'),
      };
    }

    case 'branches': {
      const stores = await db.store.findMany({ orderBy: { isDefault: 'desc' } });
      if (branch) {
        // This chat is one shop: answer with it first, then where the others
        // are, because a customer here may still be choosing.
        const others = stores.filter((store) => store.id !== branch.id);
        return {
          text: [
            s.branchesTitle,
            '',
            branchLine(branch, lang, now),
            ...(others.length > 0 ? ['', ...others.map((store) => branchLine(store, lang, now))] : []),
          ].join('\n'),
        };
      }
      if (stores.length === 0) return { text: s.noBranches };
      return {
        text: [s.branchesTitle, '', ...stores.map((store) => branchLine(store, lang))].join('\n'),
      };
    }

    case 'delivery':
      return {
        text: [
          `${s.deliveryTitle} ${s.deliveryIntro(money(DELIVERY_FEE_CENTS))}`,
          s.pickupFree,
          '',
          s.deliveryNote,
        ].join('\n'),
      };

    case 'menu': {
      // "how much is the maki cheese" lands here because of the word "price" or
      // "menu". Answering with the real row is free and exact; the generic menu
      // pointer is only for questions that name no dish at all.
      const named = await itemsFrom(text);
      if (named.length > 0) return itemsReply(named, lang);
      return {
        text: [s.menuTitle, 'https://sushichefcambodia.com', '', s.menuFooter].join('\n'),
      };
    }

    case 'dietary': {
      // Deliberately refuses to classify items. Nothing in the menu data says
      // which items are vegetarian, vegan, halal or gluten-free, and guessing
      // wrong is a food-safety problem, not a wording problem.
      const stores = branch
        ? [branch]
        : await db.store.findMany({ orderBy: { isDefault: 'desc' } });
      const phones = stores
        .filter((store) => store.phone)
        .map((store) => `\n   ${store.name}: ${store.phone}`)
        .join('');
      return {
        text: [s.dietaryIntro, '', s.dietaryStaff, phones].join('\n'),
      };
    }

    case 'human':
      return {
        text: [s.humanReply, '', s.humanHint].join('\n'),
      };

    case 'thanks':
      return { text: s.thanks };

    case 'greeting':
      return {
        text: [s.greeting, '', s.askAbout, topics].join('\n'),
      };

    default: {
      // A question that named a dish is answered from the database, before the
      // model is paid to guess at it.
      const named = await itemsFrom(text);
      if (named.length > 0) return itemsReply(named, lang);

      // The rest of the long tail goes to the model, grounded in live facts. With
      // no key configured, or the provider down, this falls through to the topic
      // list rather than leaving the customer on read.
      if (aiEnabled()) {
        const facts = await factsFromDb(now, text, branch);
        const answer = await aiAnswer(text, facts, options.history ?? []);
        if (answer && pricesAreGrounded(answer, facts) && scriptIsClean(answer, lang)) {
          return { text: answer };
        }
        if (answer) {
          console.warn(
            '[support] discarded an AI answer: unverified price or mixed-script Khmer',
          );
        }
      }
      return {
        text: [s.fallbackIntro, topics, '', s.fallbackStaff].join('\n'),
      };
    }
  }
}
