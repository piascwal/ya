import type { Chrono } from './meneur';
import type { Action, Etat } from './types';

/** Une partie vue par l'interface, qu'elle se joue sur ce téléphone ou en réseau. */
export interface Session {
  readonly etat: Etat;
  readonly chrono: Chrono | null;
  readonly enPause: boolean;
  /** le siège de cet appareil ; null : un seul téléphone pour plusieurs humains */
  readonly moi: number | null;
  /** tout se passe sur cet appareil : on peut arrêter le temps sans gêner personne */
  readonly locale: boolean;
  /** peut arbitrer : NON, contestation, manche suivante */
  readonly arbitre: boolean;
  surVue: () => void;
  agis(a: Action): void;
  pause(oui: boolean): void;
  quitte(): void;
}
