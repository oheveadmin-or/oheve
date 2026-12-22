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

- Don't run a deployment or a remote migration without an explicit request. Pushing to `main` deploys both the guest site (Cloudflare Pages) and the backend (Railway), so it counts as a deployment.
- When verification is requested, use the scripts in `package.json` and report exactly what passed or failed.
- At the end, summarize the files changed, the resulting behavior, the checks performed and any remaining blocking questions.

## Champs du builder par thème

Le builder ne propose que les champs que le thème affiche vraiment. Avant de créer ou modifier un thème, lis `THEMES_CHAMPS.md` : la liste des champs retirés par thème vit dans `src/wedding-sites/data/themeFields.ts` (`HIDDEN`). Ne retire jamais les champs d'hébergement ni les 5 phrases du faire-part : si le thème ne les affiche pas, ajoute-les au template. Chaque nouveau thème passe le test des repères décrit dans `THEMES_CHAMPS.md`, puis son entrée est ajoutée dans `HIDDEN`.

## Reproduire une référence de site ou de faire-part dans Oheve Guest Site

À appliquer quand l'utilisateur demande de copier, refaire, cloner ou adapter un design de site ou de faire-part à partir d'une référence (capture d'écran, image, lien ou maquette), pour un mariage, une Bar Mitsva, une Bat Mitsva, une Brit Mila ou une Halaké (coupe de cheveux).

Le but est de reprendre le modèle demandé aussi fidèlement que possible : même structure, style et rendu visuel, avec les vraies informations de l'événement dans les emplacements correspondants. Le modèle visuel reste le point de départ pour tous les événements. Son contenu, ses libellés et le nombre de champs s'adaptent au type d'événement. Ne transforme pas la référence en simple inspiration et ne remplace pas son style par un thème générique.

### Référence, type d'événement et données

- Prends en compte les captures, images, URL et fichiers joints au message. Si une URL est fournie, ouvre-la et observe les pages et états pertinents. Si une image est jointe, examine-la directement.
- Avant de coder, repère le type d'événement et les informations déjà disponibles dans le projet et l'environnement autorisé : noms, date et heure, lieux, programme, textes, photos, RSVP, coordonnées et langue. Dans ce dépôt, commence notamment par `src/wedding-sites/types.ts`, `src/wedding-sites/utils/eventType.ts`, `src/wedding-sites/services/weddingSiteService.ts`, les composants du builder et les données locales ou exemples non sensibles.
- Utilise le type d'événement réel (`site.eventType`) pour choisir les noms, les libellés, les textes, le programme et les champs pertinents. Ne suppose pas que tous les événements ont les deux prénoms d'un couple ou les mêmes étapes.
- Le type d'événement vient du compte (`site.eventType`, absent = mariage) et ne se choisit pas dans le builder. Les libellés, textes par défaut et programmes de chaque événement sont dans `src/wedding-sites/utils/eventType.ts` : complète ce fichier au lieu d'écrire des textes en dur dans un template.

| Événement | `eventType` | Adresse | `brideName` | `groomName` | À ne pas afficher |
|---|---|---|---|---|---|
| Mariage | `mariage` | `/wedding` | prénom de la mariée | prénom du marié | – |
| Bar Mitsva | `bar_mitsva` | `/bar-mitsva` | prénom de l'enfant | nom de famille | textes de couple, de houppa ou de henné |
| Bat Mitsva | `bat_mitsva` | `/bat-mitsva` | prénom de l'enfant | nom de famille | textes de couple, de houppa ou de henné |
| Brit Mila | `brit_mila` | `/brit-mila` | prénom, facultatif | nom de famille | textes de couple, de houppa ou de henné ; ligne du prénom s'il est vide |
| Halaké | `halake` | `/halake` | prénom de l'enfant | nom de famille | textes de couple, de houppa ou de henné |

- Attention : dans le programme, le type interne `houppa` désigne l'événement principal de toutes les fêtes (soirée de Bar Mitsva, Brit Mila & séouda…). Ne le filtre pas hors mariage ; affiche son libellé avec `mainEventLabel()`.
- **Ne laisse jamais dans une carte, un faire-part ou une section visible un champ, une ligne, un intitulé, une icône ou un emplacement vide parce que la donnée n'existe pas ou ne s'applique pas à cet événement.** Masque le bloc entier quand il n'a rien à afficher. N'affiche une valeur que si elle est renseignée ou si un texte par défaut pertinent pour ce type d'événement existe déjà. N'ajoute pas de faux texte, de faux nom, de date, de lieu ou de valeur de remplissage.
- N'affiche et ne copie jamais les secrets, tokens, identifiants de connexion ou données personnelles de tiers. N'invente aucune information de l'événement. Un champ facultatif manquant est omis de l'affichage, tout en restant modifiable dans le builder si celui-ci le prévoit.
- Les autres consignes de ce fichier priment pour l'architecture, les accès et la sécurité.

### Fidélité visuelle et adaptation du contenu

Étudie la référence comme une maquette à reproduire. Relève les dimensions et proportions, l'ordre des sections, les espacements, les alignements, les couleurs, les typographies, les tailles et graisses de texte, les images et recadrages, les bordures, les ombres, les formes, les icônes, les animations et le comportement mobile. Vérifie aussi les états interactifs visibles : ouverture de l'invitation, navigation, RSVP, menus et boutons.

Reproduis ces choix dans l'application existante :

1. Identifie le parcours public et le modèle `WeddingSite` qui alimentent le site concerné. Trace le rendu jusqu'au template, au thème et aux styles réellement utilisés.
2. Réutilise les composants et les données existants lorsqu'ils permettent la fidélité demandée. Si aucun template ne correspond, crée ou adapte le template approprié selon les conventions du dépôt, en reliant chaque élément affiché aux données du site.
3. Garde la composition et le style de la référence, puis adapte uniquement le contenu nécessaire au type d'événement. Une carte peut donc contenir moins de lignes ou de sections pour une Brit Mila ou une Halaké, mais elle doit rester visuellement cohérente et ne montrer aucun emplacement vide. Retire les rubriques réellement sans rapport avec l'événement au lieu de conserver des champs inutilisables.
4. Utilise les images de référence ou leurs ressources accessibles si elles sont fournies. Ne substitue pas une photo générique quand la référence comporte une image identifiable. Respecte le cadrage et le ratio.
5. Ajuste les détails visuels d'après la référence, pas selon tes préférences. Garde le responsive, le français/hébreu et le sens RTL lorsque la langue du site l'exige.
6. Préremplis les informations disponibles (noms adaptés à l'événement, date, lieu, horaires, programme, textes et liens RSVP) depuis les données réelles existantes. Conserve leur modification par le builder existant.

Si la référence est inaccessible ou qu'un détail essentiel ne peut pas être observé, avance sur tout ce qui est visible et demande uniquement l'élément manquant qui empêche une reproduction fidèle. N'affirme jamais que la copie est pixel-perfect si certains éléments diffèrent ou restent inconnus.

### Brancher un nouveau faire-part

Pars toujours de `origin/main` à jour (`git fetch`) : le dossier local est souvent en retard et peut contenir le travail en cours d'une autre session. Si un fichier cité ici manque, c'est le signe que la branche est en retard ; ne le recrée pas.

Chemins depuis `src/wedding-sites/`, sauf indication contraire. L'identifiant a la forme `faire-part-<nom>`.

1. `types.ts` : ajouter le style au type du thème.
2. `templates/fairePart/<Nom>Template.tsx` et `<nom>.css` : le rendu. Lire les données avec `fairePartData()` (`templates/fairePart/data.ts`) et réutiliser `parts.tsx` ou `barMitsvaParts.tsx`.
3. `utils/template-selector.ts`, `templates/themePresets.ts` et `data/weddingThemes.ts` : relier le style au template, à ses réglages et au choix des thèmes.
4. `utils/modelAccess.ts` **et** `backend/src/wedding-sites/modelAccess.ts` : déclarer les événements autorisés, à l'identique dans les deux. Un `faire-part-…` absent de ces tableaux est réservé au mariage. Vérifier aussi les filtres de `components/ThemePicker.tsx`.
5. `data/themeFields.ts` : retirer du builder les champs que le modèle n'affiche pas, avec la méthode de `THEMES_CHAMPS.md` (à la racine de `guest-site`).
6. `public/faire-part-<nom>/` : images. `public/apercus-themes/<eventType>/` : vignette. `src/siteFonts.ts` : polices Google éventuelles.

Règles propres aux faire-part :

- Tout ce que le client remplit dans le builder doit apparaître sur le site ; sinon, retire le champ du builder pour ce modèle. Exception : les hébergements et les 5 phrases du faire-part restent toujours proposés, donc c'est au template de les afficher. Une phrase vidée par le client disparaît.
- Chaque modèle garde sa propre ouverture (enveloppe, porte, sceau…) et gère lui-même l'hébreu et le sens RTL.
- Les rubriques apparaissent selon leur contenu grâce à `utils/autoSections.ts` : n'ajoute pas de case « afficher la section ».
- Dans l'aperçu du builder (`.iphone-scroll`), le faire-part s'affiche déjà ouvert. Préfixe toujours le CSS par la racine du modèle, jamais `.is-open` seul.

### Vérification obligatoire

- Commandes : `npm run dev` (port 5174, `/api` redirigé vers `http://127.0.0.1:3003`), puis `npm run build`. Il n'y a pas de script de test ; le build ne vérifie pas les types, lance donc aussi `npx tsc --noEmit`.
- Teste chaque événement autorisé pour le modèle, avec un site complet, un site presque vide (sans prénom pour une Brit Mila) et des textes très longs, en français et en hébreu.
- Lance le projet et ouvre le parcours concerné comme un invité. Vérifie le rendu réel, au moins en largeur mobile et ordinateur, et teste les interactions pertinentes en cliquant ou en remplissant les champs.
- Vérifie que les informations affichées correspondent au type d'événement et que chaque carte ou section visible a un contenu réel pertinent : aucun libellé orphelin, champ vide, bloc vide ou emplacement de donnée manquante.
- Compare visuellement le résultat à la référence et corrige les écarts les plus visibles avant de conclure.
- Prends une capture d'écran du résultat final comme preuve. Si aucun outil de navigateur/capture n'est disponible, explique précisément cette limite et n'affirme pas avoir effectué une vérification visuelle.
- Rapporte les fichiers modifiés, les informations préremplies, les vérifications réalisées et tout écart restant.
