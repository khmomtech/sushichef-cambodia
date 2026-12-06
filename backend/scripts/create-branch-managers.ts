/**
 * Create one branch manager per branch, logging in with the branch's own phone
 * line.
 *
 *   cd backend && npx tsx scripts/create-branch-managers.ts
 *
 * Safe to re-run: a number that already has an account is left **unchanged**
 * (no password reset, no role change), so running this on a live database
 * cannot lock anyone out. New accounts get a one-off readable password printed
 * to the console — it is not stored anywhere else, so hand it over immediately.
 *
 * A branch manager is `MANAGER` with that one store: they can move and cancel
 * their branch's orders and see its customers, but the menu, branches, hero
 * slides and staff accounts stay with the owner (see requireGlobalManager).
 */
import { randomInt, randomBytes } from 'node:crypto';
import { db } from '../src/db';
import { hashPassword, normalisePhone } from '../src/adminAuth';

const WORDS = [
  'Salmon', 'Tuna', 'Maki', 'Nigiri', 'Bento', 'Wasabi', 'Ginger', 'Lotus', 'Mango',
  'Pepper', 'River', 'Mekong', 'Angkor', 'Temple', 'Bamboo', 'Copper', 'Saffron',
  'Marble', 'Orchid', 'Jasmine', 'Tiger', 'Dragon', 'Phoenix', 'Crane', 'Plum',
  'Cocoa', 'Vanilla', 'Sesame', 'Miso', 'Sakura',
];

function readablePassword() {
  const picked: string[] = [];
  while (picked.length < 2) {
    const word = WORDS[randomInt(WORDS.length)];
    if (!picked.includes(word)) picked.push(word);
  }
  return `${picked.join('-')}-${randomInt(1000, 9999)}`;
}

/** `010 913 913 / 012 686 050` → `010913913` — the first line is the login. */
const firstNumber = (value: string | null) => normalisePhone((value ?? '').split('/')[0] ?? '');

async function main() {
  const stores = await db.store.findMany({ orderBy: { name: 'asc' } });
  if (!stores.length) {
    console.log('No branches in the database — nothing to do.');
    return;
  }

  const created: { branch: string; phone: string; password: string }[] = [];

  for (const store of stores) {
    const phone = firstNumber(store.phone);
    if (!phone) {
      console.log(`skip  ${store.name}: the branch has no phone number`);
      continue;
    }
    const existing = await db.adminUser.findUnique({ where: { phone } });
    if (existing) {
      console.log(`ok    ${store.name}: ${phone} is already ${existing.name} (${existing.role}) — left unchanged`);
      continue;
    }

    const password = readablePassword();
    await db.adminUser.create({
      data: {
        id: `staff_${randomBytes(5).toString('hex')}`,
        name: `${store.name} Manager`,
        phone,
        role: 'MANAGER',
        stores: store.id,
        passwordHash: hashPassword(password),
      },
    });
    created.push({ branch: store.name, phone, password });
  }

  if (created.length) {
    console.log('\nNew branch managers — passwords are shown once:\n');
    console.table(created);
    console.log('Hand each password over in person, and change the display name to the real person.');
  } else {
    console.log('\nNothing created.');
  }
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
