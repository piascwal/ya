import {
  Liaison,
  nettoiePseudo,
  salonEnLigne,
  salonsDuReseau,
  type Annonce,
  type Annuaire,
} from '@piascwal/lan-kit';
import { Client } from './client';
import { APP, ouvreAnnuaire, PLAGE_STRICTE, RESEAU_FORCE } from './config';
import type { Affiche, Assis } from './protocole';

export type Salle = Annonce<Affiche>;
const DELAI_REPONSE_MS = 12_000;
const DELAI_CODE_MS = 9000;

/** Cherche les tables ouvertes, sur le Wi-Fi ou sous un code, et s'y assoit. */
export class Recherche {
  readonly salles = new Map<string, Salle>();
  surChange: () => void = () => {};
  private annuaire: Annuaire<Affiche> | null = null;
  private ips: string[] = [];
  private ferme_ = false;

  private constructor(private readonly enLigne: boolean) {}

  /** Écoute les tables du même Wi-Fi. */
  static async wifi(surChange: (r: Recherche) => void): Promise<Recherche> {
    const { salons, ipsPubliques } = await salonsDuReseau(APP, RESEAU_FORCE);
    const r = new Recherche(false);
    r.ips = ipsPubliques;
    await r.ouvre(ouvreAnnuaire(salons, false), surChange);
    return r;
  }

  /** Rejoint directement la table qui porte ce code. */
  static async parCode(code: string, profil: Assis): Promise<Client> {
    const r = new Recherche(true);
    try {
      const trouvee = new Promise<Salle>((ok, rate) => {
        setTimeout(() => rate(new Error('code')), DELAI_CODE_MS);
        void salonEnLigne(APP, code)
          .then((s) =>
            r.ouvre(ouvreAnnuaire([s], false), () => {
              const [premiere] = r.salles.values();
              if (premiere) ok(premiere);
            }),
          )
          .catch(rate);
      });
      return await r.rejoint(await trouvee, profil);
    } finally {
      r.ferme();
    }
  }

  private async ouvre(a: Annuaire<Affiche>, surChange: (r: Recherche) => void): Promise<void> {
    this.annuaire = a;
    this.surChange = () => surChange(this);
    a.onAnnonce = (x) => {
      this.salles.set(x.id, x);
      this.surChange();
    };
    a.onRetrait = (id) => {
      if (this.salles.delete(id)) this.surChange();
    };
    await a.ouvre();
    if (this.ferme_) a.ferme();
    else a.ecouteAnnonces();
  }

  async rejoint(salle: Salle, profil: Assis): Promise<Client> {
    const a = this.annuaire!;
    const liaison = new Liaison(PLAGE_STRICTE, this.ips, { enLigne: this.enLigne });
    try {
      const reponse = new Promise<string>((ok, rate) => {
        setTimeout(() => rate(new Error('silence')), DELAI_REPONSE_MS);
        a.onSignal = (de, _salon, s) => de === salle.id && s.type === 'reponse' && ok(s.sdp);
      });
      reponse.catch(() => {});
      const sdp = await liaison.creeOffre();
      await a.signale(salle.id, salle.salon, {
        type: 'offre',
        sdp,
        nom: nettoiePseudo(profil.nom),
        spect: false,
      });
      await liaison.accepteReponse(await reponse);
      await liaison.ouverte();
    } catch (e) {
      liaison.ferme();
      throw e;
    }
    return new Client(liaison, profil);
  }

  ferme(): void {
    this.ferme_ = true;
    this.surChange = () => {};
    this.annuaire?.ferme();
  }
}
