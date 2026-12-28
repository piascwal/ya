import { DUREE_VOL_MS, preambuleMs, REGLES_DEFAUT, TEMPS_DEFAUT_MS } from '../jeu/reglages';
import { applique, nouvellePartie } from '../jeu/regles';
import { actionRobot } from '../jeu/robot';
import type { Coup, Etat } from '../jeu/types';
import { presente, recoitBalle } from '../scene/mise-en-scene';
import type { Scene } from '../scene/scene';

const LOOKS = [0, 13, 26, 51, 40, 77];
const PENSE_MS = 330;
/** Quand on apprend un coup, on laisse le temps de regarder le geste. */
const PENSE_LECON_MS = 850;

/** Une partie qui se joue toute seule : elle anime le titre, et montre les coups. */
export class Demo {
  private etat: Etat;
  private minuteur: ReturnType<typeof setTimeout> | undefined;
  private fini = false;

  constructor(
    private readonly scene: Scene,
    private prefere: Coup | null = null,
  ) {
    const joueurs = LOOKS.map((look) => ({ nom: '', look }));
    this.etat = applique(nouvellePartie(joueurs, REGLES_DEFAUT, TEMPS_DEFAUT_MS), { t: 'suite' }, 1);
    scene.avecNoms = false;
    scene.balle.visible = true;
    scene.surArrivee = (v) => recoitBalle(scene, v);
    presente(scene, null, this.etat, 0);
    this.attend(500);
  }

  montre(coup: Coup): void {
    this.prefere = coup;
  }

  private attend(ms: number): void {
    this.minuteur = setTimeout(() => this.joue(), ms);
  }

  private joue(): void {
    if (this.fini) return;
    const avant = this.etat;
    // en démonstration, un coup sur deux est un Ya : on voit le geste, puis le jeu reprendre
    const veut = this.prefere && avant.dernier === this.prefere ? 'ya' : this.prefere;
    const action = actionRobot(avant, veut);
    if (action) this.etat = applique(avant, action, Infinity);
    presente(this.scene, avant, this.etat, 0);
    this.scene.cibles = [];
    const p = this.etat.phase.t;
    // le gros plan du Caribou se garde pour sa leçon et pour les vraies parties
    if (!this.prefere) this.scene.sceau = null;
    else if (p === 'cible') return this.attend(preambuleMs(this.etat) + PENSE_MS);
    this.attend(
      p === 'jeu' && this.etat.vol
        ? DUREE_VOL_MS[this.etat.vol.coup] + (this.prefere ? PENSE_LECON_MS : PENSE_MS)
        : 620,
    );
  }

  arrete(): void {
    this.fini = true;
    clearTimeout(this.minuteur);
    this.scene.avecNoms = true;
  }
}
