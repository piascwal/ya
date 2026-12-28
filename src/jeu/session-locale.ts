import { tranche } from './arbitrage';
import { Meneur } from './meneur';
import { Robots } from './robots';
import type { Session } from './session';
import type { Action, Etat } from './types';

/** Un seul téléphone : il passe de main en main, ou reste à l'unique humain face aux robots. */
export class SessionLocale implements Session {
  readonly moi: number | null;
  readonly arbitre = true;
  readonly locale = true;
  surVue: () => void = () => {};
  private readonly meneur: Meneur;
  private readonly robots: Robots;

  constructor(etat: Etat) {
    const humains = etat.joueurs.flatMap((j, i) => (j.robot ? [] : [i]));
    this.moi = humains.length === 1 ? humains[0]! : null;
    this.meneur = new Meneur(etat, { enchaine: this.moi !== null });
    this.robots = new Robots(this.meneur);
    this.meneur.surChange = () => {
      this.robots.suit();
      this.surVue();
    };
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
    const juste = this.moi === null ? a : tranche(this.etat, this.etat, a, this.moi, true);
    if (juste) this.meneur.agis(juste);
  }
  pause(oui: boolean): void {
    this.meneur.pause(oui);
  }
  quitte(): void {
    this.robots.arrete();
    this.meneur.arrete();
  }
}
