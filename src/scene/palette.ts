import type { Coup } from '../jeu/types';

/** Une couleur par coup : tout l'écran prend celle du dernier coup joué, et dit donc ce qui est permis. */
export const COULEURS: Record<Coup, string> = {
  ya: '#ffc917',
  doume: '#3d74ff',
  ouzbeb: '#1ecb84',
  feu: '#ff5b26',
  caribou: '#ff8ac6',
};
export const ENCRE = '#17131f';
export const PAPIER = '#ffffff';
export const BRUME = '#8d8898';

export const PEAUX = [
  '#ff7a59',
  '#54c7ff',
  '#ffe066',
  '#b98cff',
  '#7be08f',
  '#ff9ed2',
  '#f4f1ff',
  '#ffae3b',
  '#4fe0cf',
  '#ff5f7e',
  '#c9f05a',
  '#8fa6ff',
];
