import type { Coup, Etat, Regles } from './types';

export const JOUEURS_MIN = 2;
export const JOUEURS_MAX = 20;
export const JOUEURS_CARIBOU = 3;
export const VICTOIRES_POUR_GAGNER = 6;
export const NOM_MAX = 14;

const TEMPS_MAX_S = 15;
export const TEMPS_DEFAUT_MS = 2000;
export const PALIERS_TEMPS_MS = [
  250,
  500,
  750,
  ...Array.from({ length: TEMPS_MAX_S }, (_, i) => (i + 1) * 1000),
];

export const REGLES_DEFAUT: Regles = {
  doumeSurDoume: true,
  ouzbebSurDoume: true,
  bonCote: true,
  yaApresCaribou: true,
  malus: true,
  malusTous: true,
};

export const LIBELLES_REGLES: Record<keyof Regles, string> = {
  bonCote: 'Bon côté obligatoire',
  doumeSurDoume: 'Jamais Doumé sur Doumé',
  ouzbebSurDoume: 'Jamais Ouzbeb sur Doumé',
  yaApresCaribou: 'Après Caribou, que Ya',
  malus: 'Le gagnant donne un malus',
  malusTous: 'Malus à tous les autres',
};

export const NOMS_COUPS: Record<Coup, string> = {
  ya: 'Ya',
  doume: 'Doumé',
  feu: 'Boule de feu',
  ouzbeb: 'Ouzbeb',
  caribou: 'Caribou',
};

/** Trajet de la balle : le joueur suivant ne peut jouer qu'à son arrivée. */
export const DUREE_VOL_MS: Record<Coup, number> = {
  ya: 280,
  // la balle tombe sur l'avant-bras, s'y arrête, puis repart
  doume: 660,
  ouzbeb: 460,
  feu: 640,
  caribou: 420,
};

export const DUREE_DECOMPTE_MS = 2600;
export const DUREE_APPEL_CARIBOU_MS = 600;
/** La seconde main se pose, l'esprit du caribou jaillit : tout cela avant que le lanceur ne choisisse. */
export const DUREE_SCELLE_MS = 3500;

/** Remise des malus : les cadeaux tombent l'un après l'autre, puis le gagnant perd un des siens. */
const PREMIER_CADEAU_MS = 1400;
const ECART_CADEAUX_MS = 300;
const CADEAUX_MAX_MS = 1200;
export const FRAPPE_CADEAU_MS = 200;
const AVANT_SOULAGE_MS = 1700;
const FIN_REMISE_MS = 2400;
export const chuteCadeau = (rang: number, nombre: number): number =>
  PREMIER_CADEAU_MS + rang * Math.min(ECART_CADEAUX_MS, CADEAUX_MAX_MS / nombre);
export const instantSoulage = (nombre: number): number =>
  chuteCadeau(nombre - 1, nombre) + FRAPPE_CADEAU_MS + AVANT_SOULAGE_MS;
export const dureeRemiseMs = (nombre: number, soulage: boolean): number =>
  (soulage ? instantSoulage(nombre) : chuteCadeau(nombre - 1, nombre)) + FIN_REMISE_MS;

/** Temps d'animation avant que le chronomètre du tour ne parte. */
export function preambuleMs(e: Etat): number {
  switch (e.phase.t) {
    case 'jeu':
      return e.vol ? DUREE_VOL_MS[e.vol.coup] : 0;
    case 'caribou':
      return e.phase.okG || e.phase.okD ? 0 : DUREE_APPEL_CARIBOU_MS;
    case 'cible':
      return DUREE_SCELLE_MS;
    default:
      return 0;
  }
}

/** Paliers de malus : 2 et plus, flou ; 3 et plus, secousses ; 5 et plus, boutons mélangés. */
export const MALUS_SECOUSSES = 3;
export const MALUS_MELANGE = 5;
const FLOUS_PX = [0, 0, 1.5, 2.5, 3, 2];
export const flouMalus = (palier: number): number => FLOUS_PX[Math.min(palier, FLOUS_PX.length - 1)] ?? 0;

const NOMS_MALUS = ['', 'Groggy', 'Chancelant', 'Titubant', 'Vaseux', 'Zigzagant'];
export function nomMalus(palier: number): string {
  const max = NOMS_MALUS.length - 1;
  return palier <= max ? (NOMS_MALUS[palier] ?? '') : `${NOMS_MALUS[max]} +${palier - max}`;
}
