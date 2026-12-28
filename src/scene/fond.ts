import { borne, sortieCubique } from './geometrie';
import { COULEURS, ENCRE, PAPIER } from './palette';

type Ctx = CanvasRenderingContext2D;

const DUREE_CRUE_MS = 420;
const MOT_ENTREE_MS = 150;
const MOT_TENUE_MS = 520;
const MOT_SORTIE_MS = 190;
export const POLICE_LARGE = "900 extra-expanded 100px 'Anybody Variable', sans-serif";

interface Crue {
  couleur: string;
  x: number;
  y: number;
  debut: number;
}

interface Mot {
  texte: string;
  versDroite: boolean;
  debut: number;
  largeur: number;
}

/** Où écrire le nom du coup : derrière la table. */
export interface PlaceMot {
  x: number;
  y: number;
  largeur: number;
  hauteur: number;
}

/** L'arrière-plan : la couleur du coup qui inonde l'écran, le temps qui monte, et le nom du coup. */
export class Fond {
  private base: string = COULEURS.ya;
  private crues: Crue[] = [];
  private mot: Mot | null = null;
  /** part de temps écoulée, de 0 à 1 ; null : pas de chronomètre */
  temps: number | null = null;
  rayons = false;

  get couleur(): string {
    return this.crues.at(-1)?.couleur ?? this.base;
  }

  inonde(couleur: string, x: number, y: number): void {
    if (couleur !== this.couleur) this.crues.push({ couleur, x, y, debut: performance.now() });
  }

  ecrit(texte: string, versDroite: boolean): void {
    this.mot = { texte, versDroite, debut: performance.now(), largeur: 0 };
  }

  dessine(ctx: Ctx, l: number, h: number, maintenant: number, place: PlaceMot): void {
    ctx.fillStyle = this.base;
    ctx.fillRect(0, 0, l, h);
    for (const c of this.crues) {
      const t = borne((maintenant - c.debut) / DUREE_CRUE_MS, 0, 1);
      const loin = Math.hypot(Math.max(c.x, l - c.x), Math.max(c.y, h - c.y));
      ctx.beginPath();
      ctx.arc(c.x, c.y, Math.max(0, loin * sortieCubique(t)), 0, 7);
      ctx.fillStyle = c.couleur;
      ctx.fill();
      if (t >= 1) this.base = c.couleur;
    }
    this.crues = this.crues.filter((c) => maintenant - c.debut < DUREE_CRUE_MS);
    if (this.rayons) this.dessineRayons(ctx, l, h, maintenant);
    this.dessineTemps(ctx, l, h, maintenant);
    this.dessineMot(ctx, maintenant, place);
  }

  private dessineRayons(ctx: Ctx, l: number, h: number, maintenant: number): void {
    const r = Math.hypot(l, h);
    const n = 11;
    ctx.save();
    ctx.translate(l / 2, h * 0.45);
    ctx.rotate(maintenant / 5200);
    ctx.globalAlpha = 0.28;
    ctx.fillStyle = PAPIER;
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, r, a, a + Math.PI / n);
    }
    ctx.fill();
    ctx.restore();
  }

  /** Le temps est une marée sombre : quand elle atteint le haut de l'écran, c'est perdu. */
  private dessineTemps(ctx: Ctx, l: number, h: number, maintenant: number): void {
    if (this.temps === null) return;
    const t = borne(this.temps, 0, 1);
    const pente = Math.min(l, h) * 0.05 * Math.sin(maintenant / 260);
    const y = h * (1 - t);
    const urgence = borne((t - 0.6) / 0.4, 0, 1);
    ctx.globalAlpha = 0.2 + urgence * (0.16 + 0.12 * Math.sin(maintenant / 45));
    ctx.fillStyle = ENCRE;
    ctx.beginPath();
    ctx.moveTo(0, y + pente);
    ctx.lineTo(l, y - pente);
    ctx.lineTo(l, h);
    ctx.lineTo(0, h);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  private dessineMot(ctx: Ctx, maintenant: number, { x, y, largeur: l, hauteur }: PlaceMot): void {
    const m = this.mot;
    if (!m) return;
    const age = maintenant - m.debut;
    if (age > MOT_ENTREE_MS + MOT_TENUE_MS + MOT_SORTIE_MS) {
      this.mot = null;
      return;
    }
    ctx.save();
    ctx.font = POLICE_LARGE;
    if (!m.largeur) m.largeur = ctx.measureText(m.texte).width || 1;
    const entree = sortieCubique(borne(age / MOT_ENTREE_MS, 0, 1));
    const sortie = borne((age - MOT_ENTREE_MS - MOT_TENUE_MS) / MOT_SORTIE_MS, 0, 1) ** 2;
    const ey = Math.min(hauteur / 74, ((l * 0.96) / m.largeur) * 2.6);
    // large, mais sans écraser les lettres quand la table est basse
    const large = Math.min(l * 0.96, m.largeur * ey * 2);
    const s = m.versDroite ? 1 : -1;
    // le mot s'étire depuis le côté du départ, puis file du côté où part la balle
    ctx.translate(x - (s * large) / 2 + s * large * 1.1 * sortie, y);
    const ex = (large / m.largeur) * entree * (1 + sortie * 0.4);
    ctx.scale(ex, ey);
    ctx.textAlign = s > 0 ? 'left' : 'right';
    ctx.fillStyle = PAPIER;
    ctx.fillText(m.texte, 0, 36);
    ctx.restore();
  }
}
