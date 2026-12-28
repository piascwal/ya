import type { Action, Etat } from './types';

/** Ce joueur a-t-il le droit de faire cette action ? En réseau, l'hôte vérifie tout ce qu'il reçoit. */
export function permis(e: Etat, a: Action, qui: number, hote: boolean): boolean {
  const p = e.phase;
  switch (a.t) {
    case 'coup':
      return p.t === 'jeu' && qui === e.courant;
    case 'main':
      return p.t === 'caribou' && qui === (a.cote === 'G' ? p.gauche : p.droite);
    case 'cible':
      return p.t === 'cible' && qui === p.lanceur;
    case 'malus':
      return p.t === 'malus' && qui === p.vainqueur;
    case 'non':
    case 'conteste':
    case 'suite':
      return hote;
    case 'temps':
    case 'horsTour':
      return false;
  }
}
