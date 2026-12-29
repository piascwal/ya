import { chuteCadeau, FRAPPE_CADEAU_MS, instantSoulage, nomMalus } from '../jeu/reglages';
import type { Etat, Phase } from '../jeu/types';
import { Acteur } from './acteur';
import { dessineCouronne, dessineEtoile } from './etoiles';
import { borne, entreeSortie, melange, sortieCubique, type Point } from './geometrie';
import { POLICE_NOM } from './habillage';
import { COULEURS, ENCRE, PAPIER } from './palette';
import { dessinePerso, HAUTEUR_SOL } from './perso';
import { ESQUIVE, JOIE, poseElan, poseGeste, PRET, REPOS } from './poses';

type Ctx = CanvasRenderingContext2D;

/** Place d'un personnage dans la grille, en largeurs de tête : le cadeau au-dessus, les étiquettes dessous. */
const CASE = { largeur: 2.15, hauteur: 4.25, sol: 3.25 };
const TAILLE_MAX = 120;
/** Le cadeau quitte le gagnant, puis reste suspendu au-dessus de sa victime : on a le temps de voir qui. */
const VOL_MS = 480;
const SUSPENS_MS = 420;
const HAUT_SUSPENDU = 2.62;
const HAUT_TETE = 1.75;
const ENVOL_MS = 1000;

interface Personnage {
  acteur: Acteur;
  nom: string;
  /** malus après la remise */
  malus: number;
  moi: boolean;
}

export interface Choc extends Point {
  type: 'cadeau' | 'soulage';
  taille: number;
  moi: boolean;
}

/** Le gagnant offre ses malus : un cadeau s'écrase sur chaque victime, puis lui-même en perd un. */
export class Remise {
  private readonly debut = performance.now();
  private readonly gagnant: Personnage;
  private readonly victimes: Personnage[];
  private readonly soulage: boolean;
  private tombes = 0;
  private libere = false;

  constructor(e: Etat, p: Extract<Phase, { t: 'remise' }>, moi: number | null) {
    const personnage = (i: number): Personnage => {
      const { look, nom, malus } = e.joueurs[i]!;
      return { acteur: new Acteur(look), nom, malus, moi: i === moi };
    };
    this.gagnant = personnage(p.vainqueur);
    this.victimes = p.touches.map(personnage);
    this.soulage = p.soulage;
    this.gagnant.acteur.humeur = 'joie';
    this.gagnant.acteur.frappe(poseElan('feu', true), poseGeste('feu', true), 260, 700, null);
  }

  /** Avance ; renvoie ce qui vient de se passer : un cadeau s'écrase, ou le malus du gagnant s'envole. */
  avance(dt: number, zone: DOMRect, maintenant: number): Choc[] {
    const age = maintenant - this.debut;
    const chocs: Choc[] = [];
    const n = this.victimes.length;
    this.victimes.forEach(({ acteur }, i) => {
      if (i < this.tombes) return;
      const chute = chuteCadeau(i, n);
      if (age > chute - SUSPENS_MS && acteur.humeur !== 'oh') {
        acteur.humeur = 'oh';
        acteur.prend(ESQUIVE);
      }
      if (age < chute + FRAPPE_CADEAU_MS) return;
      this.tombes = i + 1;
      acteur.humeur = 'ko';
      acteur.prend(REPOS);
      acteur.impulsion('ecrase', -15);
      acteur.impulsion('tete', i % 2 ? 5 : -5);
      chocs.push(this.choc('cadeau', i + 1, zone));
    });
    if (this.soulage && !this.libere && age > instantSoulage(n)) {
      this.libere = true;
      this.gagnant.acteur.prend(JOIE, 900, PRET);
      this.gagnant.acteur.impulsion('saut', 8);
      chocs.push(this.choc('soulage', 0, zone));
    }
    for (const { acteur } of [this.gagnant, ...this.victimes]) acteur.avance(dt, maintenant);
    return chocs;
  }

  private choc(type: Choc['type'], rang: number, zone: DOMRect): Choc {
    const { taille, places } = this.grille(zone);
    const p = places[rang]!;
    const moi = [this.gagnant, ...this.victimes][rang]!.moi;
    return { type, x: p.x, y: p.y - taille * HAUT_TETE, taille, moi };
  }

  /** Les plus grands personnages possibles : le gagnant seul sur son rang, ou en tête de tous les autres. */
  private grille(zone: DOMRect): { taille: number; places: Point[] } {
    const n = this.victimes.length;
    let mieux = { taille: 0, colonnes: 1, seul: true };
    for (let colonnes = 1; colonnes <= n + 1; colonnes++)
      for (const seul of [true, false]) {
        const rangs = seul ? 1 + Math.ceil(n / colonnes) : Math.ceil((n + 1) / colonnes);
        const taille = Math.min(
          TAILLE_MAX,
          zone.width / colonnes / CASE.largeur,
          zone.height / rangs / CASE.hauteur,
        );
        if (taille > mieux.taille) mieux = { taille, colonnes, seul };
      }
    const { taille, colonnes, seul } = mieux;
    const rangees: number[] = seul ? [1] : [];
    for (let reste = seul ? n : n + 1; reste > 0; reste -= colonnes) rangees.push(Math.min(reste, colonnes));
    const haut = zone.y + (zone.height - rangees.length * CASE.hauteur * taille) / 2;
    const pas = Math.min(zone.width / colonnes, CASE.largeur * taille * 1.35);
    const places = rangees.flatMap((nb, r) =>
      Array.from({ length: nb }, (_, c) => ({
        x: zone.x + zone.width / 2 + (c - (nb - 1) / 2) * pas,
        y: haut + (r * CASE.hauteur + CASE.sol) * taille,
      })),
    );
    return { taille, places };
  }

  dessine(ctx: Ctx, zone: DOMRect, maintenant: number): void {
    const age = maintenant - this.debut;
    const n = this.victimes.length;
    const { taille, places } = this.grille(zone);
    const chezLui = places[0]!;
    this.projecteur(ctx, chezLui, taille, maintenant);
    this.perso(ctx, this.gagnant, chezLui, taille, maintenant, this.soulage && !this.libere ? 1 : 0, 1);
    this.victimes.forEach((v, i) => {
      const depuis = age - chuteCadeau(i, n) - FRAPPE_CADEAU_MS;
      this.perso(ctx, v, places[i + 1]!, taille, maintenant, 0, depuis / 320);
      if (depuis > 0) this.etiquette(ctx, places[i + 1]!, taille, nomMalus(v.malus), depuis);
    });
    this.victimes.forEach((_, i) =>
      this.cadeau(ctx, chezLui, places[i + 1]!, taille, age - chuteCadeau(i, n)),
    );
    if (!this.libere) return;
    const envol = age - instantSoulage(n);
    this.etiquette(ctx, chezLui, taille, '−1 malus', envol);
    this.envol(ctx, chezLui, taille, envol / ENVOL_MS);
  }

  /** Le gagnant se tient dans la lumière : on sait de qui viennent les cadeaux. */
  private projecteur(ctx: Ctx, p: Point, taille: number, t: number): void {
    ctx.save();
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = PAPIER;
    ctx.translate(p.x, p.y - taille * 1.15);
    ctx.rotate(t / 1800);
    ctx.beginPath();
    for (let k = 0; k < 24; k++) {
      const a = (k * Math.PI) / 12;
      const r = taille * (k % 2 ? 1.02 : 1.25);
      ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.fill();
    ctx.restore();
  }

  /** `enPlus` : étoiles à montrer au-delà de ses malus ; `derniere` : arrivée de la dernière, de 0 à 1. */
  private perso(
    ctx: Ctx,
    q: Personnage,
    p: Point,
    taille: number,
    t: number,
    enPlus: number,
    derniere: number,
  ): void {
    const { acteur } = q;
    const etoiles = derniere > 0 ? q.malus + enPlus : q.malus - 1;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.globalAlpha = 0.18;
    ctx.fillStyle = ENCRE;
    ctx.beginPath();
    ctx.ellipse(0, 0, taille * 0.62, taille * 0.15, 0, 0, 7);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.translate(0, -(HAUTEUR_SOL + acteur.pose.saut) * taille);
    ctx.scale(taille, taille);
    dessineCouronne(ctx, etoiles, t, false, derniere);
    const regard = { x: 0, face: 1, humeur: acteur.humeur, cligne: acteur.cligne(t) };
    dessinePerso(ctx, acteur.look, acteur.pose, regard);
    dessineCouronne(ctx, etoiles, t, true, derniere);
    ctx.restore();
    this.pastille(ctx, q.nom.toUpperCase(), p.x, p.y + taille * 0.34, taille, q.moi ? PAPIER : ENCRE);
  }

  private pastille(ctx: Ctx, texte: string, x: number, y: number, taille: number, fond: string): void {
    const px = borne(taille * 0.27, 9, 20);
    ctx.save();
    ctx.font = POLICE_NOM(px);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const l = ctx.measureText(texte).width + px * 1.1;
    ctx.translate(x, y);
    const e = Math.min(1, (taille * CASE.largeur) / l);
    ctx.scale(e, e);
    ctx.fillStyle = fond;
    ctx.beginPath();
    ctx.roundRect(-l / 2, -px * 0.8, l, px * 1.6, px * 0.45);
    ctx.fill();
    ctx.fillStyle = fond === ENCRE ? PAPIER : ENCRE;
    ctx.fillText(texte, 0, px * 0.06);
    ctx.restore();
  }

  /** Le nouvel état du joueur, tamponné sous son nom. */
  private etiquette(ctx: Ctx, p: Point, taille: number, texte: string, depuis: number): void {
    const k = borne((depuis - 180) / 160, 0, 1);
    if (k <= 0) return;
    ctx.save();
    ctx.globalAlpha = k;
    ctx.translate(p.x, p.y + taille * 0.76);
    ctx.rotate(-0.05);
    const e = melange(2.2, 1, sortieCubique(k));
    ctx.scale(e, e);
    this.pastille(ctx, texte, 0, 0, taille, COULEURS.ya);
    ctx.restore();
  }

  /** `t` : temps par rapport à la chute. Le paquet part du gagnant, hésite au-dessus de la tête, et tombe. */
  private cadeau(ctx: Ctx, de: Point, vers: Point, taille: number, t: number): void {
    const vol = borne((t + SUSPENS_MS + VOL_MS) / VOL_MS, 0, 1);
    const chute = borne(t / FRAPPE_CADEAU_MS, 0, 1) ** 2;
    if (vol <= 0 || chute >= 1) return;
    const k = entreeSortie(vol);
    const depart = { x: de.x + taille * 0.9, y: de.y - taille * 1.3 };
    const x = melange(depart.x, vers.x, k);
    const haut = vers.y - taille * melange(HAUT_SUSPENDU, HAUT_TETE, chute);
    const y = melange(depart.y, haut, k) - Math.sin(Math.PI * k) * taille * 0.8;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(vol < 1 ? (1 - k) * -4 : chute ? 0 : Math.sin(t / 45) * 0.12);
    const e = taille * 0.62 * (0.4 + 0.6 * k);
    ctx.scale(e, e * (1 + chute * 0.25));
    dessineCadeau(ctx);
    ctx.restore();
  }

  /** L'étoile du gagnant se décroche et file vers le haut en tournoyant. */
  private envol(ctx: Ctx, p: Point, taille: number, k: number): void {
    if (k >= 1) return;
    const x = p.x + taille * (0.6 * k + Math.sin(k * 14) * 0.25);
    const y = p.y - taille * (1.9 + sortieCubique(k) * 2.6);
    ctx.save();
    ctx.globalAlpha = 1 - k ** 3;
    dessineEtoile(ctx, { x, y }, taille * (0.3 - 0.12 * k), k * 16);
    ctx.restore();
  }
}

/** Un paquet cadeau d'une unité de côté, avec son nœud. */
function dessineCadeau(ctx: Ctx): void {
  ctx.lineJoin = 'round';
  ctx.lineWidth = 0.09;
  ctx.strokeStyle = ENCRE;
  const boite = (couleur: string, x: number, y: number, l: number, h: number): void => {
    ctx.fillStyle = couleur;
    ctx.beginPath();
    ctx.rect(x, y, l, h);
    ctx.fill();
    ctx.stroke();
  };
  boite(COULEURS.doume, -0.45, -0.25, 0.9, 0.75);
  boite(COULEURS.ya, -0.1, -0.25, 0.2, 0.75);
  boite(COULEURS.doume, -0.54, -0.42, 1.08, 0.24);
  boite(COULEURS.ya, -0.1, -0.42, 0.2, 0.24);
  ctx.fillStyle = COULEURS.ya;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(s * 0.2, -0.56, 0.2, 0.11, s * -0.5, 0, 7);
    ctx.fill();
    ctx.stroke();
  }
}
