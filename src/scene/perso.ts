import { borne } from './geometrie';
import { dessineCoiffe, dessineCouvreChef, peint, traceTete, type Look } from './looks';
import { bassinDe, dessineBras, dessineJambe, PIVOT, TRAIT, type Flanc } from './membres';
import { ENCRE } from './palette';
import type { Pose } from './poses';
import { dessineBouche, dessineYeux, type Regard } from './visage';

type Ctx = CanvasRenderingContext2D;

/** Du centre du buste au sol. */
export const HAUTEUR_SOL = 1.13;
const COU = -0.36;
const FLANCS: readonly Flanc[] = [-1, 1];

function dessineTete(ctx: Ctx, l: Look, p: Pose, r: Regard): void {
  ctx.save();
  ctx.translate(p.penche * 0.12, COU + 0.24);
  ctx.rotate(p.penche * 0.3 + p.tete);
  ctx.translate(0, -0.24);
  const deDos = r.face < -0.35;
  dessineCoiffe(ctx, l, TRAIT);
  traceTete(ctx, l.tete);
  peint(ctx, l.peau, TRAIT);
  if (!deDos) {
    const x = r.x * 0.2;
    ctx.save();
    traceTete(ctx, l.tete);
    ctx.clip();
    dessineYeux(ctx, l, r, x);
    dessineBouche(ctx, r.humeur, x);
    ctx.restore();
    ctx.lineWidth = TRAIT;
    ctx.strokeStyle = ENCRE;
    traceTete(ctx, l.tete);
    ctx.stroke();
  }
  dessineCouvreChef(ctx, l, TRAIT, deDos);
  ctx.restore();
}

function dessineBuste(ctx: Ctx, l: Look): void {
  ctx.beginPath();
  ctx.roundRect(-0.29, -0.16, 0.58, 0.66, [0.16, 0.16, 0.22, 0.22]);
  peint(ctx, l.accent, TRAIT);
}

/**
 * Un personnage dont le centre du buste est à l'origine ; une unité = la largeur de sa tête.
 * `buste` : sans les jambes, pour les petites images.
 */
export function dessinePerso(ctx: Ctx, l: Look, p: Pose, r: Regard, buste = false): void {
  const manche = { peau: l.bras, manche: l.bras === l.peau ? l.accent : l.bras };
  ctx.save();
  ctx.translate(0, HAUTEUR_SOL);
  ctx.rotate(p.tourne);
  const e = borne(p.ecrase, 0.4, 1.6);
  ctx.scale(1 / Math.sqrt(e), e);
  ctx.translate(0, -HAUTEUR_SOL);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const bassin = bassinDe(p);
  if (!buste) for (const f of FLANCS) dessineJambe(ctx, f, p, bassin, { peau: l.peau, manche: ENCRE });
  // le buste pivote autour du bassin
  ctx.translate(bassin.x, bassin.y + PIVOT);
  ctx.rotate(p.penche);
  ctx.translate(0, -PIVOT);
  dessineBuste(ctx, l);
  // un bras qui passe devant le corps se dessine en dernier, pour que le geste reste lisible
  const devant: Flanc = p.dx < 0 ? 1 : -1;
  const croise = devant < 0 ? p.gx > 0.1 : true;
  if (!croise) for (const f of FLANCS) dessineBras(ctx, f, p, manche);
  else dessineBras(ctx, -devant as Flanc, p, manche);
  dessineTete(ctx, l, p, r);
  if (croise) dessineBras(ctx, devant, p, manche);
  else if (p.gy < -0.5 || p.dy < -0.5)
    for (const f of FLANCS) if (mainHaute(p, f)) dessineBras(ctx, f, p, manche);
  ctx.restore();
}

/** Une main levée passe devant la tête. */
const mainHaute = (p: Pose, f: Flanc): boolean => (f < 0 ? p.gy : p.dy) < -0.5;
