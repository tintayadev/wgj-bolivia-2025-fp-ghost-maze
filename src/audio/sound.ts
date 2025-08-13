export class AudioController {
  private ctx: AudioContext | null = null;
  private ghostGain: GainNode | null = null;
  private ghostOsc: OscillatorNode | null = null;
  private pelletGain: GainNode | null = null;

  ensure() {
    if (this.ctx) return;
    this.ctx = new (window.AudioContext ||
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (window as any).webkitAudioContext)();
    this.ghostGain = this.ctx.createGain();
    this.ghostGain.gain.value = 0.0;
    this.ghostGain.connect(this.ctx.destination);

    this.ghostOsc = this.ctx.createOscillator();
    this.ghostOsc.type = "sawtooth";
    this.ghostOsc.frequency.value = 140;
    this.ghostOsc.connect(this.ghostGain);
    this.ghostOsc.start();

    this.pelletGain = this.ctx.createGain();
    this.pelletGain.gain.value = 0.0;
    this.pelletGain.connect(this.ctx.destination);
  }

  pellet() {
    if (!this.ctx || !this.pelletGain) return;
    const osc = this.ctx.createOscillator();
    const t = this.ctx.currentTime;
    osc.type = "sine";
    osc.frequency.setValueAtTime(880, t);
    osc.connect(this.pelletGain);
    this.pelletGain.gain.setValueAtTime(0.0, t);
    this.pelletGain.gain.linearRampToValueAtTime(0.35, t + 0.01);
    this.pelletGain.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
    osc.start(t);
    osc.stop(t + 0.22);
  }

  scream() {
    if (!this.ctx) return;
    const dur = 0.6;
    const buf = this.ctx.createBuffer(
      1,
      Math.floor(this.ctx.sampleRate * dur),
      this.ctx.sampleRate
    );
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      const fade = 1 - i / data.length;
      data[i] = (Math.random() * 2 - 1) * fade;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const g = this.ctx.createGain();
    g.gain.value = 0.6;
    src.connect(g).connect(this.ctx.destination);
    src.start();
  }

  muteDrone() {
    if (this.ctx && this.ghostGain) {
      this.ghostGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
    }
  }

  /** Returns a 0..1 "near" factor for flashlight flicker. */
  updateProximity(minGhostXZDist2: number): number {
    if (!this.ctx || !this.ghostGain || !this.ghostOsc) return 0;
    const d = Math.sqrt(minGhostXZDist2);
    const vol = Math.max(0, Math.min(0.8, ((12 - d) / 12) * 0.8));
    this.ghostGain.gain.setTargetAtTime(vol, this.ctx.currentTime, 0.05);
    const targetFreq = 120 + Math.max(0, 12 - d) * 18;
    this.ghostOsc.frequency.setTargetAtTime(
      targetFreq,
      this.ctx.currentTime,
      0.05
    );
    return Math.max(0, 10 - d) / 10;
  }
}
