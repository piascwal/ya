import {
  JOUEURS_MAX,
  JOUEURS_MIN,
  NOM_MAX,
  PALIERS_TEMPS_MS,
  REGLES_DEFAUT,
  TEMPS_DEFAUT_MS,
} from '../jeu/reglages';
import type { Regles } from '../jeu/types';
import { estBooleen, garde, lis } from '../moteur/stockage';
import { lookRobot, NB_LOOKS } from '../scene/looks';

export interface Profil {
  nom: string;
  look: number;
  robot?: boolean;
}

export const lookHasard = (): number => Math.floor(Math.random() * NB_LOOKS);

export const estProfil = (v: unknown): v is Profil => {
  const p = v as Partial<Profil> | null;
  return (
    typeof p === 'object' &&
    p !== null &&
    typeof p.nom === 'string' &&
    p.nom.length <= NOM_MAX &&
    typeof p.look === 'number' &&
    Number.isInteger(p.look) &&
    p.look >= 0 &&
    p.look < NB_LOOKS
  );
};
const estEquipe = (v: unknown): v is Profil[] =>
  Array.isArray(v) &&
  v.length >= JOUEURS_MIN &&
  v.length <= JOUEURS_MAX &&
  v.every(estProfil) &&
  v.some((p) => !p.robot);
/** Une règle ajoutée depuis la dernière visite manque dans ce qui est gardé : elle prend sa valeur par défaut. */
const sontRegles = (v: unknown): v is Partial<Regles> =>
  typeof v === 'object' && v !== null && Object.values(v).every(estBooleen);
const estTemps = (v: unknown): v is number => PALIERS_TEMPS_MS.includes(v as number);

/** À la première ouverture, on peut jouer tout de suite, même seul. */
const EQUIPE_DEFAUT: Profil[] = [
  { nom: '', look: 0 },
  ...['Bip', 'Zap', 'Boulon'].map((nom, i) => ({ nom, look: lookRobot(i), robot: true })),
];

/** Avant la 2.4.0, 5 s était la valeur par défaut, gardée sans que personne ne l'ait choisie. */
const ANCIEN_TEMPS_DEFAUT_MS = 5000;
const ancienTemps = lis('temps', TEMPS_DEFAUT_MS, estTemps);
const tempsInitial = ancienTemps === ANCIEN_TEMPS_DEFAUT_MS ? TEMPS_DEFAUT_MS : ancienTemps;

/** Réglages choisis, retrouvés à la prochaine ouverture. */
export const prefs = {
  equipe: lis('equipe', EQUIPE_DEFAUT, estEquipe),
  regles: { ...REGLES_DEFAUT, ...lis<Partial<Regles>>('regles', {}, sontRegles) },
  tempsMs: lis('tempsTour', tempsInitial, estTemps),
  moi: lis('moi', { nom: '', look: lookHasard() }, estProfil),
};

export function gardePrefs(): void {
  garde('equipe', prefs.equipe);
  garde('regles', prefs.regles);
  garde('tempsTour', prefs.tempsMs);
  garde('moi', prefs.moi);
}
