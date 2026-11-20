# App icon

The brand ships one raster identity board (`assets/branding/identity-board.png`), so the launcher
icon is generated from it rather than hand-cut in a design tool.

## Regenerate

```bash
cd mobile-app
dart run tool/make_app_icon.dart      # writes the three source images
dart run flutter_launcher_icons       # writes Android densities + iOS AppIcon set
```

`tool/make_app_icon.dart` produces:

| File | Purpose |
| --- | --- |
| `assets/branding/app_icon.png` | 1024², white emblem on `#7A1FA2` — launcher + store listing |
| `assets/branding/app_icon_foreground.png` | 1024² transparent, emblem inside Android's 66% safe zone |
| `android/app/src/main/res/drawable/ic_notification.png` | 512² transparent, status-bar silhouette |

## Why it is generated instead of cropped

The board only draws the emblem **purple on white**. The app needs **white on purple** — which the
board's own "logo variations" row shows as the intended app-icon treatment — and that row is only
about 140 px wide, so upscaling it would look blurry at 1024.

Instead the tool lifts the emblem out as a **luminance mask** (`mask = 1 - luma`, remapped so
anti-aliasing does not turn grey) and paints it over the brand purple. The strokes come from the
large 707 px artwork, so edges stay sharp.

The emblem bounds are found by matching **purple** pixels only, inside `x,y < 800`. A first attempt
matched "anything darker than white", which swallowed the `SUSHI CHEF` wordmark underneath and the
colour-palette column on the right — the resulting icon had sliced text along two edges.

## The trap that made the notification icon vanish

`ic_notification` is looked up **by name at runtime**, and nothing in XML references it. The release
resource optimiser therefore dropped it, and `flutter_local_notifications` failed at `initialize()`
— silently, because that failure is caught so a device that refuses notifications cannot break
ordering. Symptom: status changes still produced the in-app snack, but no system notification ever
appeared, on any build.

`android/app/src/main/res/raw/keep.xml` pins it:

```xml
<resources xmlns:tools="http://schemas.android.com/tools"
    tools:keep="@drawable/ic_notification" />
```

Verify it survived a build (the APK's resource names are obfuscated, so search the table, not the
zip listing):

```bash
aapt2 dump resources build/app/outputs/flutter-apk/app-release.apk | grep ic_notification
```

## Evidence

- Launcher: purple squircle with the white emblem, on the TECNO KL5 home screen (screenshot).
- Adaptive icon: `mipmap-anydpi-v26/ic_launcher.xml` with `@color/ic_launcher_background` = `#7A1FA2`
  and a 16% inset foreground.
- Notification: expanded shade shows the app icon; `dumpsys notification` reports
  `icon=Icon(typ=RESOURCE pkg=com.sushichef.sushi_chef id=0x7f070066)`, matching the
  `drawable/ic_notification` entry in the APK.
- iOS: `flutter_launcher_icons` regenerated `ios/Runner/Assets.xcassets/AppIcon.appiconset`
  (**not** built or run — no iOS toolchain used this session).
