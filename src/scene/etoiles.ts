import { borne, sortieRebond, type Point } from './geometrie';
import { COULEURS, ENCRE } from './palette';

type Ctx = CanvasRenderingContext2D;

/** Un malus se voit partout de la même façon : une étoile jaune qui tourne autour de la tête. */
const COULEUR_MALUS = COULEURS.ya;
const ETOILES_MAX = 6;
const TOUR_MS = 420;
const COURONNE = { y: -0.93, rx: 0.66, ry: 0.17 };
const RAYON = 0.15;

export function dessineEtoile(ctx: Ctx, p: Point, r: number, angle: number, couleur = COULEUR_MALUS): void {
  ctx.beginPath();
  for (let k = 0; k < 10; k++) {
    const a = (k * Math.PI) / 5 + angle;
    const d = k % 2 ? r * 0.48 : r;
    ctx.lineTo(p.x + Math.cos(a) * d, p.y + Math.sin(a) * d);
  }
  ctx.closePath();
  ctx.lineJoin = 'round';
  ctx.lineWidth = r * 0.5;
  ctx.strokeStyle = ENCRE;
  ctx.stroke();
  ctx.fillStyle = couleur;
  ctx.fill();
}

/**
 * Les malus d'un joueur, en couronne autour de sa tête (une unité = la largeur de la tête).
 * À appeler avant le personnage pour les étoiles de derrière, puis après pour celles de devant.
 * `derniere` : de 0 à 1, l'arrivée de la dernière étoile.
 */
export function dessineCouronne(ctx: Ctx, nombre: number, t: number, devant: boolean, derniere = 1): void {
  const n = Math.min(nombre, ETOILES_MAX);
  for (let i = 0; i < n; i++) {
    const a = t / TOUR_MS + (i * Math.PI * 2) / n;
    if (Math.sin(a) >= 0 !== devant) continue;
    const p = { x: Math.cos(a) * COURONNE.rx, y: COURONNE.y + Math.sin(a) * COURONNE.ry };
    const pousse = i === n - 1 ? Math.max(0, sortieRebond(borne(derniere, 0, 1))) : 1;
    dessineEtoile(ctx, p, RAYON * (0.85 + 0.15 * Math.sin(a)) * pousse, t / 500 + i);
  }
}
