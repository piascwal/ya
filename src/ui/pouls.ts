import type { Chrono } from '../jeu/meneur';
import { bruits } from '../moteur/bruitages';
import { borne, melange } from '../scene/geometrie';

const BATTEMENT_LENT_MS = 560;
const BATTEMENT_VITE_MS = 120;

/** Le temps du tour, et son battement de cœur qui s'accélère. */
export class Pouls {
  private depart = 0;
  private fin = 0;
  private actif = false;
  private fige: number | null = null;
  private prochain = 0;

  regle(c: Chrono | null, pause: boolean): void {
    const t = performance.now();
    this.actif = c !== null;
    if (!c) return;
    this.depart = t + c.attenteMs;
    this.fin = this.depart + Math.max(0, c.resteMs - c.attenteMs);
    this.total = c.totalMs;
    this.fige = pause ? t : null;
    this.prochain = Math.max(this.prochain, this.depart);
  }
  private total = 1;

  /** Part de temps écoulée, ou null tant que le tour n'a pas commencé. Bat au passage. */
  part(): number | null {
    if (!this.actif) return null;
    const t = this.fige ?? performance.now();
    if (t < this.depart) return null;
    const p = borne(1 - (this.fin - t) / this.total, 0, 1);
    if (this.fige === null && t >= this.prochain && p < 1) {
      bruits.battement(p);
      this.prochain = t + melange(BATTEMENT_LENT_MS, BATTEMENT_VITE_MS, p);
    }
    return p;
  }
}
