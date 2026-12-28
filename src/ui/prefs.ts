import {
  JOUEURS_MAX,
  JOUEURS_MIN,
  NOM_MAX,
  PALIERS_TEMPS_MS,
  REGLES_DEFAUT,
  TEMPS_DEFAUT_MS,
} from '../jeu/reglages';
import type { Regles } from '../jeu/types';
import { garde, lis } from '../moteur/stockage';
import { NB_LOOKS } from '../scene/looks';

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
const sontRegles = (v: unknown): v is Regles =>
  typeof v === 'object' &&
  v !== null &&
  Object.keys(REGLES_DEFAUT).every((c) => typeof (v as Record<string, unknown>)[c] === 'boolean');
const estTemps = (v: unknown): v is number => PALIERS_TEMPS_MS.includes(v as number);

const EQUIPE_DEFAUT: Profil[] = [0, 13, 26, 51].map((look) => ({ nom: '', look }));

/** Réglages choisis, retrouvés à la prochaine ouverture. */
export const prefs = {
  equipe: lis('equipe', EQUIPE_DEFAUT, estEquipe),
  regles: lis('regles', { ...REGLES_DEFAUT }, sontRegles),
  tempsMs: lis('temps', TEMPS_DEFAUT_MS, estTemps),
  moi: lis('moi', { nom: '', look: lookHasard() }, estProfil),
};

export function gardePrefs(): void {
  garde('equipe', prefs.equipe);
  garde('regles', prefs.regles);
  garde('temps', prefs.tempsMs);
  garde('moi', prefs.moi);
}
