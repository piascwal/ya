import { REGLES_DEFAUT, TEMPS_DEFAUT_MS } from '../jeu/reglages';
import { nouvellePartie } from '../jeu/regles';
import { bruits } from '../moteur/bruitages';
import { JOIE, REPOS } from '../scene/poses';
import type { Scene } from '../scene/scene';

/** Montre les joueurs assis autour de la table, avant la partie. `centre` : le siège en bas. */
export function montreTable(
  scene: Scene,
  joueurs: { nom: string; look: number; robot?: boolean }[],
  centre = 0,
): void {
  const avant = scene.joueurs.length;
  scene.peuple(nouvellePartie(joueurs, REGLES_DEFAUT, TEMPS_DEFAUT_MS).joueurs);
  scene.acteurs.forEach((a, i) => {
    a.prend(REPOS);
    a.humeur = 'calme';
    if (i >= avant) a.impulsion('ecrase', -10);
  });
  scene.sens = 1;
  scene.balle.porteur = centre;
  scene.regarde(centre, 350);
}

/** Toucher un personnage puis un autre échange leurs places : la table de l'écran suit la vraie. */
export function permutable(scene: Scene, zone: HTMLElement, echange: (a: number, b: number) => void): void {
  let choisi: number | null = null;
  zone.addEventListener('pointerdown', (e) => {
    const qui = scene.sous(
      e.clientX,
      e.clientY,
      scene.joueurs.map((_, i) => i),
    );
    if (choisi !== null) scene.acteurs[choisi]?.prend(REPOS);
    if (qui === null || qui === choisi) {
      choisi = null;
      scene.cibles = [];
      return;
    }
    bruits.touche();
    if (choisi === null) {
      choisi = qui;
      scene.acteurs[qui]?.prend(JOIE);
      scene.cibles = scene.joueurs.flatMap((_, i) => (i === qui ? [] : [i]));
      return;
    }
    const autre = choisi;
    choisi = null;
    scene.cibles = [];
    echange(autre, qui);
  });
}
