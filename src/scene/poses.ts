import type { Coup } from '../jeu/types';

/**
 * Une pose : positions des mains (unité : la largeur de la tête, origine au centre du buste),
 * pli des coudes, appuis, puis déformations. Que des nombres, pour passer de l'une à l'autre.
 */
export interface Pose {
  gx: number;
  gy: number;
  dx: number;
  dy: number;
  /** de -1 à 1 : le coude gauche ou droit plie vers l'extérieur ou l'intérieur */
  pliG: number;
  pliD: number;
  penche: number;
  tete: number;
  /** descente du bassin : les genoux plient */
  accroupi: number;
  /** le pied gauche (-1) ou droit (1) avance */
  fente: number;
  ecrase: number;
  saut: number;
  /** doigts écartés de la main levée : un bois de caribou */
  doigts: number;
  /** ces doigts penchent vers l'extérieur du corps (1) ou vers l'intérieur (-1) */
  evase: number;
  /** main tendue à plat */
  plat: number;
  /** biceps gonflé du Doumé, de -1 (bras gauche) à 1 (bras droit) */
  biceps: number;
  tourne: number;
  /** le personnage grossit le temps d'un coup, pour qu'on ne voie que lui */
  grand: number;
}

export const REPOS: Pose = {
  gx: -0.56,
  gy: 0.52,
  dx: 0.56,
  dy: 0.52,
  pliG: 0.22,
  pliD: -0.22,
  penche: 0,
  tete: 0,
  accroupi: 0,
  fente: 0,
  ecrase: 1,
  saut: 0,
  doigts: 0,
  evase: 1,
  plat: 0,
  biceps: 0,
  tourne: 0,
  grand: 0,
};

export const CLES_POSE = Object.keys(REPOS) as (keyof Pose)[];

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
    tete: -p.tete,
    fente: -p.fente,
    biceps: -p.biceps,
    tourne: -p.tourne,
  };
}

interface Geste {
  /** l'élan, à l'opposé du coup */
  elan: Pose;
  coup: Pose;
}

/** Les gestes, dessinés pour une balle qui part vers la droite de l'écran. */
const GESTES: Record<Coup, Geste> = {
  // la main GAUCHE balaie de la gauche vers la droite
  ya: {
    elan: { ...REPOS, gx: -1.2, gy: -0.18, pliG: 0.1, plat: 1, penche: -0.2, fente: -0.5, accroupi: 0.1 },
    coup: {
      ...REPOS,
      gx: 1.16,
      gy: -0.28,
      pliG: 0.12,
      dx: 0.5,
      dy: 0.62,
      pliD: -0.12,
      plat: 1,
      penche: 0.2,
      fente: 1,
      accroupi: 0.14,
    },
  },
  // le bras du côté de l'arrivée fait mur : coude à l'épaule, avant-bras dressé, biceps gonflé
  doume: {
    elan: {
      ...REPOS,
      dx: 0.62,
      dy: 0.72,
      pliD: -0.3,
      grand: 0.12,
      gx: -0.4,
      gy: 0.4,
      pliG: 0.5,
      accroupi: 0.2,
      penche: -0.12,
    },
    coup: {
      ...REPOS,
      gx: -0.38,
      gy: 0.4,
      pliG: 0.62,
      dx: 0.92,
      dy: -0.62,
      pliD: 0.95,
      biceps: 1,
      grand: 0.35,
      fente: 0.7,
      accroupi: 0.06,
      penche: 0.06,
    },
  },
  // les deux paumes partent de la hanche et poussent
  feu: {
    elan: {
      ...REPOS,
      gx: -0.75,
      gy: 0.22,
      dx: -0.55,
      dy: 0.42,
      pliG: 0.5,
      pliD: 0.4,
      penche: -0.24,
      fente: -0.6,
      accroupi: 0.2,
    },
    coup: {
      ...REPOS,
      gx: 1.14,
      gy: -0.12,
      dx: 1.22,
      dy: -0.5,
      pliG: 0.15,
      pliD: 0.1,
      plat: 0.3,
      penche: 0.24,
      fente: 1,
      accroupi: 0.2,
    },
  },
  // les bras en rond au-dessus de la tête, sur la pointe des pieds
  ouzbeb: {
    elan: { ...REPOS, gx: -0.7, gy: 0.4, dx: 0.7, dy: 0.4, accroupi: 0.26 },
    coup: {
      ...REPOS,
      gx: -0.12,
      gy: -1.2,
      dx: 0.12,
      dy: -1.2,
      pliG: -1.25,
      pliD: 1.25,
      saut: 0.12,
      ecrase: 1.04,
    },
  },
  // il cherche ses bois : les mains à la tête, vide, puis les poings aux hanches, il attend celles des voisins
  caribou: {
    elan: { ...REPOS, gx: -0.5, gy: -0.62, dx: 0.5, dy: -0.62, pliG: -0.9, pliD: 0.9, accroupi: 0.2 },
    coup: {
      ...REPOS,
      gx: -0.42,
      gy: 0.4,
      dx: 0.42,
      dy: 0.4,
      pliG: 0.75,
      pliD: -0.75,
      accroupi: 0.1,
      grand: 0.3,
    },
  },
};

const oriente = (p: Pose, versDroite: boolean): Pose => (versDroite ? p : miroir(p));
export const poseGeste = (coup: Coup, versDroite: boolean): Pose => oriente(GESTES[coup].coup, versDroite);
export const poseElan = (coup: Coup, versDroite: boolean): Pose => oriente(GESTES[coup].elan, versDroite);

/** En garde : genoux pliés, mains ouvertes, prêt à recevoir. */
export const PRET: Pose = {
  ...REPOS,
  gx: -0.72,
  gy: -0.06,
  dx: 0.72,
  dy: -0.06,
  pliG: 0.7,
  pliD: -0.7,
  accroupi: 0.14,
};
export const ESQUIVE: Pose = {
  ...REPOS,
  gx: -0.42,
  gy: -0.72,
  dx: 0.42,
  dy: -0.72,
  pliG: -0.7,
  pliD: 0.7,
  accroupi: 0.38,
  ecrase: 0.8,
};
export const KO: Pose = {
  ...REPOS,
  gx: -0.85,
  gy: -0.4,
  dx: 0.8,
  dy: 0.3,
  pliG: 0.3,
  pliD: 0.4,
  fente: 0.5,
  tete: 0.12,
  tourne: 1.5,
};
export const JOIE: Pose = {
  ...REPOS,
  gx: -0.86,
  gy: -0.92,
  dx: 0.86,
  dy: -0.92,
  pliG: -0.35,
  pliD: 0.35,
  ecrase: 1.05,
};

/** La main d'un voisin collée sur la tête du lanceur, doigts écartés : un des deux bois. */
export function mainSurTete(versDroite: boolean): Pose {
  const p: Pose = { ...REPOS, dx: 0.9, dy: -0.98, pliD: 0.25, doigts: 1.3, evase: -1, fente: 0.4 };
  return oriente(p, versDroite);
}
