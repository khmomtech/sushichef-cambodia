import {useEffect,useMemo,useState} from 'react';
import {Link} from 'react-router-dom';
import {getStores,ApiError,type ApiStore} from '../lib/api';
import {distanceKm,formatDistance,type Place} from '../lib/geo';
import {BrandIcon} from '../components/branding/BrandIcon';
import {AddressSearch} from '../components/branches/AddressSearch';
import {BranchCards,type BranchTile} from '../components/branches/BranchCards';
import {BranchMap} from '../components/branches/BranchMap';
import './InfoPages.css';

/**
 * Contact / branches.
 *
 * Top to bottom: an address box (type-ahead or "near me"), a filter row, one
 * horizontally scrolling tile per branch, then the map at full container width.
 * Tiles and map are linked both ways — picking a tile flies the map to that
 * branch, clicking a pin selects the tile.
 *
 * Everything comes from GET /api/stores. Branches without a verified coordinate
 * still appear, with no distance, rather than being dropped.
 */
export function ContactPage(){
  const [stores,setStores]=useState<ApiStore[]|null>(null);
  const [error,setError]=useState<string|null>(null);
  const [selectedId,setSelectedId]=useState<string|null>(null);
  const [origin,setOrigin]=useState<Place|null>(null);
  const [query,setQuery]=useState('');
  const [openOnly,setOpenOnly]=useState(false);

  useEffect(()=>{
    let alive=true;
    getStores()
      .then(({stores})=>{
        if(!alive)return;
        setStores(stores);
        // Default to the main branch so the map opens on something meaningful.
        setSelectedId((stores.find(store=>store.isDefault)??stores[0])?.id??null);
      })
      .catch((e:unknown)=>{
        if(!alive)return;
        setError(e instanceof ApiError&&e.status===0
          ?'The branch list is unreachable. Start the API with `npm run dev` in backend/.'
          :'The branch list could not be loaded.');
      });
    return ()=>{alive=false;};
  },[]);

  const tiles: BranchTile[] = useMemo(()=>{
    const rows = (stores??[]).map(store=>({
      store,
      km: origin && store.lat!==null && store.lng!==null
        ? distanceKm(origin,{lat: store.lat, lng: store.lng})
        : null,
    }));

    const needle = query.trim().toLowerCase();
    const filtered = rows.filter(({store})=>{
      if(openOnly && !store.isOpen) return false;
      if(!needle) return true;
      return `${store.name} ${store.address} ${store.city ?? ''}`.toLowerCase().includes(needle);
    });

    // Nearest first once we know where the visitor is; otherwise keep the API's
    // order (main branch first) — re-sorting for no reason would be noise.
    if(origin){
      filtered.sort((a,b)=>(a.km ?? Number.MAX_SAFE_INTEGER) - (b.km ?? Number.MAX_SAFE_INTEGER));
    }
    return filtered;
  },[stores,origin,query,openOnly]);

  function pickOrigin(place: Place){
    setOrigin(place);
    // Land on the nearest branch so the answer to "where do I go?" is immediate.
    const nearest = (stores??[])
      .filter(store=>store.lat!==null && store.lng!==null)
      .map(store=>({id: store.id, km: distanceKm(place,{lat: store.lat!, lng: store.lng!})}))
      .sort((a,b)=>a.km - b.km)[0];
    if(nearest) setSelectedId(nearest.id);
  }

  const nearestKm = origin
    ? tiles.reduce<number|null>((best,tile)=>{
      if(tile.km===null) return best;
      return best===null || tile.km < best ? tile.km : best;
    },null)
    : null;

  return <div className="contact-page"><div className="container">
    <div className="page-heading">
      <span className="eyebrow">Visit us</span>
      <h1>Find your branch.</h1>
      <p>Four kitchens in Phnom Penh. Addresses, phone numbers and hours come straight from the restaurant's records.</p>
    </div>

    {error?<div className="empty-state"><h2>Branches unavailable</h2><p>{error}</p></div>:null}
    {!error&&stores===null?<p className="contact-page__muted">Loading branches…</p>:null}

    {stores?<section className="branches" aria-label="Branch locator">
      <AddressSearch
        activeLabel={origin?.label ?? null}
        onPick={pickOrigin}
        onClear={()=>setOrigin(null)}
      />

      <div className="branches__filters">
        <label className="branches__filter">
          <BrandIcon name="search" size={16}/>
          <input
            type="search"
            value={query}
            placeholder="Filter branches"
            aria-label="Filter branches by name or address"
            onChange={event=>setQuery(event.target.value)}
          />
        </label>

        <button
          type="button"
          className={'branches__chip' + (openOnly ? ' is-on' : '')}
          aria-pressed={openOnly}
          onClick={()=>setOpenOnly(value=>!value)}
        >
          <BrandIcon name="ready" size={16}/>
          Open now
        </button>

        <p className="branches__count" aria-live="polite">
          {tiles.length} of {stores.length} branches
          {nearestKm!==null?` · nearest ${formatDistance(nearestKm)}`:''}
        </p>
      </div>

      <BranchCards
        items={tiles}
        selectedId={selectedId}
        onSelect={setSelectedId}
        emptyMessage={openOnly
          ? 'No branch is open right now. Untick "Open now" to see them all.'
          : 'No branch matches that filter.'}
      />

      <BranchMap
        stores={stores}
        selectedId={selectedId}
        onSelect={setSelectedId}
        origin={origin}
      />
    </section>:null}

    <section className="contact-page__help">
      <h2>Something else?</h2>
      <p>For anything about an order you have already placed, reply to the message the restaurant sent you — that reaches the staff directly.</p>
      <Link className="text-link" to="/orders">See your orders →</Link>
    </section>
  </div></div>;
}
