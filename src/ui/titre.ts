import { son } from '../moteur/son';
import { VERSION } from '../moteur/version';
import { boutonRond, principal, zone } from './composants';
import { Demo } from './demo';
import { h } from './dom';
import { feuilleReglages } from './feuilles';
import { icone } from './icones';
import type { Navigation } from './navigation';

export function ouvreTitre(nav: Navigation, message?: string): void {
  const muet = boutonRond(son.actif ? 'son' : 'muet', 'Son', () => {
    muet.replaceChildren(icone(son.bascule() ? 'son' : 'muet'));
  });
  const ecran = h(
    'section',
    { class: 'ecran titre scinde' },
    h(
      'header',
      { class: 'barre' },
      boutonRond('main', 'Les coups', () => nav.coups()),
      message ? h('strong', { role: 'status' }, message) : null,
      h('div', { class: 'commande' }, muet, boutonRond('reglages', 'Réglages', feuilleReglages)),
    ),
    h(
      'div',
      { class: 'cote' },
      h('h1', { class: 'enseigne', 'aria-label': 'YA' }, h('b', {}, 'Y'), h('b', {}, 'A')),
      h(
        'nav',
        { class: 'pied' },
        principal('En Wi-Fi', () => nav.wifi(), 'wifi'),
        principal('Un téléphone', () => nav.equipe(), 'telephone'),
        h('p', { class: 'version' }, `v${VERSION}`),
      ),
    ),
    zone(),
  );
  let demo: Demo | null = null;
  nav.affiche(ecran, () => demo?.arrete());
  demo = new Demo(nav.scene);
}
