/**
 * "Hide the decorations" preference.
 *
 * Decorative art floats over every page, and a customer who finds it noisy must
 * be able to switch it off without the kitchen changing the campaign for
 * everyone. The choice lives in localStorage and is broadcast with an event so
 * the footer button and the overlay stay in sync without a context provider.
 */

import {useEffect, useState} from 'react';

const KEY = 'sushichef.art.hidden';
const EVENT = 'sushichef:art-pref';

export const artHidden = (): boolean => {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    // Private mode / storage disabled: decorations stay on, which is the
    // intended default, and the toggle simply does not persist.
    return false;
  }
};

export const setArtHidden = (hidden: boolean) => {
  try {
    if (hidden) localStorage.setItem(KEY, '1');
    else localStorage.removeItem(KEY);
  } catch {
    // Nothing to do — the event below still updates this page.
  }
  window.dispatchEvent(new CustomEvent(EVENT, { detail: hidden }));
};

export const onArtPrefChange = (handler: (hidden: boolean) => void) => {
  const listener = (event: Event) => handler(Boolean((event as CustomEvent<boolean>).detail));
  window.addEventListener(EVENT, listener);
  return () => window.removeEventListener(EVENT, listener);
};

/**
 * The preference as React state, shared by every host that draws art.
 *
 * The header badge used to read the motif straight from the API and ignore this
 * flag, so "Hide decorations" left the badge behind — three components, three
 * different interpretations of the same switch. They now all use this.
 */
export function useArtHidden(): boolean {
  const [hidden, setHiddenState] = useState(artHidden);
  useEffect(() => onArtPrefChange(setHiddenState), []);
  return hidden;
}
