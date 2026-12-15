// Métronome : le rythme est calé sur l'horloge audio du navigateur (précis),
// un petit minuteur ne fait que préparer les prochains clics à l'avance.
import { niveauxParDefaut } from './rythme.js';

// Son de chaque force de clic (1 faible, 2 moyen, 3 fort) et des subdivisions
const SONS = { 1: { freq: 900, gain: 0.35 }, 2: { freq: 1150, gain: 0.6 }, 3: { freq: 1500, gain: 0.9 } };
const SOUS_TEMPS = { freq: 700, gain: 0.16 };

export class Metronome {
  constructor(onBeat) {
    this.onBeat = onBeat; // reçoit (numéro du temps, force du clic)
    this.bpm = 100;
    this.niveaux = niveauxParDefaut('4/4'); // force de chaque temps de la mesure
    this.division = 1; // clics par temps : 1, 2, 3 (triolets) ou 4
    this.running = false;
    this.ctx = null;
    this.timer = null;
  }

  get beats() { return this.niveaux.length; }

  start() {
    if (!this.ctx) this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    this.ctx.resume(); // iPhone : doit se faire après un appui
    this.beat = 0;
    this.next = this.ctx.currentTime + 0.05;
    this.running = true;
    this.timer = setInterval(() => this.schedule(), 25);
  }

  stop() {
    clearInterval(this.timer);
    this.running = false;
  }

  schedule() {
    while (this.next < this.ctx.currentTime + 0.1) {
      const b = this.beat % this.niveaux.length;
      const niveau = this.niveaux[b];
      const duree = 60 / this.bpm;
      if (niveau > 0) this.click(this.next, SONS[niveau]); // « muet » : pas de clic principal
      for (let s = 1; s < this.division; s++) this.click(this.next + (s * duree) / this.division, SOUS_TEMPS);
      const wait = Math.max(0, (this.next - this.ctx.currentTime) * 1000);
      setTimeout(() => this.running && this.onBeat(b, niveau), wait);
      this.next += duree;
      this.beat = (b + 1) % this.niveaux.length;
    }
  }

  click(time, son) {
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.frequency.value = son.freq;
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.exponentialRampToValueAtTime(son.gain, time + 0.002);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.06);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(time);
    osc.stop(time + 0.08);
  }
}
