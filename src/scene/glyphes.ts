import type { Coup } from '../jeu/types';
import { lookDe } from './looks';
import type { Point } from './geometrie';
import { mainPlacee } from './membres';
import { COULEURS, PAPIER } from './palette';
import { dessinePerso } from './perso';
import { dessineTrace, sillage } from './trace';
import { mainLevee, poseGeste, REPOS, type Pose } from './poses';

const NEUTRE = { tete: 0, coiffe: 0, yeux: 0 };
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

/** Buste coloré, bras blancs : c'est le geste qu'on doit voir. */
function silhouette(p: Pose, couleur: string, l: number, h: number, trace: Point[]): HTMLCanvasElement {
  const [c, ctx] = toile(l, h);
  const u = Math.min(l / 2.75, h / 2.15);
  const etendue = [p.gx, p.dx, ...trace.map((t) => t.x)];
  const milieu = (Math.max(0.5, ...etendue) + Math.min(-0.5, ...etendue)) / 2;
  const leve = Math.max(0, -Math.min(p.gy, p.dy) - 0.85);
  ctx.translate(l / 2 - milieu * u, h * 0.66 + leve * u * 0.4);
  ctx.scale(u, u);
  dessineTrace(ctx, trace, couleur);
  dessinePerso(ctx, { ...NEUTRE, peau: couleur, accent: couleur, bras: PAPIER }, p, DE_DOS, true);
  return c;
}

/** Le geste à mimer, vu de dos comme on le fait soi-même, avec le chemin de la main qui balaie. */
export function glypheCoup(coup: Coup, versDroite: boolean, l: number, h = l): HTMLCanvasElement {
  const p = poseGeste(coup, versDroite);
  const s = versDroite ? 1 : -1;
  const main = mainPlacee(p, versDroite ? -1 : 1);
  const trace = coup === 'ya' ? sillage({ x: -s, y: main.y }, main) : [];
  return silhouette(p, COULEURS[coup], l, h, trace);
}

export const glypheMain = (versDroite: boolean, taille: number): HTMLCanvasElement =>
  silhouette(mainLevee(versDroite), COULEURS.caribou, taille, taille, []);

/** Le portrait d'un joueur, de face. */
export function portrait(look: number, taille: number, ko = false): HTMLCanvasElement {
  const [c, ctx] = toile(taille, taille);
  const u = taille / 1.6;
  ctx.translate(taille / 2, taille * 0.86);
  ctx.scale(u, u);
  const regard = { x: 0, face: 1, humeur: ko ? 'ko' : 'calme', cligne: 0 } as const;
  dessinePerso(ctx, lookDe(look), REPOS, regard, true);
  return c;
}
