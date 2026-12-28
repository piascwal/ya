/** Les pictogrammes de l'interface, tous du même trait. */
const TRACES = {
  retour: 'M15 5l-7 7 7 7',
  croix: 'M6 6l12 12M18 6L6 18',
  plus: 'M12 5v14M5 12h14',
  moins: 'M5 12h14',
  pause: 'M8.5 6v12M15.5 6v12',
  jouer: 'M8 5l10 7-10 7z',
  reglages: 'M4 7h9M19 7h1M4 17h1M11 17h9M16 4.5v5M8 14.5v5',
  son: 'M4 10v4h3.5L12 18V6L7.500 10zM15.500 9.500a4 4 0 010 5M18 7a8 8 0 010 10',
  muet: 'M4 10v4h3.500L12 18V6L7.500 10zM16 9.500l5 5M21 9.500l-5 5',
  wifi: 'M3 10a13 13 0 0118 0M6.500 13.700a8 8 0 0111 0M12 18h.01',
  telephone: 'M8 3h8a1 1 0 011 1v16a1 1 0 01-1 1H8a1 1 0 01-1-1V4a1 1 0 011-1zM11 17.500h2',
  main: 'M7 12V7a1.500 1.500 0 013 0V5a1.500 1.500 0 013 0v1.500a1.500 1.500 0 013 0V9a1.500 1.500 0 013 0v5a7 7 0 01-7 7c-3 0-4.500-1.500-6-4l-2-3.500c-.6-1.200 1-2.300 2-1.200z',
  des: 'M5 5h14v14H5zM9 9h.01M15 15h.01M12 12h.01',
  ecran: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5',
  lien: 'M9 15l6-6M10.500 6.500l2-2a4 4 0 016 6l-2 2M13.500 17.500l-2 2a4 4 0 01-6-6l2-2',
  coche: 'M5 12.500l4.500 4.500L19 7',
} as const;

export type NomIcone = keyof typeof TRACES;

export function icone(nom: NomIcone, taille = 24): SVGSVGElement {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', String(taille));
  svg.setAttribute('height', String(taille));
  svg.setAttribute('aria-hidden', 'true');
  svg.classList.add('icone');
  const p = document.createElementNS(ns, 'path');
  p.setAttribute('d', TRACES[nom]);
  svg.append(p);
  return svg;
}
