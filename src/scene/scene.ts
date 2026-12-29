import type { Joueur, Sens, Vol } from '../jeu/types';
import { Acteur } from './acteur';
import { Balle } from './balle';
import { Bois, mainEcran } from './bois';
import { dispose, placeDe, type Disposition, type Place } from './disposition';
import { Fond } from './fond';
import { borne, plusProche, sortieCubique } from './geometrie';
import { dessineActeur, dessineEtiquette, dessineFleche } from './habillage';
import { lookDe } from './looks';
import { COULEURS, ENCRE, PAPIER } from './palette';
import { Particules } from './particules';
import { Piste } from './piste';
import { ESQUIVE } from './poses';
import type { Choc, Remise } from './remise';
import type { Sceau } from './sceau';
import type { Vedette } from './vedette';

const DPR_MAX = 2;
const IMAGE_MAX_S = 0.05;
const NOMS_TOUS_MAX = 9;
const calme = matchMedia('(prefers-reduced-motion: reduce)');

interface Voyage {
  de: number;
  vers: number;
  debut: number;
  duree: number;
}

/** Le décor animé, sous toute l'interface : fond, table, personnages, balle et effets. */
export class Scene {
  readonly fond = new Fond();
  readonly balle = new Balle();
  readonly piste = new Piste();
  readonly particules = new Particules();
  acteurs: Acteur[] = [];
  joueurs: Joueur[] = [];
  sens: Sens = 1;
  /** élément de la page qui réserve la place de la table ; null : pas de table */
  zone: HTMLElement | null = null;
  vedette: Vedette | null = null;
  /** le gros plan du Caribou, par-dessus la table */
  sceau: Sceau | null = null;
  /** la remise des malus, entre deux manches */
  remise: Remise | null = null;
  /** les voisins venus coller leurs mains sur la tête du lanceur d'un Caribou */
  bois: Bois | null = null;
  /** personnages désignables, marqués d'une flèche */
  cibles: number[] = [];
  avecNoms = true;
  surArrivee: (v: Vol) => void = () => {};
  surImpact: () => void = () => {};
  surContact: () => void = () => {};
  surScelle: () => void = () => {};
  surRemise: (c: Choc) => void = () => {};
  /** part du temps écoulée à cet instant, ou null */
  chrono: () => number | null = () => null;

  private readonly ctx: CanvasRenderingContext2D;
  private largeur = 0;
  private hauteur = 0;
  private voyage: Voyage = { de: 0, vers: 0, debut: 0, duree: 1 };
  private secousse = 0;
  private derniere = performance.now();
  private disposition: Disposition | null = null;

  constructor(canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d', { alpha: false })!;
    const ajuste = (): void => {
      const dpr = Math.min(DPR_MAX, devicePixelRatio || 1);
      this.largeur = innerWidth;
      this.hauteur = innerHeight;
      canvas.width = Math.round(this.largeur * dpr);
      canvas.height = Math.round(this.hauteur * dpr);
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    addEventListener('resize', ajuste);
    ajuste();
    const boucle = (t: number): void => {
      this.image(t);
      requestAnimationFrame(boucle);
    };
    requestAnimationFrame(boucle);
  }

  /** Met à jour les personnages autour de la table (sans recréer ceux qui n'ont pas changé). */
  peuple(joueurs: Joueur[]): void {
    this.acteurs = joueurs.map((j, i) => {
      const a = this.acteurs[i];
      if (!a) return new Acteur(j.look);
      a.look = lookDe(j.look);
      return a;
    });
    this.joueurs = joueurs;
  }

  /** Tourne la table pour amener un siège en bas de l'écran, au plus court. */
  regarde(siege: number, duree: number, retard = 0): void {
    const n = this.joueurs.length || 1;
    const de = this.camera(performance.now());
    const debut = performance.now() + retard;
    this.voyage = { de, vers: plusProche(siege, de, n), debut, duree: Math.max(1, duree) };
  }

  /** Repart d'une scène nue : chaque écran n'allume que ce dont il a besoin. */
  vide(zone: HTMLElement | null): void {
    this.zone = zone;
    this.vedette = this.sceau = this.bois = this.remise = null;
    this.cibles = [];
    this.chrono = () => null;
    this.fond.rayons = false;
    this.piste.depart = null;
    this.balle.visible = false;
    this.surArrivee = () => {};
    this.surImpact = this.surContact = this.surScelle = this.surRemise = () => {};
  }

  secoue(force: number): void {
    if (!calme.matches) this.secousse = Math.max(this.secousse, force);
  }

  place(siege: number): Place {
    const n = this.joueurs.length || 1;
    const d = this.disposition ?? dispose(new DOMRect(0, 0, this.largeur, this.hauteur), n);
    return placeDe(d, siege, this.camera(performance.now()), n);
  }

  /** Où se tient vraiment un personnage : à sa place, ou auprès du lanceur d'un Caribou. */
  position(siege: number): Place {
    const ici = this.place(siege);
    if (!this.bois) return ici;
    const la = this.place(this.bois.lanceur);
    const tete = la.taille * (1 + (this.acteurs[this.bois.lanceur]?.pose.grand ?? 0));
    return this.bois.deplace(siege, ici, la, tete, this.largeur, performance.now());
  }

  /** Le personnage sous le doigt, parmi ceux donnés, ou null. */
  sous(x: number, y: number, parmi: number[]): number | null {
    let mieux: number | null = null;
    let min = Infinity;
    for (const i of parmi) {
      const p = this.position(i);
      const d = Math.hypot(x - p.x, (y - (p.y - p.taille)) * 0.7);
      if (d < Math.max(34, p.taille * 0.8) && d < min) {
        min = d;
        mieux = i;
      }
    }
    return mieux;
  }

  inonde(couleur: string, siege: number | null = null): void {
    const p = siege === null ? { x: this.largeur / 2, y: this.hauteur * 0.45 } : this.balle.position;
    this.fond.inonde(couleur, p.x, p.y);
  }

  private camera(t: number): number {
    const v = this.voyage;
    return v.de + (v.vers - v.de) * sortieCubique(borne((t - v.debut) / v.duree, 0, 1));
  }

  private image(t: number): void {
    const maintenant = performance.now();
    const dt = Math.min(IMAGE_MAX_S, Math.max(0, (t - this.derniere) / 1000));
    this.derniere = t;
    const zone = this.zone?.isConnected ? this.zone.getBoundingClientRect() : null;
    this.disposition = zone && this.joueurs.length ? dispose(zone, this.joueurs.length) : null;
    this.fond.temps = this.chrono();
    this.particules.avance(dt);
    this.secousse *= Math.exp(-dt * 9);
    const { ctx, largeur: l, hauteur: h } = this;
    ctx.save();
    if (this.secousse > 0.3)
      ctx.translate((Math.random() - 0.5) * 2 * this.secousse, (Math.random() - 0.5) * 2 * this.secousse);
    const e = this.disposition?.ellipse;
    this.fond.dessine(ctx, l, h, maintenant, {
      x: e?.x ?? l / 2,
      y: e ? e.y - e.ry * 0.1 : h * 0.4,
      largeur: e ? Math.min(e.x, l - e.x) * 2 : l,
      hauteur: e ? e.ry * 1.7 : h * 0.3,
    });
    if (this.vedette && zone) {
      if (this.vedette.avance(dt, maintenant)) {
        this.secoue(22);
        this.particules.impact(l / 2, zone.bottom - zone.height * 0.15, PAPIER, zone.height * 0.12, 20);
        this.surImpact();
      }
      this.vedette.dessine(ctx, zone, maintenant);
    } else if (this.remise && zone) {
      for (const c of this.remise.avance(dt, zone, maintenant)) this.frappeMalus(c);
      this.remise.dessine(ctx, zone, maintenant);
    } else if (this.disposition) {
      this.table(this.disposition, dt, maintenant);
      if (this.sceau && zone) this.grosPlan(this.sceau, zone, dt, maintenant);
    }
    this.particules.dessine(ctx);
    ctx.restore();
  }

  /** Un malus vient de tomber sur quelqu'un, ou de quitter le gagnant. */
  private frappeMalus(c: Choc): void {
    if (c.type === 'cadeau') this.secoue(c.moi ? 20 : 9);
    this.particules.impact(c.x, c.y, c.type === 'cadeau' ? COULEURS.doume : COULEURS.ya, c.taille * 0.5, 18);
    this.surRemise(c);
  }

  private grosPlan(s: Sceau, zone: DOMRect, dt: number, maintenant: number): void {
    if (s.avance(dt, maintenant)) {
      const c = s.centre(zone);
      this.secoue(26);
      this.particules.impact(c.x, c.y, COULEURS.caribou, Math.min(zone.width, zone.height) * 0.14, 34);
      this.surScelle();
    }
    const p = this.position(this.bois?.lanceur ?? this.balle.porteur);
    s.dessine(this.ctx, this.largeur, this.hauteur, zone, { x: p.x, y: p.y - p.taille }, maintenant);
    if (s.fini) this.sceau = null;
  }

  /** Une main vient de claquer sur la tête du lanceur. */
  private colle(maintenant: number): void {
    const { bois } = this;
    if (!bois) return;
    for (const i of bois.contacts(maintenant)) {
      const p = this.position(i);
      const main = mainEcran(this.acteurs[i]!, p, p.taille, bois.cote(i) === -1 ? 1 : -1);
      this.particules.impact(main.x, main.y, PAPIER, p.taille * 0.55, 16);
      this.acteurs[bois.lanceur]?.impulsion('ecrase', -6);
      this.secoue(10);
      this.surContact();
    }
    if (bois.fini) this.bois = null;
  }

  private table(d: Disposition, dt: number, maintenant: number): void {
    const n = this.joueurs.length;
    this.piste.avance(dt, this.sens);
    if (this.piste.depart !== null) this.piste.depart = this.place(this.balle.porteur).angle;
    this.piste.dessine(this.ctx, d.ellipse);
    this.balle.hausse = this.acteurs[this.balle.porteur]?.pose.grand ?? 0;
    const arrive = this.balle.avance(maintenant, (s) => this.position(s), this.particules);
    const survol = this.balle.survole(maintenant);
    const rang = this.joueurs.map((_, i) => ({ i, p: this.position(i) })).sort((a, b) => a.p.y - b.p.y);
    for (const { i, p } of rang) {
      const a = this.acteurs[i]!;
      if (survol !== null && this.baisseLaTete(i, survol, n)) a.prend(ESQUIVE, 130);
      a.avance(dt, maintenant);
      dessineActeur(this.ctx, a, p, this.joueurs[i]!, this.balle.position, maintenant);
    }
    this.colle(maintenant);
    for (const { i, p } of rang) if (this.nomVisible(i, n)) dessineEtiquette(this.ctx, p, this.joueurs[i]!);
    if (!this.sceau)
      for (const i of this.cibles) dessineFleche(this.ctx, this.position(i), maintenant, ENCRE);
    this.balle.dessine(this.ctx);
    if (this.balle.choc) this.bloque();
    if (arrive) this.surArrivee(arrive);
  }

  /** La balle s'écrase sur l'avant-bras d'un Doumé. */
  private bloque(): void {
    const siege = this.balle.lanceur;
    if (siege === null) return;
    const { x, y } = this.balle.position;
    this.particules.impact(x, y, PAPIER, this.place(siege).taille * 0.8, 22);
    this.acteurs[siege]?.impulsion('biceps', this.acteurs[siege].pose.biceps * 14);
    this.acteurs[siege]?.impulsion('grand', 3);
    this.secoue(15);
  }

  private baisseLaTete(i: number, survol: number, n: number): boolean {
    const ecart = Math.abs(((((i - survol) % n) + n * 1.5) % n) - n / 2);
    return ecart < 0.6 && i !== this.balle.porteur && i !== this.balle.lanceur && !this.joueurs[i]!.elimine;
  }

  private nomVisible(i: number, n: number): boolean {
    if (!this.avecNoms) return false;
    if (this.bois?.cote(i)) return false;
    if (n <= NOMS_TOUS_MAX || i === this.balle.porteur) return true;
    return Math.sin(this.place(i).angle) > 0.75;
  }
}
