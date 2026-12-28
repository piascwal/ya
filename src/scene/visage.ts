import { peint, type Look } from './looks';
import { ENCRE, PAPIER } from './palette';

export type Humeur = 'calme' | 'oh' | 'joie' | 'ko' | 'effort';

export interface Regard {
  /** où regarde le personnage : -1 à gauche, 1 à droite de l'écran */
  x: number;
  /** 1 face à nous, -1 de dos */
  face: number;
  humeur: Humeur;
  /** 0 : yeux ouverts, 1 : fermés */
  cligne: number;
}

type Ctx = CanvasRenderingContext2D;

export function dessineYeux(ctx: Ctx, l: Look, r: Regard, x: number): void {
  const ouvert = 1 - r.cligne;
  for (const s of [-1, 1]) {
    const ox = x + s * 0.17;
    const oy = -0.2;
    if (r.humeur === 'ko') {
      ctx.lineWidth = 0.07;
      ctx.strokeStyle = ENCRE;
      ctx.beginPath();
      ctx.moveTo(ox - 0.08, oy - 0.08);
      ctx.lineTo(ox + 0.08, oy + 0.08);
      ctx.moveTo(ox + 0.08, oy - 0.08);
      ctx.lineTo(ox - 0.08, oy + 0.08);
      ctx.stroke();
      continue;
    }
    if (l.yeux > 0) {
      const t = l.yeux === 2 && s > 0 ? 0.19 : 0.145;
      ctx.beginPath();
      ctx.ellipse(ox, oy, t, t * Math.max(0.12, ouvert), 0, 0, 7);
      peint(ctx, PAPIER, 0.045);
    }
    ctx.beginPath();
    const rayon = l.yeux > 0 ? 0.075 : 0.085;
    ctx.ellipse(ox + r.x * 0.05, oy, rayon, rayon * 1.15 * Math.max(0.1, ouvert), 0, 0, 7);
    ctx.fillStyle = ENCRE;
    ctx.fill();
  }
}

export function dessineBouche(ctx: Ctx, humeur: Humeur, x: number): void {
  ctx.strokeStyle = ENCRE;
  ctx.fillStyle = ENCRE;
  ctx.lineWidth = 0.06;
  ctx.beginPath();
  if (humeur === 'oh') {
    ctx.ellipse(x, 0.1, 0.07, 0.1, 0, 0, 7);
    ctx.fill();
  } else if (humeur === 'joie' || humeur === 'effort') {
    ctx.arc(x, 0.03, 0.17, 0, Math.PI);
    ctx.closePath();
    ctx.fill();
  } else if (humeur === 'ko') {
    ctx.arc(x, 0.2, 0.1, Math.PI, 0);
    ctx.stroke();
  } else {
    ctx.arc(x, 0.02, 0.1, 0.3, Math.PI - 0.3);
    ctx.stroke();
  }
}
