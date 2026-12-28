import { flouMalus, MALUS_MELANGE, MALUS_SECOUSSES, NOMS_COUPS } from '../jeu/reglages';
import { coteAttendu, peutCaribou } from '../jeu/regles';
import type { Cote, Coup, Etat } from '../jeu/types';
import { vibre } from '../moteur/appareil';
import { glypheCoup } from '../scene/glyphes';
import { h, surAppui } from './dom';

const GLYPHE_L = 72;
const GLYPHE_H = 62;
const ENFONCEE_MS = 170;

interface Touche {
  coup: Coup;
  /** null : la touche suit le sens du jeu (règle du bon côté coupée), ou n'a pas de côté */
  cote: Cote | null;
  el: HTMLButtonElement;
}

/** L'image d'une touche : le geste à mimer, dans une forme qui pointe où part la balle. */
export function visuelTouche(coup: Coup, cote: Cote | null): HTMLButtonElement {
  const el = h('button', { class: 'touche', 'data-coup': coup });
  habille(el, coup, cote);
  return el;
}

function habille(el: HTMLButtonElement, coup: Coup, cote: Cote | null): void {
  el.classList.toggle('gauche', cote === 'G');
  el.classList.toggle('droite', cote === 'D');
  el.replaceChildren(glypheCoup(coup, cote !== 'G', GLYPHE_L, GLYPHE_H), h('span', {}, NOMS_COUPS[coup]));
  const vers = cote === 'G' ? ' à gauche' : cote === 'D' ? ' à droite' : '';
  el.setAttribute('aria-label', NOMS_COUPS[coup] + vers);
}

/** Les touches de jeu : à gauche ce qui part à gauche, à droite ce qui part à droite. */
export class Touches {
  readonly el = h('div', { class: 'touches' });
  private readonly liste: Touche[] = [];
  private active = false;

  constructor(
    private readonly bonCote: boolean,
    private readonly surCoup: (coup: Coup, cote: Cote | null) => void,
  ) {
    for (const coup of ['ya', 'doume', 'feu'] as const) {
      if (coup === 'ya' || bonCote) for (const cote of ['G', 'D'] as const) this.ajoute(coup, cote);
      else this.ajoute(coup, null);
    }
    this.ajoute('ouzbeb', null);
    this.ajoute('caribou', null);
    this.el.append(...this.liste.map((t) => t.el));
  }

  private ajoute(coup: Coup, cote: Cote | null): void {
    const t: Touche = { coup, cote, el: visuelTouche(coup, cote) };
    surAppui(t.el, () => this.appuie(t));
    this.liste.push(t);
  }

  private appuie(t: Touche): void {
    if (!this.active || t.el.disabled) return;
    this.active = false;
    vibre(18);
    t.el.classList.add('enfoncee');
    setTimeout(() => t.el.classList.remove('enfoncee'), ENFONCEE_MS);
    this.surCoup(t.coup, t.cote);
  }

  /** Joue une touche depuis le clavier. */
  frappe(coup: Coup, cote: Cote | null): void {
    const t = this.liste.find((x) => x.coup === coup && (x.cote === cote || x.cote === null || !cote));
    if (t && t.el.style.display !== 'none') this.appuie(t);
  }

  /** Adapte les touches à l'état du jeu et au malus de celui qui va s'en servir. */
  adapte(e: Etat, malus: number, monTour: boolean): void {
    this.liste.forEach((t) => {
      t.el.disabled = e.premier ? t.coup !== 'ya' : t.coup === 'caribou' && !peutCaribou(e);
      if (this.bonCote || t.coup === 'ouzbeb' || t.coup === 'caribou') return;
      const attendu = coteAttendu(e, t.coup);
      if (t.coup === 'ya') {
        // sans la règle du bon côté, une seule touche Ya, déjà tournée du bon côté
        t.el.style.display = e.premier || t.cote === attendu ? '' : 'none';
        t.el.classList.toggle('seule', !e.premier);
      } else {
        t.el.classList.add('seule');
        habille(t.el, t.coup, attendu);
      }
    });
    const flou = flouMalus(malus);
    this.el.style.filter = flou ? `blur(${flou}px)` : '';
    this.el.classList.toggle('secousses', malus >= MALUS_SECOUSSES);
    if (monTour && malus >= MALUS_SECOUSSES) vibre([30, 25, 30]);
    // mélangées quand la balle arrive, pas sous le doigt de qui attend
    if (malus >= MALUS_MELANGE && !monTour) return;
    const ordre = this.liste.map((t) => t.el);
    if (malus >= MALUS_MELANGE)
      for (let i = ordre.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [ordre[i], ordre[j]] = [ordre[j]!, ordre[i]!];
      }
    ordre.forEach(
      (el, i) => this.el.children[i] !== el && this.el.insertBefore(el, this.el.children[i] ?? null),
    );
  }

  arme(oui: boolean): void {
    this.active = oui;
  }

  eteint(oui: boolean): void {
    this.el.classList.toggle('attend', oui);
  }
}
