import { permis } from './droits';
import { actifs, enManche } from './regles';
import type { Action, Etat } from './types';

/**
 * Ce que vaut le geste d'un joueur qui a son propre appareil : tout le monde peut jouer à tout moment,
 * et jouer quand ce n'est pas son tour fait perdre.
 *
 * `vu` : l'état que le joueur avait sous les yeux en touchant ; `e` : l'état actuel, parfois en avance d'un
 * trajet réseau. On juge sur ce qu'il voyait. Renvoie l'action à appliquer, ou null s'il n'y a rien à faire.
 */
export function tranche(vu: Etat, e: Etat, a: Action, qui: number, hote: boolean): Action | null {
  if (a.t !== 'coup' && a.t !== 'main') return vu.tour === e.tour && permis(e, a, qui, hote) ? a : null;
  // son geste était bon : il compte si le tour n'a pas changé entre-temps, sinon il arrive trop tard
  if (permis(vu, a, qui, hote)) return memeTour(vu, e) && permis(e, a, qui, hote) ? a : null;
  const enJeu = [vu, e].every((x) => enManche(x) && actifs(x).includes(qui));
  if (!enJeu || vu.manche !== e.manche) return null;
  if (a.t === 'main') return vu.phase.t === 'caribou' ? { t: 'horsTour', qui, joue: null } : null;
  return { t: 'horsTour', qui, joue: { coup: a.coup, cote: a.cote } };
}

const memeTour = (vu: Etat, e: Etat): boolean =>
  vu.phase.t === e.phase.t && vu.courant === e.courant && vu.vol === e.vol && vu.manche === e.manche;
