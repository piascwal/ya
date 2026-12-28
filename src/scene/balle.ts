import type { Coup, Vol } from '../jeu/types';
import { DUREE_VOL_MS } from '../jeu/reglages';
import { borne, entreeSortie, melange, placesAParcourir, sortieRebond, type Point } from './geometrie';
import { ENCRE, PAPIER } from './palette';
import type { Particules } from './particules';

const TRAINEE = 16;
/** Hauteur du bond, en tailles de personnage. */
const BONDS: Record<Coup, number> = { ya: 0.25, doume: 0.1, ouzbeb: 2.1, feu: 0.1, caribou: 1.5 };

/** Donne la position à l'écran d'une place (fractionnaire) et la taille d'un personnage à cet endroit. */
export type Placeur = (siege: number) => Point & { taille: number };

/** La balle : tenue au-dessus du porteur, ou en vol le long de la table. */
export class Balle {
  visible = true;
  porteur = 0;
  position: Point = { x: 0, y: 0 };
  private vol: (Vol & { debut: number; places: number }) | null = null;
  private trainee: Point[] = [];
  private echelle = 1;

  lance(vol: Vol, n: number): void {
    const places = vol.sens === 0 ? 0 : placesAParcourir(vol.de, vol.vers, vol.sens, n);
    this.vol = { ...vol, debut: performance.now(), places };
    this.porteur = vol.vers;
  }

  get enVol(): boolean {
    return this.vol !== null;
  }

  /** Le siège qui vient de lancer la balle, pendant son vol. */
  get lanceur(): number | null {
    return this.vol?.de ?? null;
  }

  /** Place survolée en ce moment (pour faire baisser les têtes), ou null. */
  survole(maintenant: number): number | null {
    const v = this.vol;
    if (!v || v.sens === 0) return null;
    return v.de + v.places * borne((maintenant - v.debut) / DUREE_VOL_MS[v.coup], 0, 1);
  }

  /** Avance la balle ; renvoie le vol qui vient d'arriver, sinon null. */
  avance(maintenant: number, place: Placeur, particules: Particules): Vol | null {
    const v = this.vol;
    let arrive: Vol | null = null;
    if (v) {
      const t = borne((maintenant - v.debut) / DUREE_VOL_MS[v.coup], 0, 1);
      this.position = this.enVolA(v, t, place);
      if (v.coup === 'feu')
        for (let i = 0; i < 3; i++) particules.flamme(this.position.x, this.position.y, this.echelle);
      if (t >= 1) {
        arrive = v;
        this.vol = null;
      }
    } else {
      const p = place(this.porteur);
      this.echelle = p.taille;
      const cible = { x: p.x, y: p.y - p.taille * (1.78 + Math.abs(Math.sin(maintenant / 190)) * 0.28) };
      this.position = {
        x: melange(this.position.x, cible.x, 0.35),
        y: melange(this.position.y, cible.y, 0.35),
      };
    }
    this.trainee.unshift({ ...this.position });
    this.trainee.length = Math.min(this.trainee.length, TRAINEE);
    return arrive;
  }

  private enVolA(v: Vol & { places: number }, t: number, place: Placeur): Point {
    const e = v.coup === 'doume' ? sortieRebond(t) : v.coup === 'feu' ? t : entreeSortie(t);
    let p: Point & { taille: number };
    if (v.sens === 0) {
      const a = place(v.de);
      const b = place(v.vers);
      p = { x: melange(a.x, b.x, e), y: melange(a.y, b.y, e), taille: melange(a.taille, b.taille, e) };
    } else p = place(v.de + v.places * e);
    this.echelle = p.taille;
    return { x: p.x, y: p.y - p.taille * (0.95 + Math.sin(Math.PI * t) * BONDS[v.coup]) };
  }

  dessine(ctx: CanvasRenderingContext2D): void {
    if (!this.visible) return;
    const r = this.echelle * 0.27;
    if (this.vol) {
      ctx.fillStyle = PAPIER;
      for (let i = this.trainee.length - 1; i > 0; i--) {
        const p = this.trainee[i]!;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r * (1 - i / TRAINEE), 0, 7);
        ctx.fill();
      }
    }
    const { x, y } = this.position;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, 7);
    ctx.fillStyle = this.vol?.coup === 'feu' ? '#ffe066' : PAPIER;
    ctx.fill();
    ctx.lineWidth = r * 0.3;
    ctx.strokeStyle = ENCRE;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, y, r * 0.52, -2.6, -1.5);
    ctx.lineCap = 'round';
    ctx.lineWidth = r * 0.2;
    ctx.stroke();
  }
}
