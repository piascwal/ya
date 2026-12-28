import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { REGLES_DEFAUT } from '../src/jeu/reglages';
import { nouvellePartie } from '../src/jeu/regles';
import { decide, nomRobot } from '../src/jeu/robots';
import { SessionLocale } from '../src/jeu/session-locale';
import type { Etat } from '../src/jeu/types';

const table = (humains: number, robots: number, tempsMs = 3000): Etat =>
  nouvellePartie(
    Array.from({ length: humains + robots }, (_, look) => ({
      nom: `J${look}`,
      look,
      robot: look >= humains,
    })),
    REGLES_DEFAUT,
    tempsMs,
  );

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

it('un humain qui ne joue pas perd, puis les robots finissent la manche entre eux', () => {
  for (let essai = 0; essai < 20; essai++) {
    const s = new SessionLocale(table(1, 4));
    const vues = new Set<string>();
    s.surVue = () => vues.add(s.etat.phase.t);
    s.demarre();
    vi.advanceTimersByTime(400_000);
    expect(s.moi).toBe(0);
    expect(vues).toContain('victoire');
    expect(vues).toContain('bilan');
    expect(s.etat.phase.t).toBe('bilan');
    s.quitte();
  }
});

it('la pause arrête aussi les robots', () => {
  const s = new SessionLocale({ ...table(2, 2), courant: 2, phase: { t: 'jeu' } });
  s.demarre();
  s.pause(true);
  const { tour } = s.etat;
  vi.advanceTimersByTime(60_000);
  expect(s.etat.tour).toBe(tour);
  s.pause(false);
  vi.advanceTimersByTime(3000);
  expect(s.etat.tour).toBeGreaterThan(tour);
  s.quitte();
});

it('un robot n’agit que pour lui', () => {
  const e: Etat = { ...table(2, 2), phase: { t: 'jeu' } };
  expect(decide(e)).toBeNull();
  expect(decide({ ...e, courant: 2 })?.action).toMatchObject({ t: 'coup', coup: 'ya' });
  const caribou = { t: 'caribou', lanceur: 2, gauche: 3, droite: 1, okG: true, okD: false } as const;
  expect(decide({ ...e, courant: 2, phase: caribou })).toBeNull();
  expect(decide({ ...e, courant: 2, phase: { ...caribou, okG: false } })?.action).toEqual({
    t: 'main',
    cote: 'G',
  });
});

it('chaque robot a un nom à lui', () => {
  const noms: string[] = [];
  for (let i = 0; i < 19; i++) noms.push(nomRobot(noms));
  expect(new Set(noms).size).toBe(19);
});
