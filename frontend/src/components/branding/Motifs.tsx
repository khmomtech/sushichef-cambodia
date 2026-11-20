/**
 * Seasonal decoration motifs, drawn as vectors.
 *
 * The admin panel picks a motif by key instead of uploading a file. That is the
 * whole reason the feature stays on-brand and cannot break the page: every motif
 * here is drawn in currentColor (brand purple), is a few hundred bytes, and
 * scales to any screen. An uploaded 4 MB JPEG with baked-in white would not.
 *
 * Geometry is authored on a 0 0 200 200 grid; the layer sizes each copy with CSS.
 */

export type MotifKey = 'sakura' | 'lanterns' | 'fireworks' | 'confetti' | 'gift' | 'sparkle' | 'boat' | 'angkor' | 'monument';

import type {ReactElement} from 'react';

const PETAL = 'M100 14c16 0 28 14 28 34 0 22-12 40-28 40s-28-18-28-40c0-20 12-34 28-34z';

/** Five petals around a centre — the core shape of a cherry blossom. */
const Sakura = () => (
  <g>
    {[0, 72, 144, 216, 288].map((angle) => (
      <path key={angle} d={PETAL} fill="currentColor" transform={`rotate(${angle} 100 100)`} />
    ))}
    <circle cx="100" cy="100" r="11" className="pa-soft" />
    {[...Array(5)].map((_, index) => (
      <circle
        key={index}
        cx={100 + Math.cos((index * 72 - 90) * (Math.PI / 180)) * 26}
        cy={100 + Math.sin((index * 72 - 90) * (Math.PI / 180)) * 26}
        r="3.4"
        fill="#fff"
        opacity="0.75"
      />
    ))}
  </g>
);

/** Three paper lanterns on their strings. */
const Lanterns = () => (
  <g>
    {[
      { x: 42, y: 26, w: 62, h: 84 },
      { x: 96, y: 62, w: 50, h: 70 },
      { x: 10, y: 74, w: 42, h: 58 },
    ].map((lamp, index) => (
      <g key={index}>
        <line x1={lamp.x + lamp.w / 2} y1={lamp.y - 30} x2={lamp.x + lamp.w / 2} y2={lamp.y} stroke="currentColor" strokeWidth="2.5" opacity="0.55" />
        <rect x={lamp.x} y={lamp.y} width={lamp.w} height={lamp.h} rx={lamp.w / 2.4} fill="currentColor" />
        {[0.3, 0.5, 0.7].map((ratio) => (
          <line
            key={ratio}
            x1={lamp.x + 6}
            y1={lamp.y + lamp.h * ratio}
            x2={lamp.x + lamp.w - 6}
            y2={lamp.y + lamp.h * ratio}
            stroke="#fff"
            strokeWidth="2"
            opacity="0.4"
          />
        ))}
        <rect x={lamp.x + lamp.w / 2 - 3} y={lamp.y + lamp.h} width="6" height="14" rx="3" fill="currentColor" opacity="0.75" />
      </g>
    ))}
  </g>
);

/** Two bursts, drawn as rays rather than filled discs so they read as line art. */
const Fireworks = () => (
  <g stroke="currentColor" strokeWidth="3.2" strokeLinecap="round">
    {[
      { cx: 78, cy: 72, r: 58, rays: 12, opacity: 1 },
      { cx: 150, cy: 140, r: 38, rays: 10, opacity: 0.7 },
    ].map((burst, index) => (
      <g key={index} opacity={burst.opacity}>
        {[...Array(burst.rays)].map((_, ray) => {
          const angle = (ray * 360) / burst.rays;
          const inner = burst.r * 0.42;
          const rad = (angle * Math.PI) / 180;
          return (
            <line
              key={ray}
              x1={burst.cx + Math.cos(rad) * inner}
              y1={burst.cy + Math.sin(rad) * inner}
              x2={burst.cx + Math.cos(rad) * burst.r}
              y2={burst.cy + Math.sin(rad) * burst.r}
            />
          );
        })}
        {[...Array(burst.rays)].map((_, dot) => {
          const angle = ((dot * 360) / burst.rays + 360 / burst.rays / 2) * (Math.PI / 180);
          return <circle key={dot} cx={burst.cx + Math.cos(angle) * burst.r * 0.72} cy={burst.cy + Math.sin(angle) * burst.r * 0.72} r="3" fill="currentColor" stroke="none" />;
        })}
      </g>
    ))}
  </g>
);

/** Loose ribbons and dots — the quietest of the set. */
const Confetti = () => (
  <g>
    {[
      { x: 30, y: 26, r: -24, w: 30, h: 9 },
      { x: 96, y: 12, r: 34, w: 26, h: 8 },
      { x: 138, y: 52, r: -8, w: 34, h: 9 },
      { x: 58, y: 88, r: 52, w: 24, h: 8 },
      { x: 118, y: 116, r: -34, w: 30, h: 9 },
      { x: 20, y: 132, r: 12, w: 22, h: 8 },
    ].map((r, index) => (
      <rect key={index} x={r.x} y={r.y} width={r.w} height={r.h} rx={r.h / 2} fill="currentColor" transform={`rotate(${r.r} ${r.x + r.w / 2} ${r.y + r.h / 2})`} opacity={0.55 + (index % 3) * 0.2} />
    ))}
    {[
      { cx: 74, cy: 52, r: 5 },
      { cx: 160, cy: 86, r: 4 },
      { cx: 104, cy: 158, r: 6 },
      { cx: 42, cy: 172, r: 4 },
    ].map((dot, index) => (
      <circle key={index} cx={dot.cx} cy={dot.cy} r={dot.r} fill="currentColor" opacity="0.6" />
    ))}
  </g>
);

/** Two wrapped boxes. */
const Gift = () => (
  <g>
    {[
      { x: 22, y: 74, w: 78, h: 78, lid: 24 },
      { x: 112, y: 106, w: 58, h: 58, lid: 18 },
    ].map((box, index) => (
      <g key={index}>
        <rect x={box.x} y={box.y} width={box.w} height={box.h - box.lid} rx="6" fill="currentColor" />
        <rect x={box.x - 5} y={box.y - box.lid} width={box.w + 10} height={box.lid} rx="5" fill="currentColor" opacity="0.85" />
        <rect x={box.x + box.w / 2 - 5} y={box.y - box.lid} width="10" height={box.h - box.lid + box.lid} fill="#fff" opacity="0.55" />
        <path
          d={`M${box.x + box.w / 2} ${box.y - box.lid - 6}c-10-14-26-12-26-2 0 8 12 10 26 2zm0 0c10-14 26-12 26-2 0 8-12 10-26 2z`}
          fill="currentColor"
        />
      </g>
    ))}
  </g>
);

/** Four-point sparkles. */
const Sparkle = () => (
  <g>
    {[
      { cx: 62, cy: 58, r: 46, opacity: 1 },
      { cx: 148, cy: 122, r: 28, opacity: 0.75 },
      { cx: 40, cy: 156, r: 18, opacity: 0.55 },
      { cx: 168, cy: 42, r: 14, opacity: 0.5 },
    ].map((star, index) => (
      <path
        key={index}
        d={`M${star.cx} ${star.cy - star.r} C${star.cx + star.r * 0.12} ${star.cy - star.r * 0.3} ${star.cx + star.r * 0.3} ${star.cy - star.r * 0.12} ${star.cx + star.r} ${star.cy} C${star.cx + star.r * 0.3} ${star.cy + star.r * 0.12} ${star.cx + star.r * 0.12} ${star.cy + star.r * 0.3} ${star.cx} ${star.cy + star.r} C${star.cx - star.r * 0.12} ${star.cy + star.r * 0.3} ${star.cx - star.r * 0.3} ${star.cy + star.r * 0.12} ${star.cx - star.r} ${star.cy} C${star.cx - star.r * 0.3} ${star.cy - star.r * 0.12} ${star.cx - star.r * 0.12} ${star.cy - star.r * 0.3} ${star.cx} ${star.cy - star.r} Z`}
        fill="currentColor"
        opacity={star.opacity}
      />
    ))}
  </g>
);

/**
 * Bon Om Touk — the Water Festival boat race on the Tonle Sap.
 *
 * A long racing boat with its raised prow, five paddlers, the river under it and
 * the full moon above: the three things that make the festival recognisable,
 * drawn in the same single colour as every other motif so it stays a watermark.
 */
const Boat = () => (
  <g>
    {/* Full moon over the river. */}
    <circle cx="150" cy="42" r="25" fill="currentColor" opacity="0.3" />

    {/* Hull: a shallow crescent so it reads as a long racing boat, not a canoe. */}
    <path
      d="M12 112c26 30 62 44 88 44 28 0 62-14 86-42-24 16-52 24-84 24-32 0-62-8-90-26z"
      fill="currentColor"
    />
    {/* Raised prow with the traditional curl. */}
    <path d="M186 114c12-6 16-20 12-32-2-8-8-14-16-14 8 4 12 12 11 20-1 9-6 16-13 20z" fill="currentColor" opacity="0.92" />

    {/* Paddlers: body stroke plus a lighter blade. */}
    {[46, 68, 90, 112, 134].map((x) => (
      <g key={x}>
        <line x1={x} y1={130} x2={x + 7} y2={110} stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" opacity="0.8" />
        <line x1={x + 7} y1={110} x2={x + 15} y2={102} stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" opacity="0.5" />
      </g>
    ))}

    {/* Water. */}
    <g stroke="currentColor" strokeWidth="3" fill="none" strokeLinecap="round" opacity="0.55">
      <path d="M10 150c10-8 20-8 30 0s20 8 30 0 20-8 30 0 20 8 30 0 20-8 30 0 20 8 30 0" />
      <path d="M26 168c10-8 20-8 30 0s20 8 30 0 20-8 30 0 20 8 30 0" opacity="0.65" />
    </g>

    {/* Moonlight on the water. */}
    <g fill="currentColor" opacity="0.4">
      <rect x="134" y="146" width="30" height="4" rx="2" />
      <rect x="141" y="156" width="16" height="3" rx="1.5" />
    </g>
  </g>
);

/**
 * Cambodia Independence Day (9 November).
 *
 * Angkor Wat is the emblem on the national flag, so it is the one silhouette that
 * says "Cambodia" without a caption. Three lotus towers on the stepped base, a
 * flag on the tallest tower, and the sun coming up behind — drawn in the same
 * single colour as the rest of the set.
 */
const Angkor = () => {
  const towers = [
    { cx: 100, w: 26, h: 96, base: 152 },
    { cx: 70, w: 18, h: 64, base: 152 },
    { cx: 130, w: 18, h: 64, base: 152 },
    { cx: 48, w: 13, h: 40, base: 152 },
    { cx: 152, w: 13, h: 40, base: 152 },
  ];
  return (
    <g>
      {/* Sunrise behind the temple. */}
      <circle cx="100" cy="150" r="33" fill="currentColor" opacity="0.22" />

      {towers.map((t) => (
        <path
          key={t.cx}
          d={`M${t.cx - t.w / 2} ${t.base} L${t.cx - t.w / 2} ${t.base - t.h * 0.58} Q${t.cx} ${t.base - t.h} ${t.cx + t.w / 2} ${t.base - t.h * 0.58} L${t.cx + t.w / 2} ${t.base} Z`}
          fill="currentColor"
        />
      ))}

      {/* Flag on the central tower. */}
      <rect x="99" y="42" width="2.4" height="18" fill="currentColor" />
      <path d="M101.4 42 L119 48 L101.4 54 Z" fill="currentColor" opacity="0.85" />

      {/* Stepped base and the outer wall. */}
      <rect x="36" y="152" width="128" height="8" rx="2" fill="currentColor" />
      <rect x="26" y="164" width="148" height="5" rx="2.5" fill="currentColor" opacity="0.6" />
    </g>
  );
};

/**
 * Independence Monument, Phnom Penh — the Independence Day mark.
 *
 * Geometry comes from the supplier artwork
 * `src/components/branding/independence-monument.svg` (monochrome, 512 grid),
 * rescaled onto the library's 200 grid and drawn in currentColor so it inherits
 * brand purple like every other motif. Kept as paths rather than an <img> because
 * an image cannot inherit colour, and a mask would lose the arch cut-out.
 */
const Monument = () => (
  <g fill="currentColor" transform="scale(0.390625)">
    {/* tiered plinth */}
    <path d="M82 448h348v18H82zM104 426h304v18H104zM124 405h264v17H124z" />
    {/* piers and the central arch opening */}
    <path fillRule="evenodd" d="M154 252h204v153H154zm79 72v81h46v-81c0-17-10-29-23-38-13 9-23 21-23 38z" />
    {/* ledges */}
    <path d="M143 244h226v15H143zM153 277h206v11H153zM169 307h38v98h-38zM305 307h38v98h-38z" />
    {/* Khmer tower tiers */}
    <path d="M168 228h176v17H168zM179 210h154v15H179zM189 193h134v14H189zM201 176h110v14H201zM212 158h88v15h-88zM223 141h66v15h-66zM233 123h46v16h-46zM244 104h24v18h-24z" />
    {/* corner finials */}
    <path d="M158 228l-9-24 19 10 12-25 11 39zm186 0 9-24-19 10-12-25-11 39zM181 193l-7-21 18 9 9-23 11 35zm150 0 7-21-18 9-9-23-11 35zM212 158l-5-20 16 9 10-23 8 34zm88 0 5-20-16 9-10-23-8 34zM233 123l-4-16 13 5 14-30 14 30 13-5-4 16z" />
    {/* repeated motifs */}
    <path d="M185 267h10v13h-10zm22 0h10v13h-10zm88 0h10v13h-10zm22 0h10v13h-10zM184 337h9v53h-9zm135 0h9v53h-9z" />
  </g>
);

const MOTIFS: Record<MotifKey, () => ReactElement> = { sakura: Sakura, lanterns: Lanterns, fireworks: Fireworks, confetti: Confetti, gift: Gift, sparkle: Sparkle, boat: Boat, angkor: Angkor, monument: Monument };

/** True for a key the library can actually draw — used to ignore stale rows. */
export const isMotif = (value: string): value is MotifKey => value in MOTIFS;

/**
 * Cropped viewBox per motif, for when the mark is small (the header, a panel
 * swatch). Each motif is drawn on a 200x200 grid with air around it; at 26px that
 * air is most of the mark, so the shape shrinks to a smudge. These boxes are the
 * artwork's own ink bounds.
 */
const TIGHT: Record<MotifKey, string> = {
  sakura: '20 14 160 160',
  lanterns: '4 -6 148 178',
  fireworks: '10 8 176 176',
  confetti: '12 6 164 174',
  gift: '10 30 172 132',
  sparkle: '10 8 180 180',
  boat: '4 12 196 166',
  angkor: '20 36 160 140',
  // 512-grid artwork scaled by 0.390625 into the 200-grid.
  monument: '26 34 150 156',
};

export function PageArtMotif({motif, size = 160, className, tight = false}: {motif: string; size?: number; className?: string; tight?: boolean}) {
  const key = isMotif(motif) ? motif : 'sparkle';
  const Shape = MOTIFS[key];
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox={tight ? TIGHT[key] : '0 0 200 200'}
      role="presentation"
      focusable="false"
      aria-hidden="true"
    >
      <Shape />
    </svg>
  );
}
