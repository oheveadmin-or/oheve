# Oheve – Mobile App

The Oheve mobile app, built with **React Native** and **Expo** (iOS, Android and Web), in **TypeScript**.

See the [main README](../README.md) for the full project overview.

## Tech

- **Expo** with **Expo Router** (file-based navigation in `app/`)
- **TypeScript**, **Zustand** (state management)
- Sign in with **Apple**, **Google** and email
- **Stripe** and **Apple In-App Purchases**
- PDF export (seating plan), Excel import (guests), push notifications

## Structure

```
MonApp/
├── app/          # Screens and navigation (Expo Router)
├── components/   # Reusable components
├── services/     # API calls (all requests go through services/api.ts)
├── constants/    # Config and theme
├── hooks/        # Custom hooks (e.g. social sign-in)
├── assets/       # Images, logo, wedding templates
└── scripts/      # Release checks
```

## Get started

```bash
npm install
npx expo start
```

Then press `i` (iOS simulator), `a` (Android emulator) or `w` (web).

## Useful scripts

| Command | What it does |
|---|---|
| `npm start` | Start the Expo dev server |
| `npm run web` | Run the app in the browser |
| `npm run lint` | Lint the code |
| `npm run check:release` | Check the configuration before a release |
| `npm run release:update` | Publish an over-the-air update (no App Store review) |
| `npm run release:build` | Build and submit a new iOS version |

See [CHECKLIST_SORTIE.md](../CHECKLIST_SORTIE.md) before every release.
