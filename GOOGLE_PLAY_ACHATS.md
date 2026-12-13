# Android In-App Purchases — Google Play Console

On Android, Google Play requires its own billing system (Play Billing) for digital goods sold in the app. Both Oheve purchases therefore go through Google Play, just as they go through the App Store on iPhone:

| Purchase | Google Play type | Product ID (copy EXACTLY) | Price |
|---|---|---|---|
| Oheve Premium (couple) | In-app product (one-time purchase) | `com.oheve.wedding.couple.premium` | €50 |
| Vendor subscription | Subscription | `com.oheve.wedding.presta.sub` | €39.99 / month |

The IDs must be exactly these: they are the ones used in the app (`MonApp/constants/config.ts`) and on the server (`backend/src/iap`).

---

## 1. Prerequisites

1. **Payments profile**: Play Console → *Setup → Payments profile*.
   Without it, you can't create paid products.
2. **An app version with billing uploaded to Play Console**.
   Google only allows creating products after a build containing the Billing library has been uploaded (new builds include it: `expo-iap`).
   ```bash
   cd MonApp
   npx eas-cli build -p android --profile production
   ```
   Then upload the `.aab` in *Testing → Internal testing → Create release*.

## 2. Create Premium (one-time purchase)

*Monetize → Products → In-app products → Create product*

- **Product ID**: `com.oheve.wedding.couple.premium`
- **Name**: Oheve Premium
- **Description**: Full access: wedding website, invitations, RSVP, seating plan…
- **Default price**: €50.00 (Google converts it for other countries)
- Save, then **Activate**.

## 3. Create the vendor subscription

*Monetize → Products → Subscriptions → Create subscription*

- **Product ID**: `com.oheve.wedding.presta.sub`
- **Name**: Oheve Vendor

Inside the subscription:

1. **Add a base plan**:
   - ID: `mensuel`
   - Type: *Auto-renewing*, billing period **1 month**
   - Price: **€39.99**
   - **Activate** the plan.
2. **Add an offer** (free months) on this plan:
   - ID: `essai-offert`
   - Eligibility: *New customer acquisition*
   - Phase: **Free trial**, duration **6 months** (switch to 3 months once the 200 launch-offer spots are taken)
   - **Activate** the offer.

The app automatically picks the "free trial" offer if the customer is eligible, otherwise the €39.99 base plan.

## 4. Service account (so the server can verify purchases)

The server verifies every purchase with Google before unlocking Premium or the subscription (otherwise anyone could activate it).

1. Google Cloud Console (https://console.cloud.google.com), in the project linked to Play Console:
   - *APIs & Services → Library* → enable the **Google Play Android Developer API**.
   - *IAM → Service accounts → Create* (e.g. `oheve-play-billing`), with no role.
   - Open the account → *Keys → Add key → JSON* → a `.json` file is downloaded.
2. Play Console → *Users and permissions → Invite user*:
   - email: the service account's (`…@….iam.gserviceaccount.com`)
   - permissions (on the Oheve app): **View financial data** and **Manage orders and subscriptions**.
3. Railway → backend service → *Variables*:
   - `GOOGLE_PLAY_SERVICE_ACCOUNT_JSON` = the full content of the `.json` file (pasted as is, or base64-encoded)
   - `GOOGLE_PLAY_PACKAGE_NAME` = `com.oheve.wedding` (default value, optional)

⚠️ A new service account's permissions can take up to 24 hours to become active on Google's side: if verification fails right after, wait.

## 5. Test without paying

1. Play Console → *Setup → License testing*: add the testers' Gmail addresses → response "RESPOND_NORMALLY".
2. *Testing → Internal testing*: add the same testers, send them the invitation link, and install the app **from the Play Store** (required: an APK installed manually or through BrowserStack cannot make purchases).
3. In the app: Premium → Pay → Google shows "Test card, always approves". Nothing is charged.
   Test subscriptions renew every 5 minutes (instead of every month).

## 6. Good to know

- **Automatic refund after 3 days**: Google refunds any purchase that is not acknowledged. The server acknowledges it as soon as access is unlocked.
- **Cancellation**: the subscription is managed in Google Play → *Payments & subscriptions → Subscriptions* (the app tells the customer).
- **Google fee**: 15% (subscriptions, and up to $1M in annual revenue after enrolling in the "15%" program in *Setup → Service fee program*), 30% otherwise.
- Older Android builds (without `expo-iap`) keep Stripe payments; all new builds go through Google Play.
