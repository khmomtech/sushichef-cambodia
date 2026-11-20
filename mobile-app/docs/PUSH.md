# Push notifications (Firebase Cloud Messaging)

Status: configured and verified on the TECNO KL5, 2026-11-09.

This closes the gap the SSE feed could not: an alert for an app Android has **killed**. SSE needs a
live socket; FCM goes through the OS.

## Firebase project

| | |
| --- | --- |
| Project | `Sushi Chef Cambodia` (`sushi-chef-cambodia`) |
| Project number | `716841943589` |
| Android app id | `1:716841943589:android:cdc7e7324d36d1a049b5cc` |
| Package | `com.sushichef.sushi_chef` |
| Plan | Spark (no cost) — Analytics and Gemini deliberately left off |

Two files carry the config, and neither is a place to keep secrets beyond what they are:

- `mobile-app/android/app/google-services.json` — client config, read by the Gradle plugin. Safe to
  ship inside the APK.
- `backend/firebase-service-account.json` — **server credential**, `chmod 600`, listed in
  `.gitignore`. Anyone holding it can send pushes and talk to Google APIs as the project.

Path override: `FIREBASE_SERVICE_ACCOUNT_PATH`. Without the file the API still runs; sends are
skipped and `/health` reports `pushEnabled: false`.

## Flow

```
advance/cancel ──▶ notifyOrder()
                     ├─▶ SSE  publish()      → app open: snack + local notification
                     └─▶ sendOrderPush()     → app killed: OS notification
```

- `POST /api/devices { token, platform }` — the app registers after sign-in and on token rotation.
  Tokens are unique, so re-registering updates the row rather than duplicating it.
- `sendOrderPush` uses `sendEachForMulticast`, targets channel `order_status` (the channel the app
  already creates) with `icon: ic_notification`, and **prunes tokens** that come back
  `registration-token-not-registered` — which is what an uninstall looks like.

## Verification

1. `curl localhost:4000/health` → `"pushEnabled": true`.
2. Sign in on the device; the row appears in `DeviceToken` for that user.
3. `adb shell am kill com.sushichef.sushi_chef` (process gone, app not in the stopped state).
4. Advance the order server-side.
5. `adb shell dumpsys notification --noredact | grep sushichef` →
   `tag=FCM-Notification:… channel=order_status icon=…`.
6. Shade shows `SC-9RGP6E — Our chefs are rolling it now.`

## Traps worth remembering

- **`am force-stop` blocks FCM.** A force-stopped app is in Android's *stopped* state and receives
  no pushes at all until it is launched again. My first test used it and looked like a failure. Use
  `am kill` to simulate "the user swiped it away".
- **The notification icon is a runtime string**, so the resource shrinker drops it — see
  `APP_ICON.md` and `res/raw/keep.xml`. Symptom: `initialize()` throws, and because that error is
  caught (so a device refusing notifications cannot break ordering) the only visible symptom is
  "snacks work, no system notification".
- **The channel must exist before the first push** or Android creates it with default importance and
  the notification can be silent. `AppNotifications.init()` now creates it explicitly.
- **Foreground pushes are intentionally silent.** The app does not show a second banner on
  `onMessage`; the SSE path already announced the change.

## Still not covered

- **iOS** push is configured in code but not built or run — no Apple Developer team or APNs key.
- **Delivery receipts / retries.** `sendEachForMulticast` is fire-and-forget; a transient FCM outage
  loses that one notification (the order state itself is unaffected).
- **Token → user mapping on shared devices.** Signing out does not currently delete the token; the
  `DELETE /api/devices` endpoint exists but the app does not call it yet.
