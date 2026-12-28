import type { Chrono } from './meneur';
import type { Action, Etat } from './types';

/** Une partie vue par l'interface, qu'elle se joue sur ce téléphone ou en réseau. */
export interface Session {
  readonly etat: Etat;
  readonly chrono: Chrono | null;
  readonly enPause: boolean;
  /** le siège de cet appareil ; null : un seul téléphone pour toute la table */
  readonly moi: number | null;
  /** peut arbitrer : NON, contestation, manche suivante */
  readonly arbitre: boolean;
  surVue: () => void;
  agis(a: Action): void;
  pause(oui: boolean): void;
  quitte(): void;
}
