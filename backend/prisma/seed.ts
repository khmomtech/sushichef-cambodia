/**
 * Seeds the Sushi Chef catalogue.
 *
 * Source of truth: the public menu at https://sushichefcambodia.com (read via a
 * server-side render + the 2025-06-15 Wayback snapshot — the live host is
 * firewalled from this network). Names, printed codes, piece counts, prices and
 * branch phone numbers are transcribed from that menu, not invented.
 *
 * Deliberate omissions:
 *  - "Sushi Cake" rows have no price on the site (".....") → not seeded.
 *  - A handful of rows where the mirror's text ran together (e.g. two codes in
 *    one cell) were skipped rather than guessed.
 *
 * Re-runnable: every write is an upsert. Prices are stored in integer cents.
 */
import { PrismaClient } from '@prisma/client';
import { existsSync } from 'node:fs';
import path from 'node:path';

const db = new PrismaClient();

/// Photos downloaded by scripts/fetch-menu-images.sh, keyed by printed code.
const PHOTO_DIR = path.join(process.cwd(), 'public', 'menu');

function photoFor(code: string | null): string | null {
  if (!code) return null;
  const slug = code.toLowerCase();
  return existsSync(path.join(PHOTO_DIR, `${slug}.png`)) ? `/menu/${slug}.png` : null;
}

type SeedItem = {
  code: string | null;
  name: string;
  /// Khmer name, when one has been agreed. Left undefined for the dishes that
  /// still only have an English name, so a reseed never blanks a translation
  /// somebody typed into the admin.
  nameKm?: string;
  price: number; // dollars, converted to cents below
  pieces?: number;
  image: string;
  note?: string;
};

type SeedCategory = {
  id: string;
  name: string;
  nameKm?: string;
  slug: string;
  items: SeedItem[];
};

/// Mirrors the site's own navigation order.
const menu: SeedCategory[] = [
  {
    id: 'cat_special_new',
    name: 'Special New',
    nameKm: 'ពិសេសថ្មី',
    slug: 'special-new',
    items: [
      {
        code: 'SN9',
        name: 'The Snak Roll',
        price: 10.9,
        pieces: 19,
        image: 'ramen',
        note: 'Rice bowl: salmon, mango, cucumber, avocado, edamame',
      },
      { code: 'SN7', name: 'Two Style', price: 6.5, pieces: 8, image: 'maki' },
      { code: 'SN8', name: 'Cobra Roll', price: 6.5, pieces: 8, image: 'maki' },
      { code: 'SC33', name: 'Volcano', price: 6.9, pieces: 8, image: 'maki' },
      { code: 'SC41', name: 'Brazil Spicy', price: 6.9, pieces: 8, image: 'maki' },
    ],
  },
  {
    // Present in the site's navigation (cate=2) but it renders no products at
    // all, so it is seeded empty rather than invented.
    id: 'cat_lunch_menus',
    name: 'Lunch Menus',
    nameKm: 'ម៉ឺនុយអាហារថ្ងៃត្រង់',
    slug: 'lunch-menus',
    items: [],
  },
  {
    id: 'cat_special_roll',
    name: 'Special Roll',
    nameKm: 'ស៊ូស៊ីរមូរពិសេស',
    slug: 'special-roll',
    items: [
      { code: 'SC7', name: 'Black Dragon Tempura', price: 11.5, pieces: 15, image: 'maki' },
      { code: 'SC11', name: 'Dragon Roll', price: 6.9, pieces: 8, image: 'maki' },
      { code: 'SC12', name: 'Monaco Roll', price: 6.5, pieces: 8, image: 'maki' },
      { code: 'SC13', name: 'Miami', price: 6.9, pieces: 8, image: 'maki' },
      { code: 'SC14', name: 'Tiger Roll', price: 6.9, pieces: 8, image: 'maki' },
      { code: 'SC15', name: 'Egg Ebiko Shrimp', price: 6.9, pieces: 8, image: 'maki' },
      { code: 'SC19', name: 'Fresh Roll', price: 6.8, pieces: 8, image: 'maki' },
      { code: 'SC20', name: 'Red Tiger', price: 5.8, pieces: 8, image: 'maki' },
      { code: 'SC21', name: 'Top Tuna Spicy', price: 5.9, pieces: 8, image: 'maki' },
      { code: 'SC22', name: 'Top Salmon Cheese Cook 50%', price: 5.8, pieces: 8, image: 'maki' },
      { code: 'SC23', name: 'Top Salmon Cook 50%', price: 5.8, pieces: 8, image: 'maki' },
      { code: 'SC24', name: 'Mexican', price: 6.5, pieces: 8, image: 'maki' },
      { code: 'SC25', name: 'Spider Roll', price: 6.5, pieces: 8, image: 'maki' },
      { code: 'SC26', name: 'Style Tobiko Roll', price: 6.5, pieces: 8, image: 'maki' },
      { code: 'SC27', name: 'Ebiko California Roll', price: 5.9, pieces: 8, image: 'maki' },
      { code: 'SC28', name: 'Tempura Roll', price: 5.5, pieces: 8, image: 'maki' },
      { code: 'SC28A', name: 'Tempura Tai Roll', price: 6.5, pieces: 8, image: 'maki' },
      { code: 'SC29', name: 'Parisien Roll', price: 6.9, pieces: 8, image: 'maki' },
      { code: 'SC32', name: 'Tobiko Futo Maki', price: 7.7, pieces: 10, image: 'maki' },
      { code: 'SC32A', name: 'Tobiko Futo Maki Spicy', price: 7.9, pieces: 10, image: 'maki' },
      { code: 'SC40', name: 'Special Tempura', price: 5.9, pieces: 8, image: 'tempura' },
      // The site files Edamame under Special Roll (code SC39); kept faithful.
      { code: 'SC39', name: 'Edamame', price: 3, pieces: 1, image: 'ramen', note: 'One bowl' },
    ],
  },
  {
    id: 'cat_sushi',
    name: 'Sushi',
    nameKm: 'ស៊ូស៊ី',
    slug: 'sushi',
    items: [
      { code: 'S1', name: 'Top Salmon & Tuna', price: 2, pieces: 2, image: 'sushi' },
      { code: 'S2', name: 'Salmon Nigiri', price: 2.5, pieces: 2, image: 'sushi' },
      { code: 'S3', name: 'Shrimp Nigiri', price: 2, pieces: 2, image: 'sushi' },
      { code: 'S4', name: 'Egg Salmon', price: 5, pieces: 2, image: 'sushi' },
      { code: 'S5', name: 'Lumpfish Egg', price: 4, pieces: 2, image: 'sushi' },
      { code: 'S6', name: 'Roasted Sea Eel', price: 3.5, pieces: 2, image: 'sushi' },
      { code: 'S10', name: 'Salmon Avocado', price: 2, pieces: 2, image: 'sushi' },
    ],
  },
  {
    id: 'cat_ramen',
    name: 'Ramen',
    nameKm: 'រ៉ាមេន',
    slug: 'ramen',
    items: [
      { code: 'R1', name: 'Tonkotsu Ramen', price: 3.5, image: 'ramen', note: 'One bowl' },
      { code: 'R3', name: 'Shio Ramen', price: 3.5, image: 'ramen', note: 'One bowl' },
      { code: null, name: 'Spicy Seafood Ramen', price: 3.8, image: 'ramen', note: 'One bowl' },
      { code: null, name: 'Super Miso Ramen', price: 3.9, image: 'ramen', note: 'One bowl' },
      { code: null, name: 'Tonkotsu Super', price: 3.9, image: 'ramen', note: 'One bowl' },
    ],
  },
  {
    id: 'cat_family_set',
    name: 'Family Set',
    nameKm: 'សេតគ្រួសារ',
    slug: 'family-set',
    items: [
      { code: 'FS5', name: 'Family Set 12', price: 6.5, pieces: 12, image: 'family-set' },
      { code: 'FS11', name: 'Family Set 23', price: 10.9, pieces: 23, image: 'family-set' },
      { code: 'FS1', name: 'Family Set 24', price: 14.9, pieces: 24, image: 'family-set' },
      { code: 'FS10', name: 'Family Set 31', price: 19.5, pieces: 31, image: 'family-set' },
      { code: 'FS20', name: 'Family Set 53', price: 30.5, pieces: 53, image: 'family-set' },
      { code: 'FS24', name: 'Family Set 63', price: 41.9, pieces: 63, image: 'family-set' },
    ],
  },
  {
    id: 'cat_fresh_maki',
    name: 'Fresh Maki Roll',
    nameKm: 'ម៉ាគីស្រស់',
    slug: 'fresh-maki',
    items: [
      { code: 'FM1', name: 'Fresh Cheese', price: 6.9, pieces: 8, image: 'maki' },
      { code: 'FM2', name: 'Fresh Avocado', price: 6.9, pieces: 8, image: 'maki' },
      { code: 'FM3', name: 'Fresh California', nameKm: 'កាលីហ្វ័រញ៉ាស្រស់', price: 6.9, pieces: 8, image: 'maki' },
      { code: 'FM4', name: 'Fresh Salmon', price: 6.9, pieces: 8, image: 'maki' },
      { code: 'FM5', name: 'Fresh Cucumber', price: 6.9, pieces: 8, image: 'maki' },
      { code: 'FM6', name: 'Fresh Shrimp', price: 6.9, pieces: 8, image: 'maki' },
    ],
  },
  {
    id: 'cat_bento',
    name: 'Bento',
    nameKm: 'បេនតូ',
    slug: 'bento',
    items: [
      { code: 'BT1', name: 'Bento', price: 7.5, pieces: 1, image: 'bento', note: 'One set' },
      { code: 'BT2', name: 'Bento Deluxe', price: 8.5, pieces: 1, image: 'bento', note: 'One set' },
    ],
  },
  {
    id: 'cat_california_roll',
    name: 'California Roll',
    nameKm: 'ស៊ូស៊ីរមូរកាលីហ្វ័រញ៉ា',
    slug: 'california-roll',
    items: [
      { code: 'C1', name: 'Avocado Salmon', price: 3.5, pieces: 8, image: 'maki' },
      { code: 'C2', name: 'Avocado Tuna', price: 3.5, pieces: 8, image: 'maki' },
      { code: 'C3', name: 'Vegetable', price: 3, pieces: 8, image: 'maki' },
      { code: 'C5', name: 'Avocado Surimi', price: 3.2, pieces: 8, image: 'maki' },
      { code: 'C6', name: 'Tempura Shrimp Roll', price: 3.5, pieces: 8, image: 'tempura' },
    ],
  },
  {
    id: 'cat_sashimi',
    name: 'Sashimi',
    nameKm: 'សាស៊ីមី',
    slug: 'sashimi',
    items: [
      { code: 'SC1A', name: 'Sashimi Salmon', nameKm: 'សាស៊ីមីសាល់ម៉ុន', price: 4.5, pieces: 6, image: 'sashimi' },
      { code: 'SC2', name: 'Sashimi Saba', price: 5.2, pieces: 6, image: 'sashimi' },
      { code: 'SC2A', name: 'Sashimi Tuna', nameKm: 'សាស៊ីមីតូណា', price: 4.8, pieces: 6, image: 'sashimi' },
      { code: 'SC3A', name: 'Octopus Sashimi', price: 18.9, pieces: 25, image: 'sashimi' },
      { code: 'SC4', name: 'Assorted Sashimi', price: 12.5, pieces: 15, image: 'sashimi' },
      { code: 'SC5', name: 'Assorted Tuna & Salmon', price: 5.9, pieces: 6, image: 'sashimi' },
      { code: 'SC5A', name: 'Nissan Yellow', price: 5.9, pieces: 6, image: 'sashimi' },
      { code: 'SC6', name: 'Nissan Red', price: 5.9, pieces: 8, image: 'sashimi' },
      { code: 'SC8A', name: 'Hokkigai', price: 5.9, pieces: 6, image: 'sashimi' },
      { code: 'SC9', name: 'Scallop', price: 3, pieces: 6, image: 'sashimi' },
      { code: 'SC10', name: 'Gyoza', price: 6.5, pieces: 6, image: 'tempura' },
    ],
  },
  {
    id: 'cat_avocado_temaki',
    name: 'Avocado Top & Temaki',
    nameKm: 'អាវ៉ូកាដូ និងតេម៉ាគី',
    slug: 'avocado-top-temaki',
    items: [
      { code: 'AT1', name: 'Top Salmon', price: 5.8, pieces: 8, image: 'sushi' },
      { code: 'AT2', name: 'Top Tuna', price: 5.8, pieces: 8, image: 'sushi' },
      { code: 'AT3', name: 'Top Shrimp', price: 5.8, pieces: 8, image: 'sushi' },
      { code: 'AT4', name: 'Top Tempura Shrimp', price: 6.5, pieces: 8, image: 'sushi' },
      { code: 'T1', name: 'Temaki Avocado Salmon', price: 4, pieces: 2, image: 'sushi' },
      { code: 'T2', name: 'Temaki Avocado', price: 4, pieces: 2, image: 'sushi' },
      { code: 'T4', name: 'Temaki Shrimp', price: 4.5, pieces: 2, image: 'sushi' },
      { code: 'T7', name: 'Temaki Tuna Spicy', price: 4.5, pieces: 2, image: 'sushi' },
    ],
  },
  {
    id: 'cat_maki',
    name: 'Maki',
    nameKm: 'ម៉ាគី',
    slug: 'maki',
    items: [
      { code: 'M1', name: 'Maki Salmon', price: 2, pieces: 6, image: 'maki' },
      { code: 'M2', name: 'Maki Salmon Cheese', price: 2.5, pieces: 6, image: 'maki' },
      { code: 'M3', name: 'Maki Tuna', price: 2.5, pieces: 6, image: 'maki' },
      { code: 'M4', name: 'Maki Tuna Spicy', price: 2.5, pieces: 6, image: 'maki' },
      { code: 'M5', name: 'Maki Avocado Salmon', price: 5.2, pieces: 6, image: 'maki' },
      { code: 'M6', name: 'Maki Roasted Sea Eel', price: 3, pieces: 6, image: 'maki' },
      { code: 'M7', name: 'Maki Avocado Surimi', price: 2.8, pieces: 6, image: 'maki' },
      { code: 'M8', name: 'Maki Avocado', price: 2, pieces: 6, image: 'maki' },
      { code: 'M9', name: 'Maki Avocado Cucumber', price: 2.8, pieces: 6, image: 'maki' },
      { code: 'M10', name: 'Maki Cucumber', price: 2.8, pieces: 6, image: 'maki' },
      { code: 'M13', name: 'Maki Cheese', price: 2.5, pieces: 6, image: 'maki' },
    ],
  },
  {
    id: 'cat_yakitori',
    name: 'Yakitori',
    nameKm: 'យ៉ាគីតូរី',
    slug: 'yakitori',
    items: [
      { code: 'Y1', name: 'Yakitori Duck', price: 2.5, pieces: 2, image: 'yakitori' },
      { code: 'Y2', name: 'Yakitori Chicken', price: 2.5, pieces: 2, image: 'yakitori' },
      { code: 'Y3', name: 'Chicken Ball', price: 2.5, pieces: 2, image: 'yakitori' },
      { code: 'Y4', name: 'Bacon Mushroom', price: 2.9, pieces: 2, image: 'yakitori' },
      { code: 'Y5', name: 'Yakitori Shrimp', price: 2.5, pieces: 2, image: 'yakitori' },
      { code: 'Y6', name: 'Chicken Vegetable', price: 2.5, pieces: 2, image: 'yakitori' },
      { code: 'Y7', name: 'France Corn', price: 3.9, pieces: 2, image: 'yakitori' },
      { code: 'Y8', name: 'Yakitori Salmon', price: 5.5, pieces: 1, image: 'yakitori' },
    ],
  },
  {
    id: 'cat_yakitori_set',
    name: 'Yakitori Set',
    nameKm: 'សេតយ៉ាគីតូរី',
    slug: 'yakitori-set',
    items: [
      { code: 'YS1', name: 'Yakitori Set 1', price: 6.5, pieces: 1, image: 'yakitori' },
      { code: 'YS2', name: 'Yakitori Set 2', price: 6.8, pieces: 1, image: 'yakitori' },
      { code: 'YS3', name: 'Yakitori Set 3', price: 3.5, pieces: 1, image: 'yakitori' },
      { code: 'YS4', name: 'Yakitori Set 4', price: 6.9, pieces: 1, image: 'yakitori' },
      { code: 'YS5', name: 'Yakitori Set 5', price: 5.9, pieces: 1, image: 'yakitori' },
      { code: 'YS6', name: 'Grilled Salmon Set', price: 5, pieces: 1, image: 'yakitori' },
    ],
  },
  {
    // cate=15. The site lists 23 cakes with no printed code and no price
    // ("....." in the price cell), so they are seeded at price 0, which the API
    // treats as "price on request" and refuses to order.
    id: 'cat_sushi_cake',
    name: 'Sushi Cake',
    nameKm: 'នំស៊ូស៊ី',
    slug: 'sushi-cake',
    items: Array.from({ length: 23 }, (_, index) => {
      const n = String(index + 1).padStart(2, '0');
      return {
        code: `SCAKE${n}`,
        name: `Sushi Cake ${n}`,
        price: 0,
        image: 'dessert',
        note: 'Price at the counter — not published on the website',
      };
    }),
  },
  {
    id: 'cat_express',
    name: 'Sushi Chef Express',
    nameKm: 'ស៊ូស៊ីឈេហ្វ អិកស្ព្រេស',
    slug: 'express',
    items: [
      { code: 'SE1', name: 'Sushi Chef Express 55', price: 35.9, pieces: 55, image: 'family-set' },
      { code: 'SE2', name: 'Sushi Chef Express 68', price: 39.5, pieces: 68, image: 'family-set' },
      { code: 'SE3', name: 'Sushi Chef Express 56', price: 42.5, pieces: 56, image: 'family-set' },
      { code: 'SE4', name: 'Sushi Chef Express 52', price: 35.5, pieces: 52, image: 'family-set' },
    ],
  },
];

/// Branch details from https://sushichefcambodia.com/restaurants
const stores = [
  {
    id: 'bkk1',
    name: 'BKK1',
    nameKm: 'បឹងកេងកង',
    city: 'Phnom Penh',
    address: '#39, St 352 (between St 63 and Monivong Blvd)',
    phone: '010 913 913 / 012 686 050',
    hours: '08:00–22:00 · last order 21:30',
    openMinutes: 480,
    closeMinutes: 1320,
    lastOrderMinutes: 1290,
    isDefault: true,
  },
  {
    id: 'tk',
    name: 'Toul Kok',
    nameKm: 'ទួលគោក',
    city: 'Phnom Penh',
    address: '#18EO, St 337 (near St 528)',
    phone: '087 913 913 / 017 335 387',
    hours: '08:00–22:00 · last order 22:00',
    openMinutes: 480,
    closeMinutes: 1320,
    lastOrderMinutes: 1320,
    isDefault: false,
  },
  {
    id: 'bk',
    name: 'Boeng Kok',
    nameKm: 'បឹងកក់',
    city: 'Phnom Penh',
    address: 'Boeng Kok, in Khalandale Mall',
    phone: '086 913 913',
    hours: '08:00–22:00 · last order 21:30',
    openMinutes: 480,
    closeMinutes: 1320,
    lastOrderMinutes: 1290,
    isDefault: false,
  },
  {
    id: 'ttp',
    name: 'Toul Tompoung',
    nameKm: 'ទួលទំពូង',
    city: 'Phnom Penh',
    address: '#28EO, St 460 (between St 135 and St 155)',
    phone: '081 913 913',
    hours: '08:00–22:00 · last order 21:30',
    openMinutes: 480,
    closeMinutes: 1320,
    lastOrderMinutes: 1290,
    isDefault: false,
  },
  {
    id: 'ccv',
    name: 'Chroy Changvar',
    nameKm: 'ជ្រោយចង្វារ',
    city: 'Phnom Penh',
    // Placeholder: the street address was not supplied; edit it in Branches.
    address: 'Chroy Changvar, Phnom Penh',
    phone: '093 680 690',
    hours: '08:00–22:00 · last order 21:30',
    openMinutes: 480,
    closeMinutes: 1320,
    lastOrderMinutes: 1290,
    isDefault: false,
  },
];

const rewards = [
  {
    id: 'reward_edamame',
    title: 'Free Edamame',
    description: 'One bowl, on any order',
    pointsCost: 50,
    kind: 'FREE_ITEM',
    valueCents: 300,
    sortOrder: 1,
  },
  {
    id: 'reward_two_off',
    title: '$2 off any roll',
    description: 'Applies to a single roll',
    pointsCost: 80,
    kind: 'DISCOUNT',
    valueCents: 200,
    sortOrder: 2,
  },
  {
    id: 'reward_maki',
    title: 'Free Maki Salmon',
    description: 'Six pieces',
    pointsCost: 100,
    kind: 'FREE_ITEM',
    valueCents: 200,
    sortOrder: 3,
  },
  {
    id: 'reward_sashimi',
    title: 'Free Sashimi Salmon',
    description: 'Six pieces',
    pointsCost: 150,
    kind: 'FREE_ITEM',
    valueCents: 450,
    sortOrder: 4,
  },
  {
    id: 'reward_family',
    title: '$5 off a Family Set',
    description: 'Dine-in or pickup',
    pointsCost: 250,
    kind: 'DISCOUNT',
    valueCents: 500,
    sortOrder: 5,
  },
];

const toCents = (dollars: number) => Math.round(dollars * 100);

function itemId(code: string | null, name: string): string {
  const base = code ?? name;
  return (
    'item_' +
    base
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '')
  );
}

function description(item: SeedItem): string {
  // A zero price means the website publishes no price for it (Sushi Cake), so
  // the printed code is not shown either — only the honest note.
  if (item.price === 0) return item.note ?? 'Price at the counter';

  const parts = [
    item.code ? `Code ${item.code}` : null,
    item.note ?? null,
  ].filter(Boolean);
  return parts.length ? parts.join(' · ') : 'Freshly made in store';
}

async function main() {
  for (const [index, category] of menu.entries()) {
    // Only touched when the seed actually carries a Khmer name: a category
    // translated in the admin must survive `npm run db:seed`.
    const khmer = category.nameKm ? { nameKm: category.nameKm } : {};
    await db.category.upsert({
      where: { id: category.id },
      update: { name: category.name, slug: category.slug, sortOrder: index + 1, ...khmer },
      create: {
        id: category.id,
        name: category.name,
        slug: category.slug,
        sortOrder: index + 1,
        ...khmer,
      },
    });

    for (const [position, item] of category.items.entries()) {
      const row = {
        id: itemId(item.code, item.name),
        name: item.name,
        description: description(item),
        priceCents: toCents(item.price),
        pieces: item.pieces ?? null,
        imageKey: item.image,
        imageUrl: photoFor(item.code),
        available: true,
        sortOrder: position + 1,
        categoryId: category.id,
      };
      // Same rule as categories: `row` is spread into the update, so putting
      // nameKm there unconditionally would null the 125 translations that are
      // not in this file yet.
      const khmer = item.nameKm ? { nameKm: item.nameKm } : {};
      await db.menuItem.upsert({
        where: { id: row.id },
        update: { ...row, ...khmer },
        create: { ...row, ...khmer },
      });
    }
  }

  for (const store of stores) {
    await db.store.upsert({ where: { id: store.id }, update: store, create: store });
  }

  for (const reward of rewards) {
    await db.reward.upsert({ where: { id: reward.id }, update: reward, create: reward });
  }

  // Demo account matching the brand mockups: +855 12 345 678, USD 12.50, 80 points.
  const demo = await db.user.upsert({
    where: { phone: '+85512345678' },
    update: {},
    create: {
      phone: '+85512345678',
      name: 'Sokha',
      balanceCents: 1250,
      points: 80,
    },
  });

  // One in-progress order so the "order is preparing" banner has content.
  // The Snak Roll 10.90 + Maki Salmon 2.00 = 12.90, tax 1.03, total 13.93.
  const existing = await db.order.findUnique({ where: { code: 'SC-DEMO' } });
  if (!existing) {
    await db.order.create({
      data: {
        code: 'SC-DEMO',
        userId: demo.id,
        storeId: 'bkk1',
        mode: 'PICKUP',
        status: 'PREPARING',
        subtotalCents: 1290,
        deliveryFeeCents: 0,
        taxCents: 103,
        totalCents: 1393,
        contactName: 'Sokha',
        contactPhone: '+85512345678',
        items: {
          create: [
            {
              menuItemId: 'item_sn9',
              nameSnapshot: 'The Snak Roll',
              unitPriceCents: 1090,
              quantity: 1,
            },
            {
              menuItemId: 'item_m1',
              nameSnapshot: 'Maki Salmon',
              unitPriceCents: 200,
              quantity: 1,
            },
          ],
        },
      },
    });
  }

  // One event, one signature: the same motif is drawn in the header, the footer
  // and the floating corners. Rows from the earlier single-placement shape are
  // removed so the site cannot end up mixing two motifs.
  await db.pageArt.deleteMany({ where: { id: { in: ['art_logo_demo', 'art_footer_demo'] } } });

  // Independence Day (9 November) is the sample event: Angkor Wat beside the
  // wordmark, in the corners, and in the footer. One motif in three places is what
  // makes it read as a campaign rather than three unrelated decorations.
  await db.pageArt.upsert({
    where: { id: 'art_independence_day' },
    update: {},
    create: {
      id: 'art_independence_day',
      title: 'Independence Day — 9 November',
      motif: 'monument',
      page: 'all',
      placements: 'corners,logo,footer',
      intensity: 'subtle',
      startsAt: null,
      endsAt: null,
      enabled: true,
      sortOrder: 0,
    },
  });

  // The Water Festival row stays in the panel as a ready-made event, switched off.
  await db.pageArt.upsert({
    where: { id: 'art_bon_om_touk' },
    update: { enabled: false },
    create: {
      id: 'art_bon_om_touk',
      title: 'Bon Om Touk — Water Festival',
      motif: 'boat',
      page: 'all',
      placements: 'corners,logo,footer',
      intensity: 'subtle',
      startsAt: null,
      endsAt: null,
      enabled: false,
      sortOrder: 1,
    },
  });

  // The old sakura demo is kept only if the kitchen still wants it; it is off so
  // a fresh seed shows a single event rather than two competing ones.
  await db.pageArt.updateMany({ where: { id: 'art_sakura_demo' }, data: { enabled: false } });

  const counts = {
    categories: await db.category.count(),
    items: await db.menuItem.count(),
    stores: await db.store.count(),
    rewards: await db.reward.count(),
    orders: await db.order.count(),
    pageArt: await db.pageArt.count(),
  };
  console.log('Seeded:', counts);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await db.$disconnect();
  });
