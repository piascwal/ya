# YA — notes pour Claude

Lire le README avant toute modification, surtout « Direction artistique ».

- Avant de livrer : augmenter `version` dans `package.json`, puis `npm run check && npm run build`. Committer aussi
  `index.html` et `version.json` : c'est la page servie par GitHub Pages, et la CI vérifie qu'elle est à jour.
- Ne jamais modifier `index.html` à la racine à la main.
- Le côté d'une touche est toujours le côté où part la balle : ne pas casser cette règle.
- Le Ya se fait avec la main opposée au côté visé (main gauche pour envoyer à droite).
- Les bois du Caribou sont les mains des deux voisins, collées sur la tête du lanceur : pas de lien magique.
- Hors de son tour, un joueur sur son propre appareil doit pouvoir jouer (et perdre) : ne pas griser ses touches.
- Aucun emoji ni image : les icônes sont dans `src/ui/icones.ts`, les gestes dans `src/scene/poses.ts`.
- Si les messages réseau changent, augmenter `APP.version` dans `src/reseau/config.ts`.
- Aucun fichier au-delà de 300 lignes de code. Tout en français.
