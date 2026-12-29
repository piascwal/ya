import { DUREE_DECOMPTE_MS, dureeRemiseMs, preambuleMs, VICTOIRES_POUR_GAGNER } from './reglages';
import { applique } from './regles';
import type { Action, Etat } from './types';

/** Le chronomètre d'un tour, tel qu'on le transmet : il part dans `attenteMs`. */
export interface Chrono {
  attenteMs: number;
  resteMs: number;
  totalMs: number;
}

const AUTO_PERDU_MS = 5500;
const AUTO_VICTOIRE_MS = 3600;

interface Echeance {
  action: Action;
  depart: number;
  fin: number;
  total: number;
  visible: boolean;
}

/** Fait vivre une partie : applique les actions et tient le chronomètre. Seul l'appareil qui mène en a un. */
export class Meneur {
  surChange: () => void = () => {};
  private echeance: Echeance | null = null;
  private minuteur: ReturnType<typeof setTimeout> | null = null;
  private figeA: number | null = null;

  constructor(
    public etat: Etat,
    private readonly o: {
      /** en réseau, personne n'attend un doigt sur « Continuer » */
      enchaine: boolean;
      /** délai en plus pour un joueur à distance, le temps que son coup arrive */
      margeMs?: (qui: number) => number;
    },
  ) {}

  demarre(): void {
    this.programme(null);
    this.surChange();
  }

  agis(a: Action): boolean {
    return this.remplace(applique(this.etat, a, VICTOIRES_POUR_GAGNER));
  }

  /** Change l'état (action, départ ou arrivée d'un joueur). */
  remplace(e: Etat): boolean {
    if (e === this.etat) return false;
    const avant = this.etat;
    this.etat = e;
    this.programme(avant);
    this.surChange();
    return true;
  }

  get enPause(): boolean {
    return this.figeA !== null;
  }

  pause(oui: boolean): void {
    if (oui === this.enPause) return;
    if (oui) {
      this.figeA = performance.now();
      this.annule();
    } else {
      const arret = performance.now() - this.figeA!;
      this.figeA = null;
      if (this.echeance) {
        this.echeance.depart += arret;
        this.echeance.fin += arret;
        this.arme();
      }
    }
    this.surChange();
  }

  get chrono(): Chrono | null {
    const c = this.echeance;
    if (!c?.visible) return null;
    const t = this.figeA ?? performance.now();
    return { attenteMs: Math.max(0, c.depart - t), resteMs: Math.max(0, c.fin - t), totalMs: c.total };
  }

  arrete(): void {
    this.annule();
    this.echeance = null;
    this.surChange = () => {};
  }

  private annule(): void {
    if (this.minuteur) clearTimeout(this.minuteur);
    this.minuteur = null;
  }

  private arme(): void {
    this.annule();
    const c = this.echeance;
    if (!c || this.enPause) return;
    const responsable = this.etat.phase.t === 'cible' ? this.etat.phase.lanceur : this.etat.courant;
    const marge = c.visible ? (this.o.margeMs?.(responsable) ?? 0) : 0;
    this.minuteur = setTimeout(() => this.agis(c.action), Math.max(0, c.fin + marge - performance.now()));
  }

  private programme(avant: Etat | null): void {
    const e = this.etat;
    const memeTour =
      avant !== null &&
      (avant.phase === e.phase || (avant.phase.t === 'caribou' && e.phase.t === 'caribou')) &&
      avant.courant === e.courant &&
      avant.vol === e.vol &&
      avant.dernier === e.dernier;
    // la 1re main levée d'un Caribou, ou un spectateur qui arrive, ne rend pas de temps
    if (memeTour) return;
    const depart = (this.figeA ?? performance.now()) + preambuleMs(e);
    const pose = (action: Action, total: number, visible: boolean): Echeance => ({
      action,
      depart,
      fin: depart + total,
      total,
      visible,
    });
    const p = e.phase;
    const { t } = p;
    this.echeance =
      t === 'jeu' || t === 'caribou' || t === 'cible'
        ? pose({ t: 'temps' }, e.tempsMs, true)
        : t === 'decompte'
          ? pose({ t: 'suite' }, DUREE_DECOMPTE_MS, false)
          : p.t === 'remise'
            ? pose({ t: 'suite' }, dureeRemiseMs(p.touches.length, p.soulage), false)
            : t === 'perdu' && this.o.enchaine
              ? pose({ t: 'suite' }, AUTO_PERDU_MS, false)
              : t === 'victoire' && this.o.enchaine
                ? pose({ t: 'suite' }, AUTO_VICTOIRE_MS, false)
                : null;
    this.arme();
  }
}
