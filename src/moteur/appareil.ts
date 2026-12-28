/** Ce que le téléphone sait faire en plus : vibrer, rester allumé, passer en plein écran. */
export function vibre(motif: number | number[]): void {
  try {
    navigator.vibrate?.(motif);
  } catch {
    /* pas de vibreur */
  }
}

let verrou: WakeLockSentinel | null = null;
let voulu = false;

async function prendVerrou(): Promise<void> {
  if (!voulu || verrou || document.hidden) return;
  try {
    verrou = await navigator.wakeLock.request('screen');
    verrou.addEventListener('release', () => (verrou = null));
  } catch {
    /* économie d'énergie ou navigateur sans verrou */
  }
}

/** Garde l'écran allumé pendant une partie. */
export function garderAllume(oui: boolean): void {
  voulu = oui;
  if (oui) void prendVerrou();
  else void verrou?.release();
}
document.addEventListener('visibilitychange', () => void prendVerrou());

export const pleinEcranPossible = (): boolean => document.fullscreenEnabled === true;

export async function basculePleinEcran(): Promise<void> {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
  } catch {
    /* refusé : on reste en fenêtre */
  }
}
