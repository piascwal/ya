import { Meneur } from './meneur';
import type { Session } from './session';
import type { Action, Etat } from './types';

/** Un seul téléphone, qui passe de main en main. */
export class SessionLocale implements Session {
  readonly moi = null;
  readonly arbitre = true;
  surVue: () => void = () => {};
  private readonly meneur: Meneur;

  constructor(etat: Etat) {
    this.meneur = new Meneur(etat, { enchaine: false });
    this.meneur.surChange = () => this.surVue();
  }

  demarre(): void {
    this.meneur.demarre();
  }
  get etat(): Etat {
    return this.meneur.etat;
  }
  get chrono() {
    return this.meneur.chrono;
  }
  get enPause(): boolean {
    return this.meneur.enPause;
  }
  agis(a: Action): void {
    this.meneur.agis(a);
  }
  pause(oui: boolean): void {
    this.meneur.pause(oui);
  }
  quitte(): void {
    this.meneur.arrete();
  }
}
