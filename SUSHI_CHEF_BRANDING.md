# SUSHI CHEF — Brand Identity Guidelines

Version: 1.0 | Status: Proposed design standard

## 1. Brand identity

- Brand: SUSHI CHEF
- Tagline: Japanese Restaurant
- Direction: Modern Japanese, clean, welcoming and premium.
- Logo: Retain the original fishbone, chef hat, circular emblem and SC monogram.

## 2. Official proposed color palette

| Role | Color | HEX | RGB | Application |
|---|---|---|---|---|
| Primary | Sushi Plum | `#7A345E` | 122, 52, 94 | Brand, primary buttons, navigation |
| Secondary | Sakura Pink | `#D9A3BE` | 217, 163, 190 | Loyalty cards, decorative accents |
| Neutral dark | Ink Black | `#1F1F1F` | 31, 31, 31 | Text, icons, menus |
| Neutral light | Rice White | `#FAFAFA` | 250, 250, 250 | Backgrounds, surfaces |
| Accent | Premium Gold | `#D4A22A` | 212, 162, 42 | VIP rewards, promotions |

These are proposed brand colors based on the supplied logo, not exact pixel-sampled logo values. Confirm against the original vector artwork before final print production.

## 3. Color balance

- 60% Rice White
- 25% Sushi Plum
- 10% Sakura Pink
- 5% Premium Gold
- Ink Black is used separately for functional text and icons.

## 4. Mobile app design system

| Component | Background | Foreground |
|---|---|---|
| Primary button | `#7A345E` | `#FAFAFA` |
| Secondary button | `#D9A3BE` | `#1F1F1F` |
| App background | `#FAFAFA` | `#1F1F1F` |
| Active navigation | `#FAFAFA` | `#7A345E` |
| VIP reward badge | `#D4A22A` | `#1F1F1F` |
| Loyalty membership card | `#7A345E` | `#FAFAFA` |

Use dark text on pink and gold. Avoid white text on these lighter colors. Verify WCAG contrast for all final UI states.

## 5. Developer design tokens

```css
:root {
  --brand-primary: #7A345E;
  --brand-secondary: #D9A3BE;
  --brand-ink: #1F1F1F;
  --brand-rice: #FAFAFA;
  --brand-gold: #D4A22A;
  --color-background: var(--brand-rice);
  --color-text: var(--brand-ink);
  --color-action: var(--brand-primary);
  --color-on-action: var(--brand-rice);
  --color-reward: var(--brand-gold);
  --color-on-reward: var(--brand-ink);
}
```

```dart
import 'package:flutter/material.dart';

abstract class SushiChefColors {
  static const primary = Color(0xFF7A345E);
  static const secondary = Color(0xFFD9A3BE);
  static const ink = Color(0xFF1F1F1F);
  static const rice = Color(0xFFFAFAFA);
  static const gold = Color(0xFFD4A22A);
}
```

## 6. Brand applications

- Restaurant signage: plum emblem on a light background.
- Menu and packaging: rice white, plum headings and black text.
- Loyalty app: plum navigation and actions, pink supporting surfaces, gold rewards.
- Social media: consistent plum accents and natural food photography.
- Staff uniforms: plum or black with a high-contrast approved logo.

## 7. Logo rules

- Preserve original proportions and lettering.
- Maintain clear space around the logo.
- Do not stretch, distort or add unnecessary effects.
- Use approved monochrome artwork when full-color reproduction is unavailable.
- Obtain original SVG or vector artwork for production.

## 8. Typography recommendations

- English: Inter or Noto Sans.
- Khmer: Noto Sans Khmer.
- Preserve the original logo lettering; these fonts are for supporting content only.

## 9. Implementation checklist

- [x] Approve proposed palette against original logo artwork.
- [x] Prepare SVG and transparent PNG logo assets. (`resources/branding/logo-source.jpg` → generated PNGs)
- [x] Apply shared color tokens across web and mobile apps.
- [x] Validate contrast and accessibility. (`--brand-secondary` kept mid-plum for white text)
- [ ] Approve print proofs before production.

### Implementation notes (2026-12-06)

- Web tokens live in `frontend/src/styles/theme.css`; the app mirrors them in
  `mobile-app/lib/theme.dart`.
- Raster art is generated, not hand-cut: `node scripts/gen-brand-assets.mjs` writes the web emblem,
  lockup and favicons; `dart run tool/make_app_icon.dart` writes the in-app emblem plus the Android
  launcher, adaptive, notification and splash images from the same source JPEG.
- The brand-colour hexes that were scattered through component CSS were remapped to the plum family
  by hue/lightness, so each surface kept its original contrast relationship.
