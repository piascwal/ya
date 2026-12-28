import { Acteur } from './acteur';
import { borne } from './geometrie';
import { PEAUX } from './palette';
import { dessinePerso, HAUTEUR_SOL } from './perso';
import { JOIE, KO, PRET } from './poses';

export type RoleVedette = 'ko' | 'joie';

const CHUTE_MS = 430;
const SAUT_MS = 520;

/** Un ou deux personnages en gros plan : l'éliminé qui s'écrase, ou le vainqueur qui saute. */
export class Vedette {
  private readonly acteurs: Acteur[];
  private readonly debut = performance.now();
  private pose = false;

  constructor(
    graines: number[],
    readonly role: RoleVedette,
  ) {
    this.acteurs = graines.map((g) => new Acteur(g));
    for (const a of this.acteurs) {
      a.humeur = role === 'ko' ? 'oh' : 'joie';
      a.prend(role === 'ko' ? JOIE : PRET);
    }
  }

  /** Avance ; renvoie true à l'instant où l'éliminé touche le sol. */
  avance(dt: number, maintenant: number): boolean {
    const age = maintenant - this.debut;
    let impact = false;
    if (this.role === 'ko' && !this.pose && age > CHUTE_MS) {
      this.pose = impact = true;
      for (const a of this.acteurs) {
        a.humeur = 'ko';
        a.prend(KO);
        a.impulsion('ecrase', -16);
      }
    }
    if (this.role === 'joie')
      this.acteurs.forEach((a, i) => a.prend((Math.floor(age / (SAUT_MS / 2)) + i) % 2 ? PRET : JOIE));
    for (const a of this.acteurs) a.avance(dt, maintenant);
    return impact;
  }

  dessine(ctx: CanvasRenderingContext2D, zone: DOMRect, maintenant: number): void {
    const n = this.acteurs.length;
    const taille = Math.min(zone.width / (n * 2.3), zone.height / 2.9);
    // couché, le corps dépasse sous ses pieds
    const sol = zone.bottom - taille * (this.role === 'ko' ? 0.8 : 0.35);
    const age = maintenant - this.debut;
    const chute = this.role === 'ko' ? 1 - borne(age / CHUTE_MS, 0, 1) ** 2 : 0;
    const saut = this.role === 'joie' ? Math.abs(Math.sin((age / SAUT_MS) * Math.PI)) * 0.5 : 0;
    this.acteurs.forEach((a, i) => {
      const x = zone.x + (zone.width * (i + 0.5)) / n - (this.role === 'ko' ? taille * 0.7 : 0);
      ctx.save();
      ctx.translate(x, sol - taille * (HAUTEUR_SOL + saut) - chute * (sol + taille));
      ctx.scale(taille, taille);
      const regard = { x: 0, face: 1, humeur: a.humeur, cligne: 0 };
      dessinePerso(ctx, a.look, a.pose, regard);
      ctx.restore();
      if (this.pose) this.etourdi(ctx, x + taille * 1.35, sol - taille * 1.05, taille, maintenant);
    });
  }

  private etourdi(ctx: CanvasRenderingContext2D, x: number, y: number, taille: number, t: number): void {
    for (let i = 0; i < 3; i++) {
      const a = t / 330 + (i * Math.PI * 2) / 3;
      const r = taille * (0.09 + 0.03 * Math.sin(a));
      ctx.fillStyle = PEAUX[(i * 2 + 2) % PEAUX.length]!;
      ctx.beginPath();
      for (let k = 0; k < 10; k++) {
        const b = (k * Math.PI) / 5 + t / 400;
        const d = k % 2 ? r * 0.45 : r;
        const px = x + Math.cos(a) * taille * 0.42 + Math.cos(b) * d;
        const py = y + Math.sin(a) * taille * 0.13 + Math.sin(b) * d;
        if (k) ctx.lineTo(px, py);
        else ctx.moveTo(px, py);
      }
      ctx.fill();
    }
  }
}
