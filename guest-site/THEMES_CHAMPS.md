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

## Thèmes restant à passer

Mariage (session dédiée) : Rayures, Vintage Bleu, Voile Ivoire, Classique,
faire-part Bleu/Médaillon/Minuit/Olive, Jérusalem, Escalier, Jardin.
Bar Mitsva : La Harpe, Le 770, La Flamme, Tefillin. Coupe de cheveux : Le
Soleil, Le Billet de Match, Le Taxi Jaune. Brit Mila.
