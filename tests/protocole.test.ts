import { describe, expect, it } from 'vitest';
import { permis } from '../src/jeu/droits';
import { REGLES_DEFAUT } from '../src/jeu/reglages';
import { applique, nouvellePartie } from '../src/jeu/regles';
import { actionRobot } from '../src/jeu/robot';
import type { Etat } from '../src/jeu/types';
import { plusRecente } from '../src/moteur/version';
import { nettoieNom, valideAction, valideMsgClient, valideMsgHote } from '../src/reseau/protocole';

const partie = (n: number, malusTous = true): Etat =>
  nouvellePartie(
    Array.from({ length: n }, (_, i) => ({ nom: `Éva ${i}`, look: i })),
    { ...REGLES_DEFAUT, malusTous },
    3000,
  );
const vue = (etat: unknown) => ({ t: 'vue', moi: 0, etat, chrono: null, pause: false });
const parLeReseau = (o: unknown): unknown => JSON.parse(JSON.stringify(o));

describe('messages', () => {
  it.each([true, false])(
    'chaque état d’une longue partie traverse le réseau intact (malus à tous : %s)',
    (tous) => {
      let e = partie(6, tous);
      for (let i = 0; i < 400; i++) {
        expect(valideMsgHote(parLeReseau(vue(e)))).toEqual(vue(e));
        // un joueur sur sept laisse filer le temps : la partie avance par éliminations
        const enJeu = ['jeu', 'caribou', 'cible'].includes(e.phase.t);
        const a =
          e.phase.t === 'malus'
            ? ({ t: 'malus', qui: e.phase.vainqueur === 0 ? 1 : 0 } as const)
            : enJeu && i % 7 === 0
              ? ({ t: 'temps' } as const)
              : actionRobot(e)!;
        const suivant = applique(e, a, 1000);
        expect(suivant).not.toBe(e);
        expect(suivant.joueurs[suivant.courant]!.elimine).toBe(false);
        e = suivant;
      }
      expect(e.manche).toBeGreaterThan(3);
    },
  );
  it('rejette ce qui déborde', () => {
    const e = partie(3);
    expect(valideMsgHote(vue({ ...e, courant: 3 }))).toBeNull();
    expect(valideMsgHote(vue({ ...e, tempsMs: 1e9 }))).toBeNull();
    expect(valideMsgHote(vue({ ...e, phase: { t: 'cible', lanceur: -1 } }))).toBeNull();
    expect(valideMsgHote(vue({ ...e, joueurs: [null, null] }))).toBeNull();
    expect(valideMsgClient({ t: 'bonjour', cle: 'x', nom: 'A', look: 1 })).toBeNull();
    expect(valideMsgClient(null)).toBeNull();
  });
  it('un invité ne peut transmettre que des gestes', () => {
    for (const t of ['temps', 'non', 'conteste', 'suite']) expect(valideAction({ t, qui: 0 })).toBeNull();
    expect(valideAction({ t: 'coup', coup: 'toString', cote: null })).toBeNull();
    expect(valideAction({ t: 'coup', coup: 'ya', cote: 'G', extra: 1 })).toEqual({
      t: 'coup',
      coup: 'ya',
      cote: 'G',
    });
  });
  it('nettoie les prénoms', () => {
    expect(nettoieNom('  Zoé\u0000\n  Lou ')).toBe('Zoé Lou');
    expect(nettoieNom('x'.repeat(50))).toHaveLength(14);
    expect(nettoieNom('\u200b')).toBeNull();
  });
});

describe('droits', () => {
  it('seul le porteur joue, seul l’hôte arbitre', () => {
    const e = applique(partie(3), { t: 'suite' }, 6);
    const ya = { t: 'coup', coup: 'ya', cote: 'G' } as const;
    expect(permis(e, ya, 0, false)).toBe(true);
    expect(permis(e, ya, 1, true)).toBe(false);
    expect(permis(e, { t: 'non', qui: 1 }, 0, false)).toBe(false);
    expect(permis(e, { t: 'non', qui: 1 }, 2, true)).toBe(true);
  });
});

it('compare les versions', () => {
  expect(plusRecente('2.10.0', '2.9.3')).toBe(true);
  expect(plusRecente('2.0.0', '2.0.0')).toBe(false);
});
