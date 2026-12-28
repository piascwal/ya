import { coude, borne, type Point } from './geometrie';
import { dessineCoiffe, dessineCouvreChef, peint, traceCorps, type Look } from './looks';
import { ENCRE, PAPIER } from './palette';
import type { Pose } from './poses';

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

const TRAIT = 0.075;
const BRAS = 0.17;
const SEGMENT = 0.52;
const EPAULE = { x: 0.42, y: -0.08 };
const MAIN = 0.155;
/** Du centre du corps au sol. */
export const HAUTEUR_SOL = 0.78;

function dessineBras(ctx: Ctx, cote: -1 | 1, p: Pose, couleur: string): void {
  const epaule: Point = { x: EPAULE.x * cote, y: EPAULE.y };
  const main: Point = cote < 0 ? { x: p.gx, y: p.gy } : { x: p.dx, y: p.dy };
  const c = coude(epaule, main, SEGMENT, cote < 0 ? p.pliG : p.pliD);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const biceps = Math.max(0, p.biceps * cote);
  const trace = (epaisseur: number, teinte: string): void => {
    ctx.beginPath();
    ctx.moveTo(epaule.x, epaule.y);
    ctx.lineTo(c.x, c.y);
    ctx.lineTo(main.x, main.y);
    ctx.strokeStyle = teinte;
    ctx.lineWidth = epaisseur;
    ctx.stroke();
    if (biceps > 0.05) {
      ctx.beginPath();
      const r = (epaisseur / 2) * (1 + biceps * 0.75);
      ctx.arc((epaule.x + c.x * 1.4) / 2.4, (epaule.y + c.y * 1.4) / 2.4 - biceps * 0.05, r, 0, 7);
      ctx.fillStyle = teinte;
      ctx.fill();
    }
  };
  trace(BRAS + TRAIT * 2, ENCRE);
  dessineMain(ctx, main, cote, p.doigts, TRAIT, ENCRE);
  trace(BRAS, couleur);
  dessineMain(ctx, main, cote, p.doigts, 0, PAPIER);
}

function dessineMain(ctx: Ctx, m: Point, cote: number, doigts: number, marge: number, teinte: string): void {
  ctx.fillStyle = teinte;
  ctx.strokeStyle = teinte;
  if (doigts > 0.05) {
    ctx.lineWidth = 0.13 + marge * 2;
    ctx.beginPath();
    for (const a of [-0.75, 0, 0.75]) {
      const angle = -Math.PI / 2 + cote * 0.45 + a;
      ctx.moveTo(m.x, m.y);
      ctx.lineTo(m.x + Math.cos(angle) * 0.4 * doigts, m.y + Math.sin(angle) * 0.4 * doigts);
    }
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(m.x, m.y, MAIN + marge, 0, 7);
  ctx.fill();
}

function dessineYeux(ctx: Ctx, l: Look, r: Regard, x: number): void {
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

function dessineBouche(ctx: Ctx, humeur: Humeur, x: number): void {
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

/** Un personnage dont le centre du corps est à l'origine, une unité = sa largeur. */
export function dessinePerso(ctx: Ctx, l: Look, p: Pose, r: Regard): void {
  ctx.save();
  ctx.translate(0, HAUTEUR_SOL);
  ctx.rotate(p.tourne);
  ctx.scale(1 / Math.sqrt(borne(p.ecrase, 0.3, 2)), borne(p.ecrase, 0.3, 2));
  ctx.translate(0, -HAUTEUR_SOL);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.roundRect(s * 0.2 - 0.12, 0.5, 0.24, HAUTEUR_SOL - 0.5, 0.08);
    peint(ctx, ENCRE, TRAIT);
  }
  ctx.translate(0, 0.4);
  ctx.rotate(p.penche);
  ctx.translate(0, -0.4);
  const deDos = r.face < -0.35;
  if (deDos) for (const s of [-1, 1] as const) dessineBras(ctx, s, p, l.peau);
  dessineCoiffe(ctx, l, TRAIT);
  traceCorps(ctx, l.corps);
  peint(ctx, l.peau, 0);
  ctx.save();
  ctx.clip();
  ctx.fillStyle = l.accent;
  ctx.fillRect(-0.6, 0.32, 1.2, 0.4);
  if (!deDos) {
    const x = r.x * 0.2;
    dessineYeux(ctx, l, r, x);
    dessineBouche(ctx, r.humeur, x);
  }
  ctx.restore();
  traceCorps(ctx, l.corps);
  ctx.strokeStyle = ENCRE;
  ctx.lineWidth = TRAIT;
  ctx.stroke();
  dessineCouvreChef(ctx, l, TRAIT, deDos);
  if (!deDos) for (const s of [-1, 1] as const) dessineBras(ctx, s, p, l.peau);
  ctx.restore();
}
