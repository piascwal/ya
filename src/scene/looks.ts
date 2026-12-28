import { ENCRE, PAPIER, PEAUX } from './palette';

/** L'apparence d'un personnage, déduite de sa graine : couleur, silhouette, coiffe, yeux. */
export interface Look {
  peau: string;
  accent: string;
  bras: string;
  tete: number;
  coiffe: number;
  yeux: number;
}

const NB_TETES = 4;
const NB_COIFFES = 8;
const NB_YEUX = 3;
/** Nombre de graines utiles : au-delà, les apparences se répètent. */
export const NB_LOOKS = PEAUX.length * NB_COIFFES * NB_YEUX;

export function lookDe(graine: number): Look {
  const g = Math.abs(Math.trunc(graine)) % NB_LOOKS;
  const tour = Math.floor(g / PEAUX.length);
  const peau = PEAUX[g % PEAUX.length]!;
  return {
    peau,
    bras: peau,
    accent: PEAUX[(g * 5 + 4 + tour) % PEAUX.length]!,
    tete: (g + tour) % NB_TETES,
    coiffe: (g * 3 + tour) % NB_COIFFES,
    yeux: (g + tour * 2) % NB_YEUX,
  };
}

const ANTENNE = 1;
const LOOKS_ROBOTS = Array.from({ length: NB_LOOKS }, (_, g) => g).filter(
  (g) => lookDe(g).coiffe === ANTENNE,
);
/** Les robots ont tous une antenne ; le pas de 5 mélange couleurs et silhouettes. */
export const lookRobot = (i: number): number => LOOKS_ROBOTS[(i * 5) % LOOKS_ROBOTS.length]!;

type Ctx = CanvasRenderingContext2D;

/** Remplit et cerne le tracé en cours. */
export function peint(ctx: Ctx, couleur: string, trait: number): void {
  ctx.fillStyle = couleur;
  ctx.fill();
  if (trait <= 0) return;
  ctx.strokeStyle = ENCRE;
  ctx.lineWidth = trait;
  ctx.stroke();
}

/** Rayons des coins de la tête (haut, bas) pour chaque silhouette. */
const COINS: [number, number][] = [
  [0.5, 0.42],
  [0.28, 0.28],
  [0.5, 0.2],
  [0.24, 0.46],
];

export function traceTete(ctx: Ctx, tete: number): void {
  const [h, b] = COINS[tete] ?? COINS[0]!;
  ctx.beginPath();
  ctx.roundRect(-0.5, -0.62, 1, 0.9, [h, h, b * 0.8, b * 0.8]);
}

const HAUT = -0.62;

/** Ce qui dépasse derrière la tête ; dessiné avant elle. */
export function dessineCoiffe(ctx: Ctx, l: Look, trait: number): void {
  ctx.beginPath();
  switch (l.coiffe) {
    case ANTENNE:
      ctx.moveTo(0, HAUT + 0.1);
      ctx.lineTo(0.06, HAUT - 0.24);
      ctx.strokeStyle = ENCRE;
      ctx.lineWidth = trait * 1.1;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0.07, HAUT - 0.3, 0.11, 0, 7);
      break;
    case 2: // crête
      for (let i = 0; i < 4; i++) {
        const x = -0.27 + i * 0.18;
        ctx.moveTo(x - 0.12, HAUT + 0.16);
        ctx.lineTo(x, HAUT - 0.28 + Math.abs(i - 1.5) * 0.06);
        ctx.lineTo(x + 0.12, HAUT + 0.16);
      }
      break;
    case 3: // chignon
      ctx.arc(0, HAUT - 0.08, 0.2, 0, 7);
      break;
    case 4: // oreilles
      for (const s of [-1, 1]) {
        ctx.moveTo(s * 0.46, HAUT + 0.3);
        ctx.lineTo(s * 0.4, HAUT - 0.2);
        ctx.lineTo(s * 0.1, HAUT + 0.06);
      }
      break;
    case 5: // couettes
      for (const s of [-1, 1]) {
        ctx.moveTo(s * 0.6 + 0.17, HAUT + 0.2);
        ctx.arc(s * 0.6, HAUT + 0.2, 0.17, 0, 7);
      }
      break;
    default:
      return;
  }
  peint(ctx, l.accent, trait);
}

/** Ce qui se pose sur la tête ; dessiné après elle. */
export function dessineCouvreChef(ctx: Ctx, l: Look, trait: number, deDos: boolean): void {
  if (l.coiffe === 6) {
    // bonnet
    ctx.beginPath();
    ctx.arc(0, HAUT - 0.08, 0.1, 0, 7);
    peint(ctx, PAPIER, trait);
    ctx.beginPath();
    ctx.roundRect(-0.53, HAUT - 0.03, 1.06, 0.3, [0.28, 0.28, 0.06, 0.06]);
    peint(ctx, l.accent, trait);
  } else if (l.coiffe === 7) {
    // casquette, visière devant
    if (!deDos) {
      ctx.beginPath();
      ctx.roundRect(-0.12, HAUT + 0.15, 0.86, 0.12, 0.06);
      peint(ctx, ENCRE, trait);
    }
    ctx.beginPath();
    ctx.roundRect(-0.52, HAUT - 0.05, 1.04, 0.28, [0.3, 0.3, 0.04, 0.04]);
    peint(ctx, l.accent, trait);
  }
}
