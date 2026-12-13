# App Store Connect — Ready-to-Paste Texts (Oheve)

> ⚠️ **Apple rejection on 07/16/2026 (3.1.1 payments, 5.1.1 account deletion, 5.1.2 tracking)**
> → fixes + full checklist in **[RESOUMISSION_APPLE.md](RESOUMISSION_APPLE.md)**.

Everything to copy and paste into App Store Connect for the submission.

> The app targets the French market, so the store texts below are kept **in French** (the language actually published), each followed by an English translation.

---

## ✅ Checklist verified on 07/13/2026

**Ready (verified today):**
- 1024×1024 icon without transparency ✓
- iOS permission texts in French (photos, camera) in app.json ✓
- `ITSAppUsesNonExemptEncryption: false` (no encryption question on every build) ✓
- Sign in with Apple enabled (required because Google Sign-In is present) ✓
- In-app account deletion (Settings > Delete my account) ✓
- Legal pages ONLINE: oheve.pages.dev/privacy, /support, /cgu ✓
- Railway production backend responds (api/health OK) ✓
- All EAS production variables defined (API, Google iOS+web, Supabase, Stripe) ✓
- Google `iosUrlScheme` = iOS client 328961509377-jh9p… ✓

**⚠️ TO DO BEFORE SUBMITTING:**
1. **Stripe key = TEST key**: `EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY` on EAS is a `pk_test_…`. In production, nobody can pay with a real card. To go live: switch the EAS key to `pk_live_…` **AND** check on Railway that `STRIPE_SECRET_KEY` is `sk_live_…` + Stripe webhook in live mode. (Both must be in the same mode, otherwise every payment fails.)
2. **Apple demo account: DOES NOT EXIST yet** (checked on the production API: EMAIL_NOT_FOUND). Create it in the app with `oheveadmin+applereview@gmail.com` + password, and pre-fill: a wedding, guests, a published website.
3. 6.9" screenshots (3 to 10) — see section 8.
4. Rebuild + EAS submit — see section 9 (the card/photos/permissions fixes are NOT in the current build).

---

## 1. App information

**Name** (30 chars max)
```
Oheve : Wedding Planner
```

**Subtitle** (30 chars max)
```
Organisez votre mariage
```
_English: "Plan your wedding"_

**Primary category**: Lifestyle
**Secondary category**: Productivity

---

## 2. Description

**French (published):**
```
Oheve est l'application tout-en-un pour organiser votre mariage, pensée pour les mariages juifs et adaptée à tous les couples.

PLANIFIEZ SANS STRESS
• To-do list de mariage avec rappels
• Budget détaillé par poste, suivi des paiements
• Compte à rebours jusqu'au grand jour

VOS INVITÉS, ENFIN SIMPLES À GÉRER
• Liste d'invités avec import Excel
• Invitations et RSVP en ligne par événement (houppa, henné, chabbat hatan…)
• Plan de table interactif exportable en PDF

VOTRE SITE DE MARIAGE PERSONNALISÉ
• Créez en quelques minutes un site élégant à partager avec vos invités
• Plus de 30 thèmes premium : Classique, Luxe, Art Déco, Botanique…
• Faire-part numériques, versets hébraïques, musique, galerie photos
• Réponses RSVP collectées automatiquement dans l'application

TROUVEZ VOS PRESTATAIRES
• Annuaire de prestataires de mariage : traiteurs, photographes, DJ, salles…
• Portfolios, avis et messagerie intégrée
• Contactez et comparez directement depuis l'app

ET AUSSI
• Météo du jour J, calendrier partagé, export de vos données
• Connexion avec Apple, Google ou email
• Vos données sont protégées (RGPD) et supprimables à tout moment

Téléchargez Oheve et transformez l'organisation de votre mariage en un moment de plaisir.
```

**English translation:**
```
Oheve is the all-in-one app to plan your wedding, designed for Jewish weddings and suited to every couple.

PLAN WITHOUT STRESS
• Wedding to-do list with reminders
• Detailed budget by category, payment tracking
• Countdown to the big day

YOUR GUESTS, FINALLY EASY TO MANAGE
• Guest list with Excel import
• Online invitations and RSVP per event (chuppah, henna, Shabbat chatan…)
• Interactive seating plan with PDF export

YOUR PERSONALIZED WEDDING WEBSITE
• Create an elegant website to share with your guests in minutes
• 30+ premium themes: Classic, Luxury, Art Deco, Botanical…
• Digital invitations, Hebrew verses, music, photo gallery
• RSVP answers collected automatically in the app

FIND YOUR VENDORS
• Directory of wedding vendors: caterers, photographers, DJs, venues…
• Portfolios, reviews and built-in messaging
• Contact and compare directly from the app

AND ALSO
• Wedding-day weather, shared calendar, data export
• Sign in with Apple, Google or email
• Your data is protected (GDPR) and can be deleted at any time

Download Oheve and turn planning your wedding into a pleasure.
```

**Keywords** (100 chars max — 98 used)
```
mariage,wedding,planner,juif,invités,rsvp,budget,prestataire,houppa,henné,faire-part,plan de table
```
_English: wedding, wedding, planner, Jewish, guests, rsvp, budget, vendor, chuppah, henna, invitation, seating plan_

**Support URL**: `https://oheve.pages.dev/support`
**Privacy URL**: `https://oheve.pages.dev/privacy`
**Marketing URL** (optional): `https://oheve.pages.dev`
**Copyright**: `© 2026 Oheve`

---

## 3. What's new in this version (required)

```
Première version d'Oheve : planification complète de mariage, invités et RSVP, budget, site de mariage personnalisé et annuaire de prestataires.
```
_English: "First version of Oheve: complete wedding planning, guests and RSVP, budget, personalized wedding website and vendor directory."_

---

## 4. Content rating (Apple questionnaire)

Answer **No / None** everywhere, EXCEPT:
- "User-generated content": the app contains photos + messaging → if asked, answer Yes honestly (portfolio, chat). It does not change the age rating.
- Expected result: **4+**

---

## 5. App Privacy (the red "App Review" block)

To declare in App Store Connect > App Privacy:

| Data | Collected? | Linked to identity | Tracking |
|---|---|---|---|
| Name, email address | Yes | Yes | No |
| User content (photos, messages) | Yes | Yes | No |
| Identifiers (user ID) | Yes | Yes | No |
| Payment info (via Stripe) | Yes | Yes | No |
| Usage / diagnostics data | No | — | — |

Purpose for everything: "App Functionality". **No advertising tracking** → answer No to "does this app track users".

---

## 6. App Review Information

**Contact**: first name, last name, phone, email — use your real details.

**Demo account** (to create BEFORE submitting, see checklist):
```
Email: oheveadmin+applereview@gmail.com
Password: (to define)
```

**Notes for the reviewer**:
```
Oheve is a wedding planning app (French market). 

Demo account (role: couple planning a wedding) is pre-filled with a sample
wedding, guest list and a published wedding website.

Sign in with Apple and Google are both supported, plus email/password.
Account deletion is available in Settings > "Supprimer mon compte".

The subscription for wedding vendors ("prestataires") is a business tool
for real-world service providers (caterers, photographers) to be listed
in the directory; it is not required to use the app as a couple.
```

---

## 7. ⚠️ Main rejection risk: in-app Stripe payments

The app takes payments through **Stripe** inside the app (premium wedding website + vendor subscription). Apple rule 3.1.1 requires Apple In-App Purchase (IAP) for **digital content/features**.

- **Vendor subscription (€39/month)**: defensible outside IAP — it is a professional tool for services delivered in the real world (guideline 3.1.3(e) / Thumbtack-type apps). The reviewer note above covers this.
- **Couple Premium (publishing the website)**: this is a digital feature → real rejection risk. If Apple rejects for this reason: either switch this payment to Apple IAP, or move the purchase to the web (the account becomes premium everywhere). Don't change anything before Apple's first answer — many apps get through.

---

## 8. Screenshots (to do — 3 to 10, 6.9" and/or 6.5" display)

Xcode simulator: iPhone 16 Pro Max (or 15 Pro Max for 6.5"), `Cmd+S` to capture.
Simulator build: `cd MonApp && eas build --platform ios --profile simulator`

Recommended screens (in this order):
1. Couple home (countdown + to-do)
2. Wedding website / iPhone preview of a premium theme
3. Guests + RSVP
4. Seating plan
5. Budget
6. Vendor directory
7. Invitations / gallery

---

## 9. Build reminder

The `app.json` changes (French photo/camera permission texts) + the Stripe card/photos fixes from the previous session require a **new EAS build**:
```
cd MonApp
eas build --platform ios --profile production
eas submit --platform ios
```
Then select THIS new build at the bottom of the version page in App Store Connect.

---

## 10. Private distribution ("quiet launch" option)

For a private launch: App Store Connect > Pricing and Availability > **Unlisted App Distribution**. The app goes through the normal review but does not appear in search — only the direct link lets people install it. The request is made through an Apple form after (or during) submission: https://developer.apple.com/apple-store/unlisted-app-distribution/
