import { estBooleen, garde, lis } from './stockage';

const VOLUME = 0.55;

interface Note {
  /** fréquence de départ et d'arrivée, en Hz */
  de: number;
  a?: number;
  duree: number;
  type?: OscillatorType;
  force?: number;
  retard?: number;
  /** -1 à gauche, 1 à droite */
  pan?: number;
}

/** Synthèse sonore : aucun fichier, tout est fabriqué à la volée. Muet dès que la page n'est plus devant. */
class Son {
  private ctx: AudioContext | null = null;
  private sortie: GainNode | null = null;
  private bruitBlanc: AudioBuffer | null = null;
  actif = lis('son', true, estBooleen);

  /** À appeler au premier geste : les navigateurs refusent le son avant. */
  reveille(): void {
    if (!this.ctx) {
      this.ctx = new AudioContext();
      const limiteur = this.ctx.createDynamicsCompressor();
      this.sortie = this.ctx.createGain();
      this.sortie.gain.value = this.actif ? VOLUME : 0;
      this.sortie.connect(limiteur).connect(this.ctx.destination);
      this.bruitBlanc = this.ctx.createBuffer(1, this.ctx.sampleRate, this.ctx.sampleRate);
      const d = this.bruitBlanc.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state !== 'running' && !document.hidden) void this.ctx.resume();
  }

  endort(): void {
    if (this.ctx?.state === 'running') void this.ctx.suspend();
  }

  bascule(): boolean {
    this.actif = !this.actif;
    garde('son', this.actif);
    if (this.sortie) this.sortie.gain.value = this.actif ? VOLUME : 0;
    return this.actif;
  }

  private voie(debut: number, duree: number, force: number, pan: number): GainNode {
    const ctx = this.ctx!;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, debut);
    g.gain.exponentialRampToValueAtTime(force, debut + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, debut + duree);
    const p = ctx.createStereoPanner();
    p.pan.value = pan;
    g.connect(p).connect(this.sortie!);
    return g;
  }

  private pret(): AudioContext | null {
    return this.ctx?.state === 'running' && this.actif ? this.ctx : null;
  }

  note(n: Note): void {
    const ctx = this.pret();
    if (!ctx) return;
    const t = ctx.currentTime + (n.retard ?? 0);
    const o = ctx.createOscillator();
    o.type = n.type ?? 'triangle';
    o.frequency.setValueAtTime(n.de, t);
    o.frequency.exponentialRampToValueAtTime(n.a ?? n.de, t + n.duree);
    o.connect(this.voie(t, n.duree, n.force ?? 0.4, n.pan ?? 0));
    o.start(t);
    o.stop(t + n.duree + 0.02);
  }

  /** Un souffle : bruit filtré dont la hauteur glisse. */
  souffle(de: number, a: number, duree: number, force = 0.4, pan = 0, retard = 0): void {
    const ctx = this.pret();
    if (!ctx) return;
    const t = ctx.currentTime + retard;
    const s = ctx.createBufferSource();
    s.buffer = this.bruitBlanc;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.Q.value = 1.4;
    f.frequency.setValueAtTime(de, t);
    f.frequency.exponentialRampToValueAtTime(a, t + duree);
    s.connect(f).connect(this.voie(t, duree, force, pan));
    s.start(t);
    s.stop(t + duree + 0.02);
  }

  /** La voix du jeu : un « ya » synthétique, deux formants qui glissent de i vers a. */
  crie(hauteur: number, pan: number): void {
    const ctx = this.pret();
    if (!ctx) return;
    const t = ctx.currentTime;
    const duree = 0.24;
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(hauteur * 1.25, t);
    o.frequency.exponentialRampToValueAtTime(hauteur, t + duree);
    const voie = this.voie(t, duree, 1.1, pan);
    for (const [de, a, q] of [
      [300, 800, 7],
      [2300, 1250, 9],
    ] as const) {
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.Q.value = q;
      f.frequency.setValueAtTime(de, t);
      f.frequency.exponentialRampToValueAtTime(a, t + 0.11);
      o.connect(f).connect(voie);
    }
    o.start(t);
    o.stop(t + duree + 0.02);
  }
}

export const son = new Son();

/** Coupe le son dès qu'on quitte la page ; il revient au retour, si elle est bien devant. */
export function surveilleSon(): void {
  const coupe = (): void => son.endort();
  document.addEventListener('visibilitychange', () => (document.hidden ? son.endort() : son.reveille()));
  addEventListener('blur', coupe);
  addEventListener('pagehide', coupe);
  for (const geste of ['pointerdown', 'keydown'] as const)
    addEventListener(geste, () => son.reveille(), { capture: true });
}
