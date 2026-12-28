import type { Coup } from '../jeu/types';
import { lookDe } from './looks';
import { COULEURS } from './palette';
import { dessinePerso } from './perso';
import { mainLevee, poseGeste, REPOS, type Pose } from './poses';

const NEUTRE = { peau: '', accent: '', corps: 0, coiffe: 0, yeux: 0 };
const DE_DOS = { x: 0, face: -1, humeur: 'calme', cligne: 0 } as const;

function toile(l: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  const dpr = Math.min(3, devicePixelRatio || 1);
  c.width = Math.round(l * dpr);
  c.height = Math.round(h * dpr);
  c.style.width = `${l}px`;
  c.style.height = `${h}px`;
  c.setAttribute('aria-hidden', 'true');
  const ctx = c.getContext('2d')!;
  ctx.scale(dpr, dpr);
  return [c, ctx];
}

/** Décalage horizontal du corps, pour centrer un geste tendu sur le côté. */
const centrage = (p: Pose): number => -Math.max(0, p.dx - 0.9) * 0.6 + Math.max(0, -p.gx - 0.9) * 0.6;

function silhouette(p: Pose, couleur: string, l: number, h: number): HTMLCanvasElement {
  const [c, ctx] = toile(l, h);
  const u = Math.min(l / 2.35, h / 2.1);
  // les bras levés demandent de la place en haut
  const leve = Math.max(0, -Math.min(p.gy, p.dy) - 0.7);
  ctx.translate(l / 2 + centrage(p) * u, h * 0.52 + leve * u * 0.62);
  ctx.scale(u, u);
  dessinePerso(ctx, { ...NEUTRE, peau: couleur, accent: couleur }, p, DE_DOS);
  return c;
}

/** Le geste à mimer, vu de dos comme on le fait soi-même. */
export const glypheCoup = (coup: Coup, versDroite: boolean, l: number, h = l): HTMLCanvasElement =>
  silhouette(poseGeste(coup, versDroite), COULEURS[coup], l, h);

export const glypheMain = (versDroite: boolean, taille: number): HTMLCanvasElement =>
  silhouette(mainLevee(versDroite), COULEURS.caribou, taille, taille);

/** Le portrait d'un joueur, de face. */
export function portrait(look: number, taille: number, ko = false): HTMLCanvasElement {
  const [c, ctx] = toile(taille, taille);
  const u = taille / 1.95;
  ctx.translate(taille / 2, taille * 0.56);
  ctx.scale(u, u);
  const regard = { x: 0, face: 1, humeur: ko ? 'ko' : 'calme', cligne: 0 } as const;
  dessinePerso(ctx, lookDe(look), REPOS, regard);
  return c;
}
