import type { Meneur } from './meneur';
import { MALUS_MELANGE } from './reglages';
import { actifs, coteAttendu } from './regles';
import { actionRobot } from './robot';
import type { Action, Cote, Etat } from './types';

const NOMS = [
  'Bip',
  'Zap',
  'Boulon',
  'Turbo',
  'Pixel',
  'Rouage',
  'Volt',
  'Gizmo',
  'Ressort',
  'Clic',
  'Piston',
  'Tic',
  'Tac',
  'Fusible',
  'Écrou',
  'Bidule',
  'Diode',
  'Puce',
  'Métal',
  'Radar',
];

export const nomRobot = (pris: string[]): string => NOMS.find((n) => !pris.includes(n)) ?? 'Robot';

/** Temps de réflexion, en millisecondes ou en part du temps du tour si celui-ci est court. */
const PENSE_MIN_MS = 420;
const PENSE_MAX_MS = 1250;
const PART_MIN = 0.35;
const PART_MAX = 0.9;
/** Chances de se tromper à chaque coup. */
const FAUTE = 0.07;
/** Au-delà du dernier palier, un malus de plus ne gêne pas davantage. */
const FAUTE_PAR_MALUS = 0.04;
/** Quand il ne reste que des robots, ils vont vite et se trompent beaucoup : la table n'attend pas. */
const FAUTE_ENTRE_ROBOTS = 0.35;
const VITESSE_ENTRE_ROBOTS = 0.55;
const DESIGNE_MS = 700;
const MALUS_MS = 1600;

const auHasard = <T>(liste: T[], hasard: () => number): T | undefined =>
  liste[Math.floor(hasard() * liste.length)];

const inverse = (c: Cote | null): Cote => (c === 'G' ? 'D' : 'G');

/** Ce que fait un robot dans cet état, et après combien de temps ; null si aucun n'a à agir. */
export function decide(e: Etat, hasard = Math.random): { action: Action; delaiMs: number } | null {
  const p = e.phase;
  const robot = (i: number): boolean => e.joueurs[i]?.robot === true;
  const entreRobots = actifs(e).every(robot);
  const lent = Math.min(PENSE_MAX_MS, e.tempsMs * PART_MAX);
  const vif = Math.min(PENSE_MIN_MS, e.tempsMs * PART_MIN);
  const delaiMs = (vif + hasard() * (lent - vif)) * (entreRobots ? VITESSE_ENTRE_ROBOTS : 1);

  if (p.t === 'caribou') {
    const cote = !p.okG && robot(p.gauche) ? 'G' : !p.okD && robot(p.droite) ? 'D' : null;
    return cote && { action: { t: 'main', cote }, delaiMs };
  }
  if (p.t === 'cible' && robot(p.lanceur)) {
    const qui = auHasard(
      actifs(e).filter((i) => i !== p.lanceur),
      hasard,
    );
    return qui === undefined ? null : { action: { t: 'cible', qui }, delaiMs: Math.min(DESIGNE_MS, lent) };
  }
  if (p.t === 'malus' && robot(p.vainqueur)) {
    const autres = e.joueurs.flatMap((j, i) => (i === p.vainqueur || j.absent ? [] : [i]));
    const qui = auHasard(autres, hasard);
    return qui === undefined ? null : { action: { t: 'malus', qui }, delaiMs: MALUS_MS };
  }
  if (p.t !== 'jeu' || !robot(e.courant)) return null;

  const gene = Math.min(e.joueurs[e.courant]!.malus, MALUS_MELANGE);
  const risque = entreRobots ? FAUTE_ENTRE_ROBOTS : FAUTE + FAUTE_PAR_MALUS * gene;
  if (e.premier || hasard() >= risque) {
    const action = actionRobot(e, null, hasard);
    return action && { action, delaiMs };
  }
  // il se trompe de côté ; sans cette règle, il reste planté et laisse filer le temps
  if (!e.regles.bonCote) return null;
  return { action: { t: 'coup', coup: 'ya', cote: inverse(coteAttendu(e, 'ya')) }, delaiMs };
}

/** Joue à la place des robots de la table, sur l'appareil qui mène la partie. */
export class Robots {
  private minuteur: ReturnType<typeof setTimeout> | undefined;

  constructor(private readonly meneur: Meneur) {}

  /** À appeler à chaque changement de la partie. */
  suit(): void {
    clearTimeout(this.minuteur);
    if (this.meneur.enPause) return;
    const d = decide(this.meneur.etat);
    if (!d) return;
    const attente = this.meneur.chrono?.attenteMs ?? 0;
    this.minuteur = setTimeout(() => this.meneur.agis(d.action), attente + d.delaiMs);
  }

  arrete(): void {
    clearTimeout(this.minuteur);
  }
}
