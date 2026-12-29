import { instantSoulage, nomMalus, NOMS_COUPS, VICTOIRES_POUR_GAGNER } from '../jeu/reglages';
import { phrasesRemise } from '../jeu/phrases';
import { actifs, coteAttendu } from '../jeu/regles';
import type { Session } from '../jeu/session';
import type { Etat, Phase } from '../jeu/types';
import { portrait } from '../scene/glyphes';
import { choixJoueur, ouvreFeuille, principal, second, zone, type Candidat } from './composants';
import { h } from './dom';
import { visuelTouche } from './touches';

type PhaseDe<T extends Phase['t']> = Extract<Phase, { t: T }>;

export const candidats = (e: Etat, qui: number[], detail?: (i: number) => string): Candidat[] =>
  qui.map((i) => ({
    qui: i,
    nom: e.joueurs[i]!.nom,
    look: e.joueurs[i]!.look,
    ...(detail ? { detail: detail(i) } : {}),
  }));

function titreDefaite(e: Etat, p: PhaseDe<'perdu'>): string {
  switch (p.cause) {
    case 'temps':
      return 'Trop tard';
    case 'horsTour':
      return 'Pas son tour';
    case 'cote':
      return `${p.joue ? NOMS_COUPS[p.joue.coup] : ''} du mauvais côté`;
    case 'doumeSurDoume':
      return 'Doumé sur Doumé';
    case 'ouzbebSurDoume':
      return 'Ouzbeb sur Doumé';
    case 'apresCaribou':
      return 'Il fallait un Ya';
    case 'main':
      return 'Main oubliée';
    case 'non':
      return 'Non !';
    case 'conteste':
      return `C’est ${p.qui.map((i) => e.joueurs[i]!.nom).join(' et ')}`;
  }
}

/** Le coup joué, barré, à côté du coup qu'il fallait (aucun, si ce n'était pas son tour). */
function preuve(e: Etat, p: PhaseDe<'perdu'>): HTMLElement | null {
  if (!p.joue) return null;
  const mauvais = visuelTouche(p.joue.coup, p.joue.cote);
  mauvais.classList.add('mauvais');
  mauvais.tabIndex = -1;
  if (p.cause === 'horsTour') return h('div', { class: 'preuve' }, mauvais);
  const bonCoup = p.cause === 'cote' ? p.joue.coup : 'ya';
  const bon = visuelTouche(bonCoup, coteAttendu(e, bonCoup));
  bon.classList.add('bon');
  bon.tabIndex = -1;
  return h('div', { class: 'preuve' }, mauvais, bon);
}

function defaite(s: Session, p: PhaseDe<'perdu'>): HTMLElement {
  const e = s.etat;
  const conteste = (): void => {
    s.pause(true);
    const ferme = ouvreFeuille(
      'Qui a perdu ?',
      [
        choixJoueur(candidats(e, actifs(e)), (qui) => {
          ferme();
          s.agis({ t: 'conteste', qui });
        }),
      ],
      () => s.pause(false),
    );
  };
  const boutons = s.arbitre
    ? h(
        'div',
        { class: 'pied' },
        principal('Continuer', () => s.agis({ t: 'suite' })),
        second('Contester', conteste),
      )
    : null;
  return h(
    'section',
    { class: 'ecran duel nuit' },
    zone(),
    h(
      'div',
      { class: 'cote' },
      h('div', { class: 'verdict' }, h('h1', {}, titreDefaite(e, p)), h('p', {}, p.phrase), preuve(e, p)),
      boutons,
    ),
  );
}

function victoire(s: Session, p: PhaseDe<'victoire'>): HTMLElement {
  return h(
    'section',
    { class: 'ecran duel' },
    zone(),
    h(
      'div',
      { class: 'cote' },
      h(
        'div',
        { class: 'verdict' },
        h('h1', {}, s.etat.joueurs[p.vainqueur]!.nom),
        h('p', {}, 'gagne la manche'),
      ),
      s.arbitre
        ? h(
            'div',
            { class: 'pied' },
            principal('Continuer', () => s.agis({ t: 'suite' })),
          )
        : null,
    ),
  );
}

function malus(s: Session, p: PhaseDe<'malus'>): HTMLElement {
  const e = s.etat;
  const autres = e.joueurs.flatMap((j, i) => (i === p.vainqueur || j.absent ? [] : [i]));
  const aMoi = s.moi === null ? !e.joueurs[p.vainqueur]!.robot : s.moi === p.vainqueur;
  return h(
    'section',
    { class: 'ecran scinde' },
    zone(),
    h(
      'div',
      { class: 'cote' },
      h(
        'div',
        { class: 'verdict' },
        h('h1', {}, 'Malus'),
        h(
          'p',
          {},
          aMoi ? `${e.joueurs[p.vainqueur]!.nom}, qui le prend ?` : `${e.joueurs[p.vainqueur]!.nom} choisit…`,
        ),
      ),
      aMoi
        ? choixJoueur(
            candidats(e, autres, (i) => nomMalus(e.joueurs[i]!.malus + 1)),
            (qui) => s.agis({ t: 'malus', qui }),
          )
        : null,
    ),
  );
}

function points(victoires: number): HTMLElement {
  return h(
    'span',
    { class: 'points', 'aria-label': `${victoires} victoires` },
    ...Array.from({ length: VICTOIRES_POUR_GAGNER }, (_, i) =>
      h('i', { class: i < victoires ? 'gagne' : '' }),
    ),
  );
}

export function classement(e: Etat): HTMLElement {
  const rangs = [...e.joueurs].sort((a, b) => b.victoires - a.victoires);
  return h(
    'ol',
    { class: 'classement' },
    ...rangs.map((j, i) =>
      h(
        'li',
        { style: `--rang:${i}` },
        portrait(j.look, 50),
        h('span', {}, j.nom, j.malus ? h('small', {}, nomMalus(j.malus)) : null),
        points(j.victoires),
      ),
    ),
  );
}

function titreRemise(s: Session, p: PhaseDe<'remise'>): string {
  if (s.moi === p.vainqueur) return 'Tu régales';
  if (s.moi !== null && p.touches.includes(s.moi)) return 'Cadeau pour toi';
  return p.touches.length > 1 ? 'Cadeau pour tous' : `Cadeau pour ${s.etat.joueurs[p.touches[0]!]!.nom}`;
}

/** Tous les appareils voient la même scène ; le titre dit à chacun ce qui lui arrive. */
function remise(s: Session, p: PhaseDe<'remise'>): HTMLElement {
  const { cadeau, soulage } = phrasesRemise(s.etat, p);
  const apres = `animation-delay:${instantSoulage(p.touches.length)}ms`;
  return h(
    'section',
    { class: 'ecran remise' },
    h(
      'div',
      { class: 'verdict discret' },
      h('h1', {}, titreRemise(s, p)),
      h('p', {}, cadeau),
      p.soulage ? h('p', { style: apres }, soulage) : null,
    ),
    zone(),
  );
}

function bilan(s: Session): HTMLElement {
  const seuls = s.etat.joueurs.filter((j) => !j.absent).length < 2;
  const bouton = principal('Manche suivante', () => s.agis({ t: 'suite' }));
  bouton.disabled = seuls;
  return h(
    'section',
    { class: 'ecran' },
    h('div', { class: 'verdict discret' }, h('h1', {}, `Manche ${s.etat.manche}`)),
    classement(s.etat),
    s.arbitre ? h('div', { class: 'pied' }, bouton) : null,
  );
}

function fin(s: Session, p: PhaseDe<'fin'>, retour: () => void): HTMLElement {
  return h(
    'section',
    { class: 'ecran scinde' },
    zone(),
    h(
      'div',
      { class: 'cote' },
      h(
        'div',
        { class: 'verdict' },
        h('h1', {}, s.etat.joueurs[p.vainqueur]!.nom),
        h('p', {}, 'remporte la partie'),
      ),
      classement(s.etat),
      s.arbitre ? h('div', { class: 'pied' }, principal('Rejouer', retour)) : null,
    ),
  );
}

/** L'écran plein d'une phase où personne n'a la balle ; null pendant le jeu. */
export function ecranVerdict(s: Session, retour: () => void): HTMLElement | null {
  const p = s.etat.phase;
  switch (p.t) {
    case 'perdu':
      return defaite(s, p);
    case 'victoire':
      return victoire(s, p);
    case 'malus':
      return malus(s, p);
    case 'remise':
      return remise(s, p);
    case 'bilan':
      return bilan(s);
    case 'fin':
      return fin(s, p, retour);
    default:
      return null;
  }
}
