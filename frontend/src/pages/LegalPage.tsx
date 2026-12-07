import {Link} from 'react-router-dom';
import './InfoPages.css';

/**
 * Legal pages: the privacy policy and the account-deletion instructions.
 *
 * Google Play requires both as real, publicly reachable web pages: `/privacy`
 * for the store listing and the Data safety form, and an account-deletion URL
 * that describes the steps and what is kept. Before this file the site had no
 * such route — every unknown path rendered the 404 page, so those two fields
 * could not be filled in honestly.
 *
 * Deliberately English only. The rest of the chrome is bilingual, but a privacy
 * policy is a legal statement and a machine-shaped Khmer translation of it would
 * be worse than none. The wording is the reviewed text in
 * `mobile-app/docs/store/PRIVACY_POLICY.md`; keep the two in step.
 */

const CONTACT_EMAIL = 'kaknnea@gmail.com';
const UPDATED = '7 December 2026';

export function PrivacyPage() {
  return (
    <div className="about-page legal-page">
      <div className="container">
        <div className="page-heading">
          <span className="eyebrow">Sushi Chef Cambodia</span>
          <h1 className="ed-split">Privacy Policy</h1>
          <p className="legal-page__meta">Last updated: {UPDATED}</p>
        </div>

        <div className="legal-page__body">
          <p>
            This policy describes how KAKNNEA (&ldquo;we&rdquo;) handles personal information in the
            Sushi Chef Cambodia Android app (&ldquo;the app&rdquo;). The app is operated by KAKNNEA,
            Phnom Penh, Cambodia. Contact:{' '}
            <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
          </p>

          <h2>What we collect</h2>
          <ul>
            <li>
              <strong>Phone number</strong> — optional. You can add it to your profile so we can
              reach you about an order. Sign-in is by Telegram, not by SMS, and there is no password.
            </li>
            <li>
              <strong>Name</strong> — optional, used on your account and to greet you.
            </li>
            <li>
              <strong>Delivery address</strong> — only when you place a delivery order, and it stays
              with that order's record.
            </li>
            <li>
              <strong>Order details</strong> — what you ordered, the branch, the amount, and the
              status history. Kept so you can see your orders and so we can run the Sushi Club
              points programme.
            </li>
            <li>
              <strong>Device notification token</strong> — a Google Firebase Cloud Messaging
              identifier, so we can tell your phone when an order changes status.
            </li>
            <li>
              <strong>Sign-in identifiers</strong> — if you choose Telegram sign-in, your Telegram
              user ID, so we can recognise your account next time.
            </li>
          </ul>
          <p>
            We do <strong>not</strong> collect: card or bank details (we take cash on delivery or
            collection), your contacts, your photo library, your location, or advertising
            identifiers. The app contains no advertising and no analytics SDK.
          </p>

          <h2>Why we use it</h2>
          <p>
            To create and secure your account, to prepare, deliver and support your orders, to show
            your order history and points, and to notify you about the status of an order you
            placed. We do not use your data for advertising and we do not sell it.
          </p>

          <h2>Who processes it for us</h2>
          <ul>
            <li>
              <strong>Google Firebase Cloud Messaging</strong> — delivering push notifications.
            </li>
            <li>
              <strong>Telegram</strong> — sending order cards to our staff chat and answering support
              messages. Staff chats are private to our team.
            </li>
            <li>
              <strong>Google Gemini</strong> — only for answering free-text support questions in our
              support chat. Order data is not sent to it; answers about prices and allergens come
              from our own written data.
            </li>
            <li>
              <strong>Our hosting provider</strong> — stores the database.
            </li>
          </ul>
          <p>
            These providers process data on our instructions. Some are outside Cambodia; transfers
            rely on their standard contractual terms.
          </p>

          <h2>How long we keep it</h2>
          <p>
            Orders and wallet/points history are kept while your account exists, because they are our
            sales records. When you delete your account we immediately remove your name, phone
            number, sign-in identifiers and notification tokens, and your points and balance.
          </p>
          <p>
            The order records themselves are kept for <strong>10 years</strong>, as Cambodian
            accounting and tax rules require. A past order keeps the name and phone number that were
            used to deliver it, because it is the record of a sale; nothing else about you is kept.
          </p>

          <h2>Your choices</h2>
          <ul>
            <li>
              Delete your account in the app: <strong>Account &rarr; Close your account</strong>, or
              follow the steps on <Link to="/account-deletion">the account deletion page</Link>.
            </li>
            <li>
              Ask us for a copy of your data, or ask us to correct it:{' '}
              <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
            </li>
            <li>Turn off push notifications in Android settings at any time.</li>
          </ul>

          <h2>Children</h2>
          <p>
            The app is intended for people aged 18 and over. We do not knowingly create accounts for
            children.
          </p>

          <h2>Security</h2>
          <p>
            All traffic between the app and our servers uses HTTPS. Sign-in uses Telegram
            confirmation or a one-time code sent to your phone; there are no passwords to leak, and
            notifications are delivered through Google Firebase Cloud Messaging.
          </p>

          <h2>Changes</h2>
          <p>
            If we change this policy we will update the date above and, for material changes, tell
            you in the app.
          </p>

          <h2>Contact</h2>
          <p className="legal-page__address">
            KAKNNEA &middot; House 308, Grand Boulevard, Borey Chip Mong Park Land 598, Sangkat
            Chrang Chamreh Pir, Phnom Penh 12000, Cambodia &middot;{' '}
            <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> &middot;{' '}
            <a href="tel:+85516264343">+855 16 264 343</a>
          </p>
        </div>
      </div>
    </div>
  );
}

export function AccountDeletionPage() {
  return (
    <div className="about-page legal-page">
      <div className="container">
        <div className="page-heading">
          <span className="eyebrow">Sushi Chef Cambodia</span>
          <h1 className="ed-split">Delete your account</h1>
          <p className="legal-page__meta">Sushi Chef Cambodia for Android</p>
        </div>

        <div className="legal-page__body">
          <h2>Delete it inside the app</h2>
          <ol>
            <li>
              Open the app and go to <strong>Account</strong>.
            </li>
            <li>
              Scroll to <strong>Close your account</strong>.
            </li>
            <li>Confirm the prompt. You are signed out immediately.</li>
          </ol>
          <p>
            Your <strong>name</strong>, <strong>phone number</strong>,{' '}
            <strong>sign-in identifiers</strong> (Telegram user ID, if you used Telegram sign-in) and{' '}
            <strong>notification tokens</strong> are deleted immediately.
          </p>

          <h2>If you cannot open the app</h2>
          <p>
            Email <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> from any address, quoting
            the phone number or the Telegram name on the account, and we will delete the account
            within 30 days.
          </p>

          <h2>What is kept</h2>
          <p>
            Order records (what was ordered, the branch, the amount, the status history) are kept for
            <strong> 10 years</strong> as our sales records, as Cambodian accounting and tax rules
            require. A past order keeps the name and phone number used to deliver it — it is the
            record of a sale — but it is no longer linked to any account, and you cannot sign in as
            that person again. Sushi Club points and wallet balance are removed with the account.
          </p>

          <h2>What is deleted</h2>
          <ul>
            <li>Your name and phone number from your account and profile.</li>
            <li>Sign-in identifiers, including the Telegram user ID if used.</li>
            <li>Device notification tokens, so notifications stop.</li>
            <li>Your points balance and wallet balance.</li>
          </ul>
          <p>
            Full detail on how we handle personal information is in our{' '}
            <Link to="/privacy">privacy policy</Link>.
          </p>
        </div>
      </div>
    </div>
  );
}
