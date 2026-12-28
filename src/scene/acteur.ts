import type { Point } from './geometrie';
import { lookDe, type Look } from './looks';
import { mainPlacee, type Flanc } from './membres';
import { CLES_POSE, REPOS, type Pose } from './poses';
import type { Humeur } from './visage';

const RAIDEUR = 620;
const FREIN = 30;
const PAS_S = 1 / 120;
const TRACE_MAX = 14;

interface Etape {
  pose: Pose;
  /** quand la prendre */
  a: number;
}

/** Un personnage vivant : chaque valeur de sa pose rejoint la pose voulue comme un ressort. */
export class Acteur {
  look: Look;
  readonly pose: Pose = { ...REPOS };
  humeur: Humeur = 'calme';
  /** décale respiration et clignements d'un personnage à l'autre */
  readonly phase = Math.random() * 10;
  /** chemin récent de la main qui frappe : il dessine le sens du geste */
  readonly trace: Point[] = [];
  private frappeur: Flanc | null = null;
  private cible: Pose = REPOS;
  private suite: Etape[] = [];
  private readonly vitesse: Pose;

  constructor(graine: number) {
    this.look = lookDe(graine);
    this.vitesse = { ...REPOS };
    for (const c of CLES_POSE) this.vitesse[c] = 0;
  }

  /** Prend une pose ; avec une durée, revient ensuite à `apres`. */
  prend(pose: Pose, dureeMs = Infinity, apres: Pose = REPOS): void {
    this.cible = pose;
    this.frappeur = null;
    this.suite = dureeMs === Infinity ? [] : [{ pose: apres, a: performance.now() + dureeMs }];
  }

  /** Un geste en trois temps : élan, coup, tenue. `frappeur` : la main dont on montre le chemin. */
  frappe(elan: Pose, coup: Pose, elanMs: number, tenueMs: number, frappeur: Flanc | null): void {
    const t = performance.now();
    this.cible = elan;
    this.suite = [
      { pose: coup, a: t + elanMs },
      { pose: REPOS, a: t + elanMs + tenueMs },
    ];
    this.frappeur = frappeur;
    this.trace.length = 0;
  }

  /** Est-il au milieu d'un geste ? */
  get occupe(): boolean {
    return this.suite.length > 0;
  }

  /** Donne un coup dans le ressort : écrasement, saut... */
  impulsion(cle: keyof Pose, force: number): void {
    this.vitesse[cle] += force;
  }

  avance(dt: number, maintenant: number): void {
    const etape = this.suite[0];
    if (etape && maintenant > etape.a) {
      this.cible = etape.pose;
      this.suite.shift();
      if (!this.suite.length) this.frappeur = null;
    }
    for (let reste = dt; reste > 0; reste -= PAS_S) {
      const h = Math.min(reste, PAS_S);
      for (const c of CLES_POSE) {
        const a = (this.cible[c] - this.pose[c]) * RAIDEUR - this.vitesse[c] * FREIN;
        this.vitesse[c] += a * h;
        this.pose[c] += this.vitesse[c] * h;
      }
    }
    // seul le coup laisse une trace, pas l'élan
    if (this.frappeur && this.suite.length === 1) this.trace.unshift(mainPlacee(this.pose, this.frappeur));
    else this.trace.pop();
    this.trace.length = Math.min(this.trace.length, TRACE_MAX);
  }

  cligne(maintenant: number): number {
    const t = (maintenant / 1000 + this.phase) % 3.4;
    return t < 0.12 ? 1 - Math.abs(t - 0.06) / 0.06 : 0;
  }
}
