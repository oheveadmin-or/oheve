# Instructions for Claude Code

## Project

Oheve Guest Site is a React 18 + TypeScript application built with Vite. It serves the public wedding pages, the RSVP and the mini-site builder. The backend is called through `/api`; the frontend does not contain the authentication server.

## Before any change

1. Read the relevant files and follow the existing flows before proposing a new architecture.
2. For accounts, sessions, owners and permissions, trace the full path between the mobile app, the frontend and the API. The builder token is injected through `?token=`, then kept in `sessionStorage` by `src/wedding-sites/services/weddingSiteService.ts`.
3. Don't assume that what the legal pages mention describes a feature that is already implemented. Check the backend and the schema before stating that an operation exists.
4. Ask for clarification only if a product choice or missing data really blocks the work. Otherwise, move forward with an explicit and reversible assumption.

## Technical conventions

- Use strict TypeScript and the `@guest/*` aliases pointing to `src/*`.
- Keep React components consistent with the patterns already used in the relevant folder.
- The site supports French and Hebrew; preserve RTL and localized texts when you touch the interfaces.
- Public routes are in `src/App.tsx`. Site data and API calls mainly go through `src/wedding-sites/services/weddingSiteService.ts`.
- The `localStorage` fallback is for development without a backend. Never present it as authentication or secure storage.
- Don't add a dependency without a proven need.

## Account security

- Authentication and authorization must be checked on the server side. Hiding a button in React is not access control.
- Never store a password, secret or long-lived token in `localStorage`. Respect the existing session mechanism and its lifecycle.
- Don't trust a `userId`, slug, site ID or role sent by the client to decide who owns a resource.
- Every read, update, export or deletion must check on the server side that the resource belongs to the authenticated account.
- For account deletion, consider the dependencies (sites, RSVPs, photos, billing and related data), actual erasure, partial failures and explicit confirmation. Don't invent a deletion if the backend doesn't support it.
- Don't log tokens, passwords, sensitive personal data or RSVP content.
- Keep guest access keys and owner sessions as two separate mechanisms.

## Verification and reporting

- Don't run a deployment or a remote migration without an explicit request.
- When verification is requested, use the scripts in `package.json` and report exactly what passed or failed.
- At the end, summarize the files changed, the resulting behavior, the checks performed and any remaining blocking questions.

## Champs du builder par thème

Le builder ne propose que les champs que le thème affiche vraiment. Avant de créer ou modifier un thème, lis `THEMES_CHAMPS.md` : la liste des champs retirés par thème vit dans `src/wedding-sites/data/themeFields.ts` (`HIDDEN`). Ne retire jamais les champs d'hébergement ni les 5 phrases du faire-part : si le thème ne les affiche pas, ajoute-les au template. Chaque nouveau thème passe le test des repères décrit dans `THEMES_CHAMPS.md`, puis son entrée est ajoutée dans `HIDDEN`.
