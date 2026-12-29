import type { Etat } from '../jeu/types';
import { vibre } from '../moteur/appareil';
import { bruitCoup, bruits } from '../moteur/bruitages';
import type { Scene } from '../scene/scene';

/** Les sons, vibrations et confettis d'un passage d'un état du jeu au suivant. */
export function sonne(scene: Scene, avant: Etat | null, e: Etat): void {
  const p = e.phase;
  if (e.vol && e.vol !== avant?.vol && p.t === 'jeu') {
    const { de, coup, sens } = e.vol;
    const droite = -Math.sin(scene.place(de).angle) * sens > 0;
    return bruitCoup(coup, droite, de);
  }
  if (p.t === 'caribou') {
    if (avant?.phase.t === 'jeu') bruitCoup('caribou', true, e.courant);
    scene.surContact = () => {
      bruits.claque();
      vibre(35);
    };
  } else if (p.t === 'cible') {
    bruits.monte();
    scene.surScelle = () => {
      bruits.esprit();
      vibre([60, 500, 40, 30, 200]);
    };
  } else if (p.t === 'remise') {
    bruits.offre();
    scene.surRemise = (c) => {
      if (c.type === 'soulage') bruits.soulage();
      else bruits.cadeau();
      if (c.moi) vibre(c.type === 'soulage' ? [20, 40, 20] : [90, 40, 140]);
    };
  } else if (p.t === 'perdu') {
    bruits.chute();
    scene.surImpact = () => {
      bruits.ecrasement();
      vibre([60, 40, 60]);
    };
  } else if (p.t === 'victoire' || p.t === 'fin') {
    bruits.victoire();
    scene.particules.confettis(innerWidth, innerHeight, p.t === 'fin' ? 160 : 90);
    vibre([30, 20, 30, 20, 60]);
  }
}
