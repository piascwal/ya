import { idAleatoire, Limiteur, Veille, type Liaison } from '@piascwal/lan-kit';
import type { Chrono } from '../jeu/meneur';
import type { Session } from '../jeu/session';
import type { Action, Etat } from '../jeu/types';
import { valideMsgHote, type Assis, type MsgClient } from './protocole';

const SILENCE_MAX_MS = 9000;
const MESSAGES_PAR_S = 60;
const RAFALE = 120;
const BONJOUR_MS = 700;

/** Le secret de cet onglet : il nous rend notre place après une coupure. */
const CLE = ((): string => {
  try {
    const connue = sessionStorage.getItem('ya.cle');
    if (connue && /^[0-9a-f]{16}$/.test(connue)) return connue;
    const neuve = idAleatoire();
    sessionStorage.setItem('ya.cle', neuve);
    return neuve;
  } catch {
    return idAleatoire();
  }
})();

/** Un appareil invité : il montre ce que l'hôte lui envoie, et lui transmet ses gestes. */
export class Client implements Session {
  readonly role = 'client';
  readonly arbitre = false;
  readonly locale = false;
  joueurs: Assis[] = [];
  moi = 0;
  enJeu = false;
  surSalon: () => void = () => {};
  surVue: () => void = () => {};
  surCoupure: () => void = () => {};
  enPause = false;
  private etat_: Etat | null = null;
  private recuChrono: { c: Chrono; a: number } | null = null;
  private readonly veille: Veille;
  private readonly presentation: ReturnType<typeof setInterval>;

  constructor(
    private readonly liaison: Liaison,
    profil: Assis,
  ) {
    const limiteur = new Limiteur(MESSAGES_PAR_S, RAFALE);
    this.veille = new Veille(liaison, () => liaison.ferme(), SILENCE_MAX_MS);
    liaison.onFerme = () => {
      this.veille.arrete();
      clearInterval(this.presentation);
      this.surCoupure();
    };
    liaison.onCtrl = (brut) => {
      if (!limiteur.accepte() || typeof brut !== 'object' || brut === null) return;
      if (!this.veille.recu(brut as { t: string; k?: number })) this.recoit(brut);
    };
    // l'hôte peut ouvrir l'oreille un instant après nous : on se présente jusqu'à sa réponse
    const bonjour = (): void => this.envoie({ t: 'bonjour', cle: CLE, nom: profil.nom, look: profil.look });
    this.presentation = setInterval(bonjour, BONJOUR_MS);
    bonjour();
  }

  get etat(): Etat {
    return this.etat_!;
  }

  get chrono(): Chrono | null {
    if (!this.recuChrono) return null;
    const { c, a } = this.recuChrono;
    const passe = this.enPause ? 0 : performance.now() - a;
    return {
      attenteMs: Math.max(0, c.attenteMs - passe),
      resteMs: Math.max(0, c.resteMs - passe),
      totalMs: c.totalMs,
    };
  }

  agis(a: Action): void {
    if (this.etat_) this.envoie({ t: 'action', tour: this.etat_.tour, a });
  }

  pause(): void {
    /* seul l'hôte arrête le temps */
  }

  quitte(): void {
    this.surCoupure = () => {};
    this.liaison.ferme();
  }

  private envoie(m: MsgClient): void {
    this.liaison.envoieCtrl(m);
  }

  private recoit(brut: unknown): void {
    const m = valideMsgHote(brut);
    if (!m) return;
    clearInterval(this.presentation);
    this.moi = m.moi;
    if (m.t === 'salon') {
      this.joueurs = m.joueurs;
      this.enJeu = false;
      this.etat_ = null;
      this.surSalon();
      return;
    }
    this.etat_ = m.etat;
    this.joueurs = m.etat.joueurs;
    this.recuChrono = m.chrono && { c: m.chrono, a: performance.now() };
    this.enPause = m.pause;
    if (this.enJeu) return this.surVue();
    this.enJeu = true;
    this.surSalon();
  }
}
