import { DUREE_VOL_MS, NOMS_COUPS } from '../jeu/reglages';
import type { Etat, Vol } from '../jeu/types';
import { COULEURS, ENCRE } from './palette';
import { JOIE, KO, mainLevee, poseElan, poseGeste, PRET, REPOS } from './poses';
import type { Flanc } from './membres';
import type { Scene } from './scene';
import { Vedette } from './vedette';

const ELAN_MS = 75;
const TENUE_GESTE_MS = 620;
const FORCES = { ya: 5, doume: 13, ouzbeb: 6, feu: 15, caribou: 9 } as const;

/** Vers où part la balle, à l'écran, quand le siège la lance dans ce sens. */
function versDroite(scene: Scene, v: Vol): boolean {
  if (v.sens === 0) return scene.place(v.vers).x > scene.place(v.de).x;
  return -Math.sin(scene.place(v.de).angle) * v.sens > 0;
}

function joueVol(scene: Scene, e: Etat, v: Vol): void {
  const droite = versDroite(scene, v);
  const lanceur = scene.acteurs[v.de];
  // Ya et Boule de feu : la main opposée balaie vers l'arrivée ; Doumé : la main du côté où l'on renvoie
  const balaie = v.coup === 'ya' || v.coup === 'feu';
  const main: Flanc | null = balaie ? (droite ? -1 : 1) : null;
  lanceur?.frappe(poseElan(v.coup, droite), poseGeste(v.coup, droite), ELAN_MS, TENUE_GESTE_MS, main);
  if (lanceur) lanceur.humeur = 'effort';
  const cible = scene.acteurs[v.vers];
  if (cible && v.vers !== v.de) cible.humeur = 'oh';
  scene.balle.lance(v, e.joueurs.length);
  scene.fond.ecrit(NOMS_COUPS[v.coup].toUpperCase(), droite);
  scene.inonde(COULEURS[v.coup], v.de);
  scene.secoue(FORCES[v.coup] * 0.5);
}

/** La balle arrive : choc, éclats, et le nouveau porteur se met en garde. */
export function recoitBalle(scene: Scene, v: Vol): void {
  const a = scene.acteurs[v.vers];
  a?.prend(PRET);
  a?.impulsion('ecrase', -9);
  if (a) a.humeur = 'calme';
  const { x, y } = scene.balle.position;
  scene.particules.impact(x, y, ENCRE, scene.place(v.vers).taille * 0.6, v.coup === 'feu' ? 22 : 12);
  scene.secoue(FORCES[v.coup]);
}

function posesCaribou(scene: Scene, e: Etat): void {
  const p = e.phase;
  if (p.t !== 'caribou' && p.t !== 'cible') return;
  scene.acteurs[p.lanceur]?.prend(poseGeste('caribou', true));
  if (p.t !== 'caribou') return;
  const ici = scene.place(p.lanceur).x;
  for (const [qui, ok] of [
    [p.gauche, p.okG],
    [p.droite, p.okD],
  ] as const) {
    scene.acteurs[qui]?.prend(ok ? mainLevee(scene.place(qui).x < ici) : PRET);
  }
}

function vedettes(e: Etat): Vedette | null {
  const p = e.phase;
  if (p.t === 'perdu')
    return new Vedette(
      p.qui.map((i) => e.joueurs[i]!.look),
      'ko',
    );
  if (p.t === 'victoire' || p.t === 'malus' || p.t === 'fin')
    return new Vedette([e.joueurs[p.vainqueur]!.look], 'joie');
  return null;
}

/** Joue à l'écran le passage d'un état du jeu au suivant. `centre` : le siège à garder en bas. */
export function presente(scene: Scene, avant: Etat | null, e: Etat, centre: number): void {
  const p = e.phase;
  const table = p.t === 'jeu' || p.t === 'caribou' || p.t === 'cible' || p.t === 'decompte';
  scene.peuple(e.joueurs);
  scene.sens = e.sens;
  const nouveauVol = e.vol !== null && e.vol !== avant?.vol && p.t === 'jeu' && avant !== null;
  scene.regarde(centre, nouveauVol ? DUREE_VOL_MS[e.vol!.coup] * 1.25 : 380);
  if (avant?.phase.t !== p.t) {
    scene.vedette = vedettes(e);
    scene.fond.rayons = p.t === 'victoire' || p.t === 'fin';
  } else if (p.t === 'perdu' && avant.phase !== p) scene.vedette = vedettes(e);
  scene.cibles = p.t === 'cible' ? e.joueurs.flatMap((j, i) => (j.elimine ? [] : [i])) : [];
  if (!table) return;
  scene.piste.depart = e.premier ? Math.PI / 2 : null;
  if (nouveauVol) return joueVol(scene, e, e.vol!);
  e.joueurs.forEach((j, i) => {
    const a = scene.acteurs[i]!;
    a.humeur = 'calme';
    a.prend(j.elimine ? KO : i === e.courant ? PRET : REPOS);
  });
  scene.balle.porteur = e.courant;
  if (p.t === 'caribou' || p.t === 'cible') {
    if (avant?.phase.t === 'jeu') {
      scene.fond.ecrit('CARIBOU', true);
      scene.inonde(COULEURS.caribou, e.courant);
      scene.secoue(12);
    }
    posesCaribou(scene, e);
    if (p.t === 'cible') scene.secoue(10);
  } else if (e.premier) scene.inonde(COULEURS.ya);
}

/** Tout le monde saute : salon plein, attente joyeuse. */
export function fete(scene: Scene, siege: number): void {
  const a = scene.acteurs[siege];
  a?.prend(JOIE, 420);
  a?.impulsion('saut', 7);
  if (a) a.humeur = 'joie';
}
