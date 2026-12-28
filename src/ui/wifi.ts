import { normaliseCode } from '@piascwal/lan-kit';
import { bruits } from '../moteur/bruitages';
import { Hote } from '../reseau/hote';
import type { Client } from '../reseau/client';
import { Recherche, type Salle } from '../reseau/recherche';
import { portrait } from '../scene/glyphes';
import { COULEURS } from '../scene/palette';
import { barre, boutonRond, fiche, principal } from './composants';
import { h } from './dom';
import { icone } from './icones';
import type { Navigation } from './navigation';
import { gardePrefs, prefs, type Profil } from './prefs';

const moi = (): Profil => ({ nom: prefs.moi.nom.trim() || 'Joueur', look: prefs.moi.look });

/** Trouver une table sur le Wi-Fi, en rejoindre une par son code, ou en ouvrir une. */
export function ouvreWifi(nav: Navigation, code?: string): void {
  let quitte = false;
  let occupe = false;
  let recherche: Recherche | null = null;
  const salles = h('div', { class: 'salles large', 'aria-live': 'polite' });

  const etat = (texte: string, cherche = false): void =>
    salles.replaceChildren(
      h(
        'p',
        { class: 'etat-reseau' },
        cherche ? h('span', { class: 'onde' }, icone('wifi', 34)) : null,
        texte,
      ),
    );
  const liste = (r: Recherche): void => {
    if (occupe) return;
    if (!r.salles.size) return etat('Aucune table ouverte sur ce Wi-Fi', true);
    salles.replaceChildren(...[...r.salles.values()].map(carte));
  };
  const carte = (s: Salle): HTMLElement =>
    h(
      'button',
      { class: 'salle', onclick: () => void entre(() => recherche!.rejoint(s, moi())) },
      portrait(s.look, 54),
      h('span', {}, s.nom),
      h('span', { 'aria-label': `${s.nb} joueurs` }, String(s.nb)),
    );

  const entre = async (connecte: () => Promise<Client | Hote>): Promise<void> => {
    if (occupe) return;
    occupe = true;
    bruits.touche();
    etat('Connexion', true);
    try {
      const reseau = await connecte();
      if (quitte) return reseau.quitte();
      nav.salon(reseau);
    } catch {
      occupe = false;
      if (!quitte) etat('Connexion impossible. Réessaie, ou passe par le code de la table.');
    }
  };
  const parCode = (saisie: string): void => {
    const propre = normaliseCode(saisie);
    if (propre) void entre(() => Recherche.parCode(propre, moi()));
    else champ.focus();
  };
  const champ = h('input', {
    class: 'saisie',
    type: 'text',
    placeholder: 'Code',
    'aria-label': 'Code de la table',
    autocomplete: 'off',
    autocapitalize: 'characters',
    spellcheck: 'false',
    maxlength: 9,
    value: code ?? '',
    onkeydown: (e: KeyboardEvent) => e.key === 'Enter' && parCode(champ.value),
  });
  const cree = async (): Promise<Hote> => {
    const hote = new Hote(moi());
    try {
      await hote.ouvre();
      return hote;
    } catch (e) {
      hote.quitte();
      throw e;
    }
  };

  const identite = fiche(prefs.moi, 'Ton prénom', gardePrefs);
  identite.classList.add('large');
  nav.affiche(
    h(
      'section',
      { class: 'ecran' },
      barre(
        boutonRond('retour', 'Retour', () => nav.titre()),
        'En Wi-Fi',
        null,
      ),
      identite,
      salles,
      h(
        'div',
        { class: 'pied' },
        h(
          'div',
          { class: 'code-saisi' },
          champ,
          h('button', { 'aria-label': 'Rejoindre', onclick: () => parCode(champ.value) }, icone('coche', 28)),
        ),
        principal('Ouvrir une table', () => void entre(cree)),
      ),
    ),
    () => {
      quitte = true;
      recherche?.ferme();
    },
  );
  nav.scene.inonde(COULEURS.doume);
  etat('On cherche les tables du Wi-Fi', true);
  Recherche.wifi(liste)
    .then((r) => {
      recherche = r;
      if (quitte) r.ferme();
      else liste(r);
    })
    .catch(() => !quitte && !occupe && etat('Wi-Fi introuvable. Entre le code de la table.'));
  if (code && prefs.moi.nom.trim()) parCode(code);
}
