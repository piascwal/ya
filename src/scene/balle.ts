import type { Coup, Vol } from '../jeu/types';
import { DUREE_VOL_MS } from '../jeu/reglages';
import { borne, entreeSortie, melange, placesAParcourir, sortieCubique, type Point } from './geometrie';
import { ENCRE, PAPIER } from './palette';
import type { Particules } from './particules';

const TRAINEE = 16;
/** Hauteur du bond, en tailles de personnage. */
const BONDS: Record<Coup, number> = { ya: 0.25, doume: 0.1, ouzbeb: 2.1, feu: 0.1, caribou: 1.5 };

/** Le Doumé, en parts du vol : la balle touche l'avant-bras, y reste un instant, puis repart. */
const CONTACT = 0.36;
const RENVOI = 0.52;
/** L'avant-bras dressé, vu des pieds, en tailles de personnage. */
const AVANT_BRAS = { x: 1.72, y: 1.92 };

/** Donne la position à l'écran d'une place (fractionnaire) et la taille d'un personnage à cet endroit. */
export type Placeur = (siege: number) => Point & { taille: number };

/** La balle : tenue au-dessus du porteur, ou en vol le long de la table. */
export class Balle {
  visible = true;
  porteur = 0;
  /** combien le porteur a grossi : la balle flotte plus haut */
  hausse = 0;
  position: Point = { x: 0, y: 0 };
  /** vrai pendant la seule image où la balle percute l'avant-bras d'un Doumé */
  choc = false;
  private bloquee = false;
  private bras: -1 | 1 = 1;
  private vol: (Vol & { debut: number; places: number }) | null = null;
  private trainee: Point[] = [];
  private echelle = 1;

  /** `versDroite` : le côté de l'écran où part la balle, donc le bras qui la bloque. */
  lance(vol: Vol, n: number, versDroite: boolean): void {
    this.bras = versDroite ? 1 : -1;
    this.bloquee = false;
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
    this.choc = false;
    let arrive: Vol | null = null;
    if (v) {
      const t = borne((maintenant - v.debut) / DUREE_VOL_MS[v.coup], 0, 1);
      if (v.coup === 'doume' && t >= CONTACT && !this.bloquee) this.choc = this.bloquee = true;
      this.position = v.coup === 'doume' ? this.renvoi(v, t, place) : this.enVolA(v, t, place);
      if (v.coup === 'feu')
        for (let i = 0; i < 3; i++) particules.flamme(this.position.x, this.position.y, this.echelle);
      if (t >= 1) {
        arrive = v;
        this.vol = null;
      }
    } else {
      const p = place(this.porteur);
      this.echelle = p.taille;
      const cible = {
        x: p.x,
        y: p.y - p.taille * (2.45 + Math.abs(Math.sin(maintenant / 190)) * 0.28) * (1 + this.hausse * 1.25),
      };
      this.position = {
        x: melange(this.position.x, cible.x, 0.35),
        y: melange(this.position.y, cible.y, 0.35),
      };
    }
    this.trainee.unshift({ ...this.position });
    this.trainee.length = Math.min(this.trainee.length, TRAINEE);
    return arrive;
  }

  /** Trajet d'un Doumé : du dessus de la tête à l'avant-bras, l'arrêt, puis le retour à l'envoyeur. */
  private renvoi(v: Vol & { places: number }, t: number, place: Placeur): Point {
    const p = place(v.de);
    const mur = { x: p.x + this.bras * AVANT_BRAS.x * p.taille, y: p.y - AVANT_BRAS.y * p.taille };
    this.echelle = p.taille;
    if (t < CONTACT) {
      // une boucle par l'extérieur, pour arriver de face sur le bras
      const k = (t / CONTACT) ** 1.5;
      const haut = { x: p.x, y: p.y - p.taille * 2.5 };
      const large = { x: mur.x + this.bras * p.taille * 1.3, y: haut.y - p.taille * 0.3 };
      const courbe = (a: number, b: number, c: number): number =>
        (1 - k) ** 2 * a + 2 * k * (1 - k) * b + k * k * c;
      return { x: courbe(haut.x, large.x, mur.x), y: courbe(haut.y, large.y, mur.y) };
    }
    if (t < RENVOI) return mur;
    const k = sortieCubique((t - RENVOI) / (1 - RENVOI));
    const bout = this.enVolA(v, k, place);
    // on quitte le bras en douceur, sans saut entre les deux trajets
    const colle = (1 - k) ** 2;
    return { x: melange(bout.x, mur.x, colle), y: melange(bout.y, mur.y, colle) };
  }

  private enVolA(v: Vol & { places: number }, t: number, place: Placeur): Point {
    const e = v.coup === 'feu' || v.coup === 'doume' ? t : entreeSortie(t);
    let p: Point & { taille: number };
    if (v.sens === 0) {
      const a = place(v.de);
      const b = place(v.vers);
      p = { x: melange(a.x, b.x, e), y: melange(a.y, b.y, e), taille: melange(a.taille, b.taille, e) };
    } else p = place(v.de + v.places * e);
    this.echelle = p.taille;
    return { x: p.x, y: p.y - p.taille * (1 + Math.sin(Math.PI * t) * BONDS[v.coup]) };
  }

  dessine(ctx: CanvasRenderingContext2D): void {
    if (!this.visible) return;
    const r = this.echelle * 0.31;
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
