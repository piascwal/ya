import { coude, type Point } from './geometrie';
import { ENCRE, PAPIER } from './palette';
import type { Pose } from './poses';

type Ctx = CanvasRenderingContext2D;
export type Flanc = -1 | 1;

export const TRAIT = 0.07;
const BRAS = 0.17;
const JAMBE = 0.19;
const SEGMENT_BRAS = 0.7;
const SEGMENT_JAMBE = 0.325;
const EPAULE = { x: 0.27, y: 0.04 };
const HANCHE = { x: 0.14, y: 0.4 };
const MAIN = 0.16;
const PIED = { x: 0.19, y: 1.02 };
/** Part du bras couverte par la manche. */
const MANCHE = 0.62;
/** Écart du pied qui avance quand le personnage se fend. */
const FENTE = 0.42;

/** Hauteur du bassin, autour duquel le buste se penche. */
export const PIVOT = 0.4;

export interface Teintes {
  peau: string;
  manche: string;
}

function ligne(ctx: Ctx, points: Point[], epaisseur: number, teinte: string): void {
  ctx.beginPath();
  points.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  ctx.strokeStyle = teinte;
  ctx.lineWidth = epaisseur;
  ctx.stroke();
}

const entre = (a: Point, b: Point, t: number): Point => ({
  x: a.x + (b.x - a.x) * t,
  y: a.y + (b.y - a.y) * t,
});

/** La main d'une pose, dans le repère du buste. */
export const mainDe = (p: Pose, flanc: Flanc): Point =>
  flanc < 0 ? { x: p.gx, y: p.gy } : { x: p.dx, y: p.dy };

/** Le bassin : il descend quand les genoux plient, et suit le pied qui avance. */
export const bassinDe = (p: Pose): Point => ({ x: p.fente * 0.16, y: p.accroupi });

/** La même main, une fois le buste déplacé et penché. */
export function mainPlacee(p: Pose, flanc: Flanc): Point {
  const m = mainDe(p, flanc);
  const b = bassinDe(p);
  const [cos, sin] = [Math.cos(p.penche), Math.sin(p.penche)];
  const y = m.y - PIVOT;
  return { x: b.x + m.x * cos - y * sin, y: b.y + PIVOT + m.x * sin + y * cos };
}

/** Un bras : manche jusqu'au-dessus du coude, avant-bras nu, main orientée dans son prolongement. */
export function dessineBras(ctx: Ctx, flanc: Flanc, p: Pose, t: Teintes): void {
  const epaule: Point = { x: EPAULE.x * flanc, y: EPAULE.y };
  const main = mainDe(p, flanc);
  const c = coude(epaule, main, SEGMENT_BRAS, flanc < 0 ? p.pliG : p.pliD);
  const angle = Math.atan2(main.y - c.y, main.x - c.x);
  const biceps = Math.max(0, p.biceps * flanc);
  const muscle = entre(epaule, c, 0.55);
  const rayon = BRAS * (0.5 + biceps * 0.95);
  const bosse = (marge: number, teinte: string): void => {
    if (biceps < 0.05) return;
    ctx.beginPath();
    ctx.arc(muscle.x, muscle.y - biceps * 0.12, rayon + marge, 0, 7);
    ctx.fillStyle = teinte;
    ctx.fill();
  };
  ligne(ctx, [epaule, c, main], BRAS + TRAIT * 2, ENCRE);
  bosse(TRAIT, ENCRE);
  dessineMain(ctx, main, angle, flanc, p, TRAIT, ENCRE);
  ligne(ctx, [epaule, c, main], BRAS, t.peau);
  bosse(0, t.peau);
  const bord = entre(epaule, c, biceps > 0.3 ? 0.2 : MANCHE);
  ligne(ctx, [epaule, bord], BRAS + 0.03, t.manche);
  if (biceps > 0.5) {
    // le pli du muscle
    ctx.beginPath();
    ctx.arc(muscle.x, muscle.y - biceps * 0.1, rayon * 0.55, -2.5, -0.9);
    ctx.strokeStyle = ENCRE;
    ctx.lineWidth = 0.045;
    ctx.stroke();
  }
  dessineMain(ctx, main, angle, flanc, p, 0, PAPIER);
}

/** Gant : paume, pouce, et selon la pose une main tendue ou des doigts écartés. */
function dessineMain(
  ctx: Ctx,
  m: Point,
  angle: number,
  flanc: Flanc,
  p: Pose,
  marge: number,
  teinte: string,
): void {
  ctx.save();
  ctx.translate(m.x, m.y);
  ctx.fillStyle = teinte;
  ctx.strokeStyle = teinte;
  const doigts = m.y < -0.4 ? p.doigts : 0;
  if (doigts > 0.05) {
    ctx.lineWidth = 0.13 + marge * 2;
    ctx.beginPath();
    for (const ecart of [-0.75, 0, 0.75]) {
      const a = -Math.PI / 2 + flanc * 0.45 * p.evase + ecart;
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * 0.42 * doigts, Math.sin(a) * 0.42 * doigts);
    }
    ctx.stroke();
  }
  ctx.rotate(angle);
  const plat = Math.max(0, p.plat);
  if (doigts < 0.5) {
    ctx.lineWidth = 0.1 + marge * 2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0.08, (Math.cos(angle) < 0 ? 1 : -1) * 0.2);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.ellipse(plat * 0.12, 0, MAIN + plat * 0.13 + marge, MAIN - plat * 0.03 + marge, 0, 0, 7);
  ctx.fill();
  ctx.restore();
}

/** Une jambe : la hanche suit le bassin, le pied reste au sol, le genou plie. */
export function dessineJambe(ctx: Ctx, flanc: Flanc, p: Pose, bassin: Point, t: Teintes): void {
  const hanche = { x: bassin.x + HANCHE.x * flanc, y: bassin.y + HANCHE.y };
  const avance = Math.max(0, p.fente * flanc) * FENTE - Math.max(0, -p.fente * flanc) * 0.14;
  const pied = { x: (PIED.x + avance) * flanc, y: PIED.y };
  const genou = coude(hanche, pied, SEGMENT_JAMBE, -flanc * 0.9);
  ligne(ctx, [hanche, genou, pied], JAMBE + TRAIT * 2, ENCRE);
  ligne(ctx, [hanche, genou, pied], JAMBE, t.peau);
  const pointe = flanc * 0.07;
  for (const [marge, teinte] of [
    [TRAIT, ENCRE],
    [0, PAPIER],
  ] as const) {
    ctx.beginPath();
    ctx.ellipse(pied.x + pointe, pied.y - 0.01, 0.17 + marge, 0.1 + marge, 0, 0, 7);
    ctx.fillStyle = teinte;
    ctx.fill();
  }
}
