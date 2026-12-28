import type { Point } from './geometrie';
import { PAPIER } from './palette';

const EPAISSEUR = 0.36;

/** Le sillage d'une main qui frappe : fin au départ, large à l'arrivée. */
export function dessineTrace(ctx: CanvasRenderingContext2D, points: Point[], couleur = PAPIER): void {
  ctx.fillStyle = couleur;
  for (let i = points.length - 1; i > 0; i--) {
    const a = points[i]!;
    const b = points[i - 1]!;
    const pas = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 0.05));
    for (let k = 0; k < pas; k++) {
      const t = k / pas;
      const r = (EPAISSEUR / 2) * (1 - (i - t) / points.length);
      ctx.beginPath();
      ctx.arc(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, r, 0, 7);
      ctx.fill();
    }
  }
}

/** Le même sillage, figé, pour l'image d'une touche. */
export function sillage(de: Point, vers: Point): Point[] {
  const n = 12;
  return Array.from({ length: n }, (_, i) => {
    const t = 1 - i / (n - 1);
    return { x: de.x + (vers.x - de.x) * t, y: de.y + (vers.y - de.y) * t + Math.sin(Math.PI * t) * 0.16 };
  });
}
