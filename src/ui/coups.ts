import { NOMS_COUPS } from '../jeu/reglages';
import type { Coup } from '../jeu/types';
import { bruits } from '../moteur/bruitages';
import { glypheCoup } from '../scene/glyphes';
import { barre, boutonRond, zone } from './composants';
import { Demo } from './demo';
import { h } from './dom';
import type { Navigation } from './navigation';

const LECONS: Record<Coup, string> = {
  ya: 'La main gauche balaie vers la droite pour envoyer à droite, et inversement. La balle suit les flèches.',
  doume: 'Tu renvoies la balle d’où elle vient. Le sens s’inverse. Jamais de Doumé ni d’Ouzbeb juste après.',
  feu: 'Tout le monde baisse la tête : elle fait le tour et finit sur le joueur d’avant.',
  ouzbeb: 'La balle passe par-dessus ton voisin.',
  caribou:
    'Tes deux voisins collent leur main sur ta tête : ce sont tes bois. Puis tu vises qui tu veux. Après, que des Ya.',
};

/** Les cinq coups, montrés par les personnages. */
export function ouvreCoups(nav: Navigation): void {
  const lecon = h('div', { class: 'lecon', 'aria-live': 'polite' });
  let demo: Demo | null = null;
  const onglets = (Object.keys(LECONS) as Coup[]).map((coup) => {
    const el = h(
      'button',
      { role: 'tab', 'aria-label': NOMS_COUPS[coup], onclick: () => (bruits.touche(), montre(coup)) },
      glypheCoup(coup, true, 62),
    );
    return { coup, el };
  });
  const montre = (coup: Coup): void => {
    for (const o of onglets) o.el.setAttribute('aria-selected', String(o.coup === coup));
    lecon.replaceChildren(h('h2', {}, NOMS_COUPS[coup]), LECONS[coup]);
    demo?.montre(coup);
  };
  nav.affiche(
    h(
      'section',
      { class: 'ecran scinde' },
      barre(
        boutonRond('retour', 'Retour', () => nav.titre()),
        'Les coups',
        null,
      ),
      zone(),
      h(
        'div',
        { class: 'cote' },
        h(
          'div',
          { class: 'pied' },
          lecon,
          h('div', { class: 'onglets', role: 'tablist' }, ...onglets.map((o) => o.el)),
        ),
      ),
    ),
    () => demo?.arrete(),
  );
  demo = new Demo(nav.scene);
  montre('ya');
}
