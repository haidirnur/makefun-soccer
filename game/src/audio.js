// Stadium Senja — every sound is synthesised in code with WebAudio:
// no audio files, no network. Whistle, boot on ball, crowd swell, goal horn.

export class SoundBank {
  constructor() {
    this.context = null;
    this.muted = false;
    this.crowdGain = null;
    this.crowdLevel = 0; // 0 quiet .. 1 roaring
  }

  // Browsers only allow audio after a user gesture; call from a key/click.
  unlock() {
    try {
      if (!this.context) {
        const Ctor = window.AudioContext || window.webkitAudioContext;
        if (!Ctor) return;
        this.context = new Ctor();
        this.startCrowdBed();
      }
      if (this.context.state === 'suspended') void this.context.resume();
    } catch {
      // No audio on this machine: the game plays on silently.
    }
  }

  // A low looped crowd murmur whose level follows the match.
  startCrowdBed() {
    const ctx = this.context;
    const length = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02; // brown-ish noise
      data[i] = last * 3.2;
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 420;
    filter.Q.value = 0.6;
    this.crowdGain = ctx.createGain();
    this.crowdGain.gain.value = 0.0;
    source.connect(filter).connect(this.crowdGain).connect(ctx.destination);
    source.start();
  }

  setCrowd(level) {
    this.crowdLevel = Math.max(0, Math.min(1, level));
    if (this.context && this.crowdGain) {
      this.crowdGain.gain.setTargetAtTime(
        this.muted ? 0 : 0.015 + this.crowdLevel * 0.05,
        this.context.currentTime,
        0.4,
      );
    }
  }

  // Short filtered-noise burst for a kick, louder for a shot.
  kick(power) {
    if (!this.context || this.muted) return;
    const ctx = this.context;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(150 + power * 90, t);
    osc.frequency.exponentialRampToValueAtTime(55, t + 0.09);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.35 + power * 0.3, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.13);
  }

  // Two-tone referee whistle: one blast, or three for full time.
  whistle(blasts) {
    if (!this.context || this.muted) return;
    const ctx = this.context;
    const gap = 0.28;
    for (let i = 0; i < blasts; i++) {
      const t = ctx.currentTime + i * gap;
      const osc = ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.setValueAtTime(2350, t);
      osc.frequency.setValueAtTime(2150, t + 0.08);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.16, t + 0.02);
      gain.gain.setValueAtTime(0.16, t + 0.18);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.26);
    }
  }

  // A rising crowd roar after a goal: noise swell plus a low horn.
  cheer() {
    if (!this.context || this.muted) return;
    const ctx = this.context;
    const t = ctx.currentTime;
    const length = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * 0.8;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(500, t);
    filter.frequency.linearRampToValueAtTime(1100, t + 0.5);
    filter.frequency.linearRampToValueAtTime(700, t + 1.8);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.5, t + 0.35);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 2.0);
    source.connect(filter).connect(gain).connect(ctx.destination);
    source.start(t);
    source.stop(t + 2.0);
    // Goal horn underneath the roar.
    const horn = ctx.createOscillator();
    horn.type = 'sawtooth';
    horn.frequency.setValueAtTime(196, t);
    horn.frequency.setValueAtTime(261.6, t + 0.5);
    const hornGain = ctx.createGain();
    hornGain.gain.setValueAtTime(0.0001, t);
    hornGain.gain.exponentialRampToValueAtTime(0.12, t + 0.1);
    hornGain.gain.exponentialRampToValueAtTime(0.0001, t + 1.4);
    horn.connect(hornGain).connect(ctx.destination);
    horn.start(t);
    horn.stop(t + 1.5);
  }

  // A soft wooden knock when the ball hits a post.
  post() {
    if (!this.context || this.muted) return;
    const ctx = this.context;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(620, t);
    osc.frequency.exponentialRampToValueAtTime(180, t + 0.1);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.25, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.15);
  }
}
