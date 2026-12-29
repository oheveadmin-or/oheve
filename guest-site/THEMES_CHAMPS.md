# Champs du builder par thème

Règle : **le builder ne propose que les champs que le thème affiche vraiment.**
Un client ne doit jamais écrire dans une case qui n'apparaît nulle part sur son site.

La liste des champs retirés vit dans un seul fichier :
`src/wedding-sites/data/themeFields.ts` (`HIDDEN`, `hides(style, champ)`).
Un thème absent de `HIDDEN` garde tous les champs.

## Ce qui ne se retire jamais

- **Les hébergements** : tous les champs restent (nom, adresse, description,
  distance, téléphone, Google Maps, Waze, réservation, case Chabbat). Si un
  thème ne les affiche pas, on **ajoute** la rubrique au template, aux couleurs
  du thème, au lieu de retirer les champs.
- **Les 5 phrases du faire-part** (remerciements, invitation, réception,
  pensée, tenue) : toujours proposées. Si un thème n'en affiche pas une, on
  l'ajoute au template, à la place qui va avec le modèle. Le titre, la
  consigne d'emplacement et le texte proposé s'adaptent au modèle via `PHRASES`
  dans `themeFields.ts` ; le template lit la phrase avec `themePhrase(site, clé)`.
- La signature « © Oheve » (gérée par la page publique pour tous les thèmes).

## Méthode de vérification (à refaire pour chaque nouveau thème)

1. Banc de test temporaire (ne pas committer) : une page `audit.html` qui affiche
   le template avec chaque champ rempli d'un repère unique (`QXwelcome`,
   `QXthanks`, `QXhotel`…), dans un conteneur `.iphone-scroll` pour que les
   faire-part montrent tout, comme dans l'aperçu du builder.
2. Playwright cherche chaque repère dans le texte visible (en ignorant les
   majuscules : certains thèmes passent le texte en capitales). Repère absent =
   champ inutilisé. Présent seulement dans un lien ou une image = utilisé
   (liens Maps/Waze, photos).
3. Thèmes à ouverture (Aquarelle…) : cliquer l'ouverture avant de chercher ;
   hébreu : cliquer « עברית » pour vérifier les versions hébraïques.
4. Réglages de style : police-repère (`QXtitlefont`…), couleur-repère, angle
   de 37 px cherchés dans les styles calculés ; tailles, ambiance, mise en
   page, navigation comparées entre deux valeurs (le même rendu = inutilisé).
5. Vérifier les photos à l'écran (taille réelle de l'image), pas seulement dans le code.
6. Puis parcourir le builder comme une cliente (choisir le thème, ouvrir
   chaque étape) et tester des textes très longs.

## Tableau — thèmes Bat Mitsva (vérifié le 21/12/2026)

« — » = champ retiré du builder pour ce thème. Tout ce qui n'est pas listé est affiché.

| Thème | Champs retirés |
|---|---|
| Le Papillon | version hébraïque des phrases, navigation, ambiance/mise en page, angles, colonnes Jour/Heure/Lieu/Description/Icône du RSVP, aperçu RSVP du bas |
| La Libellule | texte principal, autre texte familles, étape Passouk, logo, photo et Waze du lieu, lieu de la soirée dans le programme (repris de « Les lieux »), version hébraïque, polices titres et prénoms, tailles, navigation, ambiance/mise en page, angles, boissons/restrictions/option message du RSVP, colonnes du RSVP, aperçu RSVP du bas |
| La Tulipe, Le Sceau de Cire, L'Orchidée | phrase d'accueil, prénom en hébreu, photo et Waze du lieu, version hébraïque, police des titres, tailles, navigation, ambiance/mise en page, angles, colonnes du RSVP, aperçu RSVP du bas |
| Invitation animée (Bat Mitsva, Eucalyptus, Pivoines — même template) | phrase d'accueil, description du lieu, heure/lieu/description de la soirée dans le programme (repris de « La date » et « Les lieux »), police des titres, ouverture du site (réglée à l'étape Invitation), titre RSVP, ambiance/mise en page, angles, colonnes du RSVP, aperçu RSVP du bas |
| Faire-part Aquarelle | phrase d'accueil, logo (Aquarelle a son logo en lettres hébraïques), description du lieu, heure/lieu/description de la soirée dans le programme, polices titres et prénoms, tailles, navigation, ouverture du site, titre RSVP, ambiance/mise en page, angles, colonnes du RSVP, aperçu RSVP du bas |
| Un Fil de Nacre (sites existants) | phrase d'accueil, version hébraïque, polices titres et prénoms, tailles, navigation, ambiance/mise en page, angles, colonnes du RSVP, aperçu RSVP du bas |

Constats :
- **Photos** : les 11 thèmes Bat Mitsva affichent la galerie → l'étape Photos
  reste. Elle disparaît d'elle-même pour un thème marqué `gallery`.
- **Hébergements et FAQ** : affichés par les 11 thèmes.
- **Formulaire de réponse** : intégré au site dans les 11 thèmes → plus
  d'« Aperçu RSVP » sous le téléphone, ni de lien « RSVP général » séparé.
- **La Libellule** affiche désormais les 5 phrases et les familles
  (l'invitation sous les parents, la phrase « avant la date » sous « Bat
  Mitsva », la réception sous le lieu, la pensée et la tenue sous le programme).

## Tableau — thèmes Mariage (vérifié le 21/12/2026)

| Thème | Champs retirés |
|---|---|
| Éditorial Rayures | prénoms en hébreu, ambiance/mise en page, police des prénoms, taille du titre |
| Vintage Bleu | prénoms en hébreu, ambiance/mise en page, police du texte, taille du titre |
| Classique | prénoms en hébreu, ambiance/mise en page, police des prénoms, taille des prénoms |
| Voile Ivoire | prénoms en hébreu, ambiance/mise en page |
| Bleu poudré, Les Jardins de Minuit | autre texte familles, FAQ, photo du lieu, **étape Photos**, titre RSVP, tailles, navigation, ambiance/mise en page, angles, colonnes du RSVP, aperçu RSVP du bas |
| Le Médaillon | autre texte familles, FAQ, **étape Photos**, titre RSVP, tailles, navigation, ambiance/mise en page, angles, colonnes du RSVP, aperçu RSVP du bas |
| Olive et Cire | autre texte familles, FAQ, Waze du lieu (un seul bouton itinéraire), titre RSVP, tailles, navigation, ambiance/mise en page, angles, colonnes du RSVP, aperçu RSVP du bas |
| Les portes de Jérusalem, Le Grand Escalier | autre texte familles, lieu de la houppa dans le programme (repris de « Les lieux »), tailles, navigation, ambiance/mise en page, angles, colonnes du RSVP, aperçu RSVP du bas |
| Les Portes du Château (vérifié le 28/12/2026) | autre texte familles, **étape Photos**, photo du lieu, lieu de la houppa dans le programme (repris de « Les lieux »), tailles, navigation, ambiance/mise en page, angles, colonnes du RSVP, aperçu RSVP du bas |
| Lettre grenat | mêmes champs que Le Grand Escalier, plus l'étape Photos et la photo du lieu (test des repères du 28/12/2026) |
| Le Jardin des Lys (vérifié le 28/12/2026) | autre texte familles, photo du lieu, **étape Photos**, tailles, navigation, ambiance/mise en page, angles, colonnes du RSVP, aperçu RSVP du bas |

Constats et ajouts aux templates :
- **Hébergements** : les 4 faire-part Oheve (Bleu, Médaillon, Minuit, Olive)
  n'en avaient pas → rubrique « Où dormir » ajoutée dans le style de chacun
  (hôtels Chabbat à part, boutons Réserver / Maps / Waze / Appeler, lien
  « Hébergement » dans le menu, français/hébreu/anglais). Jérusalem et Escalier
  les affichaient déjà.
- **5 phrases** : Bleu, Médaillon, Minuit, Olive cachaient les phrases restées
  au texte proposé (seule une phrase réécrite apparaissait) → elles sont
  maintenant toujours affichées (`fairePartData().phrases`, via `themePhrase`).
  Quand la phrase de réception est là, « Houppa à 19 h 30, suivie de la
  réception » devient « Houppa à 19 h 30 » pour ne pas le dire deux fois.
  Jérusalem : pensée et tenue toujours affichées ; invitation et réception
  gardent le texte du faire-part d'origine, désormais proposé tel quel dans le
  builder (`PHRASES`).
- **Version hébraïque des phrases** : gardée sur les faire-part mariage, elle
  s'affiche quand le site est en hébreu.
- **Olive et Cire** : le programme affiche maintenant le lieu et la
  description de chaque événement (ils étaient saisis mais jamais montrés).
- **Formulaire de réponse** : intégré aux 6 faire-part → pas d'aperçu RSVP en
  double sous le téléphone. Les 4 thèmes personnalisables renvoient vers la
  page /rsvp : leur aperçu reste.
- Site en hébreu sur un thème personnalisable : c'est un autre template
  (HebrewElegantTemplate) qui s'affiche, non audité ici.
- Jardin bleu : retiré du choix, même template que l'Invitation animée (entrée
  partagée).

## Tableau — thèmes Bar Mitsva (vérifié le 21/12/2026)

| Thème | Champs retirés |
|---|---|
| La Harpe de David, Le 770, La Flamme | version hébraïque des phrases (navigation, ambiance/mise en page et angles l'étaient déjà), colonnes Jour/Heure/Lieu/Description/Icône du RSVP, aperçu RSVP du bas |
| Invitation animée Tefillin | même template que l'Invitation animée : mêmes champs retirés (voir plus haut) |

Constats : les trois faire-part affichent tout le reste (accueil, texte principal, familles, passouk, logo, prénom en hébreu, photo et description du lieu, programme complet, galerie, hébergements, FAQ, contacts WhatsApp, rubrique tsédaka du 770, question de La Flamme, boissons et restrictions). Polices et tailles : toutes utilisées.

## Tableau — Coupe de cheveux et Brit Mila (vérifié le 21/12/2026)

| Thème | Champs retirés |
|---|---|
| Le Soleil, Le Billet de Match, Le Taxi Jaune | version hébraïque des phrases (navigation, ambiance/mise en page et angles l'étaient déjà), colonnes Jour/Heure/Lieu/Description/Icône du RSVP, aperçu RSVP du bas |
| Invitation animée, Arche eucalyptus (Coupe de cheveux et Brit Mila) | même template que l'Invitation animée : mêmes champs retirés, vérifiés aussi avec les programmes de ces deux événements |
| Le Polo (Coupe de cheveux, vérifié le 29/12/2026) | version hébraïque des phrases, navigation, ambiance/mise en page, angles, colonnes du RSVP, aperçu RSVP du bas (tout le reste s'affiche) |
| Petit roi de la savane (Brit Mila, vérifié le 28/12/2026) | version hébraïque des phrases, navigation, ambiance/mise en page, angles, colonnes du RSVP, aperçu RSVP du bas |
| Le petit cirque (Brit Mila, vérifié le 28/12/2026) | mêmes cartes que Petit roi de la savane (`BritMilaCards`) : mêmes champs retirés |
| Dolce vita (Brit Mila, vérifié le 28/12/2026) | mêmes cartes que Petit roi de la savane (`BritMilaCards`) : mêmes champs retirés |
| Petit matelot (Brit Mila, vérifié le 28/12/2026) | mêmes cartes que Petit roi de la savane (`BritMilaCards`) : mêmes champs retirés |
| Au clair de la lune (Brit Mila, vérifié le 28/12/2026) | version hébraïque des phrases, navigation, ambiance/mise en page, angles, colonnes du RSVP, aperçu RSVP du bas |
| Noisette (Brit Mila, vérifié le 29/12/2026) | mêmes cartes que Petit roi de la savane (`BritMilaCards`) : mêmes champs retirés |
| Sauge (Brit Mila, vérifié le 29/12/2026) | Noisette en vert sauge, même modèle : mêmes champs retirés |

Constats : les trois faire-part affichent tout le reste, polices et tailles comprises. Le Billet de Match ne coche ni « oui » ni « non » d'avance : boissons et restrictions n'apparaissent qu'après « Avec joie ! » (elles sont donc bien utilisées). La Brit Mila a ses faire-part dédiés, « Petit roi de la savane » et « Dolce vita » : la phrase d'invitation du modèle s'accorde quand les parents ne sont pas saisis (« La famille Cohen a la joie… »).

## Thèmes restant à passer

Tous les thèmes proposés aujourd'hui ont été passés. Tout nouveau thème : test des repères, puis entrée dans `HIDDEN`.
