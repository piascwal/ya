import {
  genereCode,
  Liaison,
  Limiteur,
  salonEnLigne,
  salonsDuReseau,
  Veille,
  type Annuaire,
  type Salon,
  type Signal,
} from '@piascwal/lan-kit';
import { permis } from '../jeu/droits';
import { Meneur, type Chrono } from '../jeu/meneur';
import { JOUEURS_MAX } from '../jeu/reglages';
import { arrivee, depart, nouvellePartie } from '../jeu/regles';
import type { Session } from '../jeu/session';
import type { Action, Etat, Regles } from '../jeu/types';
import { APP, ouvreAnnuaire, PLAGE_STRICTE, RESEAU_FORCE } from './config';
import { valideMsgClient, type Affiche, type Assis, type MsgHote } from './protocole';

const MESSAGES_PAR_S = 25;
const RAFALE = 50;
const SILENCE_MAX_MS = 9000;
const LATENCE_MAX_MS = 350;
const MARGE_MS = 120;

interface Lien {
  liaison: Liaison;
  veille: Veille;
}
interface Siege extends Assis {
  /** secret de l'appareil : lui rend sa place s'il revient */
  cle: string | null;
  lien: Lien | null;
}

/** L'appareil qui héberge : il tient la table, mène la partie et la montre aux autres. */
export class Hote implements Session {
  readonly role = 'hote';
  readonly arbitre = true;
  readonly code = genereCode();
  surSalon: () => void = () => {};
  surVue: () => void = () => {};
  private sieges: Siege[];
  private meneur: Meneur | null = null;
  private annuaire: Annuaire<Affiche> | null = null;
  private nbWifi = 0;
  private ips: string[] = [];
  private ferme_ = false;

  constructor(private readonly profil: Assis) {
    this.sieges = [{ ...profil, cle: null, lien: null }];
  }

  /** Annonce la table sur le Wi-Fi, et sous son code pour qui n'y est pas. */
  async ouvre(): Promise<void> {
    const ligne = await salonEnLigne(APP, this.code);
    const wifi = await salonsDuReseau(APP, RESEAU_FORCE).catch(() => ({
      salons: [] as Salon[],
      ipsPubliques: [],
    }));
    this.nbWifi = wifi.salons.length;
    this.ips = wifi.ipsPubliques;
    const a = ouvreAnnuaire([...wifi.salons, ligne], true);
    a.onSignal = (de, salon, s) => void this.accueille(a, de, salon, s);
    await a.ouvre();
    if (this.ferme_) return a.ferme();
    this.annuaire = a;
    this.annonce();
  }

  get joueurs(): Assis[] {
    return this.sieges;
  }
  /** La place de l'hôte : elle change quand il réorganise la table. */
  get moi(): number {
    return this.sieges.findIndex((s) => s.cle === null);
  }
  get etat(): Etat {
    return this.meneur!.etat;
  }
  get chrono(): Chrono | null {
    return this.meneur?.chrono ?? null;
  }
  get enPause(): boolean {
    return this.meneur?.enPause ?? false;
  }

  agis(a: Action): void {
    if (this.meneur && permis(this.etat, a, this.moi, true)) this.meneur.agis(a);
  }
  pause(oui: boolean): void {
    this.meneur?.pause(oui);
  }

  echange(a: number, b: number): void {
    if (this.meneur) return;
    [this.sieges[a], this.sieges[b]] = [this.sieges[b]!, this.sieges[a]!];
    this.salonChange();
  }

  lance(regles: Regles, tempsMs: number): void {
    const joueurs = this.sieges.map(({ nom, look }) => ({ nom, look }));
    this.meneur = new Meneur(nouvellePartie(joueurs, regles, tempsMs), {
      enchaine: true,
      margeMs: (qui) => this.marge(qui),
    });
    this.meneur.surChange = () => {
      this.diffuse();
      this.surVue();
    };
    this.meneur.demarre();
  }

  /** Fin de partie : tout le monde revient dans le salon. */
  retourSalon(): void {
    this.meneur?.arrete();
    this.meneur = null;
    this.sieges = this.sieges.filter((s) => s.cle === null || s.lien);
    this.salonChange();
  }

  quitte(): void {
    this.ferme_ = true;
    this.meneur?.arrete();
    this.annuaire?.ferme();
    for (const s of this.sieges) this.detache(s);
  }

  private marge(qui: number): number {
    const v = this.sieges[qui]?.lien?.veille;
    return v ? Math.min(LATENCE_MAX_MS, v.latenceMs ?? 0) + MARGE_MS : 0;
  }

  private annonce(): void {
    this.annuaire?.annonce({ nom: this.profil.nom, look: this.profil.look, nb: this.presents });
  }
  private get presents(): number {
    return this.sieges.filter((s) => s.cle === null || s.lien).length;
  }

  private salonChange(): void {
    this.annonce();
    this.diffuse();
    this.surSalon();
  }

  private diffuse(): void {
    this.sieges.forEach((s, moi) => {
      if (!s.lien) return;
      const joueurs = this.sieges.map(({ nom, look }) => ({ nom, look }));
      const msg: MsgHote = this.meneur
        ? { t: 'vue', moi, etat: this.etat, chrono: this.chrono, pause: this.enPause }
        : { t: 'salon', moi, joueurs };
      s.lien.liaison.envoieCtrl(msg);
    });
  }

  private async accueille(a: Annuaire<Affiche>, de: string, salon: number, s: Signal): Promise<void> {
    if (s.type !== 'offre') return;
    const enLigne = salon >= this.nbWifi;
    const liaison = new Liaison(PLAGE_STRICTE, this.ips, { enLigne });
    try {
      await a.signale(de, salon, { type: 'reponse', sdp: await liaison.accepteOffre(s.sdp) });
      await liaison.ouverte();
    } catch {
      liaison.ferme();
      return;
    }
    if (this.ferme_) return liaison.ferme();
    this.ecoute(liaison);
  }

  private ecoute(liaison: Liaison): void {
    const limiteur = new Limiteur(MESSAGES_PAR_S, RAFALE);
    const veille = new Veille(liaison, () => liaison.ferme(), SILENCE_MAX_MS);
    let siege: Siege | null = null;
    liaison.onFerme = () => {
      veille.arrete();
      if (siege?.lien?.liaison === liaison) this.part(siege);
    };
    liaison.onCtrl = (brut) => {
      if (!limiteur.accepte() || typeof brut !== 'object' || brut === null) return;
      if (veille.recu(brut as { t: string; k?: number })) return;
      const m = valideMsgClient(brut);
      if (m?.t === 'bonjour' && !siege) {
        siege = this.assoit(m.cle, { nom: m.nom, look: m.look }, { liaison, veille });
        if (!siege) liaison.ferme();
      } else if (m?.t === 'action' && siege && this.meneur && m.tour === this.etat.tour) {
        const qui = this.sieges.indexOf(siege);
        if (!this.enPause && permis(this.etat, m.a, qui, false)) this.meneur.agis(m.a);
      }
    };
  }

  /** Donne une place à un arrivant, ou rend la sienne à qui revient ; null si la table est pleine. */
  private assoit(cle: string, qui: Assis, lien: Lien): Siege | null {
    const connu = this.sieges.find((s) => s.cle === cle);
    if (connu) {
      this.detache(connu);
      connu.lien = lien;
      if (this.meneur) this.meneur.remplace(arrivee(this.etat, this.sieges.indexOf(connu), qui));
      this.salonChange();
      return connu;
    }
    if (this.sieges.length >= JOUEURS_MAX) return null;
    const siege: Siege = { ...qui, cle, lien };
    this.sieges.push(siege);
    if (this.meneur) this.meneur.remplace(arrivee(this.etat, null, qui));
    this.salonChange();
    return siege;
  }

  private detache(s: Siege): void {
    const lien = s.lien;
    s.lien = null;
    lien?.liaison.ferme();
  }

  private part(s: Siege): void {
    s.lien = null;
    if (this.ferme_) return;
    const i = this.sieges.indexOf(s);
    if (this.meneur) this.meneur.remplace(depart(this.etat, i));
    else this.sieges.splice(i, 1);
    this.salonChange();
  }
}
