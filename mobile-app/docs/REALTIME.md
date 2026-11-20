# Realtime order updates

Status: implemented and verified on the TECNO KL5 (2026-11-09).

## Why not polling

The first attempt polled `GET /api/orders` every 20 s from the shell. It worked, but it is not
realtime (up to 20 s of staleness), it wastes a request per window, and it cannot push anything
while the phone is idle. Replaced with Server-Sent Events.

## How it works

```
POST /orders ─┐
POST /orders/:id/advance ─┼─▶ publish(userId, event) ─▶ SSE ─▶ OrderFeed ─▶ screens
POST /orders/:id/cancel ─┘
```

- `backend/src/realtime.ts` — in-process `Map<userId, Set<listener>>`. `publish()` is called after
  each order mutation in `routes/orders.ts`.
- `GET /api/orders/stream` — `text/event-stream`, `reply.hijack()`, a `: connected` greeting, a
  `: ping` comment every 15 s so idle mobile radios and proxies do not drop the socket, and cleanup
  on `close`/`error`.
- `mobile-app/lib/api.dart` → `orderEvents()` — dio `ResponseType.stream`, decoded with
  `utf8.decoder` + `LineSplitter`. Both matter: a raw chunk reader splits Khmer characters and JSON
  lines mid-way.
- `mobile-app/lib/realtime.dart` → `OrderFeed` — one connection per app, reconnects after 3 s, and
  waits quietly while `Api.token` is null (restoring or signed out) instead of firing 401s.

## Screens that consume it

| Screen | Behaviour |
| --- | --- |
| Shell | Snack + system notification on any status change, then refreshes lists |
| Order detail | Swaps in the pushed order, so an open screen moves without a refresh |
| Home / Orders | Reload via the existing refresh token |

## Notifications

`flutter_local_notifications` v22 on channel `order_status`, importance high. Android needs:

- `POST_NOTIFICATIONS` in `AndroidManifest.xml`
- `isCoreLibraryDesugaringEnabled = true` + `desugar_jdk_libs:2.1.4` in `app/build.gradle.kts`
- a runtime permission request at startup (`AppNotifications.requestPermission()`)

## Evidence

- SSE: `order.created` and `order.updated` frames received by a raw client; `47/47` API checks
  include "order stream opens as SSE" and "order stream sends a greeting frame".
- Realtime on device: order advanced to `COMPLETED`, screen and timeline updated **within 2 s**
  (screenshot).
- Notification on device: order advanced with the app backgrounded → status-bar notification
  `Sushi Chef · now — SC-NCA2HJ / In the kitchen` (screenshot + `dumpsys notification` showing
  `channel=order_status`).

## Limits, stated plainly

- **Closed-app alerts use FCM** (`docs/PUSH.md`); the SSE path above covers an app that is open.
  iOS is configured in code but never built.
- **Single server instance.** Subscribers live in one process's memory; a restart drops every stream
  (clients reconnect within 3 s). Horizontal scaling needs Redis pub/sub.
- **Reconnect is a fixed 3 s**, not exponential backoff — fine for a demo, worth changing for
  production battery/net behaviour.
