import { lookDe, type Look } from './looks';
import type { Humeur } from './perso';
import { CLES_POSE, REPOS, type Pose } from './poses';

const RAIDEUR = 520;
const FREIN = 26;
const PAS_S = 1 / 120;

/** Un personnage vivant : chaque valeur de sa pose rejoint la pose voulue comme un ressort. */
export class Acteur {
  look: Look;
  readonly pose: Pose = { ...REPOS };
  humeur: Humeur = 'calme';
  /** décale respiration et clignements d'un personnage à l'autre */
  readonly phase = Math.random() * 10;
  private cible: Pose = REPOS;
  private readonly vitesse: Pose;
  private finPose = Infinity;
  private apres: Pose = REPOS;

  constructor(graine: number) {
    this.look = lookDe(graine);
    this.vitesse = { ...REPOS };
    for (const c of CLES_POSE) this.vitesse[c] = 0;
  }

  /** Prend une pose ; avec une durée, revient ensuite à `apres`. */
  prend(pose: Pose, dureeMs = Infinity, apres: Pose = REPOS): void {
    this.cible = pose;
    this.apres = apres;
    this.finPose = dureeMs === Infinity ? Infinity : performance.now() + dureeMs;
  }

  /** Donne un coup dans le ressort : écrasement, saut... */
  impulsion(cle: keyof Pose, force: number): void {
    this.vitesse[cle] += force;
  }

  avance(dt: number, maintenant: number): void {
    if (maintenant > this.finPose) this.prend(this.apres);
    for (let reste = dt; reste > 0; reste -= PAS_S) {
      const h = Math.min(reste, PAS_S);
      for (const c of CLES_POSE) {
        const a = (this.cible[c] - this.pose[c]) * RAIDEUR - this.vitesse[c] * FREIN;
        this.vitesse[c] += a * h;
        this.pose[c] += this.vitesse[c] * h;
      }
    }
  }

  cligne(maintenant: number): number {
    const t = (maintenant / 1000 + this.phase) % 3.4;
    return t < 0.12 ? 1 - Math.abs(t - 0.06) / 0.06 : 0;
  }
}
