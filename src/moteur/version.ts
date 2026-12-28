declare const __VERSION__: string;

export const VERSION = __VERSION__;
const DELAI_MS = 4000;
const PERIODE_MS = 10 * 60_000;

/** `a` est-elle plus récente que `b` ? (`1.10.0` > `1.9.3`) */
export function plusRecente(a: string, b: string): boolean {
  const [x, y] = [a, b].map((v) => v.split('.').map((n) => Number.parseInt(n, 10) || 0)) as [
    number[],
    number[],
  ];
  for (let i = 0; i < 3; i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) > (y[i] ?? 0);
  return false;
}

async function versionEnLigne(): Promise<string | null> {
  try {
    const r = await fetch(`version.json?t=${Date.now()}`, {
      cache: 'no-store',
      signal: AbortSignal.timeout(DELAI_MS),
    });
    const o: unknown = r.ok ? await r.json() : null;
    const v = (o as { version?: unknown } | null)?.version;
    return typeof v === 'string' ? v : null;
  } catch {
    return null;
  }
}

/** Prévient une fois quand une version plus récente est publiée ; hors ligne, ne dit rien. */
export function surveilleVersion(surNouvelle: () => void): void {
  let prevenu = false;
  const verifie = async (): Promise<void> => {
    if (prevenu || document.hidden) return;
    const v = await versionEnLigne();
    if (!v || prevenu || !plusRecente(v, VERSION)) return;
    prevenu = true;
    surNouvelle();
  };
  void verifie();
  setInterval(() => void verifie(), PERIODE_MS);
  document.addEventListener('visibilitychange', () => void verifie());
}
