# App Store Resubmission — Answer to the 07/16/2026 Rejection

Apple rejected version 1.0.1 for 3 reasons. **All the code is fixed** (see §1).
There are still manual actions in App Store Connect + an EAS rebuild (see §2 to §6).

---

## 0-sexies. 🎁 Launch offer — 6 free months for the first 200 vendors

Decided on 08/31/2026. The trial of the `com.oheve.wedding.presta.sub` subscription goes from
**3 months** to **6 months** for the **first 200** vendors who activate their space;
after that, back to 3 months.

### What is done in the code (nothing more to do)

| Where | What |
|---|---|
| [migrate.ts](backend/src/db/migrate.ts) | `users.presta_founder_rank` column (rank 1→200, unique) |
| [prestataire-subscription](backend/src/prestataire-subscription/index.ts) | `FOUNDER_LIMIT=200`, `FOUNDER_TRIAL_DAYS=180`, spots assigned under lock **at the actual subscription** (card validated, not when the screen opens), route **`GET /api/prestataire-subscription/offer`** |
| [iap](backend/src/iap/index.ts) | the founder spot is also used when the subscription comes from the App Store |
| [presta-offer.ts](MonApp/lib/presta-offer.ts) | `usePrestaOffer()` hook: **no screen hardcodes "6 months"**, everything comes from the server |
| screens | subscription, subscription management, profile setup, vendor home, sign-up, terms |

On **Android / web (Stripe)** the duration is applied by the server: 180 days if the
account has a founder spot, 90 otherwise. **Nothing to configure.**

On **iOS**, the duration actually offered is the one of the **StoreKit introductory offer**:
Apple grants it, and it cannot be changed per account. It must therefore be
set to 6 months in App Store Connect — and set back to 3 months when the 200 spots are
taken, otherwise the App Store will keep offering 6 months while the app announces 3.

### 🍎 To do in App Store Connect — BEFORE the new build is published

| # | Where | What |
|---|---|---|
| 1 | **Monetization → Subscriptions** → group → `com.oheve.wedding.presta.sub` → **Introductory Offers** | The current "3-month free trial" offer **cannot be edited**: give it an **end date** (today), then **create a new offer** starting the next day — type **Free trial**, duration **6 months**, **all countries/regions**, eligible customers **New subscribers**. |
| 2 | Same screen → **Localizations (French)** | Subscription description: replace "3 mois offerts" with "**6 premiers mois offerts pour les 200 premiers prestataires inscrits, puis 39,99 €/mois**" (first 6 months free for the first 200 vendors, then €39.99/month). The display name doesn't change ("Oheve Prestataire — Abonnement mensuel"). |
| 3 | Same screen → **Review screenshot** | If the screenshot shows "3 mois offerts", replace it with one taken on the new build (the screen now shows "6 mois offerts"). |
| 4 | **Version 1.0.x → Description / Promotional text (FR)** | Any mention of "3 mois offerts" → "6 mois offerts (offre de lancement, 200 premiers prestataires)". |
| 5 | **Version → Review notes** | Add: "The vendor subscription has a launch offer: a 6-month free trial (StoreKit introductory offer) for the first 200 vendors. The purchase screens show the duration returned by the server." |
| 6 | **New build** | Upload the EAS build, then attach it to the version. |

⚠️ **Order matters**: the 6-month introductory offer (#1) must be **active** when
the build is reviewed/published. If the app announces 6 months and the App Store offers 3,
a **3.1.2** rejection (misleading purchase information) is almost certain.

### When the 200 spots are taken

The counter can be read publicly (no sign-in):

```bash
curl -s https://oheve-production.up.railway.app/api/prestataire-subscription/offer
```

`founder_remaining` drops to 0 → the app switches back to "3 mois offerts" by itself and hides
the launch banner. Only **one manual action** remains: in App Store
Connect, give the 6-month introductory offer an end date and create a
**3-month** one right after (same steps as #1 above).

---

## 0-quinquies. 🔴 REJECTION of 08/04/2026 (build 21) — 2.1(b) purchases not found + 2.1 PassKit

> "we cannot locate the In-App Purchases, such as oheve prestataire, within the app"
> "The app binary includes the PassKit framework … we were unable to verify any
> integration of Apple Pay"
> Tested on **iPad Air 11-inch (M3)**, version **1.0 (21)**.

### Why the reviewer found nothing — **NOT a code bug**

1. **The vendor subscription is invisible from the demo account.** The
   `oheveadmin+applereview@gmail.com` account is a **couple** account: the
   €39.99/month subscription screen only exists on the **vendor** side. And the reviewer cannot
   create a vendor account themselves: sign-up requires a **one-time code sent by
   email** ([register.tsx](MonApp/app/(auth)/register.tsx:73)), which they will never receive.
   → **A 2nd demo account with the "Vendor" role, without an active subscription, must be provided.**
2. **PassKit comes from `@stripe/stripe-react-native`** (dependency of the vendors' Android/web
   card payment). The app **does not offer Apple Pay** on iOS; all
   digital purchases go through StoreKit. This must be **declared in the Review Notes**.
3. A fake "Apple Pay" button remained in a dead screen
   ([payment-methods.tsx](MonApp/app/(app)/payment-methods.tsx)): **removed**.
4. 🔴 **The subscription screen was a dead end.** After the profile setup, there was no
   way back, no "later" — and if StoreKit didn't return the offer, the purchase button
   stayed greyed out: the vendor (and the reviewer) was trapped. Added a
   **"Plus tard" (Later)** on the 3 variants of the screen, which goes back to the vendor
   home where the non-blocking banner "Profile not visible → Activate" leads back
   to the subscription. **→ a rebuild (build 22) is therefore required.**
5. **The subscription had the "Rejected" status in ASC** (reason "Other"): a rejected IAP
   is **not served by StoreKit**, even in sandbox → the app showed "The App
   Store could not load the offer" and the greyed-out button. This is most likely what
   the reviewer saw. ASC fixes: review screenshot replaced (the old one
   showed the **Stripe card form**, an immediate 3.1.1 reading), localized display name
   and description, review notes filled in, then "Update review".
6. **Price fixed everywhere: €39 → €39.99** (app, terms, guest-site, Stripe
   `PRICE_CENTS` + new `lookup_key`, since Stripe prices are immutable).

### Actual paths to the purchases (build 21, unchanged)

| Product | Identifier | Path in the app |
|---|---|---|
| Couple Premium (€50, non-consumable) | `com.oheve.wedding.couple.premium` | Couple account → **Profil** tab → **Oheve Premium** card ([profile.tsx:689](MonApp/app/(app)/(tabs)/profile.tsx:689)) — or **Plan de table** / **Site de mariage** → paywall → "Débloquer" (Unlock) |
| Vendor subscription (€39.99/month, 6 months free — launch offer) | `com.oheve.wedding.presta.sub` | **Vendor** account → **Profil** tab → **"Mon abonnement Oheve"** → "S'abonner" (Subscribe) ([profile.tsx:551](MonApp/app/(app)/(tabs)/profile.tsx:551)) — or vendor home banner |

No storefront or device restriction. iOS = StoreKit only; the Stripe card
form is only rendered if `Platform.OS !== 'ios'`
([subscribe.tsx:465](MonApp/app/(app)/prestataire/subscribe.tsx:465)).

### TO DO before replying ⚠️

| # | Action |
|---|---|
| 1 | **Create the vendor demo account** in the app (Vendor role, profile filled in, **no active subscription**) with an address you control, e.g. `oheveadmin+applepresta@gmail.com`, and note the password. |
| 2 | **Check the "Paid Applications" agreement** (ASC → Business → Agreements): status **Active**. It was already the cause of "SKU not found" in sandbox. |
| 3 | **Attach the 3 IAP items to version 1.0** in ASC (they have the "Rejected" status → resubmit them **with** the version, otherwise they stay out of review). |
| 4 | **Review notes**: paste the 2 demo accounts + the paths + the PassKit sentence (§ below). |
| 5 | **Build 22** (`eas build -p ios --profile production` then `eas submit -p ios --latest`): it includes the "Plus tard", the removal of the fake Apple Pay and the €39.99 price. |
| 6 | Reply in ASC with the English message below. |

### Review notes to paste in ASC

```
DEMO ACCOUNTS
1) Couple account: oheveadmin+applereview@gmail.com / [PASSWORD]
2) Vendor account: oheveadmin+applepresta@gmail.com / [PASSWORD]
   (needed for the vendor subscription — a new vendor account cannot be created
   by the reviewer because sign-up requires an email OTP code)

IN-APP PURCHASES
- com.oheve.wedding.couple.premium (non-consumable, EUR 50):
  log in with account 1 > "Profil" tab > "Oheve Premium" card > purchase button.
  Also reachable from "Plan de table" or "Site de mariage" (paywall sheet).
- com.oheve.wedding.presta.sub (auto-renewable, EUR 39.99/month, 6 months free — launch offer):
  log in with account 2 > "Profil" tab > "Mon abonnement Oheve" > "S'abonner".
No storefront, region or device restriction. Verified on iPad and iPhone.

APPLE PAY / PASSKIT
The app does NOT offer Apple Pay. PassKit is linked transitively by the
@stripe/stripe-react-native dependency, used only for card payments on Android
and on the web dashboard (physical wedding services booked with vendors).
All digital content and subscriptions are sold exclusively through StoreKit
in-app purchases.
```

### Reply to paste in ASC ("Reply to App Review")

```
Hello,

Thank you for the feedback. Before the point-by-point answers, I need to raise a
process issue.

This is the fifth review round on this app, and each round has come back with
exactly one new reason, always after the previous one was fixed: 2.1(a) login
error, then 3.1.2 EULA link, then 3.1.2(c) offer details, and now 2.1(b) and
PassKit. Both of the points you raise today apply to every build you have
reviewed since the very first submission — the In-App Purchases and the PassKit
framework are not new, they were in build 17, 18, 20 and 21 alike. Each round
costs us a full rebuild and another week of waiting for something that could have
been raised the first time we were reviewed.

Please review the binary completely and send us every outstanding issue in a
single message. We will fix all of them at once. What we cannot keep doing is
shipping one new build per rejection reason.

Now, the answers.

1) Guideline 2.1(b) — locating the In-App Purchases

The purchases were not found because the demo account provided is a COUPLE
account, and the vendor subscription only exists in the VENDOR side of the app.
The reviewer cannot create a vendor account either, because sign-up requires an
OTP code sent by email. We have therefore created a second demo account:

  Couple account: oheveadmin+applereview@gmail.com / [PASSWORD]
  Vendor account: oheveadmin+applepresta@gmail.com / [PASSWORD]

  - com.oheve.wedding.couple.premium (non-consumable, EUR 50)
    Log in with the COUPLE account > "Profil" tab > "Oheve Premium" card >
    purchase button. It is also reachable from "Plan de table" or
    "Site de mariage", which open the premium sheet.

  - com.oheve.wedding.presta.sub (auto-renewable, EUR 39.99/month, 6 months free — launch offer)
    Log in with the VENDOR account > "Profil" tab > "Mon abonnement Oheve" >
    "S'abonner". The StoreKit sheet opens from there.

There is no storefront, region, device or account-type restriction on the
purchases. Both flows were tested on iPad and iPhone in sandbox, and the Paid
Applications Agreement is active on our account.

2) Guideline 2.1 — PassKit

The app does not offer Apple Pay. PassKit is linked transitively by the
@stripe/stripe-react-native dependency, which we use only for card payments on
Android and on our web dashboard (physical wedding services booked with
vendors). All digital content and subscriptions are sold exclusively through
StoreKit in-app purchases. This is now stated in the Review Notes, and the
remaining unreachable Apple Pay placeholder screen has been removed from our
codebase for the next build.

We also found and fixed an issue of our own: after completing the vendor profile,
the subscription screen had no way out, so a vendor who did not subscribe was
stuck on it. It now has a "Plus tard" (Later) option, and the subscription stays
reachable from the vendor home screen and from "Profil" > "Mon abonnement Oheve".
This is included in the new build.

And again: if anything else in the app does not meet the guidelines, please
include all of it in your next reply.

Best regards,
Oday Attia — Oheve
```

---

## 0-quater. 🔴 REJECTION of 07/29/2026 (build 20) — Guideline 3.1.2(c): missing subscription information

> "The following information needs to be included within the app: a functional link to
> the Terms of Use (EULA) and a functional link to the privacy policy."
> Tested on **iPad Air 11-inch (M3)**, version **1.0 (20)**.

### Why this rejection when the links already existed in build 20?

Three combined reasons — all three are fixed:

1. **The links were only on 2 screens** (`premium.tsx` and `prestataire/subscribe.tsx`),
   at the very bottom, in small print. The reviewer arrives with the **demo account (couple)**:
   the screens they see first — the **paywall modal** (seating plan, wedding website…) and the
   **PremiumGate** screen — had **no link**. This is the point the client had spotted:
   "it's not in the customer account".
2. **The offer details were missing.** Apple doesn't only require the 2 links, but
   also, on the purchase screen: **the offer title**, **its duration** and **its price**.
3. **The links opened Safari** (`https://oheve.pages.dev/cgu`). An external link
   can fail or open outside the app during review. They now open the app's
   **internal screens** (Terms + Privacy), which cannot fail.

And above all: **point b) of §0 (App Store Connect metadata) was never done**.
Apple explicitly asks again for the EULA link in the **description** or the **EULA** field
of App Store Connect. As long as this isn't done, the 3.1.2 rejection comes back even with a
perfect app. → see the table below.

### a) Code fixes delivered (done ✅ — requires an EAS rebuild)

New shared component `MonApp/components/purchase-legal.tsx` that clearly shows:

| Line | Content |
|---|---|
| Offer | "Oheve Prestataire — Abonnement mensuel" / "Oheve Premium" |
| Duration | "1 month, auto-renewing" / "One-time purchase" |
| Price | "€39.99 / month" (actual Apple price) / "€50 incl. VAT, one time" |
| Notice | auto-renewal, cancel 24 h before, Settings → Subscriptions |
| Links | **Terms of Use (EULA)** · **Privacy Policy** (internal screens) |

This block is now present on **every** screen where something is sold:

- `components/paywall-modal.tsx` (couple premium modal) — **new**
- `components/premium-gate.tsx` (feature lock screen) — **new**
- `app/(app)/premium.tsx` (€50 Premium purchase)
- `app/(app)/prestataire/subscribe.tsx` (€39.99/month subscription)
- `app/(app)/prestataire/manage-subscription.tsx` ("My subscription") — **new**
- `app/(app)/subscription.tsx` (Shop plans) — links added + **sale disabled
  on iOS** (it activated a subscription without going through In-App Purchase: a guaranteed
  3.1.1 rejection if the reviewer landed on it)

Other fixes:

- **Terms rewritten** (`app/(app)/cgu.tsx` + `guest-site/src/legal/LegalPages.tsx`): they
  now explicitly state that they serve as the **EULA**, and detail price, duration,
  auto-renewal, cancellation 24 h before, forfeited free trial, Apple refunds.
- **Terms + privacy links added to the vendor account Settings menu**
  (they only existed in the couple's Settings tab).
- Terms and Privacy screens: added the top **safe area** (title too close to the
  top of the screen on iPad).

### b) App Store Connect — TO DO (this is the blocking point) ⚠️

| # | Where | What to do |
|---|---|---|
| 1 | **App Information → Privacy Policy URL** | `https://oheve.pages.dev/privacy` |
| 2 | **App Information → End User License Agreement (EULA)** | Paste the URL `https://oheve.pages.dev/cgu` (or the full text of the terms). If the field is empty, Apple applies its standard EULA — but here it must be filled in. |
| 3 | **Version 1.0 (or 1.0.1) → Description** | Add the 2 links **written out in full at the end** (see the text to paste below). This is what Apple's check looks for. |
| 4 | **Monetization → Subscriptions → `com.oheve.wedding.presta.sub`** | FR display name = **"Oheve Prestataire — Abonnement mensuel"**, duration **1 month**, price **€39.99**, introductory offer **6 free months** (see §0-sexies), FR description filled in, review screenshot. |
| 5 | **Review Information → Notes** | Paste the demo account credentials + the sentence explaining where to find the links in the app (see below). |

**Text to add at the end of the app description (French, as published):**

```
Oheve Premium (futurs mariés) : achat unique de 50 €, accès illimité, sans abonnement.
Oheve Prestataire : abonnement de 39,99 €/mois, durée 1 mois renouvelable automatiquement,
6 premiers mois offerts (offre de lancement, 200 premiers prestataires). Le paiement est débité sur le compte Apple à la confirmation
de l'achat. L'abonnement se renouvelle automatiquement sauf résiliation au moins 24 h
avant la fin de la période en cours, dans Réglages → votre nom → Abonnements.

Conditions d'utilisation (EULA) : https://oheve.pages.dev/cgu
Politique de confidentialité : https://oheve.pages.dev/privacy
```

_English translation: "Oheve Premium (couples): one-time purchase of €50, unlimited access, no subscription. Oheve Prestataire: subscription of €39.99/month, 1-month duration automatically renewable, first 6 months free (launch offer, first 200 vendors). Payment is charged to the Apple account when the purchase is confirmed. The subscription renews automatically unless cancelled at least 24 h before the end of the current period, in Settings → your name → Subscriptions. Terms of Use (EULA): https://oheve.pages.dev/cgu — Privacy Policy: https://oheve.pages.dev/privacy"_

**Text to add to the Review Notes:**

```
Where to find the required subscription information inside the app:
1. Log in with the demo account below.
2. Any premium screen (Seating plan, Wedding website) shows the offer sheet with:
   offer title, duration, price, and two tappable links "Conditions d'utilisation
   (EULA)" and "Politique de confidentialité" (they open in-app legal screens).
3. Vendor subscription: Profile > "Mon abonnement Oheve", or sign up as a vendor
   (Prestataire) — the subscribe screen shows title, 1-month duration, EUR 39.99/month,
   auto-renewal disclosure and both legal links.
```

### c) Screen recording requested by Apple

Apple writes: *"reply to this message with a screen recording to confirm"*. Once the
new build is accepted in TestFlight, record (iPhone: Settings → Control Center →
Screen Recording), **30 seconds is enough**:

1. Open the app, sign in with the demo account.
2. Open "Plan de table" (or "Site de mariage") → the Premium sheet appears.
3. **Scroll down to the "DÉTAIL DE L'OFFRE" (offer details) block**: show title, duration, price.
4. **Tap "Conditions d'utilisation (EULA)"** → the page opens → go back.
5. **Tap "Politique de confidentialité"** → the page opens → go back.
6. Go to the vendor subscription screen and repeat steps 3 to 5.

Send the video as a reply to the message in App Store Connect (attachment button).

### d) Reply to paste in App Store Connect

```
Hello,

Thank you for your feedback regarding Guideline 3.1.2(c).

We have updated the app so that every screen offering a purchase or a
subscription now displays, above the purchase button:

- the offer title (same as the App Store product name),
- its length (1 month, auto-renewing / one-time purchase),
- its price (39.99 EUR per month / 50 EUR one time),
- the auto-renewal disclosure (renews automatically unless cancelled at
  least 24 hours before the end of the current period, managed in
  Settings > Apple Account > Subscriptions),
- and two functional links: "Conditions d'utilisation (EULA)" and
  "Politique de confidentialité". These links open the full documents
  inside the app, so they cannot fail.

These elements are now present on the vendor subscription screen, on the
"My subscription" screen, on the Premium screen and on the premium
paywall sheet that the couple account sees first.

We have also updated our metadata: the privacy policy URL
(https://oheve.pages.dev/privacy) is set in App Store Connect, the EULA
(https://oheve.pages.dev/cgu) is provided in the app description and in
the EULA field.

A screen recording showing both links being opened from the subscription
screen is attached.

Thank you for your time,
The Oheve team
```

---

## 0-ter. 🔴 REJECTION of 07/27/2026 (build 19) — Guideline 2.1(b): "SKU not found" on purchase

> Reviewer screenshot: dialog **"Purchase impossible — SKU not found"**
> on the Premium screen. Same symptom on the vendor subscription.
> Tested on iPad Air 11-inch (M3), iPadOS 26.5.2.

### What "SKU not found" means exactly

It is **StoreKit** (Apple) answering the app: *"the product identifier you are asking
for doesn't exist / isn't available for this account"*. The app did connect to
the App Store (otherwise we would have had "App Store unavailable"), it requested
`com.oheve.wedding.couple.premium`, and **Apple returned an empty list**.

In other words: the code calls StoreKit correctly; it is **the product page on the
App Store Connect side that is not in a deliverable state**. The 3 possible causes, by
order of frequency:

1. **The "Paid Applications" agreement is not ACTIVE** — Apple
   mentions it in its message. As long as it is "pending" (or the
   bank/tax information is incomplete), **no** product is returned, even in
   sandbox. → This is cause #1 when BOTH products fail at the same time, which
   is the case here.
2. **The product is not in the "Ready to Submit" state** (status *Missing Metadata*:
   no price, no FR localization, or **no review screenshot**).
   A product in "Missing Metadata" is NOT returned by StoreKit.
3. **The identifier doesn't match the code character for character**, or the product was
   created under another app / another bundle ID.

### Check to do in App Store Connect (5 min, in this order)

| # | Where | What must be true |
|---|---|---|
| 1 | **Business → Agreements, Tax, and Banking** | "Paid Applications" line = **Active** (not "Pending"). **Bank** + **tax** details (US forms) completed. |
| 2 | Oheve app → **Monetization → In-App Purchases** | A **Non-Consumable** product, ID **exactly** `com.oheve.wedding.couple.premium`, status **"Ready to Submit"**, price €50, FR localization filled in, **review screenshot** added. |
| 3 | Oheve app → **Monetization → Subscriptions** | Group created, subscription ID **exactly** `com.oheve.wedding.presta.sub`, status **"Ready to Submit"**, duration 1 month, price €39.99, introductory offer *6-month free trial* (see §0-sexies), FR localization, screenshot. |
| 4 | **Version 1.0 (build 20)** page | "In-App Purchases and Subscriptions" section → **both products are checked/attached to the version**. The very first IAP must be submitted AT THE SAME TIME as the version. |
| 5 | Each product | **Availability**: all countries (at least France + the United States, the reviewer often tests from a US account). |

> ⚠️ The details of the fields to fill in are in **§2** of this document.
> As long as these 5 points are not green, **no build can pass**: the code
> cannot sell a product that Apple doesn't publish.

### Code fixes delivered in build 20 (done ✅)

The code couldn't create the product in Apple's place, but it also shouldn't
show a technical error. Fixed in `MonApp/lib/iap.ts`,
`MonApp/app/(app)/premium.tsx` and `MonApp/app/(app)/prestataire/subscribe.tsx`:

- **Product loading with 4 retries** (0.7 s → 2.1 s increasing delay).
  StoreKit often returns an empty list on the very first call after the app
  launches, especially in sandbox: this is most likely what happened to
  the reviewer if the ASC configuration is correct.
- **The purchase button stays disabled until Apple has returned the product**: a purchase
  is never triggered on an unknown SKU anymore → the "SKU not found" error can no
  longer appear.
- **Clear message + "Retry" button** if the offer doesn't load, instead of the technical
  dialog.
- **Displayed price = actual Apple price** (no more hardcoded "€50" when the product is
  not loaded).
- **All StoreKit error codes translated into French** (`describeIapError`).

### Reply to paste in App Store Connect

```
Hello,

Thank you for your feedback regarding in-app purchases (Guideline 2.1(b)).

We have identified and fixed the problem:

1. Configuration: we have checked and completed the configuration of our
   products in App Store Connect ("Paid Applications" agreement,
   metadata, screenshots, price and availability). Both products
   — the one-time purchase "Oheve Premium" and the "Espace Prestataire"
   subscription — are now "Ready to Submit" and attached to this version.

2. App: this new version loads the products with several attempts and
   only shows the purchase button once the product has been returned
   by StoreKit. If the App Store is temporarily unavailable, a clear
   message and a "Retry" button are shown instead of a technical error.

We have tested both purchases in sandbox: the one-time purchase and the
subscription work correctly, and "Restore purchases" also works.

Thank you for your time.
```

---

## 0-bis. ⚠️ LATEST rejection of 07/26/2026 (build 17) — Guideline 2.1(a): "connection error" at login

> "The login flow prompted a connection error message."
> Tested on **iPad Air 11-inch (M3), iPadOS 26.5.2**, active internet connection.

### Diagnosis (done ✅)
- Railway backend checked **operational** at the time of the analysis:
  `/api/health` → 200, `/api/auth/connexion` → 401 (unknown account), `/api/auth/send-otp` → 200.
- The **demo account `oheveadmin+applereview@gmail.com` still exists** (response
  `WRONG_PASSWORD` = account present → it was NOT deleted by the video).
- Conclusion: the "connection error" seen by Apple was **transient** — most
  likely a **Railway cold start** (1st request after inactivity exceeding the
  timeout), perceived as a network failure. The only possible message in the code came
  from a failed/timed-out `fetch`.

### Code fixes (done ✅ — included in build 18)
The whole authentication flow is now **tolerant of a slow server**:
- `services/auth/api.ts` → `request()` **retries automatically** (up to 3 attempts,
  0.8 s backoff) on network error, timeout, and unavailable gateway (502/503/504).
  → a slow 1st request no longer shows "connection error".
- `warmupServer()`: **wakes up the server** (ping `/api/health`) from the home screen, so
  that the 1st sign-in is fast even after a long period of inactivity.
- All auth requests now go through `request()`:
  sign-in (already OK), sign-up (`register.tsx`), OTP (`verify-otp.tsx`),
  Google/Apple (`use-social-auth.ts`).

### IMPORTANT manual action ⚠️
- **Check that Railway is "always-on"** (no service sleep), otherwise
  the cold start can happen again. Ideally keep at least 1 instance active.
- **Recreate / confirm the password of the demo account** `oheveadmin+applereview@gmail.com`
  and **paste it in the App Review Notes** (the reviewer needs it to sign in).
- **Rebuild + resubmit** (build 18, `autoIncrement` takes care of it) — see §6.

### Reply to paste in App Store Connect ("Reply to App Review")

```
Hello,

Thank you for your feedback regarding the connection error (Guideline 2.1(a)).

After investigation, our server was operational; the error observed was
transient (abnormally long response time on the first request after a
period of inactivity), which was wrongly displayed as a network error.

We have fixed this behavior in this new version:
- Sign-in requests automatically retry in case of a slow response
  or a timeout, instead of immediately showing an error.
- The server is "woken up" from the home screen so that the first
  sign-in is fast.

We have tested the sign-in flow on iPad and iPhone: it works
correctly.

Demo account (email + password):
  Email: oheveadmin+applereview@gmail.com
  Password: [PASSWORD HERE]

Steps: home screen → "Connexion" → enter the email and password
above → "Se connecter".

Thank you very much for your time.
```

---

## 0. ⚠️ NEW rejection of 07/26/2026 — Guideline 3.1.2 (EULA / subscription links)

> "The submission offers auto-renewable subscriptions but does not include a
> functional link to the Terms of Use (EULA) in the app's metadata."

For an auto-renewable subscription (vendor subscription €39.99/month), Apple requires
**functional links to the Terms of Use (EULA) AND the privacy
policy**, both **in the app** (the binary) **and in the metadata**.

### a) In the app — DONE ✅ (EAS rebuild required)
Subscription screen (`prestataire/subscribe.tsx`) and Premium screen (`premium.tsx`):
added a footer with **"Conditions d'utilisation (EULA)"** →
`https://oheve.pages.dev/cgu` and **"Politique de confidentialité"** →
`https://oheve.pages.dev/privacy`, plus a clear auto-renewal notice.
URLs centralized in `constants/config.ts` (`LEGAL_URLS`).

### b) App Store Connect metadata — TO DO ⚠️ (this is the point Apple blocked)

1. **App Store Connect → the app → App Information → End User License
   Agreement (EULA)**: either keep Apple's standard EULA, or paste
   our custom EULA (content of `https://oheve.pages.dev/cgu`).
2. **App description** ("Description" section, current version): add at the
   bottom the two links written out in full — this is what Apple's automatic check
   looks for (French, as published):

   ```
   Conditions d'utilisation (EULA) : https://oheve.pages.dev/cgu
   Politique de confidentialité : https://oheve.pages.dev/privacy

   L'abonnement Espace Prestataire (39,99 €/mois, 6 mois d'essai gratuit) se
   renouvelle automatiquement sauf annulation au moins 24 h avant la fin de la
   période. Le renouvellement est géré dans Réglages → Abonnements.
   ```

   _English translation: "Terms of Use (EULA): https://oheve.pages.dev/cgu — Privacy Policy: https://oheve.pages.dev/privacy. The Espace Prestataire subscription (€39.99/month, 6-month free trial) renews automatically unless cancelled at least 24 h before the end of the period. Renewal is managed in Settings → Subscriptions."_
3. Also check the **Privacy Policy URL** field (App
   Information) = `https://oheve.pages.dev/privacy`.

> Note for the reply to the reviewer: "We have added functional links to
> the Terms of Use (EULA) and the privacy policy, both
> on the app's subscription screen and in the description / EULA field
> of App Store Connect."

---

## 1. What was fixed in the code (done ✅)

### ❌ Guideline 3.1.1 — Payments (Stripe not allowed for digital goods on iOS)
- **iOS → Apple In-App Purchase** through `expo-iap`:
  - Couple Premium €50 (one-time payment) → **non-consumable** product `com.oheve.wedding.couple.premium`
  - Vendor subscription €39.99/month (6 months free) → **auto-renewable subscription** `com.oheve.wedding.presta.sub`
  - **"Restore purchases"** buttons added (required by Apple).
  - Displayed price = localized price returned by the App Store.
- **Android / web: Stripe kept** (nothing changes).
- **Stripe is still used on iOS only to pay vendors** (caterer, DJ, photographer… = physical services consumed outside the app → allowed by Apple).
- Backend: new endpoint `POST /api/iap/verify` that verifies Apple's signature (JWS,
  official certificate chain) before activating premium / subscription in the database.
  Cancelling an Apple subscription → from iOS Settings (the app opens the right page).
- Removed every mention of "Stripe" from the iOS premium screens.

### ❌ Guideline 5.1.1(v) — Account deletion
The button existed but **the screen was unreachable** (no link led to
Settings). Now:
- **Couple** profile: "Supprimer mon compte" (Delete my account) button (red, at the bottom of the profile).
- **Vendor** profile: "Supprimer mon compte" entry in the ⚙️ Settings menu.
- **Shop** profile: same, under "Se déconnecter" (Sign out).
- Double confirmation, then `DELETE /api/auth/me`: **real, cascading** deletion
  (profile, wedding website, guests, messages, photos, RSVPs…) + automatic cancellation
  of the Stripe subscription if there is one.

### ❌ Guideline 5.1.2 — Tracking
Checked: **the app contains no tracking SDK** (no Facebook, Google Ads,
Firebase Analytics, AppsFlyer…). No code to change → it is a declaration error
in App Store Connect (see §4).

---

## 2. App Store Connect — create the 2 in-app purchases (to do ⚠️)

> Prerequisite: in **Agreements, Tax, and Banking**, the
> **"Paid Applications"** agreement must be signed + bank and tax details
> filled in. Without it, the IAP products will never load in the app.

### a) Couple Premium — one-time purchase
My Oheve app → **Features → In-App Purchases** → ➕:
- Type: **Non-Consumable**
- Reference name: `Oheve Premium`
- **Product ID: `com.oheve.wedding.couple.premium`** (exactly — the code depends on it)
- Price: **€50.00** price point
- Localization (French) — Display name: `Oheve Premium`;
  Description: `Site de mariage, faire-part, RSVP, plan de table, invités illimités.` (Wedding website, invitations, RSVP, seating plan, unlimited guests.)
- Review screenshot: screenshot of the app's Premium screen.

### b) Vendor subscription — monthly with 6 free months
My Oheve app → **Features → Subscriptions** → create a **group**
`Oheve Prestataire` then inside it ➕:
- Reference name: `Abonnement Prestataire Oheve`
- **Product ID: `com.oheve.wedding.presta.sub`** (exactly)
- Duration: **1 month** — Price: **€39.99**
- **Introductory offer**: type **Free trial**, duration **6 months** (launch offer — see §0-sexies), for all countries.
- Localization (French) — Name: `Espace Prestataire`;
  Description: `Visibilité dans le répertoire, messagerie, portfolio, calendrier.` (Visibility in the directory, messaging, portfolio, calendar.)

### c) Attach the IAPs to the version
On the page of the app's **new version**, "In-App Purchases and
Subscriptions" section → add the 2 products. **The very first IAP must be submitted AT THE SAME
TIME as the app version**, otherwise it will stay "Waiting".

---

## 3. Railway — backend environment variables (to do ⚠️)

| Variable | Value | Role |
|---|---|---|
| `APPLE_APP_ID` | the app's **numeric** "Apple ID" (App Store Connect → App Information → Apple ID, e.g. `6743…`) | verifying purchases in **production** |
| `APPLE_BUNDLE_ID` | `com.oheve.wedding` (optional, this is the default value) | anti-fraud check |

Without `APPLE_APP_ID`, only **sandbox** purchases (App Review's) can be verified —
so it MUST be added before the real launch.
Deployment: a simple push (Railway rebuilds automatically) after the commit.

---

## 4. App Store Connect — fix the tracking declaration (to do ⚠️)

My Oheve app → **App Privacy** → Edit:
1. To the question **"Do you or your third-party partners use data for tracking
   purposes?" → answer NO** for all data types.
2. No data type should have the **"Used for Tracking"** box checked.
3. Data types to keep declared (collected but not linked to tracking):
   - Contact info (email, name) — linked to identity, app functionality
   - User content (photos, messages) — app functionality
   - Identifiers (user ID) — app functionality
4. Save and **publish** the new privacy details.

---

## 5. "Account deletion" demo video (to do ⚠️)

Apple asks for a recording **on a physical iPhone** showing:
1. Sign-in with the demo account (`oheveadmin+applereview@gmail.com`).
2. **Profil** tab → scroll down → **"Supprimer mon compte"**.
3. The 2 confirmations → "Compte supprimé" (account deleted) message → back to the sign-in screen.

Recording: iPhone Settings → Control Center → Screen Recording.
Upload the video (e.g. Google Drive with public link access) and paste the link
in **App Review Information → Notes** of the new version.

⚠️ The demo account will be deleted by the video → **recreate it right after** (with a wedding,
guests, a published website) so the reviewer can use it.

---

## 6. Rebuild + submission (to do ⚠️)

The native StoreKit module (`expo-iap`) requires a **new EAS build**:

```bash
cd MonApp
eas build --platform ios --profile production
eas submit --platform ios
```

Before testing the purchase in TestFlight: create a **Sandbox account** (App Store Connect →
Users and Access → Sandbox → Testers) and sign in with it on the iPhone
(Settings → App Store → Sandbox account). The 6-month sandbox trial lasts ~a few minutes
(accelerated durations), that's normal.

### Notes for App Review (to paste in the version's "Notes")

```
Hello,

We have fixed the three points of the previous rejection:

1. Guideline 3.1.1: On iOS, all digital content now goes exclusively
   through Apple in-app purchase: "Oheve Premium"
   (com.oheve.wedding.couple.premium, non-consumable) and the vendor
   subscription (com.oheve.wedding.presta.sub, auto-renewable with a 6-month
   free trial). A "Restore purchases" button is available. The Stripe payment
   remaining in the app is only used to pay real wedding vendors
   (caterer, photographer, DJ…): physical services delivered outside the
   app, in accordance with guideline 3.1.3(e)/3.1.5.

2. Guideline 5.1.1(v): Account deletion is available for all
   roles: Profile → "Supprimer mon compte" (double confirmation). It
   permanently deletes the account and all associated data on the
   server side. Demo video: [VIDEO LINK HERE]

3. Guideline 5.1.2: The app does not perform any tracking and does not
   include any third-party advertising or analytics SDK. The App Store Connect
   privacy details have been corrected accordingly (no data "Used for
   Tracking").

Demo account: oheveadmin+applereview@gmail.com / [PASSWORD]

Thank you very much!
```

---

## 7. ⚠️ Important for the ANDROID release (to anticipate)

**Google Play has the same rule as Apple**: digital goods (premium, vendor
subscription) must go through **Google Play Billing**, not Stripe.
Today the Android app still uses Stripe → **risk of Google Play rejection**.

Good news: `expo-iap` also handles Google Play. Before the Android submission you will need to:
1. Create the equivalent products in the **Play Console** (in-app product +
   subscription with a 6-month free offer).
2. Enable the IAP flow on Android in `premium.tsx` / `subscribe.tsx`
   (currently limited to iOS on purpose).
3. Add Google purchase verification on the backend (`/api/iap/verify`).

→ Ask for this adaptation when the Android release is planned — don't submit
the current app as is on Google Play.

---

## Summary of modified files

| Area | Files |
|---|---|
| App IAP | `MonApp/lib/iap.ts` (new), `app/(app)/premium.tsx`, `app/(app)/prestataire/subscribe.tsx`, `app/(app)/prestataire/manage-subscription.tsx`, `constants/config.ts`, `services/auth/api.ts`, `app.json` (plugin), `package.json` (expo-iap) |
| Account deletion | `app/(app)/(tabs)/profile.tsx`, `app/(boutique)/(tabs)/profile.tsx`, backend `connexion-inscription/controller.ts` (+ Stripe cancellation) |
| Backend IAP | `backend/src/iap/index.ts` (new), `backend/src/index.ts`, `backend/src/db/migrate.ts` (`premium_apple_transaction_id` column), `backend/src/prestataire-subscription/index.ts` (Apple status/cancel), `backend/package.json` (@apple/app-store-server-library) |
