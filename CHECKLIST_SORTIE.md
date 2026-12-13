# Release Checklist (App Store build or update)

Do it **every time**, about 5 minutes. This is what keeps users from running into bugs.

## 1. Publish with the right commands

From `MonApp/`:

| I want to… | Command |
|---|---|
| Fix code (text, screen, logic) without going through Apple review | `npm run release:update` |
| Ship a new version to the App Store | `npm run release:build` |

These commands first check the configuration (Google Sign-In…) and **refuse to publish** if something is wrong. EAS builds also run this check automatically.

## 2. Test on a real iPhone (TestFlight for a build, the regular app for an update)

Close and reopen the app **twice** before testing an update.

- [ ] App launch: no crash, no white screen
- [ ] **Email + password** sign-in
- [ ] **Apple** sign-in
- [ ] **Google** sign-in
- [ ] New account sign-up
- [ ] Sign out, then sign in again
- [ ] Purchase / subscription (test mode)
- [ ] The screen I just changed

If possible, also test on a **second iPhone** (another model or iOS version).

## 3. If a problem still reaches production

**A sign-in button is broken** → hide it right away, without an update:

1. Railway → backend service → **Variables**
2. Add `DISABLE_GOOGLE_LOGIN` = `true` (or `DISABLE_APPLE_LOGIN` = `true`)
3. Railway redeploys automatically: the button disappears the next time the app opens
4. Once fixed: delete the variable

**The app crashes** → get the report from the iPhone:
Settings → Privacy & Security → Analytics & Improvements → Analytics Data → `Oheve-…` file

## Don't

- Don't put the Google credentials (Client ID) in a `.env`: they are fixed in `MonApp/hooks/use-social-auth.ts` and must match `iosUrlScheme` in `MonApp/app.json`.
- Don't run `eas submit` alone thinking it publishes a fix: it resends the **latest existing build**.
