import { JOUEURS_MAX, JOUEURS_MIN } from '../jeu/reglages';
import { nouvellePartie } from '../jeu/regles';
import { nomRobot } from '../jeu/robots';
import { SessionLocale } from '../jeu/session-locale';
import { COULEURS } from '../scene/palette';
import { lookRobot } from '../scene/looks';
import { fete } from '../scene/mise-en-scene';
import { barre, boutonRond, fiche, principal, zone } from './composants';
import { h } from './dom';
import { feuilleRegles } from './feuilles';
import { icone } from './icones';
import type { Navigation } from './navigation';
import { gardePrefs, lookHasard, prefs, type Profil } from './prefs';
import { montreTable, permutable } from './table';

const nomDe = (i: number): string => prefs.equipe[i]!.nom.trim() || `Joueur ${i + 1}`;

const assis = (): Profil[] => prefs.equipe.map((p, i) => ({ ...p, nom: nomDe(i) }));

const nouveauRobot = (): Profil => ({
  nom: nomRobot(prefs.equipe.map((p) => p.nom)),
  look: lookRobot(prefs.equipe.filter((p) => p.robot).length),
  robot: true,
});

/** Composer la table sur ce téléphone : une personne ou plus, avec ou sans bots. */
export function ouvreEquipe(nav: Navigation): void {
  const liste = h('div', { class: 'liste' });
  const ajouts = h('div', { class: 'ajouts' });
  const { scene } = nav;
  const place = zone();

  const table = (): void => {
    gardePrefs();
    montreTable(scene, assis());
  };
  const dessine = (): void => {
    const humains = prefs.equipe.filter((p) => !p.robot).length;
    // on peut toujours retirer un humain tant qu'il en reste un ; un bot, tant qu'il reste un adversaire
    const retirable = (p: Profil): boolean => (p.robot ? prefs.equipe.length > JOUEURS_MIN : humains > 1);
    const retire = (i: number): void => {
      prefs.equipe.splice(i, 1);
      // la dernière personne n'est jamais bloquée faute d'adversaire : un bot prend la place libre
      if (prefs.equipe.length < JOUEURS_MIN) prefs.equipe.push(nouveauRobot());
      dessine();
    };
    liste.replaceChildren(
      ...prefs.equipe.map((p, i) =>
        fiche(p, `Joueur ${i + 1}`, table, retirable(p) ? () => retire(i) : undefined),
      ),
    );
    ajouts.hidden = prefs.equipe.length >= JOUEURS_MAX;
    if (!ajouts.hidden) {
      const ajoute = (p: Profil): void => {
        prefs.equipe.push(p);
        dessine();
        fete(scene, prefs.equipe.length - 1);
        liste.scrollTop = liste.scrollHeight;
      };
      const bouton = (texte: string, qui: () => Profil): HTMLElement =>
        h('button', { class: 'ajoute', onclick: () => ajoute(qui()) }, icone('plus', 24), texte);
      ajouts.replaceChildren(
        bouton('Joueur', () => ({ nom: '', look: lookHasard() })),
        bouton('Bot', nouveauRobot),
      );
    }
    table();
  };
  const joue = (): void => {
    const s = new SessionLocale(nouvellePartie(assis(), prefs.regles, prefs.tempsMs));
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
      h('div', { class: 'cote' }, liste, ajouts, h('div', { class: 'pied' }, principal('Jouer', joue))),
    ),
  );
  scene.inonde(COULEURS.ouzbeb);
  dessine();
}
