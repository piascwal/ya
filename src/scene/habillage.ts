import type { Joueur } from '../jeu/types';
import type { Acteur } from './acteur';
import { dessineCouronne } from './etoiles';
import type { Place } from './disposition';
import { borne, type Point } from './geometrie';
import { COULEURS, ENCRE, PAPIER } from './palette';
import { dessineTrace } from './trace';
import { dessinePerso, HAUTEUR_SOL } from './perso';

type Ctx = CanvasRenderingContext2D;

export const POLICE_NOM = (px: number): string => `800 ${px}px 'Anybody Variable', sans-serif`;

export function dessineActeur(ctx: Ctx, a: Acteur, p: Place, j: Joueur, balle: Point, t: number): void {
  const s = p.taille * (j.elimine ? 0.8 : 1) * (1 + a.pose.grand);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.globalAlpha = 0.18;
  ctx.fillStyle = ENCRE;
  ctx.beginPath();
  ctx.ellipse(0, 0, s * 0.62, s * 0.17, 0, 0, 7);
  ctx.fill();
  ctx.globalAlpha = j.elimine ? 0.42 : 1;
  const souffle = 1 + Math.sin(t / 340 + a.phase) * 0.012;
  ctx.translate(0, -(HAUTEUR_SOL + a.pose.saut) * s);
  ctx.scale(s, s * souffle);
  const vers = borne((balle.x - p.x) / (p.taille * 4), -1, 1);
  dessineTrace(ctx, a.trace);
  // pendant un geste en grand, ou des mains sur la tête, la couronne gênerait la lecture
  const etoiles = j.elimine || a.pose.grand > 0.1 ? 0 : j.malus;
  dessineCouronne(ctx, etoiles, t, false);
  dessinePerso(ctx, a.look, a.pose, {
    x: borne(-Math.cos(p.angle) * 0.7 + vers * 0.6, -1, 1),
    face: -Math.sin(p.angle),
    humeur: j.elimine ? 'ko' : a.humeur,
    cligne: a.cligne(t),
  });
  dessineCouronne(ctx, etoiles, t, true);
  ctx.restore();
}

/** Le prénom sous les pieds (étiquette claire pour un robot), avec le palier de malus s'il y en a un. */
export function dessineEtiquette(ctx: Ctx, p: Place, j: Joueur): void {
  const px = borne(p.taille * 0.24, 10, 17);
  ctx.save();
  ctx.globalAlpha = j.elimine ? 0.45 : 1;
  ctx.font = POLICE_NOM(px);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const texte = j.nom.toUpperCase();
  const l = ctx.measureText(texte).width + px * 1.1;
  const h = px * 1.6;
  const y = p.y + h * 0.75;
  ctx.fillStyle = j.robot ? PAPIER : ENCRE;
  ctx.beginPath();
  ctx.roundRect(p.x - l / 2, y - h / 2, l, h, h * 0.3);
  ctx.fill();
  ctx.fillStyle = j.robot ? ENCRE : PAPIER;
  ctx.fillText(texte, p.x, y + px * 0.06);
  if (j.malus > 0) {
    ctx.fillStyle = COULEURS.caribou;
    ctx.beginPath();
    ctx.arc(p.x + l / 2, y - h / 2, px * 0.72, 0, 7);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = ENCRE;
    ctx.stroke();
    ctx.fillStyle = ENCRE;
    ctx.fillText(String(j.malus), p.x + l / 2, y - h / 2 + px * 0.06);
  }
  ctx.restore();
}

/** La flèche qui rebondit au-dessus d'un personnage désignable. */
export function dessineFleche(ctx: Ctx, p: Place, t: number, couleur: string): void {
  const r = borne(p.taille * 0.2, 7, 18);
  const y = p.y - p.taille * 2.5 - Math.abs(Math.sin(t / 220)) * r * 0.8;
  ctx.beginPath();
  ctx.moveTo(p.x - r, y - r);
  ctx.lineTo(p.x + r, y - r);
  ctx.lineTo(p.x, y + r * 0.7);
  ctx.closePath();
  ctx.lineJoin = 'round';
  ctx.lineWidth = r * 0.5;
  ctx.strokeStyle = couleur;
  ctx.fillStyle = couleur;
  ctx.stroke();
  ctx.fill();
}
