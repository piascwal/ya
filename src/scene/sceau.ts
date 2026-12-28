import { DUREE_SCELLE_MS } from '../jeu/reglages';
import { Acteur } from './acteur';
import { POLICE_LARGE } from './fond';
import { borne, melange, sortieCubique, sortieRebond, type Point } from './geometrie';
import { dessineBois, dessineLien, DUREE_LIEN_MS, mainEcran } from './lien';
import { COULEURS, ENCRE, PAPIER } from './palette';
import { dessinePerso, HAUTEUR_SOL } from './perso';
import { mainLevee, poseElan, poseGeste, PRET } from './poses';
import type { Flanc } from './membres';

type Ctx = CanvasRenderingContext2D;

/** Le déroulé, en millisecondes : la table s'éteint, chacun entre, les mains se lient, le caribou est scellé. */
const NOIR = 180;
const LANCEUR = 330;
const ENTREES = [560, 880] as const;
const GLISSE_MS = 330;
/** après son entrée, le voisin lève la main, puis la liaison part */
const LEVE = 170;
const LIE = 330;
const SCELLE = 1560;
const SORTIE_MS = 330;
const GRAND_LANCEUR = 1.35;
const ECART = 2.05;
const RAYONS = 12;

interface Voisin {
  acteur: Acteur;
  cote: Flanc;
  entree: number;
  leve: boolean;
}

/** Le clou du jeu : gros plan sur le lanceur et ses deux voisins, dont les mains se lient à ses bois. */
export class Sceau {
  private readonly debut = performance.now();
  private readonly lanceur: Acteur;
  private readonly voisins: Voisin[];
  private pose = false;
  private scelle = false;

  /** `gauche` et `droite` : les voisins, tels qu'on les voit à l'écran. */
  constructor(lanceur: number, gauche: number, droite: number) {
    this.lanceur = new Acteur(lanceur);
    this.lanceur.prend(poseElan('caribou', true));
    this.lanceur.humeur = 'effort';
    this.voisins = [gauche, droite].map((g, i) => {
      const acteur = new Acteur(g);
      acteur.prend(PRET);
      return { acteur, cote: i ? 1 : -1, entree: ENTREES[i]!, leve: false };
    });
  }

  get fini(): boolean {
    return performance.now() - this.debut >= DUREE_SCELLE_MS;
  }

  /** Avance ; renvoie true à l'instant où la liaison se referme. */
  avance(dt: number, maintenant: number): boolean {
    const age = maintenant - this.debut;
    if (!this.pose && age > LANCEUR + 120) {
      this.pose = true;
      this.lanceur.prend(poseGeste('caribou', true));
      this.lanceur.impulsion('saut', 4);
    }
    for (const v of this.voisins)
      if (!v.leve && age > v.entree + LEVE) {
        v.leve = true;
        v.acteur.prend(mainLevee(v.cote < 0));
        v.acteur.humeur = 'oh';
      }
    for (const a of [this.lanceur, ...this.voisins.map((v) => v.acteur)]) a.avance(dt, maintenant);
    if (this.scelle || age < SCELLE) return false;
    this.scelle = true;
    this.lanceur.humeur = 'joie';
    this.lanceur.impulsion('ecrase', -13);
    for (const v of this.voisins) {
      v.acteur.humeur = 'joie';
      v.acteur.impulsion('saut', 5);
    }
    return true;
  }

  /** Le milieu du gros plan, d'où part le choc. */
  centre(zone: DOMRect): Point {
    return { x: zone.x + zone.width / 2, y: zone.y + zone.height * 0.44 };
  }

  /** Dessine par-dessus la table. `table` : où se trouve le lanceur, point de départ et de retour. */
  dessine(ctx: Ctx, l: number, h: number, zone: DOMRect, table: Point, maintenant: number): void {
    const age = maintenant - this.debut;
    if (age < NOIR) return;
    const loin = Math.hypot(l, h);
    const entree = sortieCubique(borne((age - NOIR) / 300, 0, 1));
    const reste = 1 - borne((age - DUREE_SCELLE_MS + SORTIE_MS) / SORTIE_MS, 0, 1) ** 2;
    ctx.save();
    ctx.beginPath();
    ctx.arc(table.x, table.y, loin * Math.min(entree, reste), 0, 7);
    ctx.clip();
    const c = this.centre(zone);
    this.decor(ctx, l, h, c, age);
    const taille = Math.min(zone.width / 5.9, zone.height / 4.4);
    const sol = c.y + taille * 1.25;
    this.scene(ctx, c.x, sol, taille, age, maintenant);
    this.tampon(ctx, c.x, sol + taille * 0.95, Math.min(zone.width * 0.86, taille * 5), age);
    ctx.restore();
  }

  private decor(ctx: Ctx, l: number, h: number, c: Point, age: number): void {
    const loin = Math.hypot(l, h);
    ctx.fillStyle = ENCRE;
    ctx.fillRect(0, 0, l, h);
    const crue = sortieCubique(borne((age - SCELLE) / 280, 0, 1));
    if (crue > 0) {
      ctx.fillStyle = COULEURS.caribou;
      ctx.beginPath();
      ctx.arc(c.x, c.y, loin * crue, 0, 7);
      ctx.fill();
    }
    // avant le choc, les rayons convergent ; après, ils tournent
    const tension = borne((age - LANCEUR) / (SCELLE - LANCEUR), 0, 1);
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(age / (crue > 0 ? 1500 : 4200));
    ctx.fillStyle = crue > 0 ? PAPIER : COULEURS.caribou;
    ctx.globalAlpha = crue > 0 ? 0.36 : 0.22 * tension;
    ctx.beginPath();
    for (let i = 0; i < RAYONS; i++) {
      const a = (i / RAYONS) * Math.PI * 2;
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, loin, a, a + (Math.PI / RAYONS) * (crue > 0 ? 1 : 0.25 + tension * 0.5));
    }
    ctx.fill();
    ctx.restore();
  }

  private scene(ctx: Ctx, cx: number, sol: number, taille: number, age: number, t: number): void {
    const grand = taille * GRAND_LANCEUR;
    const monte = sortieRebond(borne((age - LANCEUR + 100) / 300, 0, 1));
    const ici = { x: cx, y: sol + (1 - monte) * grand * 4 };
    const places = this.voisins.map((v) => {
      const e = sortieRebond(borne((age - v.entree) / GLISSE_MS, 0, 1));
      return { x: cx + v.cote * taille * melange(6, ECART, e), y: sol + taille * 0.1 };
    });
    this.perso(ctx, this.lanceur, ici, grand, 0);
    const pousse = age > SCELLE ? sortieRebond(borne((age - SCELLE) / 300, 0, 1)) : 0;
    for (const f of [-1, 1] as const)
      dessineBois(ctx, mainEcran(this.lanceur, ici, grand, f), f, grand, pousse);
    this.voisins.forEach((v, i) => this.perso(ctx, v.acteur, places[i]!, taille, -v.cote));
    this.voisins.forEach((v, i) => {
      const part = (age - v.entree - LIE) / DUREE_LIEN_MS;
      const de = mainEcran(v.acteur, places[i]!, taille, -v.cote as Flanc);
      dessineLien(ctx, de, mainEcran(this.lanceur, ici, grand, v.cote), taille, part, t);
    });
  }

  private perso(ctx: Ctx, a: Acteur, p: Point, taille: number, x: number): void {
    ctx.save();
    ctx.translate(p.x, p.y - (HAUTEUR_SOL + a.pose.saut) * taille);
    ctx.scale(taille, taille);
    dessinePerso(ctx, a.look, a.pose, { x, face: 1, humeur: a.humeur, cligne: 0 });
    ctx.restore();
  }

  private tampon(ctx: Ctx, x: number, y: number, largeur: number, age: number): void {
    const k = borne((age - SCELLE - 60) / 170, 0, 1);
    if (k <= 0) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.05);
    ctx.font = POLICE_LARGE;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const e = (largeur / ctx.measureText('SCELLÉ').width) * melange(2.4, 1, sortieCubique(k));
    ctx.scale(e, e);
    ctx.globalAlpha = k;
    ctx.fillStyle = ENCRE;
    ctx.fillText('SCELLÉ', 0, 0);
    ctx.restore();
  }
}
