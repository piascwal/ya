import type { Coup } from '../jeu/types';
import { son } from './son';

const HAUTEURS_VOIX = [150, 190, 230, 170, 260, 210, 290, 180];

/** La balle percute l'avant-bras un peu après le geste. */
const CONTACT_DOUME_S = 0.24;
/** L'esprit du caribou brame un peu après avoir jailli. */
const BRAME_S = 0.63;

/** Le son part du côté où part la balle. */
export function bruitCoup(coup: Coup, versDroite: boolean, joueur: number): void {
  const pan = versDroite ? 0.7 : -0.7;
  switch (coup) {
    case 'ya':
      son.crie(HAUTEURS_VOIX[joueur % HAUTEURS_VOIX.length]!, pan);
      son.souffle(900, 3800, 0.2, 0.22, pan);
      break;
    case 'doume':
      son.souffle(500, 1500, 0.2, 0.25, pan);
      son.note({ de: 170, a: 42, duree: 0.34, type: 'sine', force: 1, retard: CONTACT_DOUME_S });
      son.souffle(2600, 300, 0.12, 0.6, pan, CONTACT_DOUME_S);
      break;
    case 'ouzbeb':
      son.note({ de: 220, a: 900, duree: 0.24, type: 'sine', force: 0.5 });
      son.note({ de: 900, a: 330, duree: 0.24, type: 'sine', force: 0.4, retard: 0.22 });
      break;
    case 'feu':
      son.souffle(260, 2400, 0.62, 0.95, -pan);
      son.note({ de: 70, a: 210, duree: 0.6, type: 'sawtooth', force: 0.28, pan });
      break;
    case 'caribou':
      son.note({ de: 196, a: 185, duree: 0.5, type: 'sawtooth', force: 0.32 });
      son.note({ de: 294, a: 277, duree: 0.5, type: 'sawtooth', force: 0.22 });
      break;
  }
}

export const bruits = {
  touche: () => son.note({ de: 520, a: 760, duree: 0.06, force: 0.22 }),
  arrivee: () => son.note({ de: 240, a: 90, duree: 0.1, type: 'sine', force: 0.5 }),
  battement: (urgence: number) =>
    son.note({ de: 70 + urgence * 50, a: 40, duree: 0.13, type: 'sine', force: 0.45 + urgence * 0.4 }),
  main: () => son.note({ de: 440, a: 880, duree: 0.13, type: 'square', force: 0.16 }),
  /** une main se colle sur la tête du lanceur d'un Caribou */
  claque: () => {
    son.souffle(2200, 500, 0.09, 0.75);
    son.note({ de: 210, a: 80, duree: 0.14, type: 'sine', force: 0.7 });
  },
  /** l'esprit jaillit, puis brame */
  esprit: () => {
    son.note({ de: 95, a: 36, duree: 0.7, type: 'sine', force: 1 });
    son.souffle(300, 3200, 0.55, 0.6);
    [392, 523, 659, 784].forEach((f, i) => son.note({ de: f, duree: 0.3, force: 0.22, retard: i * 0.07 }));
    for (const [de, a, force] of [
      [104, 82, 0.4],
      [157, 122, 0.3],
      [211, 166, 0.16],
    ] as const)
      son.note({ de, a, duree: 0.8, type: 'sawtooth', force, retard: BRAME_S });
    son.souffle(420, 260, 0.75, 0.45, 0, BRAME_S);
  },
  decompte: (dernier: boolean) =>
    son.note({ de: dernier ? 880 : 440, duree: dernier ? 0.4 : 0.14, type: 'square', force: 0.18 }),
  /** la tension monte jusqu'à l'esprit du Caribou */
  monte: () => {
    son.note({ de: 82, a: 330, duree: 0.95, type: 'sawtooth', force: 0.2, retard: 0.4 });
  },
  chute: () => son.note({ de: 900, a: 130, duree: 0.42, type: 'sine', force: 0.4 }),
  ecrasement: () => {
    son.note({ de: 130, a: 34, duree: 0.5, type: 'sine', force: 1 });
    son.souffle(1400, 160, 0.3, 0.8);
    [330, 311, 294, 220].forEach((f, i) =>
      son.note({ de: f, a: f * 0.94, duree: 0.26, type: 'sawtooth', force: 0.15, retard: 0.25 + i * 0.2 }),
    );
  },
  /** les cadeaux partent */
  offre: () => {
    son.souffle(400, 2600, 0.5, 0.3);
    [523, 659, 784].forEach((f, i) => son.note({ de: f, duree: 0.14, force: 0.18, retard: 0.1 + i * 0.09 }));
  },
  /** un cadeau s'écrase sur une tête, et le trombone se moque */
  cadeau: () => {
    son.souffle(1800, 300, 0.12, 0.6);
    son.note({ de: 180, a: 50, duree: 0.25, type: 'sine', force: 0.8 });
    son.note({ de: 311, a: 208, duree: 0.45, type: 'sawtooth', force: 0.13, retard: 0.16 });
  },
  /** une étoile de moins : ça s'envole */
  soulage: () => {
    son.note({ de: 420, a: 1500, duree: 0.5, type: 'sine', force: 0.35 });
    [1047, 1319, 1568].forEach((f, i) =>
      son.note({ de: f, duree: 0.2, type: 'sine', force: 0.2, retard: 0.3 + i * 0.08 }),
    );
  },
  victoire: () =>
    [392, 523, 659, 784, 659, 784, 1047].forEach((f, i) =>
      son.note({ de: f, duree: i === 6 ? 0.6 : 0.16, type: 'square', force: 0.16, retard: i * 0.1 }),
    ),
};
