import { JOUEURS_MAX, JOUEURS_MIN } from '../jeu/reglages';
import { nouvellePartie } from '../jeu/regles';
import { SessionLocale } from '../jeu/session-locale';
import { COULEURS } from '../scene/palette';
import { fete } from '../scene/mise-en-scene';
import { barre, boutonRond, fiche, principal, zone } from './composants';
import { h } from './dom';
import { feuilleRegles } from './feuilles';
import { icone } from './icones';
import type { Navigation } from './navigation';
import { gardePrefs, lookHasard, prefs } from './prefs';
import { montreTable, permutable } from './table';

const nomDe = (i: number): string => prefs.equipe[i]!.nom.trim() || `Joueur ${i + 1}`;

/** Composer la table quand un seul téléphone passe de main en main. */
export function ouvreEquipe(nav: Navigation): void {
  const liste = h('div', { class: 'liste' });
  const { scene } = nav;
  const place = zone();

  const table = (): void => {
    gardePrefs();
    montreTable(
      scene,
      prefs.equipe.map((p, i) => ({ nom: nomDe(i), look: p.look })),
    );
  };
  const dessine = (): void => {
    const retirable = prefs.equipe.length > JOUEURS_MIN;
    liste.replaceChildren(
      ...prefs.equipe.map((p, i) =>
        fiche(
          p,
          `Joueur ${i + 1}`,
          table,
          retirable ? () => (prefs.equipe.splice(i, 1), dessine()) : undefined,
        ),
      ),
    );
    if (prefs.equipe.length < JOUEURS_MAX) {
      const ajoute = (): void => {
        prefs.equipe.push({ nom: '', look: lookHasard() });
        dessine();
        fete(scene, prefs.equipe.length - 1);
        liste.scrollTop = liste.scrollHeight;
      };
      liste.append(
        h('button', { class: 'ajoute', 'aria-label': 'Ajouter', onclick: ajoute }, icone('plus', 28)),
      );
    }
    table();
  };
  const joue = (): void => {
    const joueurs = prefs.equipe.map((p, i) => ({ nom: nomDe(i), look: p.look }));
    const s = new SessionLocale(nouvellePartie(joueurs, prefs.regles, prefs.tempsMs));
    s.demarre();
    nav.partie(s, () => nav.equipe());
  };
  permutable(scene, place, (a, b) => {
    [prefs.equipe[a], prefs.equipe[b]] = [prefs.equipe[b]!, prefs.equipe[a]!];
    dessine();
  });
  nav.affiche(
    h(
      'section',
      { class: 'ecran scinde' },
      barre(
        boutonRond('retour', 'Retour', () => nav.titre()),
        'La table',
        boutonRond('reglages', 'Règles de la partie', feuilleRegles),
      ),
      place,
      h('div', { class: 'cote' }, liste, h('div', { class: 'pied' }, principal('Jouer', joue))),
    ),
  );
  scene.inonde(COULEURS.ouzbeb);
  dessine();
}
