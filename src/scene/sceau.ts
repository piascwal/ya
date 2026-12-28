import { DUREE_SCELLE_MS } from '../jeu/reglages';
import { Acteur } from './acteur';
import { ECART_VOISIN, TAILLE_VOISIN } from './bois';
import { dessineEsprit } from './esprit';
import { POLICE_LARGE } from './fond';
import { borne, melange, sortieCubique, sortieRebond, type Point } from './geometrie';
import type { Flanc } from './membres';
import { COULEURS, ENCRE, PAPIER } from './palette';
import { dessinePerso, HAUTEUR_SOL } from './perso';
import { mainSurTete, poseGeste } from './poses';

type Ctx = CanvasRenderingContext2D;

/**
 * Le déroulé, en millisecondes. On voit d'abord, à la table, la seconde main se coller ; puis la nuit tombe
 * sur les trois joueurs, la tension monte, et l'esprit du caribou jaillit de la tête et des mains.
 */
const NUIT = 430;
const TENSION = 750;
const SCELLE = 1350;
const POUSSE_MS = 480;
const BRAME = 1980;
const BRAME_MS = 620;
const SORTIE_MS = 330;
const RAYONS = 12;
const ONDES = 3;
const TAILLE_ESPRIT = 0.98;
/** Il flotte assez haut pour que les mains ne cachent pas son museau. */
const HAUTEUR_ESPRIT = 0.3;

/** Le clou du jeu : gros plan sur le lanceur, coiffé des mains de ses deux voisins. */
export class Sceau {
  private readonly debut = performance.now();
  private readonly lanceur: Acteur;
  private readonly voisins: { acteur: Acteur; cote: Flanc }[];
  private scelle = false;

  /** `gauche` et `droite` : les voisins, tels qu'on les voit à l'écran. */
  constructor(lanceur: number, gauche: number, droite: number) {
    const acteur = (graine: number, pose: ReturnType<typeof poseGeste>): Acteur => {
      const a = new Acteur(graine);
      a.prend(pose);
      a.humeur = 'effort';
      return a;
    };
    this.lanceur = acteur(lanceur, poseGeste('caribou', true));
    this.voisins = [
      { acteur: acteur(gauche, mainSurTete(true)), cote: -1 },
      { acteur: acteur(droite, mainSurTete(false)), cote: 1 },
    ];
  }

  get fini(): boolean {
    return performance.now() - this.debut >= DUREE_SCELLE_MS;
  }

  /** Avance ; renvoie true à l'instant où l'esprit jaillit. */
  avance(dt: number, maintenant: number): boolean {
    const age = maintenant - this.debut;
    for (const a of [this.lanceur, ...this.voisins.map((v) => v.acteur)]) a.avance(dt, maintenant);
    if (this.scelle || age < SCELLE) return false;
    this.scelle = true;
    this.lanceur.humeur = 'joie';
    this.lanceur.impulsion('ecrase', -8);
    for (const { acteur } of this.voisins) acteur.humeur = 'oh';
    return true;
  }

  private mesures(zone: DOMRect): { x: number; sol: number; taille: number } {
    const taille = Math.min(zone.width / 4.7, zone.height / 6.3);
    return { x: zone.x + zone.width / 2, sol: zone.y + zone.height / 2 + taille * 2.1, taille };
  }

  /** Le sommet du crâne, d'où part l'esprit. */
  centre(zone: DOMRect): Point {
    const { x, sol, taille } = this.mesures(zone);
    return { x, y: sol - taille * 1.95 };
  }

  /** Dessine par-dessus la table. `table` : où se trouve le lanceur, point de départ et de retour. */
  dessine(ctx: Ctx, l: number, h: number, zone: DOMRect, table: Point, maintenant: number): void {
    const age = maintenant - this.debut;
    if (age < NUIT) return;
    const loin = Math.hypot(l, h);
    const entree = sortieCubique(borne((age - NUIT) / 300, 0, 1));
    const sortie = borne((age - DUREE_SCELLE_MS + SORTIE_MS) / SORTIE_MS, 0, 1);
    ctx.save();
    ctx.beginPath();
    ctx.arc(table.x, table.y, loin * Math.min(entree, 1 - sortie ** 2), 0, 7);
    ctx.clip();
    const c = this.centre(zone);
    const { x, sol, taille } = this.mesures(zone);
    this.decor(ctx, l, h, c, age);
    this.esprit(ctx, c, taille, age, sortie, maintenant);
    this.joueurs(ctx, x, sol, taille, age);
    this.tampon(ctx, x, sol + taille * 0.62, Math.min(zone.width * 0.8, taille * 3.6), age);
    ctx.restore();
  }

  private decor(ctx: Ctx, l: number, h: number, c: Point, age: number): void {
    const loin = Math.hypot(l, h);
    ctx.fillStyle = ENCRE;
    ctx.fillRect(0, 0, l, h);
    const tension = borne((age - NUIT) / (SCELLE - NUIT), 0, 1);
    const libere = age > SCELLE;
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(age / (libere ? 2200 : 4200));
    ctx.fillStyle = COULEURS.caribou;
    ctx.globalAlpha = libere ? 0.42 : 0.22 * tension;
    ctx.beginPath();
    for (let i = 0; i < RAYONS; i++) {
      const a = (i / RAYONS) * Math.PI * 2;
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, loin, a, a + (Math.PI / RAYONS) * (libere ? 1 : 0.2 + tension * 0.5));
    }
    ctx.fill();
    // le jaillissement : un disque clair qui traverse l'écran
    const onde = borne((age - SCELLE) / 380, 0, 1);
    if (onde > 0 && onde < 1) {
      ctx.globalAlpha = 1 - onde;
      ctx.fillStyle = PAPIER;
      ctx.beginPath();
      ctx.arc(0, 0, loin * 0.8 * sortieCubique(onde), 0, 7);
      ctx.fill();
    }
    ctx.restore();
  }

  private esprit(ctx: Ctx, c: Point, taille: number, age: number, sortie: number, t: number): void {
    const pousse = borne((age - SCELLE) / POUSSE_MS, 0, 1);
    if (pousse <= 0) return;
    const b = borne((age - BRAME) / BRAME_MS, 0, 1);
    const ouvre = Math.sin(Math.PI * b) ** 0.6;
    const e =
      taille * TAILLE_ESPRIT * Math.max(0.05, sortieRebond(pousse)) * (1 + ouvre * 0.07 + sortie * 0.5);
    const tremble = ouvre * taille * 0.035;
    ctx.save();
    ctx.translate(
      c.x + Math.sin(t / 420) * taille * 0.05 + Math.sin(t / 17) * tremble,
      c.y - taille * HAUTEUR_ESPRIT * pousse - sortie * taille * 1.2,
    );
    ctx.scale(e, e);
    ctx.rotate(Math.sin(t / 520) * 0.03);
    for (let i = 0; i < ONDES && b > 0 && b < 1; i++) {
      const o = borne(b * 1.6 - i * 0.25, 0, 1);
      ctx.globalAlpha = (1 - o) * 0.7;
      ctx.strokeStyle = PAPIER;
      ctx.lineWidth = 0.09;
      ctx.beginPath();
      ctx.arc(0, -0.8, 0.3 + o * 3.2, 0, 7);
      ctx.stroke();
    }
    ctx.globalAlpha = 1 - sortie;
    dessineEsprit(ctx, ouvre, t);
    ctx.restore();
  }

  private joueurs(ctx: Ctx, x: number, sol: number, taille: number, age: number): void {
    const tension = age < SCELLE ? borne((age - TENSION) / (SCELLE - TENSION), 0, 1) : 0;
    const dx = Math.sin(age / 13) * tension * taille * 0.05;
    this.perso(ctx, this.lanceur, { x: x + dx, y: sol }, taille, 0);
    for (const { acteur, cote } of this.voisins) {
      const p = { x: x + dx + cote * ECART_VOISIN * taille, y: sol };
      this.perso(ctx, acteur, p, taille * TAILLE_VOISIN, -cote);
    }
  }

  private perso(ctx: Ctx, a: Acteur, p: Point, taille: number, x: number): void {
    ctx.save();
    ctx.translate(p.x, p.y - (HAUTEUR_SOL + a.pose.saut) * taille);
    ctx.scale(taille, taille);
    dessinePerso(ctx, a.look, a.pose, { x, face: 1, humeur: a.humeur, cligne: 0 });
    ctx.restore();
  }

  private tampon(ctx: Ctx, x: number, y: number, largeur: number, age: number): void {
    const k = borne((age - BRAME) / 170, 0, 1);
    if (k <= 0) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.04);
    ctx.font = POLICE_LARGE;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const e = (largeur / ctx.measureText('CARIBOU').width) * melange(2.4, 1, sortieCubique(k));
    ctx.scale(e, e * 1.15);
    ctx.globalAlpha = k;
    ctx.fillStyle = PAPIER;
    ctx.fillText('CARIBOU', 0, 0);
    ctx.restore();
  }
}
