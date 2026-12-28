import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { Meneur } from '../src/jeu/meneur';
import { DUREE_APPEL_CARIBOU_MS, DUREE_DECOMPTE_MS, DUREE_VOL_MS, REGLES_DEFAUT } from '../src/jeu/reglages';
import { nouvellePartie } from '../src/jeu/regles';

const TEMPS_MS = 1000;
const meneur = (enchaine = false): Meneur => {
  const joueurs = [0, 1, 2, 3].map((look) => ({ nom: `J${look}`, look }));
  const m = new Meneur(nouvellePartie(joueurs, REGLES_DEFAUT, TEMPS_MS), { enchaine });
  m.demarre();
  vi.advanceTimersByTime(DUREE_DECOMPTE_MS);
  return m;
};

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

it('le temps du tour ne part qu’à l’arrivée de la balle', () => {
  const m = meneur();
  m.agis({ t: 'coup', coup: 'ya', cote: 'G' });
  vi.advanceTimersByTime(DUREE_VOL_MS.ya + TEMPS_MS - 1);
  expect(m.etat.phase.t).toBe('jeu');
  vi.advanceTimersByTime(1);
  expect(m.etat.phase).toMatchObject({ t: 'perdu', qui: [1], cause: 'temps' });
});

it('la pause fige le chronomètre', () => {
  const m = meneur();
  vi.advanceTimersByTime(600);
  m.pause(true);
  vi.advanceTimersByTime(10_000);
  expect(m.chrono?.resteMs).toBe(400);
  m.pause(false);
  vi.advanceTimersByTime(399);
  expect(m.etat.phase.t).toBe('jeu');
  vi.advanceTimersByTime(1);
  expect(m.etat.phase.t).toBe('perdu');
});

it('la première main d’un Caribou ne rend pas de temps', () => {
  const m = meneur();
  m.agis({ t: 'coup', coup: 'ya', cote: 'G' });
  m.agis({ t: 'coup', coup: 'caribou', cote: null });
  vi.advanceTimersByTime(1000);
  m.agis({ t: 'main', cote: 'G' });
  vi.advanceTimersByTime(DUREE_APPEL_CARIBOU_MS);
  expect(m.etat.phase).toMatchObject({ t: 'perdu', cause: 'main', qui: [0] });
});

it('en réseau, la défaite s’enchaîne toute seule ; sur un téléphone, on attend', () => {
  for (const enchaine of [true, false]) {
    const m = meneur(enchaine);
    vi.advanceTimersByTime(TEMPS_MS + 5500);
    expect(m.etat.phase.t).toBe(enchaine ? 'jeu' : 'perdu');
  }
});
