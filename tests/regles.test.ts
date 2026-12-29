import { describe, expect, it } from 'vitest';
import { REGLES_DEFAUT } from '../src/jeu/reglages';
import { applique, arrivee, coteAttendu, depart, nouvellePartie, voisin } from '../src/jeu/regles';
import type { Action, Cote, Coup, Etat, Regles } from '../src/jeu/types';

const partie = (n: number, regles: Partial<Regles> = {}): Etat =>
  nouvellePartie(
    Array.from({ length: n }, (_, i) => ({ nom: `J${i}`, look: i })),
    { ...REGLES_DEFAUT, ...regles },
    5000,
  );
const joue = (e: Etat, ...actions: Action[]): Etat => actions.reduce((x, a) => applique(x, a, 6), e);
const coup = (c: Coup, cote: Cote | null = null): Action => ({ t: 'coup', coup: c, cote });
const suite: Action = { t: 'suite' };
/** Partie à n joueurs où 0 vient de faire un Ya à gauche : 1 a la balle. */
const lancee = (n: number, regles: Partial<Regles> = {}) => joue(partie(n, regles), suite, coup('ya', 'G'));

describe('trajets', () => {
  it('le premier Ya choisit le sens', () => {
    expect(lancee(5)).toMatchObject({ courant: 1, sens: 1, premier: false });
    expect(joue(partie(5), suite, coup('ya', 'D'))).toMatchObject({ courant: 4, sens: -1 });
  });
  it('refuse tout autre coup au lancement', () => {
    const e = joue(partie(5), suite);
    expect(applique(e, coup('doume', 'D'), 6)).toBe(e);
  });
  it('Ouzbeb saute un joueur, et revient au lanceur à deux', () => {
    expect(joue(lancee(5), coup('ouzbeb')).courant).toBe(3);
    expect(joue(lancee(2), coup('ouzbeb')).courant).toBe(1);
  });
  it('Doumé renvoie la balle d’où elle vient', () => {
    expect(joue(lancee(5), coup('doume', 'D'))).toMatchObject({ courant: 0, sens: -1 });
  });
  it('la boule de feu fait le tour et finit sur le joueur d’avant, sans changer le sens', () => {
    expect(joue(lancee(5), coup('feu', 'G'))).toMatchObject({ courant: 0, sens: 1 });
  });
  it('saute les éliminés', () => {
    const e = partie(5);
    e.joueurs[1]!.elimine = true;
    expect(voisin(e, 0, 1, 1)).toBe(2);
    expect(voisin(e, 2, 1, -1)).toBe(0);
  });
});

describe('fautes', () => {
  const cause = (e: Etat) => (e.phase.t === 'perdu' ? e.phase.cause : null);
  it('mauvais côté', () => {
    expect(cause(joue(lancee(4), coup('ya', 'D')))).toBe('cote');
    expect(cause(joue(lancee(4), coup('doume', 'G')))).toBe('cote');
    expect(joue(lancee(4, { bonCote: false }), coup('ya', 'D')).courant).toBe(2);
  });
  it('Doumé puis Doumé ou Ouzbeb', () => {
    const e = joue(lancee(4), coup('doume', 'D'));
    expect(coteAttendu(e, 'doume')).toBe('G');
    expect(cause(joue(e, coup('doume', 'G')))).toBe('doumeSurDoume');
    expect(cause(joue(e, coup('ouzbeb')))).toBe('ouzbebSurDoume');
  });
  it('après un Caribou, que Ya', () => {
    const e = joue(
      lancee(4),
      coup('caribou'),
      { t: 'main', cote: 'G' },
      { t: 'main', cote: 'D' },
      { t: 'cible', qui: 3 },
    );
    expect(e.courant).toBe(3);
    expect(cause(joue(e, coup('ouzbeb')))).toBe('apresCaribou');
    expect(joue(e, coup('ya', 'G')).courant).toBe(0);
  });
  it('temps écoulé, puis la manche repart par un Ya du suivant', () => {
    const e = joue(lancee(4), { t: 'temps' }, suite);
    expect(e).toMatchObject({ courant: 2, premier: true, phase: { t: 'jeu' } });
  });
});

describe('caribou', () => {
  it('impossible à deux', () => {
    const e = lancee(2);
    expect(applique(e, coup('caribou'), 6)).toBe(e);
  });
  it('élimine les voisins qui n’ont pas levé la main, le lanceur relance', () => {
    const e = joue(lancee(4), coup('caribou'), { t: 'temps' });
    expect(e.phase).toMatchObject({ t: 'perdu', qui: [2, 0] });
    expect(joue(e, suite)).toMatchObject({ courant: 1, premier: true });
  });
});

describe('manches', () => {
  it('le dernier survivant gagne, donne un malus au joueur choisi, et relance', () => {
    let e = joue(lancee(2, { malusTous: false }), { t: 'temps' }, suite);
    expect(e.phase).toEqual({ t: 'victoire', vainqueur: 0 });
    expect(e.joueurs[0]!.victoires).toBe(1);
    e = joue(e, suite, { t: 'malus', qui: 0 });
    expect(e.phase.t).toBe('malus');
    e = joue(e, { t: 'malus', qui: 1 });
    expect(e.phase).toEqual({ t: 'remise', vainqueur: 0, touches: [1], soulage: false });
    e = joue(e, suite, suite);
    expect(e).toMatchObject({ manche: 2, courant: 0, phase: { t: 'decompte' } });
    expect(e.joueurs[1]).toMatchObject({ malus: 1, elimine: false });
  });
  it('le gagnant donne un malus à tous les autres, sauf aux absents', () => {
    let e = depart(joue(lancee(4), { t: 'horsTour', qui: 2, joue: null }, suite), 3);
    while (e.phase.t !== 'bilan') e = joue(e, { t: 'temps' }, suite);
    const { vainqueur } = e.phase;
    expect(e.joueurs.map((j) => j.malus)).toEqual(
      [0, 1, 2, 3].map((i) => (i === vainqueur || i === 3 ? 0 : 1)),
    );
    expect(joue(e, suite).phase.t).toBe('decompte');
  });
  it.each([true, false])(
    'le gagnant perd un de ses malus, sans passer sous zéro (à tous : %s)',
    (malusTous) => {
      const depart = partie(2, { malusTous });
      depart.joueurs[0]!.malus = 1;
      const manche = (e: Etat): Etat => {
        const fin = joue(e, suite, coup('ya', 'G'), { t: 'temps' }, suite, suite);
        return malusTous ? fin : joue(fin, { t: 'malus', qui: 1 });
      };
      let e = manche(depart);
      expect(e.phase).toMatchObject({ t: 'remise', touches: [1], soulage: true });
      expect(e.joueurs.map((j) => j.malus)).toEqual([0, 1]);
      e = manche(joue(e, suite, suite));
      expect(e.phase).toMatchObject({ t: 'remise', soulage: false });
      expect(e.joueurs.map((j) => j.malus)).toEqual([0, 2]);
    },
  );
  it('sans malus, personne n’en reçoit', () => {
    const e = joue(lancee(2, { malus: false }), { t: 'temps' }, suite, suite);
    expect(e.phase.t).toBe('bilan');
    expect(e.joueurs.every((j) => j.malus === 0)).toBe(true);
  });
  it('la partie finit au nombre de victoires voulu', () => {
    const e = joue(lancee(2), { t: 'temps' }, suite);
    expect(applique(e, suite, 1).phase.t).toBe('fin');
  });
  it('une contestation change le perdant', () => {
    const e = joue(lancee(3), { t: 'temps' }, { t: 'conteste', qui: 0 }, suite);
    expect(e.joueurs.map((j) => j.elimine)).toEqual([true, false, false]);
    expect(e.courant).toBe(1);
  });
});

describe('réseau', () => {
  it('le départ du porteur passe la main, celui de l’avant-dernier fait gagner', () => {
    let e = depart(lancee(3), 1);
    expect(e).toMatchObject({ courant: 2, premier: true });
    e = depart(e, 0);
    expect(e.phase).toEqual({ t: 'victoire', vainqueur: 2 });
  });
  it('un départ pendant le décompte ne le coupe pas', () => {
    expect(depart(partie(3), 0)).toMatchObject({ courant: 1, phase: { t: 'decompte' } });
  });
  it('un nouvel arrivant joue à la manche suivante', () => {
    let e = arrivee(lancee(2), null, { nom: 'X', look: 1 });
    expect(e.joueurs[2]!.elimine).toBe(true);
    e = joue(e, { t: 'temps' }, suite, suite, suite, suite);
    expect(e.joueurs[2]!.elimine).toBe(false);
  });
});
