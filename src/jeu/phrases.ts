import type { Cause, Etat, Phase } from './types';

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

const CADEAU_POUR_UN = [
  'Félicitations {nom}, tu l’as bien mérité.',
  '{gagnant} a pensé à toi, {nom}. Touchant.',
  'Rien de personnel, {nom}. Enfin, si.',
  '{nom} rêvait d’un cadeau. Pas de celui-là.',
  'Ne nous remercie pas, {nom}. Remercie {gagnant}.',
];
const CADEAU_POUR_TOUS = [
  '{gagnant} n’oublie personne. Quelle générosité.',
  'Servez-vous, c’est {gagnant} qui régale.',
  'Un petit souvenir de {gagnant}. Ni repris, ni échangé.',
  '{gagnant} partage tout. Surtout les ennuis.',
  'De la part de {gagnant}, avec toute son affection.',
];
const SOULAGEMENT = [
  'Et {gagnant} perd un malus. Comme par hasard.',
  '{gagnant} y voit déjà plus clair. Quelle chance.',
  'Un malus de moins pour {gagnant}. On est ravis.',
];

/** Les phrases de la remise des malus : les mêmes sur tous les appareils, car tirées de l'état du jeu. */
export function phrasesRemise(
  e: Etat,
  p: Extract<Phase, { t: 'remise' }>,
): { cadeau: string; soulage: string } {
  const gagnant = e.joueurs[p.vainqueur]!;
  const nom = e.joueurs[p.touches[0]!]!.nom;
  // une autre à chaque manche, et pas toujours la même au début d’une partie
  const tirage = e.manche + e.joueurs[0]!.look;
  const dit = (choix: string[]): string =>
    choix[tirage % choix.length]!.replace('{nom}', nom).replace('{gagnant}', gagnant.nom);
  return {
    cadeau: dit(p.touches.length > 1 ? CADEAU_POUR_TOUS : CADEAU_POUR_UN),
    soulage: p.soulage ? dit(SOULAGEMENT) : '',
  };
}

export function phraseDefaite(cause: Cause, nom: string, hasard = Math.random()): string {
  const choix = PHRASES[cause];
  return (choix[Math.floor(hasard * choix.length)] ?? '').replace('{nom}', nom);
}
