import type { Acteur } from './acteur';
import { borne, melange, type Point } from './geometrie';
import { mainPlacee, type Flanc } from './membres';
import { COULEURS, ENCRE, PAPIER } from './palette';
import { HAUTEUR_SOL } from './perso';

type Ctx = CanvasRenderingContext2D;
const PAS = 18;
export const DUREE_LIEN_MS = 260;

/** Où est la main d'un personnage à l'écran ; `p` : ses pieds, `taille` : la largeur de sa tête. */
export function mainEcran(a: Acteur, p: Point, taille: number, flanc: Flanc): Point {
  const m = mainPlacee(a.pose, flanc);
  return { x: p.x + m.x * taille, y: p.y + (m.y - HAUTEUR_SOL - a.pose.saut) * taille };
}

/** La liaison du Caribou : un arc vivant qui pousse d'une main à l'autre. `part` : longueur tracée, de 0 à 1. */
export function dessineLien(ctx: Ctx, a: Point, b: Point, taille: number, part: number, t: number): void {
  const fin = Math.round(PAS * borne(part, 0, 1));
  if (fin < 1) return;
  ctx.beginPath();
  for (let i = 0; i <= fin; i++) {
    const k = i / PAS;
    const tenu = Math.sin(Math.PI * k);
    const onde = Math.sin(k * 15 - t / 38) * 0.075 * tenu * taille;
    const x = melange(a.x, b.x, k);
    const y = melange(a.y, b.y, k) - tenu * taille * 0.42 + onde;
    if (i) ctx.lineTo(x, y);
    else ctx.moveTo(x, y);
  }
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const [largeur, teinte] of [
    [0.34, ENCRE],
    [0.2, PAPIER],
    [0.07, COULEURS.caribou],
  ] as const) {
    ctx.lineWidth = largeur * taille;
    ctx.strokeStyle = teinte;
    ctx.stroke();
  }
}

/** Les branches d'un bois : [départ sur la tige, longueur, angle vers l'extérieur]. */
const BRANCHES: [number, number, number][] = [
  [0.3, 0.42, 1.15],
  [0.6, 0.38, 1.0],
  [0.62, 0.3, -0.55],
];

/** Un bois de caribou qui pousse depuis la main ; `part` : de 0 à 1, un peu plus au rebond. */
export function dessineBois(ctx: Ctx, m: Point, flanc: Flanc, taille: number, part: number): void {
  if (part <= 0) return;
  const tige = 1.05 * part;
  ctx.save();
  ctx.translate(m.x, m.y);
  ctx.scale(taille * flanc, taille);
  ctx.rotate(0.42);
  ctx.lineCap = 'round';
  for (const [largeur, teinte] of [
    [0.32, ENCRE],
    [0.18, PAPIER],
  ] as const) {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -tige);
    for (const [ou, longueur, angle] of BRANCHES) {
      ctx.moveTo(0, -tige * ou);
      ctx.lineTo(Math.sin(angle) * longueur * part, -tige * ou - Math.cos(angle) * longueur * part);
    }
    ctx.lineWidth = largeur;
    ctx.strokeStyle = teinte;
    ctx.stroke();
  }
  ctx.restore();
}
