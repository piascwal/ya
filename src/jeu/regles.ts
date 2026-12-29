import { phraseDefaite } from './phrases';
import { JOUEURS_CARIBOU } from './reglages';
import type { Action, Cause, Cote, Coup, CoupJoue, Etat, Joueur, Regles, Sens } from './types';

/** Joueurs encore dans la manche, dans l'ordre de la table. */
export function actifs(e: Etat): number[] {
  return e.joueurs.flatMap((j, i) => (j.elimine ? [] : [i]));
}

/** Le joueur actif situé `pas` places plus loin dans le sens donné (`depuis` peut être éliminé). */
export function voisin(e: Etat, depuis: number, pas: number, sens: Sens): number {
  const n = e.joueurs.length;
  let i = depuis;
  let reste = pas;
  for (let essais = 0; reste > 0 && essais < n * pas; essais++) {
    i = (i + sens + n) % n;
    if (!e.joueurs[i]!.elimine) reste--;
  }
  return i;
}

export const sensDuCote = (c: Cote): Sens => (c === 'G' ? 1 : -1);
export const coteDuSens = (s: Sens): Cote => (s === 1 ? 'G' : 'D');

/** Le côté où la balle doit partir ; null si le coup n'a pas de côté. Le Doumé renvoie d'où elle vient. */
export function coteAttendu(e: Etat, coup: Coup): Cote | null {
  if (coup === 'ya' || coup === 'feu') return coteDuSens(e.sens);
  if (coup === 'doume') return coteDuSens(-e.sens as Sens);
  return null;
}

export function peutCaribou(e: Etat): boolean {
  return actifs(e).length >= JOUEURS_CARIBOU;
}

/** La règle enfreinte par ce coup, ou null s'il est bon. */
export function faute(e: Etat, coup: Coup, cote: Cote | null): Cause | null {
  if (e.regles.yaApresCaribou && e.dernier === 'caribou' && coup !== 'ya') return 'apresCaribou';
  const attendu = coteAttendu(e, coup);
  if (e.regles.bonCote && attendu && cote !== attendu) return 'cote';
  if (e.dernier === 'doume') {
    if (coup === 'doume' && e.regles.doumeSurDoume) return 'doumeSurDoume';
    if (coup === 'ouzbeb' && e.regles.ouzbebSurDoume) return 'ouzbebSurDoume';
  }
  return null;
}

export function nouvellePartie(
  joueurs: { nom: string; look: number; robot?: boolean }[],
  regles: Regles,
  tempsMs: number,
): Etat {
  return {
    tour: 0,
    joueurs: joueurs.map((j) => ({
      ...j,
      victoires: 0,
      malus: 0,
      elimine: false,
      absent: false,
      robot: j.robot === true,
    })),
    sens: 1,
    courant: 0,
    manche: 1,
    premier: true,
    dernier: null,
    regles: { ...regles },
    tempsMs,
    phase: { t: 'decompte' },
    vol: null,
  };
}

const VICTOIRE = (vainqueur: number): Partial<Etat> => ({ phase: { t: 'victoire', vainqueur }, vol: null });

function perd(e: Etat, qui: number[], cause: Cause, joue: CoupJoue | null = null): Partial<Etat> {
  const noms = qui.map((i) => e.joueurs[i]!.nom).join(' et ');
  return { phase: { t: 'perdu', qui, cause, joue, phrase: phraseDefaite(cause, noms) }, vol: null };
}

/** Relance la manche par un Ya de `courant`. */
const relance = (courant: number): Partial<Etat> => ({
  courant,
  premier: true,
  dernier: null,
  vol: null,
  phase: { t: 'jeu' },
});

/** Sort des joueurs de la manche : dernier survivant, ou relance par un Ya. */
export function elimine(e: Etat, qui: number[]): Partial<Etat> {
  const suivant = (): number => {
    if (!qui.includes(e.courant)) return e.courant;
    return voisin({ ...e, joueurs }, e.courant, 1, e.sens);
  };
  const joueurs = e.joueurs.map((j, i) => (qui.includes(i) ? { ...j, elimine: true } : j));
  const restants = joueurs.flatMap((j, i) => (j.elimine ? [] : [i]));
  if (restants.length > 1) return { ...relance(suivant()), joueurs };
  const vainqueur = restants[0] ?? qui[0] ?? e.courant;
  return {
    ...VICTOIRE(vainqueur),
    courant: vainqueur,
    joueurs: joueurs.map((j, i) => (i === vainqueur ? { ...j, victoires: j.victoires + 1 } : j)),
  };
}

function joueCoup(e: Etat, coup: Coup, cote: Cote | null): Partial<Etat> | null {
  const de = e.courant;
  if (e.premier) {
    if (coup !== 'ya' || !cote) return null;
    const sens = sensDuCote(cote);
    const vers = voisin(e, de, 1, sens);
    return { sens, courant: vers, premier: false, dernier: coup, vol: { de, vers, coup, sens } };
  }
  if (coup === 'caribou' && !peutCaribou(e)) return null;
  const erreur = faute(e, coup, cote);
  if (erreur) return perd(e, [de], erreur, { coup, cote });
  if (coup === 'caribou') {
    const gauche = voisin(e, de, 1, 1);
    const droite = voisin(e, de, 1, -1);
    return { vol: null, phase: { t: 'caribou', lanceur: de, gauche, droite, okG: false, okD: false } };
  }
  const sens = coup === 'doume' ? (-e.sens as Sens) : e.sens;
  // la boule de feu part dans le sens du jeu, fait tout le tour et finit sur le joueur d'avant
  const vers =
    coup === 'feu' ? voisin(e, de, 1, -sens as Sens) : voisin(e, de, coup === 'ouzbeb' ? 2 : 1, sens);
  return { sens, courant: vers, dernier: coup, vol: { de, vers, coup, sens } };
}

function leveMain(e: Etat, cote: Cote): Partial<Etat> | null {
  const p = e.phase;
  if (p.t !== 'caribou' || (cote === 'G' ? p.okG : p.okD)) return null;
  const suite = { ...p, okG: p.okG || cote === 'G', okD: p.okD || cote === 'D' };
  return { phase: suite.okG && suite.okD ? { t: 'cible', lanceur: p.lanceur } : suite };
}

function tempsEcoule(e: Etat): Partial<Etat> | null {
  const p = e.phase;
  if (p.t === 'jeu') return perd(e, [e.courant], 'temps');
  if (p.t === 'cible') return perd(e, [p.lanceur], 'temps');
  if (p.t !== 'caribou') return null;
  return perd(e, [...(p.okG ? [] : [p.gauche]), ...(p.okD ? [] : [p.droite])], 'main');
}

function mancheSuivante(e: Etat, vainqueur: number): Partial<Etat> | null {
  const joueurs = e.joueurs.map((j) => ({ ...j, elimine: j.absent }));
  if (joueurs.filter((j) => !j.elimine).length < 2) return null;
  const courant = joueurs[vainqueur]!.elimine ? voisin({ ...e, joueurs }, vainqueur, 1, 1) : vainqueur;
  return { ...relance(courant), joueurs, sens: 1, manche: e.manche + 1, phase: { t: 'decompte' } };
}

/** Chaque joueur visé prend un malus, et le gagnant de la manche en perd un. */
function remet(e: Etat, vainqueur: number, touches: number[]): Partial<Etat> {
  const soulage = e.joueurs[vainqueur]!.malus > 0;
  const ecart = (i: number): number => (touches.includes(i) ? 1 : i === vainqueur && soulage ? -1 : 0);
  return {
    joueurs: e.joueurs.map((j, i) => (ecart(i) ? { ...j, malus: j.malus + ecart(i) } : j)),
    phase: { t: 'remise', vainqueur, touches, soulage },
  };
}

function suite(e: Etat, pourGagner: number): Partial<Etat> | null {
  const p = e.phase;
  if (p.t === 'decompte') return { phase: { t: 'jeu' } };
  if (p.t === 'perdu') return elimine(e, p.qui);
  if (p.t === 'remise') return { phase: { t: 'bilan', vainqueur: p.vainqueur } };
  if (p.t === 'bilan') return mancheSuivante(e, p.vainqueur);
  if (p.t !== 'victoire') return null;
  const gagnant = e.joueurs[p.vainqueur]!;
  if (gagnant.victoires >= pourGagner) return { phase: { t: 'fin', vainqueur: p.vainqueur } };
  const bilan: Partial<Etat> = { phase: { t: 'bilan', vainqueur: p.vainqueur } };
  if (!e.regles.malus || gagnant.absent) return bilan;
  if (!e.regles.malusTous) return { phase: { t: 'malus', vainqueur: p.vainqueur } };
  const autres = e.joueurs.flatMap((j, i) => (i === p.vainqueur || j.absent ? [] : [i]));
  return autres.length ? remet(e, p.vainqueur, autres) : bilan;
}

export const enManche = (e: Etat): boolean =>
  e.phase.t === 'jeu' || e.phase.t === 'caribou' || e.phase.t === 'cible';
const estActif = (e: Etat, i: number): boolean => e.joueurs[i]?.elimine === false;

function changement(e: Etat, a: Action, pourGagner: number): Partial<Etat> | null {
  const p = e.phase;
  switch (a.t) {
    case 'coup':
      return p.t === 'jeu' ? joueCoup(e, a.coup, a.cote) : null;
    case 'main':
      return leveMain(e, a.cote);
    case 'cible':
      if (p.t !== 'cible' || !estActif(e, a.qui)) return null;
      return {
        phase: { t: 'jeu' },
        courant: a.qui,
        dernier: 'caribou',
        vol: { de: p.lanceur, vers: a.qui, coup: 'caribou', sens: 0 },
      };
    case 'temps':
      return tempsEcoule(e);
    case 'horsTour':
      return enManche(e) && estActif(e, a.qui) ? perd(e, [a.qui], 'horsTour', a.joue) : null;
    case 'non':
      return enManche(e) && estActif(e, a.qui) ? perd(e, [a.qui], 'non') : null;
    case 'conteste':
      return p.t === 'perdu' && estActif(e, a.qui) ? perd(e, [a.qui], 'conteste') : null;
    case 'malus':
      if (p.t !== 'malus' || a.qui === p.vainqueur || !e.joueurs[a.qui]) return null;
      return remet(e, p.vainqueur, [a.qui]);
    case 'suite':
      return suite(e, pourGagner);
  }
}

/** Applique une action : renvoie le nouvel état, ou le même objet si elle n'est pas permise. */
export function applique(e: Etat, a: Action, pourGagner: number): Etat {
  const c = changement(e, a, pourGagner);
  return c ? { ...e, ...c, tour: e.tour + 1 } : e;
}

/** Un joueur en réseau quitte la partie : la manche continue sans lui. */
export function depart(e: Etat, qui: number): Etat {
  const j = e.joueurs[qui];
  if (!j || j.absent) return e;
  const sortant: Etat = {
    ...e,
    tour: e.tour + 1,
    joueurs: e.joueurs.map((x, i) => (i === qui ? { ...x, absent: true } : x)),
  };
  if (e.phase.t === 'malus' && e.phase.vainqueur === qui)
    return { ...sortant, phase: { t: 'bilan', vainqueur: qui } };
  if (j.elimine) return sortant;
  if (enManche(e)) return { ...sortant, ...elimine(sortant, [qui]) };
  if (e.phase.t === 'decompte') {
    const apres = elimine(sortant, [qui]);
    return { ...sortant, ...apres, phase: apres.phase?.t === 'jeu' ? e.phase : apres.phase! };
  }
  if (e.phase.t !== 'perdu') return sortant;
  // pendant l'écran d'élimination : il sortira de la manche avec le perdant
  return { ...sortant, phase: { ...e.phase, qui: [...new Set([...e.phase.qui, qui])] } };
}

/** Un joueur revient (`absent`) ou arrive en cours de partie : il jouera à la manche suivante. */
export function arrivee(e: Etat, qui: number | null, nouveau: Pick<Joueur, 'nom' | 'look'>): Etat {
  const joueurs =
    qui === null
      ? [...e.joueurs, { ...nouveau, victoires: 0, malus: 0, elimine: true, absent: false, robot: false }]
      : e.joueurs.map((j, i) => (i === qui ? { ...j, absent: false } : j));
  return { ...e, tour: e.tour + 1, joueurs };
}
