/** 1 : la balle tourne vers la gauche de chaque joueur ; -1 : vers sa droite. */
export type Sens = 1 | -1;
/** Le côté du bouton est toujours le côté où part la balle. */
export type Cote = 'G' | 'D';
export type Coup = 'ya' | 'doume' | 'feu' | 'ouzbeb' | 'caribou';

export interface Joueur {
  nom: string;
  /** graine de l'apparence du personnage */
  look: number;
  victoires: number;
  malus: number;
  /** hors de la manche en cours */
  elimine: boolean;
  /** a quitté la partie en réseau */
  absent: boolean;
  /** joué par l'appareil qui mène la partie */
  robot: boolean;
}

export interface Regles {
  doumeSurDoume: boolean;
  ouzbebSurDoume: boolean;
  bonCote: boolean;
  yaApresCaribou: boolean;
  malus: boolean;
  /** le malus va à tous les autres joueurs, pas à un seul choisi par le gagnant */
  malusTous: boolean;
}

export type Cause =
  | 'temps'
  | 'horsTour'
  | 'cote'
  | 'doumeSurDoume'
  | 'ouzbebSurDoume'
  | 'apresCaribou'
  | 'main'
  | 'non'
  | 'conteste';

export interface CoupJoue {
  coup: Coup;
  cote: Cote | null;
}

export type Phase =
  | { t: 'decompte' }
  | { t: 'jeu' }
  | { t: 'caribou'; lanceur: number; gauche: number; droite: number; okG: boolean; okD: boolean }
  | { t: 'cible'; lanceur: number }
  | { t: 'perdu'; qui: number[]; cause: Cause; joue: CoupJoue | null; phrase: string }
  | { t: 'victoire'; vainqueur: number }
  | { t: 'malus'; vainqueur: number }
  /** le malus tombe sur `touches` ; `soulage` : le gagnant en perd un */
  | { t: 'remise'; vainqueur: number; touches: number[]; soulage: boolean }
  | { t: 'bilan'; vainqueur: number }
  | { t: 'fin'; vainqueur: number };

export interface Vol {
  de: number;
  vers: number;
  coup: Coup;
  /** sens du trajet autour de la table ; 0 : tout droit, à travers */
  sens: Sens | 0;
}

export interface Etat {
  /** augmente à chaque changement : distingue deux états, et date les coups reçus du réseau */
  tour: number;
  joueurs: Joueur[];
  sens: Sens;
  courant: number;
  manche: number;
  /** la manche (re)démarre : le porteur doit lancer par un Ya, du côté de son choix */
  premier: boolean;
  dernier: Coup | null;
  regles: Regles;
  tempsMs: number;
  phase: Phase;
  /** dernier trajet de balle, à animer */
  vol: Vol | null;
}

export type Action =
  | { t: 'coup'; coup: Coup; cote: Cote | null }
  | { t: 'main'; cote: Cote }
  | { t: 'cible'; qui: number }
  | { t: 'temps' }
  /** a joué alors que ce n'était pas à lui ; décidé par `tranche`, jamais reçu du réseau */
  | { t: 'horsTour'; qui: number; joue: CoupJoue | null }
  | { t: 'non'; qui: number }
  | { t: 'conteste'; qui: number }
  | { t: 'malus'; qui: number }
  | { t: 'suite' };
