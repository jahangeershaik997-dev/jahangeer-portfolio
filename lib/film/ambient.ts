/**
 * Ambient score synthesised with Web Audio: a soft low pad plus a quiet tone
 * at each chapter change. No audio files to download, and nothing plays until
 * the visitor turns sound on (browsers require a user gesture anyway).
 */
export class Ambient {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private nodes: AudioScheduledSourceNode[] = [];

  async start() {
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      const ctx = new AC();
      const master = ctx.createGain();
      master.gain.value = 0;
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 900;
      filter.Q.value = 0.4;
      filter.connect(master);
      master.connect(ctx.destination);
      // A minor-ish open voicing, slightly detuned for width.
      [55, 82.41, 110.0, 164.81].forEach((f, i) => {
        const o = ctx.createOscillator();
        o.type = i % 2 ? "triangle" : "sine";
        o.frequency.value = f;
        o.detune.value = (i - 1.5) * 4;
        const g = ctx.createGain();
        g.gain.value = [0.22, 0.12, 0.1, 0.05][i];
        const lfo = ctx.createOscillator();
        lfo.frequency.value = 0.05 + i * 0.03;
        const lfoGain = ctx.createGain();
        lfoGain.gain.value = 0.04;
        lfo.connect(lfoGain).connect(g.gain);
        o.connect(g).connect(filter);
        o.start();
        lfo.start();
        this.nodes.push(o, lfo);
      });
      this.ctx = ctx;
      this.master = master;
    }
    await this.ctx.resume();
    this.master!.gain.cancelScheduledValues(this.ctx.currentTime);
    this.master!.gain.setTargetAtTime(0.11, this.ctx.currentTime, 0.8);
  }

  stop() {
    if (!this.ctx || !this.master) return;
    this.master.gain.cancelScheduledValues(this.ctx.currentTime);
    this.master.gain.setTargetAtTime(0, this.ctx.currentTime, 0.25);
  }

  /** Short soft tone marking a chapter change. */
  chime(step: number) {
    if (!this.ctx || !this.master || this.master.gain.value < 0.01) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    o.type = "sine";
    o.frequency.value = [440, 493.88, 523.25, 587.33, 659.25, 739.99, 880][step % 7];
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.05, t + 0.04);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.6);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + 1.7);
  }

  dispose() {
    this.nodes.forEach((n) => {
      try {
        n.stop();
      } catch {
        /* already stopped */
      }
    });
    this.nodes = [];
    this.ctx?.close();
    this.ctx = null;
    this.master = null;
  }
}
