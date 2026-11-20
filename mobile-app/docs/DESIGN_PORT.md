# Porting the web design to the Flutter app — plan

Status: **Phase 0 + Phase 1 + Phase 3 done; Phase 2 (home composition) and
Phase 4–5 open.**
Written 2026-11-09 against the web build at `frontend/` (the editorial redesign +
seasonal page art) and the app at `mobile-app/` (Flutter 3.41 / Dart 3.11).

## 0. Device baseline (TECNO KL5, 720×1600 px = 360×800 dp)

Measured on the device, not eyeballed from code (`adt` screenshots in
`/tmp/shots`, tab bar at y=1440 px, tabs x = 74/216/360/505/648).

| Finding | Evidence | State |
|---|---|---|
| Grey status-bar scrim + black nav bar on every screen | no `SystemUiOverlayStyle` anywhere in `lib/` | **fixed** (`MaterialApp.builder` → `AnnotatedRegion`, transparent bar, cream nav bar) |
| Gold ring around the active tab | `shell.dart` `Border.all(gold)`, the only gold in the app | **fixed** — plum pill instead |
| `membership` glyph at 34px rendered as an empty purple rectangle | atlas tint flattens every opaque pixel to one colour | **fixed** — mark removed from the sign-in card |
| Empty states drew a 52px silhouette blob | same tint flattening | **fixed** — 26px glyph inside a 64px plum50 disc |
| `settings` glyph (blob) in the Account header had no tap target | looked like a broken button | **fixed** — removed |
| App rotates to landscape and letterboxes with black bars | `dpi wm size` + landscape screenshot | **fixed** — portrait lock in `main()` |
| Playfair, sentence-case display type vs the web's uppercase Inter | `Motifs.tsx`/`editorial.css` have no Playfair: `--font-primary: 'Inter'` | **fixed** — Phase 1 |
| Delivery icon rendered maroon, not plum | `color: selected ? Colors.white : null` — an explicit `null` bypasses `BrandIcon`'s plum default and drops the colour filter | **fixed** — pass `plum700` explicitly |
| Orders empty state has no page heading | header row only exists in the loaded branch | **open** |
| Category chip row clipped at the right edge with no scroll affordance | 360dp screenshot | **open** |
| Nav-bar icons are solid silhouettes | atlas tinting | **open** — needs line icons or a second atlas |

## 0b. Running against the API from the device

`API_BASE` is compiled in (`--dart-define`), and the Mac's DHCP address changes
(`192.168.1.7` → `192.168.1.21` in one hour), so a LAN-pointed build silently
shows empty screens ("No route to host") with no way to correct it at runtime.

Use the adb tunnel instead — the address then cannot go stale:

```sh
adb reverse tcp:4000 tcp:4000
flutter build apk --debug --target-platform=android-arm64 \
  --dart-define=API_BASE=http://127.0.0.1:4000
adb install -r -t build/app/outputs/flutter-apk/app-debug.apk
```

The debug APK is **150 MB** and the wireless install takes ~4 minutes; a
`flutter run` spinner on "Installing…" for that long is normal, not hung.


## 1. What "the design" means here

The website is now a **sushi.fr-style editorial brand site** with a seasonal art
layer. Two separate things have to travel to the app:

| Layer | Where it lives on web | Travels as |
|---|---|---|
| Brand system: plum palette, uppercase display type, tight tracking, eyebrow, band/section rhythm, hairline rules, pill buttons | `styles/theme.css`, `editorial.css`, `editorial-chrome.css` | design tokens + widget restyle |
| Seasonal art: one event, one motif, several placements, admin-managed | `PageArt` table, `GET /api/page-art`, `components/branding/Motifs.tsx` | API + Flutter art widgets |

Do **not** port the web's DOM quirks (`.container` padding overrides, the
specificity fights with `redesign.css`). Those exist because the web has to
override an old stylesheet; Flutter has no such legacy and should be built to the
target directly.

## 2. Current app vs target

| Area | App today | Target |
|---|---|---|
| Display type | Playfair serif, sentence case (`AppText.display*`) | Uppercase, tight tracking, sans — as the web `h1/h2` + `.ed-split` |
| Background | `cream #FBF7F2` everywhere | White page, `#FAFAFC` bands, plum band for the service section |
| Home | Store strip → mode buttons → active order → membership → mini tiles | Hero → ticker → statement band → category rail → favourites → brand band → footer CTA |
| Section headings | `SectionHeader` (title + action) | same component, restyled: eyebrow above, uppercase display, hairline |
| Dish cards | `DishThumb` + text | photo-first art box, eyebrow category, name, description, price/CTA row |
| Art | none | header badge + footer mark (floating overlay is **off on phones** on web — keep that rule) |
| Preferences | none | "Decorations" switch in Account, persisted with `shared_preferences` |

## 3. Art: the exact contract

`GET {API_BASE}/api/page-art?page=<key>` → 

```json
{ "page": "home",
  "art": [ { "id": "art_independence_day", "motif": "monument",
             "placements": ["corners","logo","footer"],
             "intensity": "subtle", "page": "all" } ] }
```

- `page` keys: `home | menu | cart | checkout | about | contact | orders`.
  Unknown pathnames map to `home` server-side (`pageKeyFor`), so the app can send
  a screen key and get a sane answer.
- `placements` is a **set**. One row = one event; every placement draws the same
  motif. Only `logo` and `footer` matter on a phone (the overlay placements are
  desktop-only on web at ≤600 px).
- `intensity` maps to opacity presets: `subtle .17`, `medium .28`, `bold .40`
  (header badge uses `.45/.65/.85`, footer mark `.35/.5/.7`).
- Motifs are keys, never URLs: `sakura, lanterns, fireworks, confetti, gift,
  sparkle, boat, angkor, monument`. Unknown key → `sparkle` (web behaviour).

## 4. Rendering decision for motifs

The web draws motifs as inline SVG paths in `currentColor`, with a **tight
viewBox** per motif so a 30 px mark is not mostly empty canvas, and **no
rotation** (they are symmetrical buildings).

For Flutter, pick one:

1. **`flutter_svg` + `assets/art/<motif>.svg`** *(recommended)*. One dependency,
   `SvgPicture.asset(..., colorFilter: ColorFilter.mode(plum, srcIn))`, keeps the
   artwork declarative. Generate the assets from `Motifs.tsx` with
   `tool/gen-motifs.mjs` so web and app cannot drift — the generator extracts each
   motif's `d="…"` strings plus its tight viewBox into a standalone SVG.
2. Hand-port each motif into `Path` builders with a `CustomPainter`. No
   dependency, but nine motifs of hand-copied path data will drift the first time
   the web changes one.

Recommendation: option 1, with the generator committed. If the team wants zero
new dependencies, option 2 is viable for `monument` alone to start.

## 5. Phases

### Phase 0 — audit (½ day)
- `flutter analyze && flutter test` on `main` for a clean baseline.
- Screenshot every screen at 360×800 (user's TECNO KL5 is 360×800 dp) into
  `mobile-app/docs/screens/` so the before/after is comparable.
- Confirm the app already reads `MenuItem.imageUrl` (it does) — no photo work here.

### Phase 1 — tokens and type parity (1 day) — **DONE 2026-11-09**
Files: `lib/theme.dart`, `lib/widgets.dart`, plus the 15 display call sites.
- `AppText.display*` is now **Inter 800, uppercase, `-0.03em` tracking, 0.98
  line-height** — copied from `.ed-split`, not invented. `AppText.upper()` for
  API-provided strings (Flutter has no `text-transform`).
- `AppColors.paper` (white) replaces `cream` as the page background everywhere
  (13 sites); `AppColors.band` (`#FAFAFC`) added for the soft bands Phase 2 needs.
- `AppText.eyebrow` → 11.5 / 700 / 2.3 tracking (web: 0.72rem, 700, 0.2em).
- `SectionHeader` renders an optional `eyebrow` overline and an uppercase action
  link.
- Device check: Home, Menu, Account and the Orders empty state all pick up the
  new type without reflow breakage (`/tmp/shots/61-home.png`, `53-menu.png`,
  `62-account.png`, `63-orders.png`).
- **Still brown-era:** the home composition itself (store strip → mode buttons →
  photo → CTA stack). Phase 2 replaces that with hero → ticker → statement band
  → category rail; the type change alone does not make it editorial.

### Phase 1 (original scope, for reference)
Files: `lib/theme.dart`, `lib/widgets.dart`.

### Phase 2 — home composition (next)
Files: `lib/screens/home.dart` (currently one `ListView`), new
`lib/widgets/home/*.dart`.
- `EditorialHero`: eyebrow, uppercase 2-line headline with the lowercase "i"
  treatment, one paragraph, two CTAs (primary + outline), photo with a
  "brand photo — not a photo of an order" caption. No slider on phones.
- `Ticker`: horizontal marquee strip, plum background, uppercase 0.82rem
  equivalent (13 sp), pausable and `MediaQuery.disableAnimations`-aware.
- `StatementBand`: "The menu" kicker, headline, captioned stat (`129 · DISHES ON
  THE MENU`), hairline rule above the stat on one-column layouts.
- `CategoryRail`: horizontal, snap-scrolling pills with brand icons.
- `Favourites`: 2-up grid of photo-first cards → tap opens the existing
  `ItemDetail`.
- `ServiceBand`: plum background, three fact cards (no unverified promises).
- Acceptance: matches the web's section order and rhythm; scroll performance
  with 129 items stays smooth (grid is lazy, rail is fixed-size).

### Phase 3 — seasonal art (1–1.5 days) — **DONE 2026-11-09**
Files: `lib/art.dart`, `assets/art/*.svg` (generated), `tool/gen-motifs.mjs`;
wired into `screens/home.dart` (badge) and `screens/account.dart` (mark +
switch).
- Motifs are **generated, not hand-ported**: `tool/gen-motifs.mjs` compiles
  `frontend/src/components/branding/Motifs.tsx`, renders each motif with
  `react-dom/server` and writes a tight-viewBox SVG. Re-run it whenever the web
  library changes; nine files, one source of truth.
- `ArtController` fetches once per page with a 60 s TTL and never throws into the
  UI (a failed fetch = no decorations, not an error screen).
- Two placements only: `logo` (26px beside the wordmark) and `footer` (40px under
  the Account rows). The floating overlay stays web-only — at 390px it overlaps
  the page headings by 100–170px.
- `DecorationsSwitch` in Account ↔ `shared_preferences` key
  `sushichef.art.hidden` (same key as the web).
- **Verified on the TECNO KL5**: monument badge beside the wordmark; switch off
  removes badge *and* footer mark; switch on restores them and survives a
  force-stop + relaunch. Screenshots in `/tmp/shots/31-home.png`, `33-account.png`,
  `34-account-off.png`, `35-home-off.png`.
- Two bugs fixed on the way: a mark created while a request was in flight cached
  `null` and stayed blank forever (now derived from the cache in `build`), and
  the overlay value of `intensity` is far too faint for a 26px mark (badge uses
  .45/.65/.85, footer .35/.5/.7).

### Phase 4 — remaining screens (2 days)
- `menu.dart`: sectioned list, sticky section headers, uppercase category pills,
  photo-first rows.
- `cart.dart` / `cart` sheet: hairline summary, plum total, uppercase panel
  titles.
- `account.dart` / `rewards.dart` / `orders.dart`: page headings, empty states,
  status pills — restyle only, no logic changes.
- Acceptance: every screen passes the same visual checklist (type scale, spacing
  8/12/16/24, hairline rules, no sentence-case headings left).

### Phase 5 — verification (½ day)
- `flutter analyze`, `flutter test` (existing widget tests must stay green).
- Device pass on the TECNO KL5: screenshots of each screen, art on/off, one
  order placed end-to-end.
- Update `docs/BROWN_CLONE_SPEC.md` or mark it superseded so the next person does
  not style against two references.

## 6. Risks

- **Two design references.** `docs/BROWN_CLONE_SPEC.md` describes an earlier
  look. Left in place it will contradict this plan. Decision: mark it superseded.
- **Font licensing/shape.** Uppercase Inter at 800 is what the web uses; if the
  brand insists on Playfair for display, the app will read differently from the
  site. Needs a brand decision, not an engineering one.
- **`flutter_svg` weight.** ~150 kB; alternatives cost hand-copied path data.
- **Art API is new.** It has unit tests (13) and exercised endpoints, but the
  panel UI has not been clicked through in a browser — verify one create/edit
  cycle from `/admin` before relying on it for a real festival.

## 7. Decisions

1. **Display type** — settled by evidence, not preference: the site has no
   Playfair anywhere (`--font-primary: 'Inter'`) and `.ed-split` is uppercase at
   `-0.03em`. The app now matches. The Playfair font is still bundled in
   `pubspec.yaml` and unused; remove it when convenient.
2. **Scope of the first release** — Phase 0/1/3 are in; Phase 2 (home) is the
   next visible step and the one that makes the app read as the same brand.
3. **Art on launch** — live today: the Independence Day `monument` row is
   enabled in the DB with no date window, so it shows until it is disabled or
   given an end date in `/admin` → Art.
