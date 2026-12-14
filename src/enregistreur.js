// Enregistre le micro en mémoire (jamais envoyé ni stocké) pendant 60 s maximum.
// On garde le son brut : il sert à l'analyse, à la réécoute et à l'export WAV.
export class Enregistreur {
  constructor() { this.actif = false; }

  async demarrer(dureeMax, onProgres, onFin) {
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error('micro indisponible sur cette adresse (il faut une adresse https)');
    }
    this.ctx = new (window.AudioContext || window.webkitAudioContext)(); // iPhone : pendant l'appui
    const reprise = this.ctx.resume();
    try {
      this.flux = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      });
    } catch (e) {
      this.ctx.close();
      this.ctx = null;
      throw e;
    }
    await reprise;
    this.morceaux = [];
    this.total = 0;
    this.sr = this.ctx.sampleRate;
    const max = Math.round(dureeMax * this.sr);
    const source = this.ctx.createMediaStreamSource(this.flux);
    // ScriptProcessor : ancien mais le seul qui marche aussi sur les vieux Safari
    this.noeud = this.ctx.createScriptProcessor(4096, 1, 1);
    const muet = this.ctx.createGain();
    muet.gain.value = 0; // sinon on s'entendrait dans les écouteurs
    source.connect(this.noeud);
    this.noeud.connect(muet);
    muet.connect(this.ctx.destination);
    this.actif = true;
    this.noeud.onaudioprocess = (e) => {
      if (!this.actif) return;
      const bloc = new Float32Array(e.inputBuffer.getChannelData(0)); // copie
      this.morceaux.push(bloc);
      this.total += bloc.length;
      onProgres(Math.min(1, this.total / max) * dureeMax);
      if (this.total >= max) this.terminer(onFin);
    };
    this.onFin = onFin;
  }

  // Arrêt demandé par la personne : on renvoie le son enregistré
  arreter() { if (this.actif) this.terminer(this.onFin); }

  terminer(onFin) {
    const sr = this.sr;
    const son = new Float32Array(this.total);
    let pos = 0;
    for (const m of this.morceaux) { son.set(m, pos); pos += m.length; }
    this.liberer();
    onFin(son, sr);
  }

  // Arrêt sans rien garder (on quitte l'écran)
  abandonner() { this.liberer(); }

  liberer() {
    this.actif = false;
    if (this.noeud) this.noeud.onaudioprocess = null;
    this.flux?.getTracks().forEach((t) => t.stop());
    this.ctx?.close();
    this.flux = this.ctx = this.noeud = null;
    this.morceaux = [];
    this.total = 0;
  }
}
