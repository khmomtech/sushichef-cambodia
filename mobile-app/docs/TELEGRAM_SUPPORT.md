# Customer support bot (auto-reply)

The customer-facing counterpart to the staff bot in `TELEGRAM.md`. Staff use the bot to *move orders*;
customers use it to *ask questions*. They are different chats and different code paths, and the two must
never be mixed: a customer chat must never be able to advance an order.

## How an answer is produced

Three layers, in order. Each one only runs when the previous has nothing to say.

| Layer | Handles | Why |
| --- | --- | --- |
| **Written answers** (`src/support.ts`, `classify()`) | order code lookup, opening hours, branch list + phone, delivery fee, menu link, "talk to staff", greeting, thanks | Exact, free, ~0 ms, and impossible to get wrong |
| **Dish lookup** (`matchItems()`) | "how much is the maki cheese?", "price of vegetable", "do you have salmon" | Reads the row, so the price is the price the app charges — and no API call |
| **AI** (`src/ai.ts`, Gemini) | everything left — dietary questions, group bookings, "what do you recommend", parking, anything about a dish it cannot identify | The long tail that keyword matching cannot cover |

If the AI is unavailable (no key, timeout, HTTP error) the reply falls back to the topic list, so the
customer is never left on read. `/health` reports `support: { chats, ai }`.

## Dish lookup: the cheap path for the most common question

Dish prices were being answered by the model, which cost an API call and put the price at the mercy of
the price guard. `matchItems()` answers them from the database instead:

- a dish named **in full** ("maki avocado salmon") is a certain match;
- otherwise **every distinctive word** of the name must be in the message, so "snak roll" finds
  "The Snak Roll" and "cheese maki" finds "Maki Cheese";
- a word may be **one edit** away from the name and still count — this is what makes voice notes
  work: "make up" for *maki*, "samon" for *salmon*. **Two** edits is a guess ("chess" is not
  "cheese"), so the dish is left to the model instead;
- a vaguer dish never joins one named outright — asking for the **Maki Cheese** must not also return
  the **Fresh Cheese** just because both contain "cheese";
- when nothing matched exactly, only the **best-scoring** group survives. `maki` is a generic token, so
  Maki Cheese and Fresh Cheese differ only by a word the customer may have mis-heard; without this rule
  one slip turned a one-dish price into a two-dish list;
- more than **6** fuzzy matches means the question named nothing in particular ("do you have sushi")
  and is left to the model, which can summarise a long list.

Returning nothing is a safe outcome: the question falls through to the AI with the full FACTS block.

## The 60-second menu snapshot

The FACTS block and the dish matcher share one cached read (`loadSnapshot()`), so a single answer costs
one database round-trip instead of two, and a burst of messages reuses it. A price edit or a branch
closing is visible within a minute. `PRISMA_QUERY_LOG=1` logs every statement;
`scripts/menu-lookup-check.ts` counts them.

## Follow-ups

`src/chatHistory.ts` keeps the last **6 turns** per chat for **15 minutes**, so "and what about Saturday
instead?" resolves against the previous question. Bounded deliberately: history is billed on every AI
call, and an unbounded transcript is both a cost leak and a privacy liability. At most 50 chats are
remembered; expired ones are dropped first.

Verified live: "can I book a table for 20 people on Friday" then "and what about Saturday instead" →
*"I am unable to handle table reservations for **Saturday either**…"* — the subject carried over.

Only the AI branch receives history. Written answers (hours, branches, delivery, order codes, dish
lookup) stay stateless and deterministic, so a follow-up there costs nothing and cannot drift.

## Grounding: the AI is never the source of a fact

Every AI call is sent a **FACTS block built from the database at that moment** (`buildFacts()`):

- every branch, with address, phone, live open/closed state, opening and last-order times;
- the delivery fee, from `DELIVERY_FEE_CENTS` — the same constant the app charges;
- **every available menu item with its exact price**;
- the ordering rules (app only; pay at counter or with wallet balance).

The prompt forbids naming an item or a price that is not written in FACTS.

### The price guard

`pricesAreGrounded(answer, facts)` extracts every `$x.xx` the model produced and requires each one to
appear in FACTS. If any amount is unverified, **the whole answer is discarded** and the customer gets the
written fallback instead, with a `[support] discarded…` warning in the log.

This exists because it was needed. The first live answer to "do you have vegetarian options?" said:

> Prices for our California Rolls range from **$3.00 to $3.50** … vegetarian options like the
> **Vegetable California Roll**

None of that was true. The database has `Vegetable` ($3.00) and `Chicken Vegetable` ($2.50) as separate
items, and the real California rolls are `Ebiko California Roll` ($5.90) and `Fresh California` ($6.90).
The model had merged two item names and invented a price range, because the FACTS block it received
listed only a per-category price range instead of the items themselves.

Two fixes, both tested:
1. FACTS now lists all 129 available items by name and price (~3 kB of prompt — cheap).
2. The price guard above, with `pricesAreGrounded rejects the price the live bot invented` as a
   regression test.

**Residual risk:** the guard verifies *numbers*, not *names*. A model could still name an item that does
not exist without quoting a price. The full item list plus the prompt rule makes that unlikely, but it
is not proven impossible, so treat AI answers as "very likely correct" rather than guaranteed.

## Provider: Gemini

`backend/.env`:

```
AI_CHAT_URL=https://generativelanguage.googleapis.com/v1beta/openai/chat/completions
AI_API_KEY=<auth key>
AI_MODEL=gemini-flash-lite-latest
# AI_REASONING_EFFORT=low      # optional, for thinking models
```

Gemini is used through its **OpenAI-compatible** endpoint, so `src/ai.ts` is a plain `fetch` with no SDK
and no new dependency — `AI_CHAT_URL` can be swapped for OpenAI, OpenRouter or a local Ollama.

### Why the key is a service-account-bound "auth key"

As of November 2026 a plain API key is not enough for the Gemini API: the Cloud Console requires the key
to be **bound to a service account**. What was created:

- `Gemini API` enabled on the `sushi-chef-cambodia` project;
- service account `sushi-chef-support-bot@sushi-chef-cambodia.iam.gserviceaccount.com`, created for this
  purpose only and granted **no roles** (it is only an identity for the key);
- an API key named `sushi-chef-support-bot`, restricted to the Gemini API, bound to that service account.

Notes for whoever repeats this:

- The AI Studio "Create API key" page returned `Failed to list API keys: permission denied` for this
  Google account; the Cloud Console path (`APIs & services → Credentials → Create credentials → API key`)
  worked.
- The product is listed as **Gemini API**, not "Generative Language API" — filtering the restriction
  list for "Generative" finds nothing.
- New key format contains a dot (`AQ.Ab8R…`), 53 characters.

### Model choice is driven by latency

| Model | Result |
| --- | --- |
| `gemini-3.8-flash` (default effort) | **155 s** for one support answer |
| `gemini-3.8-flash` (`reasoning_effort: low` / `none`) | **>30 s**, aborted |
| `gemini-flash-lite-latest` | **1.1–1.4 s** ✅ |
| `gemini-2.5-flash`, `gemini-2.5-flash-lite` | `404 — no longer available to new users` |

`src/ai.ts` aborts at 8 s, so anything slower than a few seconds is effectively "AI off". Revisit if a
future flash model is both fast and stronger.

## Voice notes

A voice note arrives as OGG/Opus with no text at all, so it needs a transcription step before the
support brain can see it:

```
voice → getFile → download → (ffmpeg → WAV) → transcribe → text → replyTo()
```

**It works with no new credential.** `sttBackend()` picks the first provider that is configured:

| Order | Backend | Enabled by | Notes |
| --- | --- | --- | --- |
| 1 | `whisper` | `AI_STT_URL` + `AI_STT_KEY` | Explicit choice of transcriber; accepts OGG/Opus as-is |
| 2 | `google` | `GOOGLE_STT_KEY` | Cloud Speech v1, `km-KH` first with `en-US` as the alternative |
| 3 | `gemini` | `AI_CHAT_URL` + `AI_API_KEY` | **Default here** — reuses the key the answers already use |

Gemini only accepts `wav` and `mp3`: the API answers
`Invalid audio format "ogg" ... Valid formats are: [wav, mp3]`. So a Telegram clip is re-encoded by
the bundled `ffmpeg-static` binary before it is sent — bundled rather than assumed, because it ships
the right binary for the platform it was installed on and a customer's voice is never written to disk
(it is piped through stdin/stdout).

`/health` reports `support.voice` — **true** whenever any backend is configured. With none, voice notes
get the bilingual "please type it" notice instead of failing silently.

Measured: `stt-en.ogg` (9,566 bytes, 48 kHz Opus, the same shape as a Telegram voice note) →
`transcribe()` → `"How much is the maki cheese, and do you have salmon?"` in **1,707 ms**.

### Three guards, all learned from a live failure

On 2026-11-09 a Khmer voice note was transcribed into **Armenian** —

> `Բարեւ ձեզ։ Ինչպե՞ս կարող եմ օգնՁեզ։`

— and the bot answered in Armenian, because the prompt said "in the language the speaker used" and
the model guessed. A transcript in a script this restaurant never uses is worse than no transcript:
it becomes a fluent answer in the wrong language. So:

1. **`plausibleTranscript()`** — every letter must be **Latin or Khmer script** (an allow-list, not a
   ratio: "café" passes, a single Burmese letter fails). Anything else is discarded and the customer
   gets the written notice instead.
2. **The prompt names the expected languages** — "Khmer or English, use the script they used" — and
   requires **menu item names in their original Latin spelling**: `Maki Cheese`, `Salmon`, `BKK1-251206-007`.
   Without that instruction the model transliterates the dish into Khmer letters (`ម៉ាគី`), which the
   matcher cannot look up.
3. **The answer echoes what was heard** — `🎤 <transcript>` under every voice reply
   (`withTranscript()`). A mis-heard word is otherwise invisible: the customer gets a confident answer
   to a question they never asked. This also makes the reply's language self-evident.

**Do not set `AI_STT_LANGUAGE=km`.** It looks like the obvious hardening and it made things worse:
pinning produced `"Tar Maki ဈေး​ថ្លៃ ប៉ុណ្ណាន?"` — Burmese characters inside Khmer — where the unpinned
prompt had produced a perfect transcript. Leave it unset.

### Khmer voice, measured

Generated with Google Translate's Khmer TTS (no Khmer voice is installed locally), each clip run
through the production `transcribe()`:

| Spoken | Transcript | Route |
| --- | --- | --- |
| តើ Maki Cheese ថ្លៃប៉ុន្មាន | `តើ Maki Cheese ថ្លៃប៉ុន្មាន?` | **database (Maki Cheese)** — 1.2 s |
| តើហាងបើកម៉ោងប៉ុន្មាន | `តើ ហាង បើក ម៉ោង ប៉ុន្មាន ?` | **written (hours)** — 1.2 s |
| តើមានត្រីសាម៉ុងទេ | `តើមានត្រីសាម៉ុងទេ?` | **database (4 salmon dishes)** — 1.3 s |

**All three route without the AI.** The third one needed `expandKhmer()`: Khmer writes without spaces,
so `តើមានត្រីសាម៉ុងទេ` arrives as a single token that cannot fuzzy-match the English `Salmon`. The
glossary appends the menu's own vocabulary before matching, leaving the Khmer in place for `classify()`.
Both spellings of salmon are listed (សាម៉ុន / សាម៉ុង) because that is exactly how the two clips differed.

The glossary is **hand-made, not a translator** — a wrong translation here is a wrong price. Currently
~22 terms (seafood, meats, common toppings). Extend `KHMER_DISH_TERMS` in `src/support.ts` when a
customer is misunderstood; each entry is one line.

## Setup checklist

1. **Add `@sushichef_ops_bot` to the group** (`Group info → Add members`). Without this the Telegram API
   answers `chat not found` and the bot receives nothing — done for both `-5326649497` and `-5370419176`.
2. Put the group id in `TELEGRAM_SUPPORT_CHAT_IDS` (comma-separated for several), restart, and check
   `GET /health` → `support: { chats: 2, ai: true, voice: false }`. `voice` turns true once
   `AI_STT_URL` and `AI_STT_KEY` are set.
3. **Turn off privacy mode** so customers get answers to plain messages: BotFather → `/setprivacy` →
   choose the bot → **Disable**. With privacy mode on (the default), a group bot only receives commands
   and replies to its own messages — a plain "how much is the maki cheese" is never delivered.
   **Done 2026-11-09** (`Success! The new status is: DISABLED`), and it took effect immediately in both
   groups **without** removing and re-adding the bot. Verified afterwards by sending a message with no
   `/ask`: `how much is the maki cheese` → `Maki Cheese — $2.50` in `-5370419176`, and
   `what time do you open` → the hours answer in `-5326649497`.
4. `/ask <question>` still works and is worth keeping in announcements; `handleSupport()` strips `/ask`
   and `@mention` prefixes, so both forms reach the same answer.
5. Voice notes need step 4 of the voice section above (`AI_STT_URL` + `AI_STT_KEY`); until then they get
   the bilingual "please type it" notice, which itself only arrives because privacy mode is off.

## Which chat does what

One bot serves both audiences, so the chat decides the behaviour
(`handleUpdate()` in `src/telegram.ts`):

| Chat | Behaviour |
| --- | --- |
| Support group (`TELEGRAM_SUPPORT_CHAT_IDS`) | Customer answers only |
| Private chat with a customer | Customer answers only |
| Staff group (`TELEGRAM_CHAT_IDS`) | Order cards + `/orders`, `/whoami`. Customer questions are **not** answered here |
| **Private chat with staff** (the owner's DM) | `/orders` and `/whoami` still act as staff commands; **anything else** is answered like a customer |

The last row was added after testing: the owner's own DM is the easiest place to try the customer
experience, and it used to answer every question with the staff help line. Verified live — one DM
returned the hours answer to *"what time do you open?"* and the full active-order list to `/orders`.

Consequence worth knowing: in a staff chat a customer question gets no support answer. Staff must use
the staff group for order work and the support group (or a customer account) to see the customer side.

## Languages

The customer's script decides the reply language: `detectLanguage()` returns `km` when the message
contains any Khmer code point (U+1780–U+17FF), otherwise `en`. A Cambodian writing Khmer gets Khmer even
if the app and menu are in English.

| Layer | Behaviour |
| --- | --- |
| Written answers | **Bilingual.** Every fixed phrase — greeting, hours, branches, delivery, menu, dietary, handoff, thanks, fallback, order-not-found — and the order status labels exist in `STRINGS.en` and `STRINGS.km`. |
| AI answers | Prompted to reply in the customer's language, and gated by `scriptIsClean()`. |

**Branch names, addresses and menu item names stay as they are in the database** (English/proper nouns),
because translating a branch name would make it harder for a driver to find. Only the sentences around
them are translated.

`scriptIsClean()` exists because of an observed failure: asked in Khmer, the model produced `ណິហ្គិរី` —
a Khmer word with **Lao** vowel and consonant marks inside it — and `បas!` mixing Latin. Anything
containing Thai/Lao code points (U+0E00–U+0EFF) in a Khmer answer is discarded and the customer gets the
Khmer written fallback instead.

**The Khmer strings have not been proofread by a native speaker.** They were written by the developer and
are used verbatim, so they need a read-through before customers see them — particularly the dietary
refusal, which is the one place the bot declines to help.

## Behaviour limits (deliberate)

- **Never answers another bot** (`from.is_bot` is dropped) — two bots replying to each other would loop
  until Telegram rate-limits the account.
- **Rate limit 8 replies/minute per chat**; beyond that it goes quiet rather than getting the whole
  bot throttled.
- **Order codes carry the branch**: `BKK1-251206-007` is the branch, the business
  day and that branch's running number. The bot accepts both older shapes too
  (`SC-251206-007`, `SC-AB12CD`), because people read them off old receipts.
- **Answers are branch-scoped in a branch's group**: hours, phone and order
  lookups speak for that shop only, and an order from another branch is
  declined rather than confirmed to a group that has no business seeing it.
- **In a group it never prints a customer's name, phone or address** for an order lookup — order codes
  are short enough to guess, so a stranger must not be able to read somebody else's delivery address.
  A private chat is assumed to be the order's owner and gets the full detail.
- **It cannot see, change or cancel orders.** Order-specific actions stay with staff
  (`TELEGRAM.md`) and the API.

## Verified / not verified

Verified: written answers live in a group (hours with all four branches, `SC-9DPTJJ` order lookup
restricted to status/total/branch); keyword routing, the FACTS builder, the dish matcher and the reply
formatter unit-tested (**41 tests**); the dish lookup live in the group — `/ask how much is the maki
cheese?` → `Maki Cheese — $2.50` with no API call; the 60s snapshot proven with the SQL counter
(3 statements on the first answer, **0** on the next one inside the minute); key accepted by Gemini;
`gemini-flash-lite-latest` answering a grounded support question in ~1.3 s; the AI path answering a
real question in a real group; Khmer questions answering in Khmer (`/ask តើហាងបើកម៉ោងប៉ុន្មាន?` →
`ឥឡូវហាងបិទ។` + per-branch `បិទ — បើកវិញម៉ោង 11:00`).

Not verified: a full day of real customer traffic; the Khmer wording proofread by a native speaker;
whether the AI's free-form Khmer is good enough after the mixed-script guard (a discarded answer falls
back to the Khmer written answer, which is short but correct); behaviour when Gemini returns a safety
block; the freshly created group `-5370419176`, where the bot is not yet a member; whether the dish
matcher's 6-item cap suits real traffic (chosen, not measured).

## Cost

Measured with `scripts/ai-usage.ts` against the real menu (FACTS is 4,011 chars ≈ **1,793 prompt
tokens** on every call):

| Answer type | Prompt | Completion | Cost |
| --- | --- | --- | --- |
| Written answer | — | — | **$0** (no API call) |
| Dish lookup | — | — | **$0** (no API call) |
| AI, English | 1,793 | 102 | $0.00079 |
| AI, Khmer | 1,793 | 391 | $0.00152 |

Rates are Gemini 3.5 Flash-Lite ($0.30 / $2.50 per 1M). The project has **no billing account linked**,
so it sits on the **free tier**, which has no spend cap — the only limit is requests per day, which
resets midnight Pacific. Going over it returns `429` and the bot falls back to the topic list.
