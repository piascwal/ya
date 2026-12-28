import { bruits } from '../moteur/bruitages';
import { portrait } from '../scene/glyphes';
import { NOM_MAX } from '../jeu/reglages';
import { h } from './dom';
import { icone, type NomIcone } from './icones';
import { lookHasard, type Profil } from './prefs';

export function boutonRond(nom: NomIcone, titre: string, action: () => void): HTMLButtonElement {
  return h(
    'button',
    { class: 'rond', 'aria-label': titre, onclick: () => (bruits.touche(), action()) },
    icone(nom),
  );
}

export function principal(texte: string, action: () => void, nom?: NomIcone): HTMLButtonElement {
  return h(
    'button',
    { class: 'principal', onclick: () => (bruits.touche(), action()) },
    nom ? icone(nom, 28) : null,
    texte,
  );
}

export function second(texte: string, action: () => void, nom?: NomIcone): HTMLButtonElement {
  return h(
    'button',
    { class: 'second', onclick: () => (bruits.touche(), action()) },
    nom ? icone(nom, 22) : null,
    texte,
  );
}

/** La barre du haut : un bouton de chaque côté du titre. */
export function barre(gauche: Node | null, milieu: string | Node, droite: Node | null): HTMLElement {
  const vide = (): HTMLElement => h('span', { class: 'vide' });
  const centre = typeof milieu === 'string' ? h('h1', {}, milieu) : milieu;
  return h('header', { class: 'barre' }, gauche ?? vide(), centre, droite ?? vide());
}

export const zone = (): HTMLElement => h('div', { class: 'zone' });

/** Une feuille par-dessus l'écran ; renvoie de quoi la fermer. */
export function ouvreFeuille(titre: string, contenu: Node[], surFerme: () => void = () => {}): () => void {
  let ouverte = true;
  const ferme = (): void => {
    if (!ouverte) return;
    ouverte = false;
    feuille.remove();
    surFerme();
  };
  const feuille = h(
    'section',
    { class: 'feuille', role: 'dialog', 'aria-label': titre },
    barre(null, titre, boutonRond('croix', 'Fermer', ferme)),
    ...contenu,
  );
  document.getElementById('feuilles')!.append(feuille);
  return ferme;
}

export const feuilleOuverte = (): boolean => document.getElementById('feuilles')!.childElementCount > 0;
export const fermeFeuilles = (): void => document.getElementById('feuilles')!.replaceChildren();

/** Portrait (qui change d'allure quand on le touche) et prénom d'un joueur. */
export function fiche(p: Profil, indice: string, surChange: () => void, retire?: () => void): HTMLElement {
  const allure = h(
    'button',
    {
      'aria-label': 'Changer d’allure',
      onclick: () => {
        p.look = lookHasard();
        allure.replaceChildren(portrait(p.look, 46));
        bruits.touche();
        surChange();
      },
    },
    portrait(p.look, 46),
  );
  const nom = h('input', {
    type: 'text',
    maxlength: NOM_MAX,
    placeholder: indice,
    value: p.nom,
    autocomplete: 'off',
    spellcheck: 'false',
    enterkeyhint: 'done',
    'aria-label': indice,
    oninput: () => {
      p.nom = nom.value.slice(0, NOM_MAX);
      surChange();
    },
    onkeydown: (e: KeyboardEvent) => e.key === 'Enter' && nom.blur(),
  });
  const croix = retire ? h('button', { 'aria-label': 'Retirer', onclick: retire }, icone('croix', 18)) : null;
  return h('div', { class: 'fiche' }, allure, nom, croix);
}

export interface Candidat {
  qui: number;
  nom: string;
  look: number;
  detail?: string;
}

const CHOIX_AERE_MAX = 9;

/** Une grille de portraits où désigner quelqu'un. */
export function choixJoueur(candidats: Candidat[], surChoix: (qui: number) => void): HTMLElement {
  return h(
    'div',
    { class: candidats.length > CHOIX_AERE_MAX ? 'choix dense' : 'choix' },
    ...candidats.map((c) =>
      h(
        'button',
        { class: 'jeton', onclick: () => (bruits.touche(), surChoix(c.qui)) },
        portrait(c.look, candidats.length > CHOIX_AERE_MAX ? 42 : 52),
        c.nom,
        c.detail ? h('small', {}, c.detail) : null,
      ),
    ),
  );
}
