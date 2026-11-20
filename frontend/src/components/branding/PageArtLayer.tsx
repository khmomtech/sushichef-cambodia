import {useArtHidden} from '../../lib/artPref';
import {OVERLAY_PLACEMENTS,usePageArt} from '../../lib/pageArt';
import {PageArtMotif} from './Motifs';
import './PageArt.css';

/**
 * Seasonal decoration layer.
 *
 * Draws the motifs the kitchen made live in the panel. Three rules keep this from
 * becoming the thing customers complain about:
 *
 * 1. It never takes a click. The wrapper is `pointer-events: none`, so links,
 *    cards and forms underneath behave exactly as before.
 * 2. It sits below the header (z-index 5 vs the header's 1000) and native
 *    <dialog> modals render in the top layer, so nothing is ever covered.
 * 3. It can be switched off, per browser, from the footer.
 *
 * Art is skipped entirely when the API is unreachable: a decoration is never
 * worth an error message on a page that otherwise works.
 */

type Slot = { x: string; y: string; size: number; flip?: boolean };

/** Where each motif copy sits, per placement. Kept in JS so CSS stays declarative. */
const SLOTS: Record<string, Slot[]> = {
  // Three instances per placement at different sizes, never a wall of identical
  // copies. All upright: these are symmetrical buildings, and a tilt reads as a
  // mistake next to a level page. Variety comes from scale and mirroring instead.
  // `--site-header-h` is measured and published by Header.tsx, so the top slots
  // start below the sticky bar instead of being clipped by it.
  corners: [
    { x: '14px', y: 'calc(var(--site-header-h, 90px) + 14px)', size: 168 },
    { x: 'calc(100% - 126px)', y: '15%', size: 104, flip: true },
    { x: '7%', y: 'calc(100% - 214px)', size: 126 },
  ],
  top: [
    { x: '6%', y: 'calc(var(--site-header-h, 90px) + 14px)', size: 150 },
    { x: '45%', y: 'calc(var(--site-header-h, 90px) + 26px)', size: 92 },
    { x: 'calc(100% - 168px)', y: 'calc(var(--site-header-h, 90px) + 14px)', size: 106, flip: true },
  ],
  bottom: [
    { x: '6%', y: 'calc(100% - 158px)', size: 144 },
    { x: '46%', y: 'calc(100% - 108px)', size: 92 },
    { x: 'calc(100% - 150px)', y: 'calc(100% - 124px)', size: 106, flip: true },
  ],
  edges: [
    { x: '12px', y: '30%', size: 152 },
    { x: '16px', y: '62%', size: 96 },
    { x: 'calc(100% - 132px)', y: '52%', size: 116, flip: true },
  ],
};

export function PageArtLayer() {
  const art = usePageArt();
  const hidden = useArtHidden();

  // `logo` and `footer` are drawn by the header and the footer themselves — this
  // layer only owns the placements that float over the viewport. One event can
  // declare several of them; every one draws the same motif.
  const layers = art.flatMap((item) =>
    item.placements
      .filter((placement) => OVERLAY_PLACEMENTS.includes(placement))
      .map((placement) => ({ item, placement })),
  );

  if (hidden || !layers.length) return null;

  return (
    <div className="page-art" aria-hidden="true">
      {layers.map(({item, placement}) => (
        <div key={item.id + placement} className={'page-art__layer page-art__layer--' + item.intensity}>
          {(SLOTS[placement] ?? SLOTS.corners).map((slot, index) => (
            <span
              key={index}
              className="page-art__motif"
              style={{
                left: slot.x,
                top: slot.y,
                width: slot.size,
                height: slot.size,
                '--delay': index * -3.4 + 's',
                transform: slot.flip ? 'scaleX(-1)' : undefined,
              } as React.CSSProperties}
            >
              <PageArtMotif motif={item.motif} size={slot.size} tight />
            </span>
          ))}
        </div>
      ))}
    </div>
  );
}
