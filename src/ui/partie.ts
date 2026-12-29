import { commandeDe } from '../jeu/commandes';
import { actifs } from '../jeu/regles';
import type { Session } from '../jeu/session';
import type { Action, Cote, Coup, Etat } from '../jeu/types';
import { garderAllume, vibre } from '../moteur/appareil';
import { bruits } from '../moteur/bruitages';
import { ENCRE, COULEURS } from '../scene/palette';
import { glypheMain } from '../scene/glyphes';
import { presente, recoitBalle } from '../scene/mise-en-scene';
import { barre, boutonRond, choixJoueur, feuilleOuverte, ouvreFeuille, zone } from './composants';
import { h, surAppui } from './dom';
import { feuillePause } from './feuilles';
import type { Navigation } from './navigation';
import { Pouls } from './pouls';
import { sonne } from './sons-partie';
import { Touches } from './touches';
import { candidats, ecranVerdict } from './verdicts';

const PAS_DECOMPTE_MS = 650;
/** Un doigt qui rebondit, ou qui quittait l'écran d'avant, ne doit pas compter comme un coup. */
const REBOND_MS = 300;
const REPRISE_MS = 600;
/** Le choix du joueur s'affiche pendant que le gros plan du Caribou se retire. */
const OUVERTURE_CHOIX_MS = 300;

type PhaseCaribou = Extract<Etat['phase'], { t: 'caribou' }>;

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
  /** le dernier humain à avoir tenu le téléphone partagé */
  private humain: number;
  /** pas de coup avant cet instant */
  private libreA = 0;
  private readonly clavier = (e: KeyboardEvent): void => this.frappe(e);
  private readonly cache = (): void => {
    if (document.hidden && this.s.locale) this.menu();
  };

  constructor(
    private readonly nav: Navigation,
    private readonly s: Session,
    private readonly retour: () => void,
  ) {
    this.humain = s.etat.joueurs.findIndex((j) => !j.robot);
    this.touches = new Touches(s.etat.regles.bonCote, (coup, cote) => this.lance(coup, cote));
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
    this.libreA = performance.now() + REBOND_MS;
    this.s.agis(a);
  }

  /** Un coup un peu en avance sur la balle part à son arrivée ; hors de son tour, il part tout de suite. */
  private lance(coup: Coup, cote: Cote | null): void {
    const e = this.s.etat;
    const enVol = e.phase.t === 'jeu' && this.aMoi(e.courant) ? (this.s.chrono?.attenteMs ?? 0) : 0;
    const joue = (): void => this.agis({ t: 'coup', coup, cote });
    if (enVol > 0) this.deverrou = setTimeout(joue, enVol);
    else joue();
  }

  /** Le siège affiché en bas : le mien, ou celui de qui tient le téléphone. */
  private get centre(): number {
    return this.s.moi ?? this.humain;
  }

  private aMoi(qui: number): boolean {
    return this.s.moi === null ? !this.s.etat.joueurs[qui]!.robot : this.s.moi === qui;
  }

  /** Avec son propre appareil, on peut jouer à tout moment tant qu'on est debout : à ses risques. */
  private get enLice(): boolean {
    return this.s.moi !== null && !this.s.etat.joueurs[this.s.moi]!.elimine;
  }

  vue(): void {
    const e = this.s.etat;
    const avant = this.avant;
    this.pouls.regle(this.s.chrono, this.s.enPause);
    if (avant?.tour === e.tour) return this.arme();
    this.avant = e;
    if (this.aMoi(e.courant)) this.humain = e.courant;
    if (avant?.phase.t === 'perdu') this.libreA = performance.now() + REPRISE_MS;
    if (avant?.phase !== e.phase || e.phase.t === 'jeu') this.ecran(e);
    const { scene } = this.nav;
    scene.chrono = () => this.pouls.part();
    presente(scene, avant, e, this.centre, this.s.moi);
    sonne(scene, avant, e);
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
        e.phase.t === 'perdu'
          ? ENCRE
          : e.phase.t === 'malus' || e.phase.t === 'remise'
            ? COULEURS.caribou
            : COULEURS.ouzbeb,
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
    const hauteur = this.jeu.lastElementChild!.clientHeight;
    this.panneau.replaceChildren();
    this.panneau.className = 'pied';
    const enScene = p.t === 'cible' && this.enScene();
    // le panneau vide garde sa place : la table ne bouge pas sous le gros plan
    this.panneau.style.minHeight = enScene ? `${hauteur}px` : '';
    this.jeu.classList.toggle('gros-plan', enScene);
    if (enScene) return this.panneau;
    const attendLaCible = p.t === 'cible' && this.enLice && !this.aMoi(p.lanceur);
    if (p.t === 'jeu' || attendLaCible) {
      this.touches.adapte(e, e.joueurs[this.centre]!.malus, p.t === 'jeu' && this.aMoi(e.courant));
      return this.touches.el;
    }
    if (p.t === 'decompte') this.compte();
    else if (p.t === 'caribou') this.mains(p);
    else if (p.t === 'cible' && this.aMoi(p.lanceur))
      this.panneau.append(choixJoueur(candidats(e, actifs(e)), (qui) => this.agis({ t: 'cible', qui })));
    return this.panneau;
  }

  /** Pendant le gros plan du Caribou, rien à toucher : le choix arrive quand il se referme. */
  private enScene(): boolean {
    const reste = (this.s.chrono?.attenteMs ?? 0) - OUVERTURE_CHOIX_MS;
    if (reste <= 0) return false;
    this.decompte.push(setTimeout(() => this.ecran(this.s.etat), reste));
    return true;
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

  /** Les voisins du lanceur lèvent la main qui le touche. Sur son propre appareil, à chacun de savoir. */
  private mains(p: PhaseCaribou): void {
    this.panneau.className = 'touches';
    const e = this.s.etat;
    const { moi } = this.s;
    const touche = (cote: Cote, texte: string, ok: boolean): void => {
      const classe = moi === null ? 'touche' : 'touche seule';
      const el = h(
        'button',
        { class: classe, 'data-coup': 'caribou', style: 'height:132px' },
        glypheMain(cote === 'G', 112),
        h('span', {}, texte),
      );
      el.disabled = ok;
      surAppui(el, () => !el.disabled && this.main(p, cote));
      this.panneau.append(el);
    };
    if (moi !== null) {
      if (!this.enLice || moi === p.lanceur) return;
      const cote = this.maMain(p);
      touche(cote, 'Pose ta main', (moi === p.gauche && p.okG) || (moi === p.droite && p.okD));
      return;
    }
    if (this.aMoi(p.gauche)) touche('G', e.joueurs[p.gauche]!.nom, p.okG);
    if (this.aMoi(p.droite)) touche('D', e.joueurs[p.droite]!.nom, p.okD);
  }

  /** Arme les touches : tout le temps sur son propre appareil, à l'arrivée de la balle s'il est partagé. */
  private arme(): void {
    clearTimeout(this.deverrou);
    const { t } = this.s.etat.phase;
    const monTour = t === 'jeu' && this.aMoi(this.s.etat.courant);
    const peut = this.s.moi === null ? monTour : this.enLice && (t === 'jeu' || t === 'cible');
    this.touches.arme(false);
    this.touches.eteint(!peut);
    if (!peut || this.s.enPause) return;
    const balle = this.s.moi === null || t === 'cible' ? (this.s.chrono?.attenteMs ?? 0) : 0;
    const attente = Math.max(balle, this.libreA - performance.now());
    if (attente <= 0) this.touches.arme(true);
    else this.deverrou = setTimeout(() => this.touches.arme(true), attente);
  }

  private designe(ev: PointerEvent): void {
    const e = this.s.etat;
    if (e.phase.t !== 'cible' || !this.aMoi(e.phase.lanceur) || this.nav.scene.sceau) return;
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
    if (p.t === 'jeu' || p.t === 'cible') this.touches.frappe(c.coup, c.cote);
    else if (p.t === 'caribou' && c.coup === 'ya' && c.cote) this.main(p, c.cote);
  }

  /** La main qui touche le lanceur ; n'importe laquelle pour qui n'est pas son voisin. */
  private maMain(p: PhaseCaribou): Cote {
    return this.s.moi === p.droite ? 'D' : 'G';
  }

  private main(p: PhaseCaribou, voulu: Cote): void {
    if (performance.now() < this.libreA) return;
    if (this.s.moi === null) {
      if (this.aMoi(voulu === 'G' ? p.gauche : p.droite)) this.agis({ t: 'main', cote: voulu });
    } else if (this.enLice && this.s.moi !== p.lanceur) this.agis({ t: 'main', cote: this.maMain(p) });
  }
}
