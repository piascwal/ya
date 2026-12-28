type Enfant = Node | string | null | false;
type Props = {
  class?: string;
  id?: string;
  style?: string;
  onclick?: (e: MouseEvent) => void;
  [attribut: string]: unknown;
};

/** Fabrique un élément. Les textes sont toujours insérés comme du texte, jamais comme du HTML. */
export function h<K extends keyof HTMLElementTagNameMap>(
  balise: K,
  props: Props = {},
  ...enfants: Enfant[]
): HTMLElementTagNameMap[K] {
  const el = document.createElement(balise);
  for (const [cle, v] of Object.entries(props)) {
    if (v === undefined || v === null || v === false) continue;
    if (cle.startsWith('on') && typeof v === 'function')
      el.addEventListener(cle.slice(2), v as EventListener);
    else if (cle === 'value') (el as HTMLInputElement).value = String(v);
    else el.setAttribute(cle === 'class' ? 'class' : cle, v === true ? '' : String(v));
  }
  for (const e of enfants) if (e) el.append(e);
  return el;
}

/** Un bouton qui répond dès que le doigt se pose, sans attendre qu'il se relève (jeu de rapidité). */
export function surAppui(el: HTMLElement, action: () => void): void {
  el.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    action();
  });
  // clavier et lecteurs d'écran : un clic sans pointeur
  el.addEventListener('click', (e) => {
    if (e.detail === 0) action();
  });
}
