import {useEffect,useState} from 'react';
import {useLocation} from 'react-router-dom';
import {getPageArt,type ApiPageArt} from './api';

/**
 * One fetch per page, shared by the header, the footer and the floating layer.
 *
 * Without the cache three components mount on every navigation and each would
 * ask the API for the same rows. A short TTL (60s) keeps a campaign change from
 * being invisible for the rest of the visit without hammering the endpoint.
 *
 * `/admin` is skipped: the panel is a work tool, and its pathname would
 * otherwise resolve to the home page key and draw storefront art over the panel.
 */

const TTL_MS = 60_000;
const cache = new Map<string, {at: number; promise: Promise<ApiPageArt[]>}>();

const load = (pathname: string): Promise<ApiPageArt[]> => {
  const hit = cache.get(pathname);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.promise;
  const promise = getPageArt(pathname)
    .then((response) => response.art)
    .catch(() => [] as ApiPageArt[]);
  cache.set(pathname, {at: Date.now(), promise});
  return promise;
};

export function usePageArt(): ApiPageArt[] {
  const {pathname} = useLocation();
  const [art, setArt] = useState<ApiPageArt[]>([]);

  useEffect(() => {
    if (pathname.startsWith('/admin')) {
      setArt([]);
      return;
    }
    let active = true;
    load(pathname).then((rows) => {
      if (active) setArt(rows);
    });
    return () => {
      active = false;
    };
  }, [pathname]);

  return art;
}

/** The first live decoration that includes this placement, or null. */
export const artFor = (art: ApiPageArt[], placement: string): ApiPageArt | null =>
  art.find((row) => row.placements.includes(placement)) ?? null;

/** Placements the floating layer owns; the rest live in their host component. */
export const OVERLAY_PLACEMENTS = ['corners', 'top', 'bottom', 'edges'];
