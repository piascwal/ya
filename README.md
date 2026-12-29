# YA

Le jeu de réflexes et de gestes, à jouer autour d'une table : **chacun son téléphone en Wi-Fi**
(ou par Internet avec un code), ou **un seul téléphone**, pour une personne
contre des bots ou pour plusieurs qui se le passent.

Jouer : <https://piascwal.github.io/ya/>

## Le principe

La balle tourne. Celui qui l'a joue un coup avant la fin du temps, et mime le geste :

| Coup             | Où va la balle                                                                                       |
| ---------------- | ---------------------------------------------------------------------------------------------------- |
| **Ya**           | au voisin, dans le sens du jeu                                                                       |
| **Doumé**        | d'où elle vient : le sens s'inverse ; ni Doumé ni Ouzbeb juste après                                 |
| **Boule de feu** | tout le tour, jusqu'au joueur d'avant ; le sens ne change pas                                        |
| **Ouzbeb**       | par-dessus le voisin                                                                                 |
| **Caribou**      | à qui l'on veut, une fois que les deux voisins ont collé leur main sur sa tête ; ensuite, que des Ya |

Une faute ou un retard élimine de la manche. Le dernier debout marque un point et donne un malus
à tous les autres (flou, secousses, touches mélangées), ou à un seul joueur de son choix selon le réglage, et en perd
un lui-même. Le tour dure
2 secondes par défaut, réglable. Six manches gagnées font la partie. **NON** : la table élimine un tricheur.

**Sur son propre appareil, on peut jouer à tout moment, et jouer hors de son tour fait perdre.** L'hôte juge
sur ce que le joueur voyait en touchant (`src/jeu/arbitrage.ts`), pas sur l'ordre d'arrivée des messages. Au Caribou,
chacun a le bouton « Pose ta main » : à lui de savoir s'il est voisin du lanceur.

**Des bots** complètent la table, en Wi-Fi comme sur un seul téléphone (deux joueurs minimum, bots compris). Ils jouent
sur l'appareil qui mène la partie (`src/jeu/robots.ts`), hésitent et se trompent. S'il n'y a qu'un humain sur le
téléphone, il garde sa place et la règle du « à tout moment » s'applique.

## Direction artistique

- **Le côté du bouton est le côté où part la balle.** Le joueur actif est toujours en bas, vu de dos :
  sa gauche est la gauche de l'écran. Les touches ont la forme d'une flèche, la piste défile dans le sens du jeu.
- **Le Ya part de la main opposée** : la main gauche balaie de gauche à droite pour envoyer à droite, et inversement.
  Chaque geste a un élan, un coup et une tenue (`GESTES` dans `src/scene/poses.ts`), sur un corps articulé.
- **Le Doumé bloque** : l'avant-bras se dresse, le biceps gonfle, la balle s'y écrase, s'arrête, puis repart.
- **Le Caribou est le clou du jeu** : le lanceur n'a pas de bois, ce sont les mains de ses deux voisins, qui
  viennent se coller sur sa tête (`src/scene/bois.ts`). Rien de magique dans ce geste, il est physique. Quand les deux
  y sont, l'esprit du caribou jaillit et brame (`sceau.ts`, `esprit.ts`), puis le lanceur choisit, en temps limité.
- **Un malus est une étoile** qui tourne autour de la tête, à la table comme à la remise (`src/scene/remise.ts`) : le
  gagnant de la manche offre un paquet cadeau à chaque victime, puis perd lui-même une étoile. Le ton est ironique, et
  chaque appareil dit à son joueur ce qui lui arrive.
- **Une couleur par coup, plein écran** : Ya jaune, Doumé bleu, Ouzbeb vert, Boule de feu orange, Caribou rose.
  La couleur de l'écran rappelle donc le dernier coup, et ce qu'il interdit. Encre `#17131f` pour tout le reste.
- **Le temps est une marée sombre** qui monte derrière la table, avec un battement qui s'accélère.
- **Les personnages montrent les gestes** : les mêmes poses animent la table et dessinent les touches.
- Une seule police, Anybody, de très étroite à très large. Aucune image, aucun emoji, aucun fichier son :
  tout est dessiné et synthétisé par le code.

Ton : vif, frontal, moqueur.

## Architecture

- `src/jeu/` : règles pures et testées (`regles.ts`), chronomètre (`meneur.ts`), arbitrage, robots, réglages, droits. Aucun DOM.
- `src/scene/` : le canvas. `scene.ts` dessine, `mise-en-scene.ts` traduit un changement d'état en animations.
- `src/ui/` : les écrans et les touches.
- `src/reseau/` : l'hôte, l'invité et la recherche de tables, sur [lan-kit](https://github.com/piascwal/lan-kit).
  L'hôte mène la partie et vérifie tout ; les invités n'envoient que leurs gestes.
- `src/moteur/` : son, vibreur, écran allumé, version, stockage.

## Développer

```bash
npm install
npm run dev
npm run check   # types, lint, format, tests
npm run build   # construit la page et la recopie dans index.html
```

`index.html` et `version.json`, à la racine, sont **produits par `npm run build`** et servis tels quels par
GitHub Pages : ne pas les modifier à la main. La page de travail est `src/index.html`.

Plusieurs onglets sur une même machine, avec un courtier MQTT local : `/?reseau=test&courtier=ws://localhost:1884`
(en développement seulement).

Police : [Anybody](https://github.com/Etcetera-Type-Co/Anybody), licence SIL OFL 1.1.
