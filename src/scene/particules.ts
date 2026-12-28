import { ENCRE, PAPIER, PEAUX } from './palette';

type Forme = 'eclat' | 'rond' | 'confetti' | 'trait';

interface Particule {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  vie: number;
  taille: number;
  couleur: string;
  angle: number;
  va: number;
  forme: Forme;
  gravite: number;
}

const MAX = 320;
const hasard = (min: number, max: number): number => min + Math.random() * (max - min);

export class Particules {
  private liste: Particule[] = [];

  private ajoute(p: Particule): void {
    if (this.liste.length < MAX) this.liste.push(p);
  }

  /** Éclats et traits de vitesse au point d'impact. */
  impact(x: number, y: number, couleur: string, taille: number, nombre = 14): void {
    for (let i = 0; i < nombre; i++) {
      const a = (i / nombre) * Math.PI * 2 + hasard(-0.2, 0.2);
      const v = hasard(5, 13) * taille;
      this.ajoute({
        x: x + Math.cos(a) * taille * 0.5,
        y: y + Math.sin(a) * taille * 0.5,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        age: 0,
        vie: hasard(0.22, 0.42),
        taille: taille * hasard(0.16, 0.34),
        couleur: i % 3 ? couleur : PAPIER,
        angle: a,
        va: 0,
        forme: i % 2 ? 'trait' : 'eclat',
        gravite: 0,
      });
    }
  }

  flamme(x: number, y: number, taille: number): void {
    const couleurs = ['#ffe066', '#ff9a1f', PAPIER, ENCRE];
    this.ajoute({
      x: x + hasard(-0.2, 0.2) * taille,
      y: y + hasard(-0.2, 0.2) * taille,
      vx: hasard(-1, 1) * taille,
      vy: hasard(-3.5, -1) * taille,
      age: 0,
      vie: hasard(0.25, 0.55),
      taille: taille * hasard(0.2, 0.5),
      couleur: couleurs[Math.floor(Math.random() * couleurs.length)]!,
      angle: 0,
      va: 0,
      forme: 'rond',
      gravite: 0,
    });
  }

  confettis(largeur: number, hauteur: number, nombre: number): void {
    const u = Math.min(largeur, hauteur);
    for (let i = 0; i < nombre; i++) {
      const gauche = i % 2 === 0;
      this.ajoute({
        x: gauche ? -10 : largeur + 10,
        y: hauteur * hasard(0.5, 0.8),
        vx: (gauche ? 1 : -1) * hasard(0.3, 1.7) * largeur,
        vy: -hasard(0.7, 1.7) * hauteur,
        age: 0,
        vie: hasard(2.2, 4),
        taille: u * hasard(0.016, 0.034),
        couleur: PEAUX[i % PEAUX.length]!,
        angle: hasard(0, 6),
        va: hasard(-9, 9),
        forme: 'confetti',
        gravite: hauteur * 1.5,
      });
    }
  }

  avance(dt: number): void {
    for (const p of this.liste) {
      p.age += dt;
      p.vy += p.gravite * dt;
      if (p.forme === 'confetti') p.vx *= 1 - 1.4 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.angle += p.va * dt;
    }
    this.liste = this.liste.filter((p) => p.age < p.vie);
  }

  dessine(ctx: CanvasRenderingContext2D): void {
    for (const p of this.liste) {
      const reste = 1 - p.age / p.vie;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle);
      ctx.fillStyle = p.couleur;
      ctx.beginPath();
      if (p.forme === 'rond') ctx.arc(0, 0, p.taille * reste, 0, 7);
      else if (p.forme === 'trait') ctx.rect(0, -p.taille * 0.14, p.taille * 3 * reste, p.taille * 0.28);
      else if (p.forme === 'confetti') {
        ctx.scale(1, Math.cos(p.age * 9 + p.va));
        ctx.rect(-p.taille / 2, -p.taille, p.taille, p.taille * 2);
      } else {
        ctx.moveTo(p.taille * reste, 0);
        ctx.lineTo(-p.taille * 0.4, p.taille * 0.5 * reste);
        ctx.lineTo(-p.taille * 0.4, -p.taille * 0.5 * reste);
      }
      ctx.fill();
      ctx.restore();
    }
  }
}
