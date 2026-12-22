---
name: maquette-identique
description: Reproduire dans Oheve Guest Site le design d'une référence fournie (capture d'écran, image, lien, vidéo, PDF ou maquette) avec une fidélité visuelle maximale, puis le remplir avec les vraies informations de l'événement. Pour un mariage, une Bar Mitsva, une Bat Mitsva, une Brit Mila ou une Halaké (coupe de cheveux). À utiliser quand l'utilisateur demande de copier, refaire, cloner ou adapter un design de site ou de faire-part.
---

# Reproduire une référence dans Oheve Guest Site

Les règles complètes sont dans `guest-site/CLAUDE.md`, section « Reproduire une référence de site ou de faire-part dans Oheve Guest Site ». Lis cette section en entier avant de commencer : elle est la seule source des règles et prime sur ce résumé.

## Déroulé

1. **Observer la référence** : ouvre chaque image, lien ou fichier fourni. Relève la structure, les proportions, les couleurs, les polices, les images, les animations et les états interactifs, sur mobile et ordinateur.
2. **Identifier l'événement** : utilise `site.eventType` et le tableau des 5 événements de `CLAUDE.md` pour les noms, les libellés et les rubriques.
3. **Partir de `origin/main` à jour**, sans toucher au travail en cours d'une autre session.
4. **Reproduire le modèle** : même composition et même style que la référence, reliés aux vraies données du site. Suis « Brancher un nouveau faire-part » pour tous les fichiers à modifier, y compris le serveur.
5. **Adapter le contenu, pas le style** : retire ce qui ne concerne pas l'événement.
6. **Vérifier comme un invité** : suis « Vérification obligatoire », compare à la référence, corrige les écarts et prends une capture d'écran.

## À ne jamais oublier

- Aucun champ, libellé, icône ou bloc vide visible : si l'information manque, masque le bloc entier.
- Aucune information inventée et aucune donnée personnelle de tiers.
- Tout ce que le client peut remplir dans le builder doit apparaître sur le site.
- Ne dis pas que la copie est identique s'il reste des écarts : liste-les.
- Pas de mise en ligne sans demande explicite.
