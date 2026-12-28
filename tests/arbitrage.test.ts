import { describe, expect, it } from 'vitest';
import { tranche } from '../src/jeu/arbitrage';
import { REGLES_DEFAUT } from '../src/jeu/reglages';
import { applique, arrivee, elimine, nouvellePartie } from '../src/jeu/regles';
import type { Action, Etat } from '../src/jeu/types';

const joue = (e: Etat, ...actions: Action[]): Etat => actions.reduce((x, a) => applique(x, a, 6), e);
const ya: Action = { t: 'coup', coup: 'ya', cote: 'G' };
const main: Action = { t: 'main', cote: 'G' };
const depart = joue(
  nouvellePartie(
    [0, 1, 2, 3, 4].map((look) => ({ nom: `J${look}`, look })),
    REGLES_DEFAUT,
    5000,
  ),
  { t: 'suite' },
);
/** 0 a lancé : 1 a la balle. */
const lancee = joue(depart, ya);
const horsTour = { t: 'horsTour', qui: 3, joue: { coup: 'ya', cote: 'G' } };

describe('jouer à tout moment', () => {
  it('à son tour, le coup passe ; hors de son tour, on perd', () => {
    expect(tranche(lancee, lancee, ya, 1, false)).toBe(ya);
    expect(tranche(lancee, lancee, ya, 3, false)).toEqual(horsTour);
    const e = joue(lancee, tranche(lancee, lancee, ya, 3, false)!);
    expect(e.phase).toMatchObject({ t: 'perdu', qui: [3], cause: 'horsTour' });
    // celui qui avait la balle la garde et relance
    expect(joue(e, { t: 'suite' })).toMatchObject({ courant: 1, premier: true, phase: { t: 'jeu' } });
  });
  it('on est jugé sur ce qu’on voyait : partir avant la balle est une faute', () => {
    expect(tranche(depart, lancee, ya, 1, false)).toMatchObject({ t: 'horsTour', qui: 1 });
  });
  it('un bon coup arrivé trop tard ne fait rien, et ne coûte rien', () => {
    const perdu = joue(lancee, { t: 'temps' });
    expect(tranche(lancee, perdu, ya, 1, false)).toBeNull();
    expect(tranche(lancee, joue(lancee, ya), ya, 1, false)).toBeNull();
  });
  it('un spectateur qui arrive entre-temps n’annule pas le coup', () => {
    expect(tranche(lancee, arrivee(lancee, null, { nom: 'X', look: 1 }), ya, 1, false)).toBe(ya);
  });
  it('un éliminé ne peut plus rien, ni personne entre deux manches', () => {
    const e = { ...lancee, ...elimine(lancee, [3]) };
    expect(tranche(e, e, ya, 3, false)).toBeNull();
    const perdu = joue(lancee, { t: 'temps' });
    expect(tranche(perdu, perdu, ya, 3, false)).toBeNull();
  });
  it('au Caribou, seuls les deux voisins lèvent la main', () => {
    const e = joue(lancee, { t: 'coup', coup: 'caribou', cote: null });
    expect(tranche(e, e, main, 2, false)).toBe(main);
    expect(tranche(e, e, main, 4, false)).toEqual({ t: 'horsTour', qui: 4, joue: null });
    // la seconde main levée sur un Caribou déjà scellé n'est pas une faute
    const scelle = joue(e, main, { t: 'main', cote: 'D' });
    expect(tranche(e, scelle, main, 2, false)).toBeNull();
  });
});
