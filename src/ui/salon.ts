import { lienInvitation } from '@piascwal/lan-kit';
import qrcode from 'qrcode-generator';
import { JOUEURS_MAX, JOUEURS_MIN } from '../jeu/reglages';
import type { Client } from '../reseau/client';
import type { Hote } from '../reseau/hote';
import { bruits } from '../moteur/bruitages';
import { fete } from '../scene/mise-en-scene';
import { COULEURS, ENCRE, PAPIER } from '../scene/palette';
import { barre, boutonRond, principal, second, zone } from './composants';
import { h } from './dom';
import { feuilleRegles } from './feuilles';
import type { Navigation } from './navigation';
import { prefs } from './prefs';
import { montreTable, permutable } from './table';

const MARGE_QR = 2;

function dessineQr(texte: string): HTMLCanvasElement {
  const qr = qrcode(0, 'M');
  qr.addData(texte);
  qr.make();
  const n = qr.getModuleCount();
  const c = h('canvas', { role: 'img', 'aria-label': 'QR code pour rejoindre la table' });
  c.width = c.height = n + MARGE_QR * 2;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = PAPIER;
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.fillStyle = ENCRE;
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) if (qr.isDark(y, x)) ctx.fillRect(x + MARGE_QR, y + MARGE_QR, 1, 1);
  return c;
}

function invitation(hote: Hote): HTMLElement {
  const lien = lienInvitation(location.href, hote.code);
  const partage = second(
    'Inviter',
    () => {
      const envoi = navigator.share
        ? navigator.share({ title: 'YA', url: lien })
        : navigator.clipboard.writeText(lien).then(() => partage.replaceChildren('Lien copié'));
      envoi.catch(() => {});
    },
    'lien',
  );
  return h(
    'div',
    { class: 'invitation large' },
    dessineQr(lien),
    h('div', {}, h('strong', {}, hote.code), partage),
  );
}

/** Compléter la table avec des robots. */
function reglageRobots(hote: Hote): { el: HTMLElement; montre: () => void } {
  const nombre = h('output', {});
  const moins = boutonRond('moins', 'Retirer un bot', () => hote.retireRobot());
  const plus = boutonRond('plus', 'Ajouter un bot', () => hote.ajouteRobot());
  const montre = (): void => {
    nombre.textContent = String(hote.nbRobots);
    moins.disabled = hote.nbRobots === 0;
    plus.disabled = hote.joueurs.length >= JOUEURS_MAX;
  };
  const el = h(
    'div',
    { class: 'option robots large' },
    'Bots',
    h('div', { class: 'compteur' }, moins, nombre, plus),
  );
  return { el, montre };
}

/** La table avant la partie : l'hôte invite, place les joueurs et lance ; les autres attendent. */
export function ouvreSalon(nav: Navigation, r: Hote | Client): void {
  const { scene } = nav;
  const place = zone();
  let garde = false;
  const quitte = (): void => {
    r.quitte();
    nav.titre();
  };
  const enPartie = (): void => {
    garde = true;
    nav.partie(r, () => {
      if (r.role === 'hote') r.retourSalon();
      nav.salon(r);
    });
  };
  const jouer = principal('Jouer', () => {
    if (r.role !== 'hote' || r.joueurs.length < JOUEURS_MIN) return;
    r.lance(prefs.regles, prefs.tempsMs);
    enPartie();
  });
  const hote = r.role === 'hote' ? r : null;
  const robots = hote && reglageRobots(hote);
  const montre = (): void => {
    if (garde) {
      // l'hôte a ramené tout le monde au salon
      if (r.role === 'client' && !r.enJeu) nav.salon(r);
      return;
    }
    if (r.role === 'client' && r.enJeu) return enPartie();
    const avant = scene.joueurs.length;
    montreTable(scene, r.joueurs, r.moi);
    robots?.montre();
    jouer.disabled = r.joueurs.length < JOUEURS_MIN;
    if (r.joueurs.length > avant) {
      bruits.main();
      fete(scene, r.joueurs.length - 1);
    }
  };
  if (hote) permutable(scene, place, (a, b) => hote.echange(a, b));
  const pied = hote
    ? h('div', { class: 'pied' }, invitation(hote), robots!.el, jouer)
    : h('p', { class: 'etat-reseau' }, 'L’hôte va lancer la partie');
  nav.affiche(
    h(
      'section',
      { class: 'ecran scinde' },
      barre(
        boutonRond('retour', 'Quitter', quitte),
        'La table',
        hote ? boutonRond('reglages', 'Règles de la partie', feuilleRegles) : null,
      ),
      place,
      h('div', { class: 'cote' }, pied),
    ),
  );
  scene.inonde(COULEURS.ouzbeb);
  r.surSalon = montre;
  if (r.role === 'client') r.surCoupure = () => nav.titre('Connexion perdue');
  montre();
}
