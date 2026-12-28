import { codeDuLien } from '@piascwal/lan-kit';
import { surveilleSon } from './moteur/son';
import { surveilleVersion } from './moteur/version';
import { COULEURS } from './scene/palette';
import { Scene } from './scene/scene';
import { fermeFeuilles } from './ui/composants';
import { ouvreCoups } from './ui/coups';
import { h } from './ui/dom';
import { ouvreEquipe } from './ui/equipe';
import type { Navigation } from './ui/navigation';
import { ouvrePartie } from './ui/partie';
import { ouvreSalon } from './ui/salon';
import { ouvreTitre } from './ui/titre';
import { ouvreWifi } from './ui/wifi';
import './ui/style.css';
import './ui/partie.css';
import './ui/ecrans.css';

const hote = document.getElementById('ecran')!;
const scene = new Scene(document.getElementById('scene') as HTMLCanvasElement);
let fermeture: () => void = () => {};
let nouvelleVersion = false;

const bandeau = (): HTMLElement =>
  h('button', { class: 'maj', onclick: () => location.reload() }, 'Nouvelle version : mettre à jour');

const nav: Navigation = {
  scene,
  affiche(ecran, ferme = () => {}) {
    const quitte = fermeture;
    fermeture = ferme;
    if (quitte !== ferme) quitte();
    scene.vide(ecran.querySelector<HTMLElement>('.zone'));
    hote.replaceChildren(ecran);
  },
  titre(message) {
    fermeFeuilles();
    ouvreTitre(nav, message);
    scene.inonde(COULEURS.ya);
    if (nouvelleVersion) hote.append(bandeau());
  },
  equipe: () => ouvreEquipe(nav),
  coups: () => ouvreCoups(nav),
  partie: (s, retour) => ouvrePartie(nav, s, retour),
  wifi: (code) => ouvreWifi(nav, code),
  salon: (r) => ouvreSalon(nav, r),
};

surveilleSon();
surveilleVersion(() => {
  nouvelleVersion = true;
  if (hote.querySelector('.titre')) hote.append(bandeau());
});
document.addEventListener('contextmenu', (e) => e.preventDefault());
document.addEventListener('gesturestart', (e) => e.preventDefault());

const invitation = codeDuLien(location.hash);
if (invitation) history.replaceState(null, '', location.pathname + location.search);
void document.fonts.load("900 extra-expanded 100px 'Anybody Variable'", 'YA');
if (invitation) nav.wifi(invitation);
else nav.titre();
// un lien ouvert alors que le jeu tourne déjà : on repart de zéro avec ce code
addEventListener('hashchange', () => codeDuLien(location.hash) && location.reload());
