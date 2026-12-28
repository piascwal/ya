import { coteAttendu, faute, peutCaribou, voisin } from './regles';
import type { Action, Coup, Etat } from './types';

const COUPS: Coup[] = ['ya', 'ya', 'ya', 'doume', 'ouzbeb', 'feu', 'caribou'];

/** Un joueur automatique qui ne se trompe pas : il anime l'écran titre et les démonstrations. */
export function actionRobot(e: Etat, prefere: Coup | null = null, hasard = Math.random): Action | null {
  const p = e.phase;
  if (p.t === 'caribou') return { t: 'main', cote: p.okG ? 'D' : 'G' };
  if (p.t === 'cible') return { t: 'cible', qui: voisin(e, p.lanceur, 2, 1) };
  if (p.t !== 'jeu') return { t: 'suite' };
  if (e.premier) return { t: 'coup', coup: 'ya', cote: hasard() < 0.5 ? 'G' : 'D' };
  const bons = COUPS.filter(
    (c) => faute(e, c, coteAttendu(e, c)) === null && (c !== 'caribou' || peutCaribou(e)),
  );
  const coup =
    prefere && bons.includes(prefere) ? prefere : prefere ? 'ya' : bons[Math.floor(hasard() * bons.length)]!;
  return { t: 'coup', coup, cote: coteAttendu(e, coup) };
}
