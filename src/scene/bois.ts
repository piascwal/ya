import type { Acteur } from './acteur';
import type { Place } from './disposition';
import { borne, melange, sortieCubique, type Point } from './geometrie';
import { mainPlacee, type Flanc } from './membres';
import { HAUTEUR_SOL } from './perso';

/** Où se tient un voisin pour que sa main tombe sur la tête du lanceur, en tailles du lanceur. */
export const ECART_VOISIN = 1.3;
export const TAILLE_VOISIN = 0.95;
/** Du milieu du lanceur au bord du trio. */
const DEMI_TRIO = 2.15;
const COURSE_MS = 260;
const RETOUR_MS = 300;

interface Venue {
  cote: Flanc;
  debut: number;
  /** départ vers sa place ; null tant que la main est posée */
  retour: number | null;
  posee: boolean;
}

/** Où est la main d'un personnage à l'écran ; `p` : ses pieds, `taille` : la largeur de sa tête. */
export function mainEcran(a: Acteur, p: Point, taille: number, flanc: Flanc): Point {
  const m = mainPlacee(a.pose, flanc);
  return { x: p.x + m.x * taille, y: p.y + (m.y - HAUTEUR_SOL - a.pose.saut) * taille };
}

/**
 * Les bois d'un Caribou, à la table : ce sont les mains des deux voisins, qui quittent leur place
 * et viennent les coller sur la tête du lanceur.
 */
export class Bois {
  private readonly venues = new Map<number, Venue>();

  constructor(readonly lanceur: number) {}

  /** Un voisin accourt. `cote` : le côté de l'écran où il se met. */
  vient(voisin: number, cote: Flanc): void {
    if (!this.venues.has(voisin))
      this.venues.set(voisin, { cote, debut: performance.now(), retour: null, posee: false });
  }

  /** De quel côté se tient ce voisin, ou null s'il n'est pas venu. */
  cote(voisin: number): Flanc | null {
    return this.venues.get(voisin)?.cote ?? null;
  }

  /** Chacun regagne sa place. */
  libere(): void {
    for (const v of this.venues.values()) v.retour ??= performance.now();
  }

  get fini(): boolean {
    const t = performance.now();
    return [...this.venues.values()].every((v) => v.retour !== null && t - v.retour > RETOUR_MS);
  }

  /** Les mains qui viennent de toucher la tête, à cet instant. */
  contacts(maintenant: number): number[] {
    const touchent: number[] = [];
    for (const [voisin, v] of this.venues) {
      if (v.posee || maintenant - v.debut < COURSE_MS) continue;
      v.posee = true;
      touchent.push(voisin);
    }
    return touchent;
  }

  /**
   * La place d'un personnage, déplacée s'il est venu poser sa main. `tete` : la taille du lanceur ;
   * `largeur` : celle de l'écran, où les trois doivent tenir.
   */
  deplace(
    siege: number,
    chezLui: Place,
    chezLanceur: Place,
    tete: number,
    largeur: number,
    maintenant: number,
  ): Place {
    const marge = Math.min(largeur / 2, tete * DEMI_TRIO);
    const x = borne(chezLanceur.x, marge, largeur - marge);
    if (siege === this.lanceur) {
      const t = Math.max(0, ...[...this.venues.values()].map((v) => this.part(v, maintenant)));
      return { ...chezLui, x: melange(chezLui.x, x, t) };
    }
    const v = this.venues.get(siege);
    if (!v) return chezLui;
    const t = this.part(v, maintenant);
    const saut = Math.sin(Math.PI * t) * tete * 0.5;
    return {
      angle: chezLui.angle,
      x: melange(chezLui.x, x + v.cote * ECART_VOISIN * tete, t),
      // un rien devant le lanceur : sa main passe par-dessus la tête
      y: melange(chezLui.y, chezLanceur.y + 0.5, t) - saut,
      taille: melange(chezLui.taille, tete * TAILLE_VOISIN, t),
    };
  }

  /** 0 : à sa place ; 1 : auprès du lanceur. */
  private part(v: Venue, maintenant: number): number {
    const aller = sortieCubique(borne((maintenant - v.debut) / COURSE_MS, 0, 1));
    const retour = v.retour === null ? 0 : sortieCubique(borne((maintenant - v.retour) / RETOUR_MS, 0, 1));
    return aller * (1 - retour);
  }
}
