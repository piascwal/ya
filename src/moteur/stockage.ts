/** Préférences gardées sur l'appareil ; sans stockage (navigation privée), le jeu marche quand même. */
const PREFIXE = 'ya.';

export function lis<T>(cle: string, defaut: T, valide: (v: unknown) => v is T): T {
  try {
    const brut = localStorage.getItem(PREFIXE + cle);
    if (brut === null) return defaut;
    const v: unknown = JSON.parse(brut);
    return valide(v) ? v : defaut;
  } catch {
    return defaut;
  }
}

export function garde(cle: string, valeur: unknown): void {
  try {
    localStorage.setItem(PREFIXE + cle, JSON.stringify(valeur));
  } catch {
    /* stockage plein ou interdit */
  }
}

export const estBooleen = (v: unknown): v is boolean => typeof v === 'boolean';
