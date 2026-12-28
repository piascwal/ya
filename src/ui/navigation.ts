import type { Session } from '../jeu/session';
import type { Scene } from '../scene/scene';
import type { Hote } from '../reseau/hote';
import type { Client } from '../reseau/client';

/** Les écrans du jeu, et comment passer de l'un à l'autre. */
export interface Navigation {
  readonly scene: Scene;
  /**
   * Remplace l'écran affiché ; `ferme` est appelé quand on le quitte, sauf si l'écran
   * suivant donne le même `ferme` : c'est alors la même activité qui continue.
   */
  affiche(ecran: HTMLElement, ferme?: () => void): void;
  titre(message?: string): void;
  equipe(): void;
  coups(): void;
  partie(session: Session, retour: () => void): void;
  wifi(code?: string): void;
  salon(reseau: Hote | Client): void;
}
