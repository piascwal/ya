import { commandeDe } from '../jeu/commandes';
import { actifs } from '../jeu/regles';
import type { Session } from '../jeu/session';
import type { Action, Cote, Etat } from '../jeu/types';
import { garderAllume, vibre } from '../moteur/appareil';
import { bruitCoup, bruits } from '../moteur/bruitages';
import { ENCRE, COULEURS } from '../scene/palette';
import { glypheMain } from '../scene/glyphes';
import { presente, recoitBalle } from '../scene/mise-en-scene';
import { barre, boutonRond, choixJoueur, feuilleOuverte, ouvreFeuille, zone } from './composants';
import { h, surAppui } from './dom';
import { feuillePause } from './feuilles';
import type { Navigation } from './navigation';
import { Pouls } from './pouls';
import { Touches } from './touches';
import { candidats, ecranVerdict } from './verdicts';

const PAS_DECOMPTE_MS = 650;

/** Déroule une partie à l'écran : écoute la session, met en scène, et propose les gestes possibles. */
export function ouvrePartie(nav: Navigation, s: Session, retour: () => void): void {
  new Partie(nav, s, retour).vue();
}

class Partie {
  private avant: Etat | null = null;
  private readonly touches: Touches;
  private readonly pouls = new Pouls();
  private readonly table = zone();
  private readonly panneau = h('div', { class: 'pied' });
  private readonly jeu: HTMLElement;
  private readonly manche = h('span', { class: 'manche' });
  private deverrou: ReturnType<typeof setTimeout> | undefined;
  private decompte: ReturnType<typeof setTimeout>[] = [];
  private readonly clavier = (e: KeyboardEvent): void => this.frappe(e);
  private readonly cache = (): void => {
    if (document.hidden && this.s.arbitre && this.s.moi === null) this.menu();
  };

  constructor(
    private readonly nav: Navigation,
    private readonly s: Session,
    private readonly retour: () => void,
  ) {
    this.touches = new Touches(s.etat.regles.bonCote, (coup, cote) => this.agis({ t: 'coup', coup, cote }));
    const non = h('button', { class: 'non', onclick: () => this.arbitre() }, 'NON');
    this.jeu = h(
      'section',
      { class: 'ecran jeu' },
      barre(
        boutonRond('pause', 'Pause', () => this.menu()),
        this.manche,
        s.arbitre ? non : null,
      ),
      this.table,
    );
    this.table.addEventListener('pointerdown', (e) => this.designe(e));
    addEventListener('keydown', this.clavier);
    document.addEventListener('visibilitychange', this.cache);
    s.surVue = () => this.vue();
    garderAllume(true);
  }

  /** Appelé une seule fois, quand on quitte la partie (pas entre deux de ses écrans). */
  private readonly fin = (): void => {
    clearTimeout(this.deverrou);
    this.decompte.forEach(clearTimeout);
    removeEventListener('keydown', this.clavier);
    document.removeEventListener('visibilitychange', this.cache);
    garderAllume(false);
    this.s.surVue = () => {};
  };

  private agis(a: Action): void {
    this.s.agis(a);
  }

  /** Le siège affiché en bas : le mien, ou celui de qui tient le téléphone. */
  private get centre(): number {
    return this.s.moi ?? this.s.etat.courant;
  }

  private aMoi(qui: number): boolean {
    return this.s.moi === null || this.s.moi === qui;
  }

  vue(): void {
    const e = this.s.etat;
    const avant = this.avant;
    this.pouls.regle(this.s.chrono, this.s.enPause);
    if (avant?.tour === e.tour) return this.arme();
    this.avant = e;
    if (avant?.phase !== e.phase || e.phase.t === 'jeu') this.ecran(e);
    const { scene } = this.nav;
    scene.chrono = () => this.pouls.part();
    presente(scene, avant, e, this.centre);
    this.sons(avant, e);
    this.arme();
  }

  /** Installe l'écran de la phase : le jeu, ou un verdict. */
  private ecran(e: Etat): void {
    const { nav } = this;
    this.decompte.forEach(clearTimeout);
    const verdict = ecranVerdict(this.s, this.retour);
    if (verdict) {
      nav.affiche(verdict, this.fin);
      nav.scene.inonde(
        e.phase.t === 'perdu' ? ENCRE : e.phase.t === 'malus' ? COULEURS.caribou : COULEURS.ouzbeb,
      );
      return;
    }
    if (!this.jeu.isConnected) nav.affiche(this.jeu, this.fin);
    nav.scene.balle.visible = true;
    nav.scene.surArrivee = (v) => {
      recoitBalle(nav.scene, v);
      bruits.arrivee();
      if (this.aMoi(v.vers)) vibre(30);
    };
    this.manche.textContent = `Manche ${e.manche}`;
    const bas = this.bas(e);
    if (this.jeu.lastElementChild !== bas) {
      if (this.jeu.lastElementChild !== this.table) this.jeu.lastElementChild!.remove();
      this.jeu.append(bas);
    }
  }

  private bas(e: Etat): HTMLElement {
    const p = e.phase;
    if (p.t === 'jeu') {
      this.touches.adapte(e, e.joueurs[this.centre]!.malus, this.aMoi(e.courant));
      return this.touches.el;
    }
    this.panneau.replaceChildren();
    this.panneau.className = 'pied';
    if (p.t === 'decompte') this.compte();
    else if (p.t === 'caribou') this.mains(p);
    else if (p.t === 'cible' && this.aMoi(p.lanceur))
      this.panneau.append(choixJoueur(candidats(e, actifs(e)), (qui) => this.agis({ t: 'cible', qui })));
    return this.panneau;
  }

  private compte(): void {
    this.panneau.className = 'decompte';
    this.decompte = ['3', '2', '1', 'GO'].map((texte, i) =>
      setTimeout(() => {
        this.panneau.replaceChildren(h('b', {}, texte));
        bruits.decompte(texte === 'GO');
        vibre(texte === 'GO' ? [40, 30, 60] : 20);
      }, i * PAS_DECOMPTE_MS),
    );
  }

  /** Les voisins du lanceur : chacun lève la main qui le touche. */
  private mains(p: Extract<Etat['phase'], { t: 'caribou' }>): void {
    this.panneau.className = 'touches';
    const e = this.s.etat;
    const touche = (cote: Cote, qui: number, ok: boolean): void => {
      if (!this.aMoi(qui)) return;
      const el = h(
        'button',
        {
          class: this.s.moi === null ? 'touche' : 'touche seule',
          'data-coup': 'caribou',
          style: 'height:132px',
        },
        glypheMain(cote === 'G', 112),
        h('span', {}, this.s.moi === null ? e.joueurs[qui]!.nom : 'Lève la main'),
      );
      el.disabled = ok;
      surAppui(el, () => !el.disabled && this.agis({ t: 'main', cote }));
      this.panneau.append(el);
    };
    touche('G', p.gauche, p.okG);
    touche('D', p.droite, p.okD);
  }

  /** Les touches s'arment à l'arrivée de la balle, pour qui doit jouer. */
  private arme(): void {
    clearTimeout(this.deverrou);
    const e = this.s.etat;
    const monTour = e.phase.t === 'jeu' && this.aMoi(e.courant);
    const pret = monTour && !this.s.enPause;
    this.touches.arme(false);
    this.touches.eteint(!monTour);
    if (pret) this.deverrou = setTimeout(() => this.touches.arme(true), this.s.chrono?.attenteMs ?? 0);
  }

  private sons(avant: Etat | null, e: Etat): void {
    const p = e.phase;
    if (e.vol && e.vol !== avant?.vol && p.t === 'jeu') {
      const { de, coup, sens } = e.vol;
      const droite = -Math.sin(this.nav.scene.place(de).angle) * sens > 0;
      return bruitCoup(coup, droite, de);
    }
    if (p.t === 'caribou' && avant?.phase.t === 'jeu') bruitCoup('caribou', true, e.courant);
    else if (p.t === 'caribou') bruits.main();
    else if (p.t === 'cible') {
      bruits.scelle();
      vibre([40, 30, 60]);
    } else if (p.t === 'perdu') {
      bruits.chute();
      this.nav.scene.surImpact = () => {
        bruits.ecrasement();
        vibre([60, 40, 60]);
      };
    } else if (p.t === 'victoire' || p.t === 'fin') {
      bruits.victoire();
      this.nav.scene.particules.confettis(innerWidth, innerHeight, p.t === 'fin' ? 160 : 90);
      vibre([30, 20, 30, 20, 60]);
    }
  }

  private designe(ev: PointerEvent): void {
    const e = this.s.etat;
    if (e.phase.t !== 'cible' || !this.aMoi(e.phase.lanceur)) return;
    const qui = this.nav.scene.sous(ev.clientX, ev.clientY, actifs(e));
    if (qui !== null) this.agis({ t: 'cible', qui });
  }

  private arbitre(): void {
    const e = this.s.etat;
    if (e.phase.t === 'decompte') return;
    this.s.pause(true);
    const ferme = ouvreFeuille(
      'Qui a triché ?',
      [
        choixJoueur(candidats(e, actifs(e)), (qui) => {
          ferme();
          this.agis({ t: 'non', qui });
        }),
      ],
      () => this.s.pause(false),
    );
  }

  private menu(): void {
    if (feuilleOuverte()) return;
    this.s.pause(true);
    feuillePause(
      () => this.s.pause(false),
      () => {
        this.s.quitte();
        this.nav.titre();
      },
    );
  }

  private frappe(e: KeyboardEvent): void {
    if (e.repeat) return;
    if (e.code === 'Escape') {
      if (feuilleOuverte()) document.querySelector<HTMLButtonElement>('.feuille .rond')?.click();
      else if (this.jeu.isConnected) this.menu();
      return;
    }
    if (feuilleOuverte()) return;
    const c = commandeDe(e.code);
    if (!c) return;
    const p = this.s.etat.phase;
    if (p.t === 'jeu') this.touches.frappe(c.coup, c.cote);
    else if (p.t === 'caribou' && c.coup === 'ya' && c.cote) this.main(p, c.cote);
  }

  private main(p: Extract<Etat['phase'], { t: 'caribou' }>, cote: Cote): void {
    // à plusieurs téléphones, une flèche quelconque lève la seule main qu'on a
    const mien: Cote = this.s.moi === null ? cote : this.s.moi === p.gauche ? 'G' : 'D';
    if (this.aMoi(mien === 'G' ? p.gauche : p.droite)) this.agis({ t: 'main', cote: mien });
  }
}
