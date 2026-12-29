import type { Chrono } from '../jeu/meneur';
import { JOUEURS_MAX, NOM_MAX, NOMS_COUPS, REGLES_DEFAUT } from '../jeu/reglages';
import type { Action, Cause, Cote, Coup, Etat, Joueur, Phase, Regles, Vol } from '../jeu/types';

/** Ce qu'une partie annonce d'elle-même. */
export interface Affiche {
  nom: string;
  look: number;
  nb: number;
}
export interface Assis {
  nom: string;
  look: number;
  robot?: boolean;
}

export type MsgClient =
  { t: 'bonjour'; cle: string; nom: string; look: number } | { t: 'action'; tour: number; a: Action };
export type MsgHote =
  | { t: 'salon'; moi: number; joueurs: Assis[] }
  | { t: 'vue'; moi: number; etat: Etat; chrono: Chrono | null; pause: boolean };

/*
 * Tout ce qui vient du réseau est suspect : chaque message est reconstruit champ par champ,
 * borné, et rejeté en entier au moindre doute.
 */
type Brut = Record<string, unknown>;
const LOOK_MAX = 10_000;
const TOUR_MAX = 1e9;
const DUREE_MAX_MS = 60_000;
const CAUSES: Cause[] = [
  'temps',
  'horsTour',
  'cote',
  'doumeSurDoume',
  'ouzbebSurDoume',
  'apresCaribou',
  'main',
  'non',
  'conteste',
];

const objet = (v: unknown): Brut | null => (typeof v === 'object' && v !== null ? (v as Brut) : null);
const entier = (v: unknown, max: number): v is number =>
  Number.isInteger(v) && (v as number) >= 0 && (v as number) <= max;
const duree = (v: unknown): v is number => typeof v === 'number' && v >= 0 && v <= DUREE_MAX_MS;
const coup = (v: unknown): v is Coup => typeof v === 'string' && Object.hasOwn(NOMS_COUPS, v);
const cote = (v: unknown): v is Cote => v === 'G' || v === 'D';

/** Un prénom affichable : sans caractères de contrôle, court ; null s'il n'en reste rien. */
export function nettoieNom(v: unknown): string | null {
  if (typeof v !== 'string') return null;
  const net = v
    .slice(0, 200)
    .replace(/[\p{C}\s]+/gu, ' ')
    .trim();
  return [...net].slice(0, NOM_MAX).join('').trim() || null;
}

function assis(v: unknown): Assis | null {
  const o = objet(v);
  const nom = nettoieNom(o?.nom);
  return o && nom && entier(o.look, LOOK_MAX) ? { nom, look: o.look } : null;
}

/** Une place du salon : seul l'hôte peut dire qu'elle est tenue par un robot. */
function place(v: unknown): Assis | null {
  const a = assis(v);
  return a && { ...a, robot: objet(v)?.robot === true };
}

export function valideAffiche(o: Brut): Affiche | null {
  const a = assis(o);
  return a && entier(o.nb, JOUEURS_MAX) ? { ...a, nb: o.nb } : null;
}

export function valideAction(v: unknown): Action | null {
  const o = objet(v);
  if (!o) return null;
  if (o.t === 'coup' && coup(o.coup) && (cote(o.cote) || o.cote === null))
    return { t: 'coup', coup: o.coup, cote: o.cote };
  if (o.t === 'main' && cote(o.cote)) return { t: 'main', cote: o.cote };
  if ((o.t === 'cible' || o.t === 'malus') && entier(o.qui, JOUEURS_MAX - 1)) return { t: o.t, qui: o.qui };
  return null;
}

export function valideMsgClient(v: unknown): MsgClient | null {
  const o = objet(v);
  if (o?.t === 'bonjour') {
    const a = assis(o);
    return a && typeof o.cle === 'string' && /^[0-9a-f]{16}$/.test(o.cle)
      ? { t: 'bonjour', cle: o.cle, ...a }
      : null;
  }
  if (o?.t !== 'action' || !entier(o.tour, TOUR_MAX)) return null;
  const a = valideAction(o.a);
  return a && { t: 'action', tour: o.tour, a };
}

function joueur(v: unknown): Joueur | null {
  const o = objet(v);
  const a = assis(o);
  if (!o || !a || !entier(o.victoires, TOUR_MAX) || !entier(o.malus, TOUR_MAX)) return null;
  return {
    ...a,
    victoires: o.victoires,
    malus: o.malus,
    elimine: o.elimine === true,
    absent: o.absent === true,
    robot: o.robot === true,
  };
}

/** Reconstruit une liste, ou null si un seul élément est invalide. */
function tous<T>(v: unknown, valide: (x: unknown) => T | null): T[] | null {
  if (!Array.isArray(v) || v.length > JOUEURS_MAX) return null;
  const sortie = v.map(valide);
  return sortie.every((x) => x !== null) ? sortie : null;
}

function phase(v: unknown, n: number): Phase | null {
  const p = objet(v);
  const siege = (x: unknown): x is number => entier(x, n - 1);
  switch (p?.t) {
    case 'decompte':
    case 'jeu':
      return { t: p.t };
    case 'victoire':
    case 'malus':
    case 'bilan':
    case 'fin':
      return siege(p.vainqueur) ? { t: p.t, vainqueur: p.vainqueur } : null;
    case 'remise': {
      const touches = tous(p.touches, (x) => (siege(x) ? x : null));
      if (!siege(p.vainqueur) || !touches?.length) return null;
      return { t: 'remise', vainqueur: p.vainqueur, touches, soulage: p.soulage === true };
    }
    case 'cible':
      return siege(p.lanceur) ? { t: 'cible', lanceur: p.lanceur } : null;
    case 'caribou': {
      const { lanceur, gauche, droite } = p;
      if (!siege(lanceur) || !siege(gauche) || !siege(droite)) return null;
      return { t: 'caribou', lanceur, gauche, droite, okG: p.okG === true, okD: p.okD === true };
    }
    case 'perdu': {
      const qui = tous(p.qui, (x) => (siege(x) ? x : null));
      const j = objet(p.joue);
      if (!qui?.length || !CAUSES.includes(p.cause as Cause) || typeof p.phrase !== 'string') return null;
      const joue = j && coup(j.coup) ? { coup: j.coup, cote: cote(j.cote) ? j.cote : null } : null;
      return { t: 'perdu', qui, cause: p.cause as Cause, joue, phrase: p.phrase.slice(0, 300) };
    }
    default:
      return null;
  }
}

function vol(v: unknown, n: number): Vol | null {
  const o = objet(v);
  if (!o || !entier(o.de, n - 1) || !entier(o.vers, n - 1) || !coup(o.coup)) return null;
  return { de: o.de, vers: o.vers, coup: o.coup, sens: o.sens === 1 ? 1 : o.sens === -1 ? -1 : 0 };
}

function etat(v: unknown): Etat | null {
  const o = objet(v);
  const joueurs = o && tous(o.joueurs, joueur);
  const r = objet(o?.regles);
  if (!o || !joueurs || joueurs.length < 2 || !r) return null;
  const n = joueurs.length;
  const p = phase(o.phase, n);
  if (!p || !entier(o.tour, TOUR_MAX) || !entier(o.courant, n - 1) || !entier(o.manche, TOUR_MAX))
    return null;
  if (!duree(o.tempsMs)) return null;
  const cles = Object.keys(REGLES_DEFAUT) as (keyof Regles)[];
  return {
    tour: o.tour,
    joueurs,
    sens: o.sens === -1 ? -1 : 1,
    courant: o.courant,
    manche: o.manche,
    premier: o.premier === true,
    dernier: coup(o.dernier) ? o.dernier : null,
    regles: Object.fromEntries(cles.map((c) => [c, r[c] === true])) as unknown as Regles,
    tempsMs: o.tempsMs,
    phase: p,
    vol: vol(o.vol, n),
  };
}

function chrono(v: unknown): Chrono | null {
  const o = objet(v);
  if (!o || !duree(o.attenteMs) || !duree(o.resteMs) || !duree(o.totalMs)) return null;
  return { attenteMs: o.attenteMs, resteMs: o.resteMs, totalMs: o.totalMs };
}

export function valideMsgHote(v: unknown): MsgHote | null {
  const o = objet(v);
  if (o?.t === 'salon') {
    const joueurs = tous(o.joueurs, place);
    return joueurs && entier(o.moi, joueurs.length - 1) ? { t: 'salon', moi: o.moi, joueurs } : null;
  }
  if (o?.t !== 'vue') return null;
  const e = etat(o.etat);
  if (!e || !entier(o.moi, e.joueurs.length - 1)) return null;
  return { t: 'vue', moi: o.moi, etat: e, chrono: chrono(o.chrono), pause: o.pause === true };
}
