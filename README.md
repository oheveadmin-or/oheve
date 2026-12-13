# Oheve – Wedding Planner 💍

**Oheve** is an all-in-one wedding planning platform: a **mobile app (iOS, Android, Web)**, a **REST API backend** and a **public wedding website** that couples share with their guests. It was designed for Jewish weddings and works for every couple.

I designed and built the whole platform **on my own, end to end**: product, mobile app, backend, database, payments, deployment and App Store submission.

🌐 **Live:** [oheve.pages.dev](https://oheve.pages.dev)
👩‍💻 **Author:** Odaya Attia, B.Sc. Computer Science · [GitHub](https://github.com/odayaat) · [LinkedIn](https://linkedin.com/in/odaya-attia-9016a3277)

---

## ✨ Features

**Planning**
- Wedding to-do list with reminders and a countdown to the big day
- Detailed budget by category with payment tracking
- Shared calendar, wedding-day weather, data export

**Guests**
- Guest list with **Excel import**
- Online invitations and **RSVP per event** (chuppah, henna, Shabbat chatan…)
- Interactive **seating plan** with **PDF export**

**Wedding website**
- Couples create a personal wedding site in minutes and share it with guests
- 30+ premium themes, digital invitations, Hebrew verses, music, photo gallery, QR code
- RSVP answers are collected automatically in the app

**Vendors marketplace**
- Directory of wedding vendors (caterers, photographers, DJs, venues…)
- Portfolios, reviews and built-in messaging
- Vendor subscription with in-app purchase

**Accounts & privacy**
- Sign in with Apple, Google or email
- In-app account deletion and data protection (GDPR)

## 🛠️ Tech Stack

| Part | Technologies |
|---|---|
| **Mobile app** (`MonApp/`) | React Native, Expo, Expo Router, TypeScript, Zustand, Supabase client |
| **Backend API** (`backend/`) | Node.js, Express, TypeScript, PostgreSQL, JWT, bcrypt |
| **Guest website** (`guest-site/`) | React, Vite, React Router, TypeScript |
| **Payments** | Stripe, Apple In-App Purchases |
| **Security** | Helmet, rate limiting, hashed passwords, JWT authentication |
| **Integrations** | Google & Apple Sign-In, Resend (emails), push notifications, Anthropic API |
| **Media & docs** | Sharp & HEIC conversion (images), PDF generation, Excel import (xlsx) |
| **Deployment** | Railway (API), Cloudflare Pages (website), EAS Build (iOS/Android), Sentry (monitoring) |

## 🏗️ Architecture

```
┌──────────────────────┐        ┌───────────────────────────┐
│  Mobile app (Expo)   │        │  Guest website (React)    │
│  iOS · Android · Web │        │  Cloudflare Pages         │
└──────────┬───────────┘        └─────────────┬─────────────┘
           │        HTTPS / REST + JWT         │
           └───────────────┬──────────────────┘
                           ▼
              ┌──────────────────────────┐
              │  REST API (Express / TS) │  ── Stripe · Apple IAP · Resend
              │  Railway                 │
              └────────────┬─────────────┘
                           ▼
                    ┌─────────────┐
                    │ PostgreSQL  │
                    └─────────────┘
```

- The app calls the API only through a single service layer (`services/api.ts`).
- The backend follows **routes → controllers** separation.
- Configuration (API URL, keys) lives in `constants/config.ts` and environment variables.

## 📁 Project Structure

```
oheve/
├── MonApp/        # Mobile app (Expo / React Native)
│   ├── app/         # Screens and navigation (Expo Router)
│   ├── components/  # Reusable components
│   ├── services/    # API calls
│   ├── constants/   # Config, theme
│   └── assets/      # Images, logo
├── backend/       # REST API (Express / Node.js / TypeScript)
│   └── src/         # index.ts, routes/, controllers/, db/
├── guest-site/    # Public wedding website (React + Vite)
└── scripts/       # Utility scripts
```

## 🚀 Getting Started

**Backend**
```bash
cd backend
npm install
npm run dev
```

**Mobile app**
```bash
cd MonApp
npm install
npx expo start
```

**Guest website**
```bash
cd guest-site
npm install
npm run dev
```

> Environment variables (database, Stripe, Google, Supabase…) are required and are not included in the repository.

## 🤖 How I worked

I used **Claude as a coding partner** throughout the project: to plan the architecture, write and review components and API routes, and debug issues. I reviewed, tested and validated every change myself before shipping it.

## 📚 What I learned

- Building and shipping a complete product: mobile app, API, database and website
- Designing a secure REST API (JWT, hashed passwords, rate limiting)
- Integrating payments (Stripe, Apple In-App Purchases) and third-party sign-in
- Deploying to production (Railway, Cloudflare Pages, EAS) and going through App Store review
- Testing as a user, debugging methodically and iterating quickly

## 📬 Contact

**Odaya Attia** · odayaattia@gmail.com · [LinkedIn](https://linkedin.com/in/odaya-attia-9016a3277)
