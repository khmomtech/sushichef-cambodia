# Privacy policy — draft to publish at https://kaknnea.com/privacy

Play requires a public URL, not a file in the repo. Paste this on the KAKNNEA
site (or a page it links to), set that URL in the Play Console, and keep the
"Last updated" line honest.

---

**Sushi Chef Cambodia — Privacy Policy**

Last updated: 20 November 2026

This policy describes how KAKNNEA ("we") handles personal information in the
Sushi Chef Cambodia Android app ("the app"). The app is operated by KAKNNEA,
Phnom Penh, Cambodia. Contact: kaknnea@gmail.com.

**What we collect**

- **Phone number** — optional. You can add it to your profile so we can reach
  you about an order. Sign-in is by Telegram, not by SMS, and there is no
  password.
- **Name** — optional, used on your account and to greet you.
- **Delivery address** — only when you place a delivery order, and it stays
  with that order's record.
- **Order details** — what you ordered, the branch, the amount, and the status
  history. Kept so you can see your orders and so we can run the Sushi Club
  points programme.
- **Device notification token** — a Google Firebase Cloud Messaging identifier,
  so we can tell your phone when an order changes status.
- **Sign-in identifiers** — if you choose Telegram sign-in, your Telegram user
  ID, so we can recognise your account next time.

We do **not** collect: card or bank details (we take cash on delivery or
collection), your contacts, your photo library, your location, or advertising
identifiers. The app contains no advertising and no analytics SDK.

**Why we use it**

To create and secure your account, to prepare, deliver and support your orders,
to show your order history and points, and to notify you about the status of an
order you placed. We do not use your data for advertising and we do not sell it.

**Who processes it for us**

- **Google Firebase Cloud Messaging** — delivering push notifications.
- **Telegram** — sending order cards to our staff chat and answering support
  messages. Staff chats are private to our team.
- **Google Gemini** — only for answering free-text support questions in our
  support chat. Order data is not sent to it; answers about prices and allergens
  come from our own written data.
- **Our hosting provider** — stores the database.

These providers process data on our instructions. Some are outside Cambodia;
transfers rely on their standard contractual terms.

**How long we keep it**

Orders and wallet/points history are kept while your account exists, because
they are our sales records. When you delete your account we immediately remove
your name, phone number, sign-in identifiers and notification tokens, and your
points and balance.

The order records themselves are kept for **10 years**, as Cambodian accounting
and tax rules require. A past order keeps the name and phone number that were
used to deliver it, because it is the record of a sale; nothing else about you
is kept.

**Your choices**

- Delete your account in the app: **Account → Close your account**.
- Ask us for a copy of your data, or ask us to correct it: kaknnea@gmail.com.
- Turn off push notifications in Android settings at any time.

**Children**

The app is intended for people aged 18 and over. We do not knowingly create
accounts for children.

**Security**

All traffic between the app and our servers uses HTTPS. Sign-in uses Telegram
confirmation or a one-time code sent to your phone; there are no passwords to
leak, and notifications are delivered through Google Firebase Cloud Messaging.

**Changes**

If we change this policy we will update the date above and, for material
changes, tell you in the app.

**Contact**

KAKNNEA · House 308, Grand Boulevard, Borey Chip Mong Park Land 598, Sangkat
Chrang Chamreh Pir, Phnom Penh 12000, Cambodia · kaknnea@gmail.com ·
+855 16 264 343

---

## Also needed: a data-deletion page

Play's Data safety form asks for a URL where users can request deletion. Either
point it at the same page with this section, or a separate `/delete-account`
page:

**Delete your Sushi Chef Cambodia account**

You can delete your account inside the app: open **Account**, scroll to *Close
your account*, and confirm. Your name, phone number, sign-in identifiers and
notification tokens are removed immediately, your points and balance are
cleared, and you are signed out. Order records are kept for 10 years as our
sales records; a past order keeps the name and phone used to deliver it, and is
no longer linked to any account.

If you cannot open the app, email **kaknnea@gmail.com** from any address with
the phone number (or Telegram name) you used, and we will delete the account
within 30 days.

The live page is `frontend` route `/account-deletion`, served at
https://sushichef.kaknnea.com/account-deletion — use that URL in the Play Console.
