import type { Cote, Coup } from './types';

export interface Commande {
  coup: Coup;
  cote: Cote | null;
  /** codes physiques des touches, et ce qui est écrit dessus sur un clavier français */
  codes: string[];
  touches: string[];
}

/** Le clavier : la main droite passe la balle, la main gauche contre et brûle. */
export const COMMANDES: Commande[] = [
  { coup: 'ya', cote: 'G', codes: ['ArrowLeft'], touches: ['←'] },
  { coup: 'ya', cote: 'D', codes: ['ArrowRight'], touches: ['→'] },
  { coup: 'doume', cote: 'G', codes: ['KeyA'], touches: ['Q'] },
  { coup: 'doume', cote: 'D', codes: ['KeyD'], touches: ['D'] },
  { coup: 'feu', cote: 'G', codes: ['KeyQ'], touches: ['A'] },
  { coup: 'feu', cote: 'D', codes: ['KeyE'], touches: ['E'] },
  { coup: 'ouzbeb', cote: null, codes: ['ArrowUp'], touches: ['↑'] },
  { coup: 'caribou', cote: null, codes: ['ArrowDown'], touches: ['↓'] },
];

export const commandeDe = (code: string): Commande | undefined =>
  COMMANDES.find((c) => c.codes.includes(code));
