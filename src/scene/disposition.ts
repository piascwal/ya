import { angleSiege, melange, surEllipse, type Ellipse, type Point } from './geometrie';

const ETIQUETTE_PX = 30;
const ECHELLE_FOND = 0.62;

export interface Disposition {
  ellipse: Ellipse;
  taille: number;
}

/** Fait tenir la table et ses `n` personnages dans la zone de l'écran qui leur est réservée. */
export function dispose(zone: DOMRect, n: number): Disposition {
  let taille = Math.min(zone.width * 0.2, zone.height * 0.23);
  let rx = 0;
  let ry = 0;
  for (let i = 0; i < 3; i++) {
    const hautUtile = zone.height - ETIQUETTE_PX - taille * ECHELLE_FOND * 2.5;
    ry = Math.max(20, hautUtile / 2);
    rx = Math.min(zone.width / 2 - taille * 0.85, ry * 2.1);
    ry = Math.min(ry, rx * 1.12);
    taille = Math.min(taille, ((Math.PI * (rx + ry)) / n) * 0.95);
  }
  const jeu = zone.height - ETIQUETTE_PX - taille * ECHELLE_FOND * 2.5 - ry * 2;
  const y = zone.bottom - ETIQUETTE_PX - ry - Math.max(0, jeu) / 2;
  return { ellipse: { x: zone.x + zone.width / 2, y, rx, ry }, taille };
}

export interface Place extends Point {
  taille: number;
  angle: number;
}

/** Où sont les pieds d'un siège, et à quelle taille on le voit (plus petit au fond). */
export function placeDe(d: Disposition, siege: number, camera: number, n: number): Place {
  const angle = angleSiege(siege, camera, n);
  const devant = Math.sin(angle);
  const echelle = melange(ECHELLE_FOND, 1, (devant + 1) / 2) * (1 + 0.18 * Math.max(0, devant) ** 8);
  return { ...surEllipse(d.ellipse, angle), taille: d.taille * echelle, angle };
}
