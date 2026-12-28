import type { Cause } from './types';

const PHRASES: Record<Cause, string[]> = {
  temps: [
    '{nom} a pris le temps de réfléchir à la vie. Trop de temps.',
    '{nom} attendait visiblement l’inspiration divine.',
    'Le téléphone a dû fondre dans les mains de {nom}.',
    '{nom} a préféré compter les moutons plutôt que jouer.',
    'Un escargot aurait été plus rapide que {nom}.',
    '{nom} était en train de calculer sa retraite.',
  ],
  horsTour: [
    '{nom} a joué. Personne ne lui avait rien demandé.',
    'La balle était ailleurs, {nom}.',
    '{nom} avait très envie de participer.',
    'Beau réflexe, {nom}. Mauvais tour.',
    '{nom} joue déjà la manche suivante.',
  ],
  doumeSurDoume: [
    'Le règlement, ça se lit parfois, {nom}.',
    'Contre-attaquer une contre-attaque ? {nom} vient d’inventer une nouvelle façon de perdre.',
  ],
  ouzbebSurDoume: ['Mauvaise pioche, {nom}.', '{nom} n’a clairement pas suivi le débriefing des règles.'],
  cote: [
    '{nom} a confondu sa gauche et sa droite. Classique.',
    'Mauvais bras, {nom} !',
    '{nom} improvise sa propre version. Ça ne passe pas.',
  ],
  apresCaribou: [
    '{nom} vient de l’apprendre à ses dépens.',
    '{nom} n’a pas respecté le calme après le Caribou.',
  ],
  main: [
    'La main de {nom} est restée dans sa poche. Un caribou à un seul bois, bravo.',
    '{nom} a laissé le Caribou tout seul.',
  ],
  non: ['La table a parlé, {nom}.'],
  conteste: ['Contestation acceptée. Désolé, {nom}.'],
};

export function phraseDefaite(cause: Cause, nom: string, hasard = Math.random()): string {
  const choix = PHRASES[cause];
  return (choix[Math.floor(hasard * choix.length)] ?? '').replace('{nom}', nom);
}
