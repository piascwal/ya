import { Annuaire, type AppLan, type Salon } from '@piascwal/lan-kit';
import { valideAffiche, type Affiche } from './protocole';

/** L'identité du jeu sur le réseau. La version change dès que les messages changent. */
export const APP: AppLan = { id: 'ya', version: 2 };

const essai = import.meta.env.DEV ? new URLSearchParams(location.search) : null;
/** En développement : plusieurs onglets d'une même machine, avec un courtier local. */
export const RESEAU_FORCE = essai?.get('reseau') ?? null;
const COURTIER_FORCE = essai?.get('courtier') ?? null;
/** Hors développement, une liaison Wi-Fi n'accepte que des adresses du réseau local. */
export const PLAGE_STRICTE = !import.meta.env.DEV;

export function ouvreAnnuaire(salons: Salon[], hote: boolean): Annuaire<Affiche> {
  return new Annuaire<Affiche>({
    app: APP,
    salons,
    valideContenu: valideAffiche,
    testament: hote,
    ...(COURTIER_FORCE ? { courtiers: [COURTIER_FORCE] } : {}),
  });
}
