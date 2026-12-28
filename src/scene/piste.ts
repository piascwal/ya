import type { Sens } from '../jeu/types';
import { melange, type Ellipse } from './geometrie';
import { ENCRE } from './palette';

const TOUR = Math.PI * 2;
const NB_CHEVRONS = 20;
const VITESSE = 1.15;

/** La piste au centre de la table : des chevrons qui défilent dans le sens du jeu. */
export class Piste {
  private decalage = 0;
  private sens = 1;
  /** angle du porteur quand il doit choisir le sens : les chevrons partent alors des deux côtés */
  depart: number | null = null;

  avance(dt: number, sens: Sens): void {
    this.sens = melange(this.sens, sens, Math.min(1, dt * 14));
    this.decalage += dt * VITESSE * (this.depart === null ? this.sens : 1);
  }

  dessine(ctx: CanvasRenderingContext2D, e: Ellipse): void {
    const r = e.rx * 0.66;
    const large = e.rx * 0.27;
    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.scale(1, e.ry / e.rx);
    ctx.globalAlpha = 0.16;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, 7);
    ctx.lineWidth = large;
    ctx.strokeStyle = ENCRE;
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = ENCRE;
    ctx.lineWidth = large * 0.27;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const pas = TOUR / NB_CHEVRONS;
    const avancee = ((this.decalage % pas) + pas) % pas;
    if (this.depart === null)
      for (let i = 0; i < NB_CHEVRONS; i++) this.chevron(ctx, i * pas + avancee, r, large, this.sens);
    else
      for (let i = 0; i < NB_CHEVRONS / 2 - 1; i++)
        for (const s of [1, -1]) this.chevron(ctx, this.depart + s * (i * pas + avancee), r, large, s);
    ctx.restore();
  }

  private chevron(ctx: CanvasRenderingContext2D, a: number, r: number, large: number, sens: number): void {
    ctx.save();
    ctx.rotate(a);
    ctx.translate(r, 0);
    const demi = large * 0.3;
    ctx.beginPath();
    ctx.moveTo(-demi, -demi * 0.8 * sens);
    ctx.lineTo(0, demi * 0.6 * sens);
    ctx.lineTo(demi, -demi * 0.8 * sens);
    ctx.stroke();
    ctx.restore();
  }
}
