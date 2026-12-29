import { COMMANDES } from '../jeu/commandes';
import { LIBELLES_REGLES, NOMS_COUPS, PALIERS_TEMPS_MS } from '../jeu/reglages';
import type { Regles } from '../jeu/types';
import { basculePleinEcran, pleinEcranPossible } from '../moteur/appareil';
import { bruits } from '../moteur/bruitages';
import { son } from '../moteur/son';
import { VERSION } from '../moteur/version';
import { boutonRond, ouvreFeuille, principal, second } from './composants';
import { h } from './dom';
import { gardePrefs, prefs } from './prefs';

function option(texte: string, lit: () => boolean, change: () => void): HTMLElement {
  const b = h(
    'button',
    {
      class: 'option',
      role: 'switch',
      'aria-checked': String(lit()),
      onclick: () => {
        change();
        b.setAttribute('aria-checked', String(lit()));
        bruits.touche();
      },
    },
    texte,
    h('span', { class: 'inter' }),
  );
  return b;
}

function reglageTemps(): HTMLElement {
  const affiche = (): string => `${String(prefs.tempsMs / 1000).replace('.', ',')} s`;
  const valeur = h('output', {}, affiche());
  const bouge = (pas: number): void => {
    const i = PALIERS_TEMPS_MS.indexOf(prefs.tempsMs) + pas;
    prefs.tempsMs = PALIERS_TEMPS_MS[i] ?? prefs.tempsMs;
    valeur.textContent = affiche();
    gardePrefs();
  };
  return h(
    'div',
    { class: 'option' },
    'Temps par tour',
    h(
      'div',
      { class: 'compteur' },
      boutonRond('moins', 'Moins de temps', () => bouge(-1)),
      valeur,
      boutonRond('plus', 'Plus de temps', () => bouge(1)),
    ),
  );
}

/** Le temps et les règles de la prochaine partie. */
export function feuilleRegles(): void {
  const cles = Object.keys(LIBELLES_REGLES) as (keyof Regles)[];
  const ferme = ouvreFeuille('La partie', [
    h(
      'div',
      { class: 'options' },
      reglageTemps(),
      ...cles.map((c) => {
        const ligne = option(
          LIBELLES_REGLES[c],
          () => prefs.regles[c],
          () => {
            prefs.regles[c] = !prefs.regles[c];
            gardePrefs();
          },
        );
        ligne.dataset.regle = c;
        return ligne;
      }),
    ),
    h(
      'div',
      { class: 'pousse' },
      principalPlein('C’est bon', () => ferme()),
    ),
  ]);
}

function principalPlein(texte: string, action: () => void): HTMLButtonElement {
  const b = principal(texte, action);
  b.style.width = '100%';
  return b;
}

function commandes(): HTMLElement {
  const coups = [...new Set(COMMANDES.map((c) => c.coup))];
  return h(
    'div',
    { class: 'options' },
    ...coups.map((coup) =>
      h(
        'div',
        { class: 'option' },
        NOMS_COUPS[coup],
        h(
          'span',
          { class: 'commande' },
          ...COMMANDES.filter((c) => c.coup === coup).flatMap((c) => c.touches.map((t) => h('kbd', {}, t))),
        ),
      ),
    ),
  );
}

function appareil(): HTMLElement {
  return h(
    'div',
    { class: 'options' },
    option(
      'Son',
      () => son.actif,
      () => son.bascule(),
    ),
    pleinEcranPossible()
      ? option(
          'Plein écran',
          () => document.fullscreenElement !== null,
          () => void basculePleinEcran(),
        )
      : null,
  );
}

/** Les touches du clavier, inutiles sur un appareil qui n'a que le doigt. */
const clavier = (): HTMLElement[] =>
  matchMedia('(any-pointer: fine)').matches ? [h('h2', {}, 'Clavier'), commandes()] : [];

export function feuilleReglages(): void {
  ouvreFeuille('Réglages', [
    h('div', { class: 'options' }, reglageTemps()),
    appareil(),
    ...clavier(),
    h('p', { class: 'version pousse' }, `v${VERSION}`),
  ]);
}

/** La pause : reprendre, régler, ou quitter. */
export function feuillePause(surReprise: () => void, surQuitte: () => void): void {
  const ferme = ouvreFeuille(
    'Pause',
    [
      appareil(),

      ...clavier(),
      h(
        'div',
        { class: 'pied pousse' },
        principal('Reprendre', () => ferme(), 'jouer'),
        second('Quitter la partie', () => {
          quitte = true;
          ferme();
        }),
      ),
    ],
    () => (quitte ? surQuitte() : surReprise()),
  );
  let quitte = false;
}
