import { COULEURS, ENCRE, PAPIER } from './palette';

type Ctx = CanvasRenderingContext2D;

const RAMURE = 0.15;
/** Halo puis corps : le même contour, de plus en plus serré. */
const PASSES: [number, string, number][] = [
  [0.5, COULEURS.caribou, 0.22],
  [0.26, COULEURS.caribou, 0.55],
];
const COTES = [-1, 1] as const;

/** Un bois, du front à la pointe, avec ses andouillers. */
function traceRamure(ctx: Ctx, s: number): void {
  ctx.beginPath();
  ctx.moveTo(s * 0.18, -1.98);
  ctx.bezierCurveTo(s * 0.5, -2.2, s * 1.2, -2.25, s * 1.12, -3.15);
  ctx.moveTo(s * 0.42, -2.14);
  ctx.quadraticCurveTo(s * 0.34, -2.4, s * 0.46, -2.62);
  ctx.moveTo(s * 0.86, -2.4);
  ctx.quadraticCurveTo(s * 0.72, -2.66, s * 0.78, -2.95);
  ctx.moveTo(s * 1.08, -2.68);
  ctx.quadraticCurveTo(s * 1.34, -2.74, s * 1.46, -2.96);
}

function traceTete(ctx: Ctx, ouvre: number): void {
  const bas = -0.68 + ouvre * 0.14;
  ctx.beginPath();
  ctx.moveTo(0, -2.08);
  ctx.bezierCurveTo(0.3, -2.08, 0.46, -1.86, 0.4, -1.6);
  ctx.bezierCurveTo(0.34, -1.34, 0.24, -1.24, 0.27, -1);
  ctx.bezierCurveTo(0.31, bas - 0.05, 0.16, bas, 0, bas);
  ctx.bezierCurveTo(-0.16, bas, -0.31, bas - 0.05, -0.27, -1);
  ctx.bezierCurveTo(-0.24, -1.24, -0.34, -1.34, -0.4, -1.6);
  ctx.bezierCurveTo(-0.46, -1.86, -0.3, -2.08, 0, -2.08);
  ctx.closePath();
}

function traceOreille(ctx: Ctx, s: number): void {
  ctx.beginPath();
  ctx.ellipse(s * 0.62, -1.78, 0.28, 0.11, s * 0.3, 0, 7);
}

/** Le col de fumée : une pointe entre les mains, qui s'évase en crinière. */
function traceCol(ctx: Ctx, t: number): void {
  const n = 14;
  // large aux épaules, puis resserré derrière la tête
  const large = (k: number): number => 0.04 + 0.62 * Math.sin(Math.PI * Math.min(1, k * 0.86)) ** 1.6;
  const bord = (k: number, s: number): [number, number] => [
    s * large(k) + Math.sin(k * 8 - t / 110 + s) * 0.07 * (0.3 + k),
    0.6 - k * 2,
  ];
  ctx.beginPath();
  ctx.moveTo(...bord(0, -1));
  for (let i = 1; i <= n; i++) ctx.lineTo(...bord(i / n, -1));
  for (let i = n; i >= 0; i--) ctx.lineTo(...bord(i / n, 1));
  ctx.closePath();
}

function visage(ctx: Ctx, ouvre: number): void {
  ctx.fillStyle = ENCRE;
  for (const s of COTES) {
    ctx.beginPath();
    ctx.ellipse(s * 0.2, -1.58, 0.105, 0.065 + ouvre * 0.03, s * 0.5, 0, 7);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.ellipse(0, -0.98, 0.17, 0.1, 0, 0, 7);
  ctx.fill();
  if (ouvre > 0.05) {
    ctx.beginPath();
    ctx.ellipse(0, -0.74 + ouvre * 0.05, 0.13, 0.12 * ouvre, 0, 0, 7);
    ctx.fill();
  }
  ctx.fillStyle = COULEURS.caribou;
  for (const s of COTES) {
    ctx.beginPath();
    ctx.arc(s * 0.19, -1.58, 0.04, 0, 7);
    ctx.fill();
  }
}

/**
 * L'esprit du caribou, de face. L'origine est la pointe de son col, une unité vaut la largeur
 * de la tête du lanceur. `ouvre` : de 0 à 1, la gueule quand il brame.
 */
export function dessineEsprit(ctx: Ctx, ouvre: number, t: number): void {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const contours = (largeur: number): void => {
    traceCol(ctx, t);
    ctx.lineWidth = largeur * 0.6;
    ctx.stroke();
    for (const s of COTES) {
      traceRamure(ctx, s);
      ctx.lineWidth = RAMURE + largeur;
      ctx.stroke();
      traceOreille(ctx, s);
      ctx.lineWidth = largeur;
      ctx.stroke();
    }
    traceTete(ctx, ouvre);
    ctx.stroke();
  };
  const opacite = ctx.globalAlpha;
  for (const [largeur, teinte, force] of PASSES) {
    ctx.strokeStyle = teinte;
    ctx.globalAlpha = opacite * force;
    contours(largeur);
  }
  ctx.globalAlpha = opacite;
  const fumee = ctx.createLinearGradient(0, -1.4, 0, 0.6);
  fumee.addColorStop(0, PAPIER);
  fumee.addColorStop(0.55, COULEURS.caribou);
  fumee.addColorStop(1, `${COULEURS.caribou}00`);
  traceCol(ctx, t);
  ctx.fillStyle = fumee;
  ctx.fill();
  ctx.fillStyle = ctx.strokeStyle = PAPIER;
  for (const s of COTES) {
    traceRamure(ctx, s);
    ctx.lineWidth = RAMURE;
    ctx.stroke();
    traceOreille(ctx, s);
    ctx.fill();
  }
  // un filet rose détache la tête de la crinière
  traceTete(ctx, ouvre);
  ctx.fill();
  ctx.lineWidth = 0.05;
  ctx.strokeStyle = COULEURS.caribou;
  ctx.stroke();
  visage(ctx, ouvre);
}
