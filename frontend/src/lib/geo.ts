/**
 * Geo helpers for the branch locator.
 *
 * Search/reverse geocoding uses Nominatim (OpenStreetMap) — no key, but its
 * usage policy caps us at one request per second, so calls go through a shared
 * throttle and the UI debounces typing. Anything that fails returns empty
 * rather than inventing a place.
 */

export type Place = {
  label: string;
  lat: number;
  lng: number;
};

const NOMINATIM = 'https://nominatim.openstreetmap.org';
const MIN_GAP_MS = 1100;
/** Cambodia — the restaurant only exists here, so don't offer Paris. */
const COUNTRY = 'kh';

let lastRequestAt = 0;

async function throttle(){
  const wait = Math.max(0, MIN_GAP_MS - (Date.now() - lastRequestAt));
  if(wait > 0) await new Promise(resolve=>setTimeout(resolve, wait));
  lastRequestAt = Date.now();
}

type NominatimRow = {display_name?: string; lat?: string; lon?: string};

/** Type-ahead search. Returns [] for short queries instead of burning a request. */
export async function searchPlaces(query: string, signal?: AbortSignal): Promise<Place[]>{
  const trimmed = query.trim();
  if(trimmed.length < 3) return [];

  await throttle();
  if(signal?.aborted) return [];

  const url = `${NOMINATIM}/search?format=jsonv2&limit=5&addressdetails=0&accept-language=en`
    + `&countrycodes=${COUNTRY}&q=${encodeURIComponent(trimmed)}`;

  const response = await fetch(url, {signal, headers: {Accept: 'application/json'}});
  if(!response.ok) throw new Error(`nominatim_search_${response.status}`);

  const rows = (await response.json()) as NominatimRow[];
  return rows
    .filter(row=>row.display_name && row.lat && row.lon)
    .map(row=>({label: row.display_name!, lat: Number(row.lat), lng: Number(row.lon)}))
    .filter(place=>Number.isFinite(place.lat) && Number.isFinite(place.lng));
}

/** Turns a GPS fix into something worth showing in the box. */
export async function reversePlace(lat: number, lng: number, signal?: AbortSignal): Promise<string|null>{
  await throttle();
  if(signal?.aborted) return null;

  const url = `${NOMINATIM}/reverse?format=jsonv2&zoom=16&addressdetails=0&accept-language=en&lat=${lat}&lon=${lng}`;
  const response = await fetch(url, {signal, headers: {Accept: 'application/json'}});
  if(!response.ok) return null;

  const body = (await response.json()) as NominatimRow;
  return body.display_name ?? null;
}

type Coords = {lat: number; lng: number};

/** Great-circle distance in kilometres. */
export function distanceKm(from: Coords, to: Coords): number{
  const R = 6371;
  const toRad = (deg: number)=>deg * (Math.PI / 180);
  const dLat = toRad(to.lat - from.lat);
  const dLng = toRad(to.lng - from.lng);
  const a = Math.sin(dLat / 2) ** 2
    + Math.cos(toRad(from.lat)) * Math.cos(toRad(to.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

export function formatDistance(km: number): string{
  // A geocoded street centroid can land on top of the branch; "0 m" reads like
  // a bug, so sub-100 m gets an honest range instead.
  if(km < 0.1) return '< 100 m';
  return km < 1 ? `${Math.round(km * 1000)} m` : `${km.toFixed(1)} km`;
}

/** Browser geolocation as a promise; rejects with a readable reason. */
export function currentPosition(): Promise<Coords>{
  return new Promise((resolve, reject)=>{
    if(!('geolocation' in navigator)){
      reject(new Error('unsupported'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      position=>resolve({lat: position.coords.latitude, lng: position.coords.longitude}),
      error=>reject(new Error(error.code === error.PERMISSION_DENIED ? 'denied' : 'unavailable')),
      {enableHighAccuracy: false, timeout: 10000, maximumAge: 60000},
    );
  });
}
