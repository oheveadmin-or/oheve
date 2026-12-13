# Google Play Console — Ready-to-Paste Texts (Oheve)

Adapted from [APP_STORE.md](APP_STORE.md) (Apple) for Google Play. Copy and paste directly.

> The app targets the French market, so the store texts below are kept **in French** (the language actually published), each followed by an English translation.

---

## 1. Store listing

**App name** (30 chars max)
```
Oheve : Wedding Planner
```

**Short description** (80 chars max — Play-specific field, doesn't exist on Apple)
```
Organisez votre mariage : invités, budget, site personnalisé, prestataires
```
(73 characters) — _English: "Plan your wedding: guests, budget, personalized website, vendors"_

**Full description** (4000 chars max)

French (published):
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
• Connexion avec Google ou email
• Vos données sont protégées (RGPD) et supprimables à tout moment

Téléchargez Oheve et transformez l'organisation de votre mariage en un moment de plaisir.
```

English translation:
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
• Sign in with Google or email
• Your data is protected (GDPR) and can be deleted at any time

Download Oheve and turn planning your wedding into a pleasure.
```

**App category**: Lifestyle
**Tags** (5 max, picked from the list offered by Play): Wedding / Planning / Organization / Productivity / Lifestyle

**Contact details**
- Email: your contact email (the one you want to show publicly)
- Website: `https://oheve.pages.dev`
- Phone: optional, leave empty if you don't want to show it

**Privacy policy** (required)
```
https://oheve.pages.dev/privacy
```

---

## 2. Required graphics

| Item | Format | Status |
|---|---|---|
| Icon | 512×512 PNG, no transparency | export from `assets/images/icon.png` (check it is 512×512 without alpha) |
| Feature graphic (banner) | 1024×500 PNG/JPG | **to create** |
| Phone screenshots | min 2, max 8, ratio ≤ 2:1 | ✅ already generated (`android_screenshots/*_android.png`) |

---

## 3. Content rating (IARC questionnaire)

Play Console asks a series of questions by category (violence, sexual content, drugs, gambling, user-generated content…).

Answer **No** to everything, EXCEPT:
- **"Users can interact / share content"** → **Yes** (messaging with vendors, photo portfolios)
- **"Digital purchases"** → **Yes** (vendor subscription, couple premium)

Expected result: **PEGI 3 / Everyone** rating (the app has no sensitive content).

---

## 4. Data safety form

This is the longest form — here are the exact answers based on the app's current code.

**Does the app collect or share data?** → Yes

| Category | Data type | Collected | Shared | Purpose |
|---|---|---|---|---|
| Personal info | Name | Yes | No | App functionality |
| Personal info | Email address | Yes | No | App functionality, authentication |
| Financial info | Payment info | Yes | Yes (Stripe, payment processor) | Payment processing |
| Photos and videos | Photos | Yes | No | App functionality (portfolio, wedding website) |
| Messages | In-app messages | Yes | No | App functionality (vendor messaging) |
| Identifiers | User ID | Yes | No | App functionality |
| Device identifiers | Push notification token | Yes | No | App functionality (notifications) |

**Is all data encrypted in transit?** → Yes (HTTPS everywhere)

**Can users request deletion of their data?** → Yes ("Delete my account" button in Settings, + contact email)

**Does this app track users for advertising?** → No (no ad SDK, no third-party tracker)

---

## 5. Target audience and content

- **Target age group**: 18 and over (not a children's app)
- **App primarily for children?** → No
- **Contains ads?** → No
- **In-app purchases?** → Yes (declare "In-app purchases" — even with Stripe instead of Play Billing, Google asks you to declare it whenever there is a payment, even web/Stripe)

---

## 6. App access

As with Apple, Google may ask for a test account to check the app during review.

**Demo account** (reuse the Apple one if already created, otherwise create it):
```
Email: oheveadmin+applereview@gmail.com
Password: (the one defined for Apple)
```

If this account doesn't exist yet, prepare a pre-filled account (wedding, guests, published website) as for Apple.

---

## 7. What's new in this version

```
Première version d'Oheve sur Android : planification complète de mariage, invités et RSVP, budget, site de mariage personnalisé et annuaire de prestataires.
```
_English: "First version of Oheve on Android: complete wedding planning, guests and RSVP, budget, personalized wedding website and vendor directory."_

---

## 8. ⚠️ Watch out: Stripe payments outside Play Billing

As with Apple (rule 3.1.1), Google generally requires **Google Play Billing** for digital content purchases ("Payments" rule of the Play Policy). The couple premium and the vendor subscription currently go through Stripe, not Play Billing.

- Many apps still get through internal testing (Google does not automatically block the review like Apple does).
- If Google rejects for this reason when requesting production access (not internal testing), you will need to migrate to Play Billing — that's a separate project, no need to anticipate it now. See [GOOGLE_PLAY_ACHATS.md](GOOGLE_PLAY_ACHATS.md).
- For **internal testing**, it is usually not a blocker: launch it and adjust if Google flags it.

---

## 9. Screenshot order (already generated)

1. Home (countdown + weather)
2. To-do list (detailed list by category)
3. Budget (breakdown by category)

Other possible screenshots to enrich the listing: Guests, Wedding website, Vendor directory, Seating plan.
