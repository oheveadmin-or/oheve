---
name: gestion-compte
description: Design, implement or audit Oheve account flows (sign-in, session, profile, site ownership, access and deletion). Use it whenever a task involves a user's identity or their data.
---

# Oheve Account Management

Apply the instructions in the `CLAUDE.md` at the root of the repository. This skill helps Claude Code work on account management without assuming that authentication is already complete.

## Map what exists

Before coding, find and briefly describe:

1. The session entry point in the mobile app and how the frontend receives its token.
2. The available backend endpoints, their validations and their source of truth for the owner's identity.
3. Token storage and lifecycle, and how missing, expired or revoked sessions are handled.
4. The resources owned by the account and how they relate (sites, RSVPs, images, subscriptions or purchases).
5. The existing screens and texts involved, including French, Hebrew and RTL.

Inspect the code and migrations actually present. Clearly flag anything that cannot be verified in this repository. Don't infer an API from the privacy policy or the terms of service alone.

## Define the behavior before implementing

For the request, write down the relevant states and rules: signed in or signed out, loading, network error, expired session, access denied, success and recovery after an error. Check ownership rules and compatibility with opening the builder from the mobile app.

If the required backend is not in the repository or its contract is missing, move forward on the independent frontend parts and write down the minimal expected API contract. Don't introduce client-side storage as a security solution.

## Implement safely

- Validate every access and every mutation on the backend, based on the server-side authenticated identity.
- Avoid account enumeration and messages that reveal whether an address exists.
- To change the email address or a sign-in method, plan the required verification and handle existing sessions.
- To delete an account, require explicit confirmation and consistent deletion of the related data; handle partial failures without reporting a misleading success.
- For expired sessions, explain the next step to the user and keep unsent changes when it is possible and safe.
- Never expose another account's data in responses, logs, errors or previews.
- Keep the site/invitation key and the owner token separate.
- Don't add an authentication provider or a dependency without a decision or evidence in the project.

## Deliver

Keep changes limited to the requested flow, then check the affected flows with the existing tools. Report the files involved, the backend contract used or missing, the checks actually performed and the open risks. Don't deploy or run a remote migration without an explicit request.
