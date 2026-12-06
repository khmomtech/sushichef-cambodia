import {useEffect,useRef,useState} from 'react';
import {searchPlaces,reversePlace,currentPosition,type Place} from '../../lib/geo';
import {useI18n} from '../../lib/i18n';
import {BrandIcon} from '../branding/BrandIcon';

/**
 * "Where are you?" — address autocomplete plus a one-tap GPS fix.
 *
 * Suggestions come from Nominatim, debounced 700 ms and aborted on every
 * keystroke so a slow request can never overwrite a newer one. Picking a
 * suggestion (or the geolocation button) hands the coordinates to the parent,
 * which sorts the branches by distance.
 */

type Props = {
  onPick: (place: Place)=>void;
  onClear: ()=>void;
  activeLabel: string | null;
};

const DEBOUNCE_MS = 700;

export function AddressSearch({onPick,onClear,activeLabel}: Props){
  const {t}=useI18n();
  const [query,setQuery] = useState('');
  const [suggestions,setSuggestions] = useState<Place[]>([]);
  const [open,setOpen] = useState(false);
  const [busy,setBusy] = useState(false);
  const [message,setMessage] = useState<string|null>(null);
  const [highlighted,setHighlighted] = useState(-1);
  const abort = useRef<AbortController|null>(null);

  // Debounced type-ahead. Every keystroke cancels the previous request.
  useEffect(()=>{
    const trimmed = query.trim();
    if(trimmed.length < 3){
      setSuggestions([]);
      return;
    }
    if(activeLabel && trimmed === activeLabel){
      // The box already shows a committed place; don't re-search it.
      setSuggestions([]);
      return;
    }

    const timer = window.setTimeout(()=>{
      abort.current?.abort();
      const controller = new AbortController();
      abort.current = controller;
      setBusy(true);
      searchPlaces(trimmed, controller.signal)
        .then(places=>{
          setSuggestions(places);
          setHighlighted(-1);
          setOpen(true);
          setMessage(places.length ? null : 'No match in Cambodia. Try a street and district.');
        })
        .catch((error: unknown)=>{
          if((error as Error)?.name === 'AbortError') return;
          setSuggestions([]);
          setMessage('Address search is unavailable right now — pick a branch below.');
        })
        .finally(()=>setBusy(false));
    }, DEBOUNCE_MS);

    return ()=>window.clearTimeout(timer);
  }, [query, activeLabel]);

  useEffect(()=>()=>abort.current?.abort(), []);

  function commit(place: Place){
    setQuery(place.label);
    setSuggestions([]);
    setOpen(false);
    setHighlighted(-1);
    setMessage(null);
    onPick(place);
  }

  function useMyLocation(){
    setMessage(null);
    setBusy(true);
    currentPosition()
      .then(async coords=>{
        let label = 'Your current location';
        try{
          label = (await reversePlace(coords.lat, coords.lng)) ?? label;
        }catch{
          // A failed reverse lookup still leaves usable coordinates.
        }
        commit({label, ...coords});
      })
      .catch((error: Error)=>{
        setMessage(error.message === 'denied'
          ? 'Location permission was blocked. Type your address instead.'
          : 'Your location is unavailable. Type your address instead.');
      })
      .finally(()=>setBusy(false));
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLInputElement>){
    if(!open || suggestions.length === 0){
      if(event.key === 'Escape') setQuery('');
      return;
    }
    if(event.key === 'ArrowDown'){
      event.preventDefault();
      setHighlighted(index=>(index + 1) % suggestions.length);
    }else if(event.key === 'ArrowUp'){
      event.preventDefault();
      setHighlighted(index=>(index <= 0 ? suggestions.length - 1 : index - 1));
    }else if(event.key === 'Enter'){
      event.preventDefault();
      commit(suggestions[highlighted >= 0 ? highlighted : 0]);
    }else if(event.key === 'Escape'){
      setOpen(false);
      setHighlighted(-1);
    }
  }

  return <div className="branch-search">
    <div className="branch-search__bar">
      <span className="branch-search__icon"><BrandIcon name="search" size={20}/></span>
      <input
        className="branch-search__input"
        type="search"
        value={query}
        placeholder={t('addressPlaceholder')}
        aria-label={t('yourAddress')}
        aria-autocomplete="list"
        aria-expanded={open && suggestions.length > 0}
        aria-controls="branch-search-list"
        role="combobox"
        onChange={event=>{setQuery(event.target.value); setOpen(true); setMessage(null);}}
        onKeyDown={onKeyDown}
        onFocus={()=>{if(suggestions.length) setOpen(true);}}
      />
      {query||activeLabel ? <button
        type="button"
        className="branch-search__clear"
        aria-label={t('clearAddress')}
        onClick={()=>{setQuery(''); setSuggestions([]); setOpen(false); setMessage(null); onClear();}}
      ><BrandIcon name="cancel" size={16}/></button> : null}
      <button
        type="button"
        className="branch-search__geo"
        onClick={useMyLocation}
        disabled={busy}
        aria-label={t('useMyLocation')}
      >
        <BrandIcon name="location" size={18}/>
        <span>{busy?t('locating'):t('nearMe')}</span>
      </button>
    </div>

    {open && suggestions.length > 0 ? <ul className="branch-search__list" id="branch-search-list" role="listbox">
      {suggestions.map((place,index)=>(
        <li key={`${place.lat},${place.lng},${index}`} role="presentation">
          <button
            type="button"
            role="option"
            aria-selected={index === highlighted}
            className={'branch-search__item' + (index === highlighted ? ' is-active' : '')}
            onMouseEnter={()=>setHighlighted(index)}
            onClick={()=>commit(place)}
          >
            <BrandIcon name="location" size={16}/>
            <span>{place.label}</span>
          </button>
        </li>
      ))}
    </ul> : null}

    {message ? <p className="branch-search__message" role="status">{message}</p> : null}
  </div>;
}
