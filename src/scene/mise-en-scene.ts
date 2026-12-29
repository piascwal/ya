import { DUREE_VOL_MS, NOMS_COUPS } from '../jeu/reglages';
import type { Etat, Vol } from '../jeu/types';
import { COULEURS, ENCRE } from './palette';
import { JOIE, KO, mainSurTete, poseElan, poseGeste, PRET, REPOS } from './poses';
import { Bois } from './bois';
import type { Flanc } from './membres';
import type { Scene } from './scene';
import { Remise } from './remise';
import { Sceau } from './sceau';
import { Vedette } from './vedette';

const ELAN_MS = 75;
const TENUE_GESTE_MS = 620;
/** Doumé : le bras descend, puis se dresse juste avant que la balle ne tombe dessus. */
const ELAN_DOUME_MS = 110;
const RETARD_DOUME_MS = 420;
/** Caribou : le temps de tâter sa tête sans bois, avant d'attendre les mains. */
const APPEL_CARIBOU_MS = 360;
const FORCES = { ya: 5, doume: 13, ouzbeb: 6, feu: 15, caribou: 9 } as const;

/** Vers où part la balle, à l'écran, quand le siège la lance dans ce sens. */
function versDroite(scene: Scene, v: Vol): boolean {
  const ecart = scene.place(v.vers).x - scene.place(v.de).x;
  // un Doumé fait mur du côté où l'on voit repartir la balle, même pour qui est assis sur le côté
  if (v.sens === 0 || (v.coup === 'doume' && Math.abs(ecart) > 4)) return ecart > 0;
  return -Math.sin(scene.place(v.de).angle) * v.sens > 0;
}

function joueVol(scene: Scene, e: Etat, v: Vol): void {
  const droite = versDroite(scene, v);
  const lanceur = scene.acteurs[v.de];
  // Ya et Boule de feu : la main opposée balaie vers l'arrivée ; Doumé : la main du côté où l'on renvoie
  const balaie = v.coup === 'ya' || v.coup === 'feu';
  const main: Flanc | null = balaie ? (droite ? -1 : 1) : null;
  const elan = v.coup === 'doume' ? ELAN_DOUME_MS : ELAN_MS;
  const [prepare, geste] =
    v.coup === 'caribou'
      ? [PRET, poseGeste('feu', droite)]
      : [poseElan(v.coup, droite), poseGeste(v.coup, droite)];
  lanceur?.frappe(prepare, geste, elan, TENUE_GESTE_MS, main);
  if (lanceur) lanceur.humeur = 'effort';
  // après un Caribou, les voisins ont encore le bras en l'air
  if (v.coup === 'caribou')
    e.joueurs.forEach((j, i) => i !== v.de && !j.elimine && scene.acteurs[i]?.prend(REPOS));
  const cible = scene.acteurs[v.vers];
  if (cible && v.vers !== v.de) cible.humeur = 'oh';
  scene.balle.lance(v, e.joueurs.length, droite);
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

type Caribou = Extract<Etat['phase'], { t: 'caribou' }>;

/** Les voisins qui ont répondu viennent coller leur main sur la tête du lanceur : ce sont ses bois. */
function formeBois(scene: Scene, p: Caribou): void {
  if (scene.bois?.lanceur !== p.lanceur) scene.bois = new Bois(p.lanceur);
  const gaucheAGauche = scene.place(p.gauche).x <= scene.place(p.droite).x;
  for (const [qui, ok, cote] of [
    [p.gauche, p.okG, gaucheAGauche ? -1 : 1],
    [p.droite, p.okD, gaucheAGauche ? 1 : -1],
  ] as const) {
    if (ok) scene.bois.vient(qui, cote);
    scene.acteurs[qui]?.prend(ok ? mainSurTete(scene.bois.cote(qui) === -1) : PRET);
  }
}

/** La seconde main vient de se poser : le caribou est complet. */
function scelle(scene: Scene, avant: Caribou, e: Etat): void {
  const { lanceur, gauche, droite } = avant;
  formeBois(scene, { ...avant, okG: true, okD: true });
  const look = (i: number): number => e.joueurs[i]!.look;
  const [g, d] = scene.bois?.cote(gauche) === -1 ? [gauche, droite] : [droite, gauche];
  scene.sceau = new Sceau(look(lanceur), look(g), look(d));
}

function lanceCaribou(scene: Scene, lanceur: number): void {
  scene.fond.ecrit('CARIBOU', true);
  scene.inonde(COULEURS.caribou, lanceur);
  scene.secoue(12);
  const [elan, coup] = [poseElan('caribou', true), poseGeste('caribou', true)];
  scene.acteurs[lanceur]?.frappe(elan, coup, APPEL_CARIBOU_MS, Infinity, null);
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

/**
 * Joue à l'écran le passage d'un état du jeu au suivant. `centre` : le siège à garder en bas ;
 * `moi` : le joueur de cet appareil, s'il n'est pas partagé.
 */
export function presente(
  scene: Scene,
  avant: Etat | null,
  e: Etat,
  centre: number,
  moi: number | null = null,
): void {
  const p = e.phase;
  const table = p.t === 'jeu' || p.t === 'caribou' || p.t === 'cible' || p.t === 'decompte';
  scene.peuple(e.joueurs);
  scene.sens = e.sens;
  const nouveauVol = e.vol !== null && e.vol !== avant?.vol && p.t === 'jeu' && avant !== null;
  // après un Doumé, on regarde le blocage avant de tourner la table
  const retard = nouveauVol && e.vol!.coup === 'doume' ? RETARD_DOUME_MS : 0;
  scene.regarde(centre, nouveauVol && !retard ? DUREE_VOL_MS[e.vol!.coup] * 1.25 : 380, retard);
  if (avant?.phase.t !== p.t) {
    scene.vedette = vedettes(e);
    scene.remise = p.t === 'remise' ? new Remise(e, p, moi) : null;
    scene.fond.rayons = p.t === 'victoire' || p.t === 'fin';
  } else if (p.t === 'perdu' && avant.phase !== p) scene.vedette = vedettes(e);
  scene.cibles = p.t === 'cible' ? e.joueurs.flatMap((j, i) => (j.elimine ? [] : [i])) : [];
  if (p.t !== 'cible') scene.sceau = null;
  if (p.t !== 'cible' && p.t !== 'caribou') scene.bois?.libere();
  if (!table) {
    scene.bois = null;
    return;
  }
  scene.piste.depart = e.premier ? Math.PI / 2 : null;
  if (nouveauVol) return joueVol(scene, e, e.vol!);
  e.joueurs.forEach((j, i) => {
    const a = scene.acteurs[i]!;
    a.humeur = 'calme';
    a.prend(j.elimine ? KO : i === e.courant ? PRET : REPOS);
  });
  scene.balle.porteur = e.courant;
  if (p.t === 'caribou' || p.t === 'cible') {
    scene.acteurs[p.lanceur]?.prend(poseGeste('caribou', true));
    if (avant?.phase.t === 'jeu') lanceCaribou(scene, p.lanceur);
    if (p.t === 'caribou') formeBois(scene, p);
    else if (avant?.phase.t === 'caribou') scelle(scene, avant.phase, e);
  } else if (e.premier) scene.inonde(COULEURS.ya);
}

/** Tout le monde saute : salon plein, attente joyeuse. */
export function fete(scene: Scene, siege: number): void {
  const a = scene.acteurs[siege];
  a?.prend(JOIE, 420);
  a?.impulsion('saut', 7);
  if (a) a.humeur = 'joie';
}
