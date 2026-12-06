import {useEffect,useState} from 'react';
import {createPortal} from 'react-dom';
import {Link} from 'react-router-dom';
import {formatDistance} from '../../lib/geo';
import {useI18n} from '../../lib/i18n';
import {localized,fill} from '../../lib/strings';
import {BrandIcon} from '../branding/BrandIcon';
import type {ApiStore} from '../../lib/api';

/**
 * The branch strip above the map: one tile per branch, name + address only,
 * scrolling horizontally so four branches never push the page tall.
 *
 * Everything else lives behind the "…" menu (call, directions, order online),
 * rendered in a portal because the strip clips its own overflow and an
 * absolutely-positioned dropdown would be cut off at the tile edge.
 */

export type BranchTile = {
  store: ApiStore;
  km: number | null;
};

type Props = {
  items: BranchTile[];
  selectedId: string | null;
  onSelect: (id: string)=>void;
  emptyMessage?: string;
};

type MenuState = {id: string; top: number; left: number};

const MENU_WIDTH = 224;

export function BranchCards({items,selectedId,onSelect,emptyMessage}: Props){
  const [menu,setMenu] = useState<MenuState|null>(null);
  // Branch name and street address carry optional Khmer copy.
  const {lang,t} = useI18n();

  // Close on Escape, scroll or resize — the menu is fixed-positioned, so it
  // would otherwise drift away from its button.
  useEffect(()=>{
    if(!menu) return;
    const close = ()=>setMenu(null);
    const onKey = (event: KeyboardEvent)=>{ if(event.key === 'Escape') close(); };
    document.addEventListener('keydown', onKey);
    window.addEventListener('scroll', close, true);
    window.addEventListener('resize', close);
    return ()=>{
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('resize', close);
    };
  },[menu]);

  function openMenu(event: React.MouseEvent<HTMLButtonElement>, id: string){
    event.stopPropagation();
    const rect = event.currentTarget.getBoundingClientRect();
    setMenu({
      id,
      top: rect.bottom + 8,
      left: Math.max(12, Math.min(rect.left, window.innerWidth - MENU_WIDTH - 12)),
    });
  }

  if(items.length === 0){
    return <p className="branch-strip__empty">{emptyMessage ?? 'No branches match that filter.'}</p>;
  }

  const openTile = items.find(item=>item.store.id === menu?.id) ?? null;

  return <>
    <ul className="branch-strip">
      {items.map(({store, km})=>{
        const selected = store.id === selectedId;
        return <li key={store.id} className={'branch-tile' + (selected ? ' is-selected' : '')}>
          <button
            type="button"
            className="branch-tile__main"
            aria-pressed={selected}
            onClick={()=>onSelect(store.id)}
          >
            <span className="branch-tile__name">{localized(lang,store.name,store.nameKm)}</span>
            <span className="branch-tile__address">
              {localized(lang,store.address,store.addressKm)}{store.city ? `, ${store.city}` : ''}
            </span>
            <span className="branch-tile__meta">
              {km !== null ? <span className="branch-tile__distance">
                <BrandIcon name="location" size={14}/>{formatDistance(km)}
              </span> : null}
              <span className={'branch-tile__status ' + (store.isOpen ? 'is-open' : 'is-closed')}>
                {store.isOpen ? t('branchOpen') : t('branchClosed')}
              </span>
            </span>
          </button>

          <button
            type="button"
            className="branch-tile__dots"
            aria-label={fill(t('moreActionsFor'),{name:localized(lang,store.name,store.nameKm)})}
            aria-haspopup="menu"
            aria-expanded={menu?.id === store.id}
            onClick={event=>openMenu(event, store.id)}
          >
            <span aria-hidden="true">⋯</span>
          </button>
        </li>;
      })}
    </ul>

    {menu && openTile ? createPortal(
      <div
        className="branch-menu"
        role="menu"
        aria-label={`Actions for ${openTile.store.name}`}
        style={{top: menu.top, left: menu.left, width: MENU_WIDTH}}
      >
        <button type="button" className="branch-menu__item" role="menuitem" onClick={()=>{
          onSelect(openTile.store.id);
          setMenu(null);
        }}>
          <BrandIcon name="location" size={18}/> {t('showOnMap')}
        </button>

        {firstPhone(openTile.store.phone) ? <a
          className="branch-menu__item"
          role="menuitem"
          href={`tel:${firstPhone(openTile.store.phone)!.replace(/[^\d+]/g, '')}`}
          onClick={()=>setMenu(null)}
        >
          <BrandIcon name="help" size={18}/> {fill(t('callBranch'),{phone:firstPhone(openTile.store.phone) ?? ''})}
        </a> : null}

        <a
          className="branch-menu__item"
          role="menuitem"
          href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${openTile.store.address} ${openTile.store.city}`)}`}
          target="_blank"
          rel="noreferrer"
          onClick={()=>setMenu(null)}
        >
          <BrandIcon name="orders" size={18}/> {t('directions')}
        </a>

        <Link className="branch-menu__item" role="menuitem" to="/menu" onClick={()=>setMenu(null)}>
          <BrandIcon name="cart" size={18}/> {t('orderFromHere')}
        </Link>
      </div>,
      document.body,
    ) : null}
  </>;
}

function firstPhone(phone: string | null): string | null{
  if(!phone) return null;
  const first = phone.split('/').map(part=>part.trim()).filter(Boolean)[0];
  return first ?? null;
}
