import {useEffect,useRef,useState} from 'react';
import {
  map as createMap,
  control,
  tileLayer,
  marker as createMarker,
  divIcon,
  latLngBounds,
  type Map as LeafletMap,
  type Marker,
  type LatLngTuple,
} from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {distanceKm,formatDistance} from '../../lib/geo';
import type {ApiStore} from '../../lib/api';

/**
 * Branch map — OpenStreetMap tiles via Leaflet, wide and calm: no API key, no
 * billing account. Leaflet renders the attribution OSM's usage policy needs.
 *
 * The pin is the site's own emblem, cropped with the same `width:172%;
 * left:-9.6%; top:-8.2%` window the header uses on /branding/identity-board.png,
 * so the marker is the real logo rather than a redrawn approximation.
 *
 * When the visitor supplies a location, a blue "you are here" dot is added so
 * the distance shown on the tiles has something to point at.
 *
 * Only branches with a verified `lat`/`lng` get a pin; the rest are reported in
 * the hint instead of being dropped or guessed.
 */

const PHNOM_PENH: LatLngTuple = [11.5564, 104.9282];
const ZOOM_CITY = 13;
const ZOOM_BRANCH = 16;
/** Long silence from the tile server means something is wrong; say so. */
const TILE_TIMEOUT_MS = 12000;

export type Origin = {lat: number; lng: number; label: string};

type Props = {
  stores: ApiStore[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  origin?: Origin | null;
};

/** Narrows away the nulls so the rest of the file can use numbers. */
type Placed = ApiStore & {lat: number; lng: number};

function hasCoords(store: ApiStore): store is Placed {
  return store.lat !== null && store.lng !== null;
}

function esc(value: string): string{
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const PHONE_ICON = '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" fill="currentColor"><path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2c.3-.3.7-.4 1-.2 1.1.4 2.3.6 3.5.6.6 0 1 .4 1 1V20c0 .6-.4 1-1 1C10.6 21 3 13.4 3 4c0-.6.4-1 1-1h3.5c.6 0 1 .4 1 1 0 1.2.2 2.4.6 3.5.1.4 0 .8-.2 1l-2.3 2.3Z"/></svg>';
const ARROW_ICON = '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" fill="currentColor"><path d="M21.7 11.3l-8-8a1 1 0 0 0-1.4 0l-8 8a1 1 0 0 0 0 1.4l8 8a1 1 0 0 0 1.4 0l8-8a1 1 0 0 0 0-1.4ZM13 15v-3H9v4H7v-5a1 1 0 0 1 1-1h5V7l4 4-4 4Z"/></svg>';

/**
 * The box that opens when a pin is clicked: a brand header carrying the emblem
 * and the branch name, then the practical lines (address, hours, distance) and
 * the two things a visitor wants at that moment — call it, or get directions.
 *
 * Built as a string because Leaflet owns this DOM; every field is escaped.
 */
function popupHtml(store: ApiStore, origin: Origin | null): string{
  const address = esc(`${store.address}${store.city ? `, ${store.city}` : ''}`);
  const phone = store.phone?.split('/').map(part=>part.trim()).filter(Boolean)[0] ?? '';
  const directions = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${store.address} ${store.city}`)}`;
  const km = origin && store.lat !== null && store.lng !== null
    ? distanceKm(origin, {lat: store.lat, lng: store.lng})
    : null;

  return `<div class="bp">
    <div class="bp__hero">
      <span class="bp__logo"><img src="/branding/identity-board.png" alt=""/></span>
      <div class="bp__head">
        <p class="bp__kicker">${esc(store.isDefault ? 'Main branch' : 'Branch')}</p>
        <p class="bp__name">${esc(store.name)}</p>
        <p class="bp__status ${store.isOpen ? 'is-open' : 'is-closed'}">
          <span class="bp__dot"></span>${store.isOpen ? 'Open now' : 'Closed now'}
        </p>
      </div>
    </div>
    <div class="bp__body">
      <p class="bp__line"><span class="bp__pin"></span><span class="bp__text">${address}</span></p>
      ${store.hours ? `<p class="bp__hours">${esc(store.hours)}</p>` : ''}
      ${km !== null ? `<p class="bp__distance">${esc(formatDistance(km))} from your location</p>` : ''}
      <div class="bp__actions">
        ${phone ? `<a class="bp__btn bp__btn--ghost" href="tel:${esc(phone.replace(/[^\d+]/g, ''))}">${PHONE_ICON}Call</a>` : ''}
        <a class="bp__btn bp__btn--solid" href="${directions}" target="_blank" rel="noreferrer">${ARROW_ICON}Directions</a>
      </div>
    </div>
  </div>`;
}

export function BranchMap({stores, selectedId, onSelect, origin = null}: Props){
  const holder = useRef<HTMLDivElement|null>(null);
  const mapRef = useRef<LeafletMap|null>(null);
  const pinsRef = useRef<Record<string, Marker>>({});
  const originRef = useRef<Marker|null>(null);
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;
  /** Set when the click came from a pin, so we don't fight Leaflet's own pan. */
  const clickedPin = useRef(false);

  const [status, setStatus] = useState<'loading'|'ready'|'failed'>('loading');

  const located = stores.filter(hasCoords);
  // Rebuild pins only when the set of places actually changes, not on every render.
  const locationKey = located.map(store=>`${store.id}:${store.lat},${store.lng}`).join('|');

  // --- the map itself, created once -----------------------------------------
  useEffect(()=>{
    const node = holder.current;
    if(!node) return;

    const instance = createMap(node, {
      center: PHNOM_PENH,
      zoom: ZOOM_CITY,
      // Wheel-zoom off: the map sits mid-page and hijacking scroll traps users.
      scrollWheelZoom: false,
      zoomControl: false,
    });
    mapRef.current = instance;

    // Google wraps its zoom buttons bottom-right; match that.
    control.zoom({position: 'bottomright'}).addTo(instance);

    const tiles = tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors',
    }).addTo(instance);

    // One tile arriving is proof the layer renders.
    const timeout = window.setTimeout(()=>{
      setStatus(current=>current==='ready'?current:'failed');
    }, TILE_TIMEOUT_MS);
    tiles.once('tileload', ()=>{
      window.clearTimeout(timeout);
      setStatus('ready');
    });

    // Leaflet measures the container, which is still settling in the grid.
    const raf = requestAnimationFrame(()=>instance.invalidateSize());

    return ()=>{
      window.clearTimeout(timeout);
      cancelAnimationFrame(raf);
      instance.remove();
      mapRef.current = null;
      pinsRef.current = {};
      originRef.current = null;
    };
  },[]);

  // --- pins -----------------------------------------------------------------
  useEffect(()=>{
    const instance = mapRef.current;
    if(!instance) return;

    for(const pin of Object.values(pinsRef.current)) pin.remove();
    pinsRef.current = {};

    for(const store of located){
      const pin = createMarker([store.lat, store.lng], {
        icon: divIcon({
          className: 'branch-pin-wrap',
          html: '<span class="branch-pin"><img src="/branding/identity-board.png" alt=""/></span>',
          iconSize: [44, 44],
          iconAnchor: [22, 22],
        }),
        title: store.name,
        alt: store.name,
        keyboard: false,
      }).addTo(instance);

      pin.on('click', ()=>{
        clickedPin.current = true;
        onSelectRef.current(store.id);
      });
      pin.bindTooltip(store.name, {direction: 'top', offset: [0, -22]});
      pin.bindPopup(popupHtml(store, origin), {
        className: 'branch-popup',
        maxWidth: 272,
        minWidth: 272,
        offset: [0, -22],
        autoPanPadding: [24, 24],
      });
      pinsRef.current[store.id] = pin;
    }

    if(located.length > 1){
      // Deferred one frame: on first paint the column may still have no
      // measured size, and Leaflet would fit the bounds against a 0×0 box.
      const fit = requestAnimationFrame(()=>{
        instance.invalidateSize();
        instance.fitBounds(
          latLngBounds(located.map(store=>[store.lat, store.lng] as LatLngTuple)).pad(0.18),
          {animate: false, padding: [28, 28]},
        );
      });
      return ()=>cancelAnimationFrame(fit);
    }

    if(located.length === 1){
      instance.setView([located[0].lat, located[0].lng], ZOOM_BRANCH, {animate: false});
    }
    // `located` is derived from `locationKey`, which is the real dependency.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[locationKey]);

  // --- the visitor's own location ------------------------------------------
  useEffect(()=>{
    const instance = mapRef.current;
    if(!instance) return;

    originRef.current?.remove();
    originRef.current = null;
    if(!origin) return;

    originRef.current = createMarker([origin.lat, origin.lng], {
      icon: divIcon({
        className: 'branch-origin-wrap',
        html: '<span class="branch-origin" title="Your location"></span>',
        iconSize: [20, 20],
        iconAnchor: [10, 10],
      }),
      keyboard: false,
      interactive: false,
    }).addTo(instance);
  },[origin]);

  // The popups carry the distance, so they need rebuilding when the visitor's
  // location arrives or changes.
  useEffect(()=>{
    for(const store of located){
      pinsRef.current[store.id]?.setPopupContent(popupHtml(store, origin));
    }
    // `located` is derived from `locationKey`, which is the real dependency.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[origin, locationKey]);

  // --- selection ------------------------------------------------------------
  // The page arrives with a branch already selected, so the map should show
  // every pin rather than zoom to one and pop its box. Only an actual *change*
  // of selection moves the camera. (A "first run" flag is not enough: React
  // StrictMode invokes effects twice in dev, which would fire on the second
  // pass and open a popup on load.)
  const lastSelected = useRef<string|null>(selectedId);

  useEffect(()=>{
    for(const [id, pin] of Object.entries(pinsRef.current)){
      const isSelected = id===selectedId;
      pin.getElement()?.querySelector('.branch-pin')?.classList.toggle('is-selected', isSelected);
      // Overlapping pins at city zoom: keep the chosen one on top.
      pin.setZIndexOffset(isSelected?1000:0);
    }

    const changed = lastSelected.current !== selectedId;
    lastSelected.current = selectedId;
    if(!changed || !selectedId) return;

    // A pin click already opened its popup and Leaflet panned to fit it;
    // flying afterwards would drag the popup off the top of the map.
    if(clickedPin.current){
      clickedPin.current = false;
      return;
    }

    const instance = mapRef.current;
    if(!instance) return;

    const store = located.find(candidate=>candidate.id===selectedId);
    if(!store) return;

    instance.flyTo(
      [store.lat, store.lng],
      Math.max(instance.getZoom() ?? ZOOM_CITY, ZOOM_BRANCH),
      {duration: 0.5},
    );
    // Open once the camera has settled, so the popup's auto-pan measures the
    // final position rather than the one it is being flown away from.
    instance.once('moveend', ()=>pinsRef.current[store.id]?.openPopup());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[selectedId, locationKey]);

  const withoutPin = stores.length - located.length;

  return <div className="branch-map">
    <div
      className="branch-map__canvas"
      ref={holder}
      role="application"
      aria-label="Map of the Sushi Chef branches. Pick a branch from the list to move the map to it."
    />

    {status==='loading'?<div className="branch-map__overlay"><p>Loading the map…</p></div>:null}
    {status==='failed'?<div className="branch-map__overlay">
      <p>The map tiles could not load. Check your connection — the branch links still work.</p>
    </div>:null}

    {withoutPin>0?<p className="branch-map__hint branch-map__hint--float">
      {withoutPin} branch{withoutPin===1?'':'es'} without a verified pin
    </p>:null}
  </div>;
}
