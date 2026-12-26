/* A tiny procedural soundscape keeps the game self-contained and works after a user gesture. */
export class IslandAudio {
  constructor(settings) {
    this.settings = settings;
    this.context = null;
    this.master = null;
    this.music = null;
    this.sfx = null;
    this.ambient = null;
    this.started = false;
    this.nextBird = 0;
  }

  unlock() {
    if (this.started) {
      if (this.context?.state === "suspended") this.context.resume().catch(() => {});
      return;
    }
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    try {
      this.context = new AudioContext();
      this.master = this.context.createGain();
      this.music = this.context.createGain();
      this.sfx = this.context.createGain();
      this.ambient = this.context.createGain();
      this.master.connect(this.context.destination);
      this.music.connect(this.master);
      this.sfx.connect(this.master);
      this.ambient.connect(this.master);
      this.started = true;
      this.applyVolumes();
      this.startAmbience();
    } catch {
      this.started = false;
    }
  }

  applyVolumes() {
    if (!this.context) return;
    const now = this.context.currentTime;
    this.master.gain.setTargetAtTime(this.settings.master, now, 0.05);
    this.music.gain.setTargetAtTime(this.settings.music * 0.22, now, 0.05);
    this.sfx.gain.setTargetAtTime(this.settings.sfx, now, 0.05);
    this.ambient.gain.setTargetAtTime(this.settings.sfx * 0.18, now, 0.05);
  }

  updateSettings(settings) {
    this.settings = settings;
    this.applyVolumes();
  }

  noiseBuffer(seconds = 2) {
    const length = Math.max(1, Math.floor(this.context.sampleRate * seconds));
    const buffer = this.context.createBuffer(1, length, this.context.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i += 1) {
      const white = Math.random() * 2 - 1;
      last = last * 0.985 + white * 0.015;
      data[i] = last * 3.2;
    }
    return buffer;
  }

  startAmbience() {
    const source = this.context.createBufferSource();
    source.buffer = this.noiseBuffer(4);
    source.loop = true;
    const filter = this.context.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 520;
    source.connect(filter);
    filter.connect(this.ambient);
    source.start();

    const drone = this.context.createOscillator();
    const droneGain = this.context.createGain();
    drone.type = "sine";
    drone.frequency.value = 55;
    droneGain.gain.value = 0.035;
    drone.connect(droneGain);
    droneGain.connect(this.music);
    drone.start();
  }

  tone(frequency, duration = 0.12, volume = 0.12, type = "sine", destination = this.sfx, delay = 0) {
    if (!this.started || !this.context) return;
    const now = this.context.currentTime + delay;
    const oscillator = this.context.createOscillator();
    const gain = this.context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, volume), now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    oscillator.connect(gain);
    gain.connect(destination || this.sfx);
    oscillator.start(now);
    oscillator.stop(now + duration + 0.03);
  }

  noise(duration = 0.15, volume = 0.1, frequency = 900, destination = this.sfx) {
    if (!this.started || !this.context) return;
    const source = this.context.createBufferSource();
    source.buffer = this.noiseBuffer(duration);
    const filter = this.context.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = frequency;
    const gain = this.context.createGain();
    const now = this.context.currentTime;
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(destination || this.sfx);
    source.start();
  }

  playSpatial(name, pan = 0, attenuation = 1, variant = "") {
    if (!this.started || !this.context) return;
    const panner = this.context.createStereoPanner ? this.context.createStereoPanner() : this.context.createGain();
    if (panner.pan) panner.pan.value = Math.max(-1, Math.min(1, pan));
    const gain = this.context.createGain();
    gain.gain.value = Math.max(0.02, Math.min(1, attenuation));
    gain.connect(panner);
    panner.connect(this.sfx);
    if (name === "bird") {
      this.tone(1250 + Math.random() * 500, 0.09, 0.045, "sine", gain);
      this.tone(1700, 0.12, 0.025, "sine", gain, 0.11);
    } else if (name === "footstep") {
      this.noise(0.09, variant === "sand" ? 0.045 : 0.065, variant === "sand" ? 420 : 760, gain);
    } else if (name === "fire") {
      this.noise(0.08 + Math.random() * 0.08, 0.035, 1100 + Math.random() * 900, gain);
    } else if (name === "splash") {
      this.noise(0.25, 0.07, 600, gain);
      this.tone(310, 0.18, 0.035, "sine", gain);
    }
  }

  startEngine() {
    if (!this.started || this.engineOscillator) return;
    this.engineOscillator = this.context.createOscillator();
    this.engineGain = this.context.createGain();
    this.engineOscillator.type = "sawtooth";
    this.engineOscillator.frequency.value = 72;
    this.engineGain.gain.value = 0.055;
    this.engineOscillator.connect(this.engineGain);
    this.engineGain.connect(this.sfx);
    this.engineOscillator.start();
  }

  stopEngine() {
    if (!this.engineOscillator) return;
    try { this.engineOscillator.stop(); } catch { /* already stopped */ }
    this.engineOscillator = null;
    this.engineGain = null;
  }

  play(name) {
    if (!this.started) return;
    switch (name) {
      case "gather": this.noise(0.12, 0.12, 700); this.tone(180, 0.1, 0.06, "triangle"); break;
      case "craft": this.tone(440, 0.12, 0.08, "sine"); this.tone(660, 0.18, 0.07, "sine", this.sfx, 0.09); break;
      case "build": this.noise(0.2, 0.13, 350); this.tone(130, 0.18, 0.08, "triangle"); break;
      case "water": this.tone(520, 0.18, 0.06, "sine"); this.tone(780, 0.22, 0.04, "sine", this.sfx, 0.08); break;
      case "eat": this.tone(220, 0.1, 0.05, "triangle"); break;
      case "hurt": this.tone(90, 0.25, 0.12, "sawtooth"); break;
      case "mission":
        [523, 659, 784].forEach((frequency, index) => this.tone(frequency, 0.35, 0.08, "sine", this.music, index * 0.13));
        break;
      case "click": this.tone(360, 0.045, 0.035, "sine"); break;
      case "jump": this.tone(170, 0.12, 0.04, "sine"); break;
      case "crash":
        this.noise(1.8, 0.28, 180);
        this.tone(48, 1.5, 0.2, "sawtooth");
        break;
      case "thunder": this.noise(1.4, 0.2, 110); break;
      default: break;
    }
  }

  update(time, weather, nearWater = false) {
    if (!this.started) return;
    this.nextBird -= 1 / 60;
    if (this.nextBird <= 0 && weather !== "Storm") {
      this.nextBird = 5 + Math.random() * 10;
      const base = 1100 + Math.random() * 900;
      this.tone(base, 0.08, 0.018, "sine", this.ambient);
      this.tone(base * 1.25, 0.1, 0.014, "sine", this.ambient, 0.12);
    }
    if (nearWater && Math.random() < 0.008) this.noise(0.35, 0.018, 480);
    if (weather === "Storm" && Math.random() < 0.0008) this.play("thunder");
  }
}
