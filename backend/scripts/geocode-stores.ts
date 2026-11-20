/**
 * Fills Store.lat / Store.lng from the address already in the database.
 *
 * Why a script rather than hand-typed coordinates: a pin that is slightly wrong
 * is worse than no pin, because it looks authoritative. Nominatim (OpenStreetMap)
 * is used because it needs no API key; every result is checked against the
 * Phnom Penh bounding box and rejected otherwise, and the script prints what it
 * accepted so the numbers can be eyeballed.
 *
 * Nominatim's usage policy: one request per second, and a real User-Agent.
 *
 *   npx tsx scripts/geocode-stores.ts            # fill missing coordinates
 *   npx tsx scripts/geocode-stores.ts --force    # re-geocode every branch
 */
import { db } from '../src/db';

const PHNOM_PENH = { minLat: 11.4, maxLat: 11.7, minLng: 104.7, maxLng: 105.1 };
const UA = 'SushiChefCambodia/1.0 (contact: restaurant website)';

type Hit = { lat: string; lon: string; display_name: string };

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function geocode(query: string): Promise<Hit | null> {
  const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=kh&q=${encodeURIComponent(query)}`;
  const response = await fetch(url, { headers: { 'user-agent': UA, accept: 'application/json' } });
  if (!response.ok) throw new Error(`nominatim ${response.status}`);
  const hits = (await response.json()) as Hit[];
  return hits[0] ?? null;
}

const force = process.argv.includes('--force');

/**
 * Builds progressively simpler queries.
 *
 * The full house-number address resolves to nothing in OSM for Phnom Penh, but
 * the street does ("Street 352" → the right street in Boeng Keng Kang). Area
 * names must NOT be used as a fallback: "BKK1, Phnom Penh" resolves to an
 * unrelated pharmacy on Street 398, which would put a confident pin in the wrong
 * place. So the fallbacks stay at street/building level.
 */
function candidateQueries(address: string, city: string) {
  const out: string[] = [];
  const street = address.match(/\bSt\s*(\d+)\b/i);
  if (street) out.push(`Street ${street[1]}, ${city}, Cambodia`);
  // "Boeng Kok, in Khalandale Mall" → "Khalandale Mall"
  const inPlace = address.match(/\bin\s+([^,]+)/i);
  if (inPlace) out.push(`${inPlace[1].trim()}, ${city}, Cambodia`);
  out.push(`${address}, ${city}, Cambodia`);
  return out;
}

const stores = await db.store.findMany({ orderBy: { name: 'asc' } });

for (const store of stores) {
  if (store.lat !== null && store.lng !== null && !force) {
    console.log(`skip  ${store.name} (already has ${store.lat}, ${store.lng})`);
    continue;
  }

  let accepted = false;
  for (const query of candidateQueries(store.address, store.city)) {
    let hit: Hit | null = null;
    try {
      hit = await geocode(query);
    } catch (error) {
      console.log(`error ${store.name}: ${(error as Error).message}`);
      break;
    } finally {
      await sleep(1100);
    }

    if (!hit) {
      console.log(`none  ${store.name} — no result for "${query}"`);
      continue;
    }

    const lat = Number(hit.lat);
    const lng = Number(hit.lon);
    const inside =
      lat >= PHNOM_PENH.minLat && lat <= PHNOM_PENH.maxLat &&
      lng >= PHNOM_PENH.minLng && lng <= PHNOM_PENH.maxLng;

    if (!inside) {
      console.log(`reject ${store.name} — ${lat},${lng} outside Phnom Penh (${hit.display_name})`);
      continue;
    }

    await db.store.update({ where: { id: store.id }, data: { lat, lng } });
    console.log(`set   ${store.name} → ${lat}, ${lng}   [query: ${query}]\n        ${hit.display_name}`);
    accepted = true;
    break;
  }

  if (!accepted) console.log(`SKIP  ${store.name} — left without coordinates, so it gets no pin`);
}

await db.$disconnect();
