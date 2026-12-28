import type { Sens } from '../jeu/types';

export interface Point {
  x: number;
  y: number;
}

export interface Ellipse extends Point {
  rx: number;
  ry: number;
}

const QUART = Math.PI / 2;
const TOUR = Math.PI * 2;

/** Angle d'une place : le siège `camera` est en bas (on le voit de dos), les suivants à sa gauche. */
export const angleSiege = (siege: number, camera: number, n: number): number =>
  QUART + ((siege - camera) * TOUR) / n;

export const surEllipse = (e: Ellipse, angle: number): Point => ({
  x: e.x + Math.cos(angle) * e.rx,
  y: e.y + Math.sin(angle) * e.ry,
});

/** Nombre de places à parcourir (signé). Un trajet vers soi-même fait un tour complet. */
export function placesAParcourir(de: number, vers: number, sens: Sens, n: number): number {
  const ecart = ((((vers - de) * sens) % n) + n) % n;
  return sens * (ecart || n);
}

/** Place équivalente à `cible` (modulo n) la plus proche de `depuis` : la table tourne au plus court. */
export function plusProche(cible: number, depuis: number, n: number): number {
  const ecart = ((((cible - depuis) % n) + n * 1.5) % n) - n / 2;
  return depuis + ecart;
}

/** Le coude d'un bras à deux segments égaux ; `pli` (-1 à 1) choisit de quel côté il plie. */
export function coude(epaule: Point, main: Point, segment: number, pli: number): Point {
  const dx = main.x - epaule.x;
  const dy = main.y - epaule.y;
  const d = Math.hypot(dx, dy) || 0.001;
  const h = Math.sqrt(Math.max(0, segment * segment - (d * d) / 4)) * pli;
  return { x: (epaule.x + main.x) / 2 - (dy / d) * h, y: (epaule.y + main.y) / 2 + (dx / d) * h };
}

export const borne = (v: number, min: number, max: number): number => Math.min(max, Math.max(min, v));
export const melange = (a: number, b: number, t: number): number => a + (b - a) * t;
export const sortieCubique = (t: number): number => 1 - (1 - t) ** 3;
export const entreeSortie = (t: number): number => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
export const sortieRebond = (t: number): number => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2;
