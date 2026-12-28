import type { Coup } from '../jeu/types';

/**
 * Une pose : positions des mains (unité : la largeur du corps, origine au centre du corps),
 * pli des coudes, puis déformations du corps. Que des nombres, pour passer de l'une à l'autre.
 */
export interface Pose {
  gx: number;
  gy: number;
  dx: number;
  dy: number;
  pliG: number;
  pliD: number;
  penche: number;
  ecrase: number;
  saut: number;
  /** doigts écartés : les bois du caribou */
  doigts: number;
  /** biceps gonflé du Doumé, de -1 (bras gauche) à 1 (bras droit) */
  biceps: number;
  tourne: number;
}

export const CLES_POSE = [
  'gx',
  'gy',
  'dx',
  'dy',
  'pliG',
  'pliD',
  'penche',
  'ecrase',
  'saut',
  'doigts',
  'biceps',
  'tourne',
] as const satisfies readonly (keyof Pose)[];

export const REPOS: Pose = {
  gx: -0.72,
  gy: 0.44,
  dx: 0.72,
  dy: 0.44,
  pliG: 0.45,
  pliD: -0.45,
  penche: 0,
  ecrase: 1,
  saut: 0,
  doigts: 0,
  biceps: 0,
  tourne: 0,
};

/** Reflet gauche/droite d'une pose dessinée pour un geste vers la droite. */
export function miroir(p: Pose): Pose {
  return {
    ...p,
    gx: -p.dx,
    gy: p.dy,
    dx: -p.gx,
    dy: p.gy,
    pliG: -p.pliD,
    pliD: -p.pliG,
    penche: -p.penche,
    biceps: -p.biceps,
    tourne: -p.tourne,
  };
}

/** Les gestes, dessinés vers la droite de l'écran. */
const GESTES: Record<Coup, Pose> = {
  // les deux bras fendent l'air vers le voisin
  ya: { ...REPOS, gx: 0.5, gy: -0.02, dx: 1.42, dy: -0.16, pliG: 0.7, pliD: 0, penche: 0.2, ecrase: 0.96 },
  // le bras fait mur, biceps gonflé
  doume: { ...REPOS, gx: -0.5, gy: 0.3, dx: 0.68, dy: -0.74, pliG: -0.9, pliD: 1, penche: -0.1, biceps: 1 },
  // les deux paumes poussent
  feu: { ...REPOS, gx: 1.12, gy: 0.2, dx: 1.24, dy: -0.18, pliG: 0.3, pliD: 0.2, penche: 0.26, ecrase: 0.92 },
  // les bras en rond au-dessus de la tête
  ouzbeb: { ...REPOS, gx: -0.08, gy: -0.88, dx: 0.08, dy: -0.88, pliG: -1, pliD: 1, ecrase: 1.06 },
  // les mains en bois de caribou
  caribou: {
    ...REPOS,
    gx: -0.74,
    gy: -0.98,
    dx: 0.74,
    dy: -0.98,
    pliG: -1,
    pliD: 1,
    doigts: 1,
    ecrase: 0.98,
  },
};

export const poseGeste = (coup: Coup, versDroite: boolean): Pose =>
  versDroite ? GESTES[coup] : miroir(GESTES[coup]);

export const PRET: Pose = {
  ...REPOS,
  gx: -0.92,
  gy: -0.3,
  dx: 0.92,
  dy: -0.3,
  pliG: -0.7,
  pliD: 0.7,
  ecrase: 0.94,
};
export const ESQUIVE: Pose = {
  ...REPOS,
  gx: -0.5,
  gy: -0.6,
  dx: 0.5,
  dy: -0.6,
  pliG: -1,
  pliD: 1,
  ecrase: 0.66,
};
export const KO: Pose = {
  ...REPOS,
  gx: -0.7,
  gy: -0.6,
  dx: 0.7,
  dy: 0.5,
  pliG: 0.2,
  pliD: 0.4,
  ecrase: 0.9,
  tourne: 1.45,
};
export const JOIE: Pose = {
  ...REPOS,
  gx: -0.8,
  gy: -1.05,
  dx: 0.8,
  dy: -1.05,
  pliG: 0.25,
  pliD: -0.25,
  ecrase: 1.08,
};

/** Main levée, à l'écran : `versDroite` choisit laquelle. */
export function mainLevee(versDroite: boolean): Pose {
  const p: Pose = { ...REPOS, dx: 0.62, dy: -1.35, pliD: -0.1, penche: -0.06, ecrase: 1.05 };
  return versDroite ? p : miroir(p);
}
