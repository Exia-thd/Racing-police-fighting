import type { Car } from './drive';
import type { Event } from './fight';
import type { Game } from './game';

/** Mọi âm thanh đều tổng hợp bằng Web Audio, không dùng tệp thu sẵn. */
export class Sound {
  vol = .7; mute = false; ctx: AudioContext | null = null; tap: AnalyserNode | null = null;
  private out!: GainNode; private noise!: AudioBuffer; private eng!: { a: OscillatorNode; b: OscillatorNode; c: OscillatorNode; f: BiquadFilterNode; g: GainNode; n: GainNode }; private skid!: GainNode; private wind!: GainNode; private rain!: GainNode; private jet!: GainNode; private sir: { o: OscillatorNode; g: GainNode; p: StereoPannerNode; f: BiquadFilterNode }[] = []; private rpm = 0; private hit = 0; private t = 0; private boost = false;
  /** Trình duyệt chỉ cho phát sau khi người chơi bấm phím hoặc chuột. */
  wake() { if (!this.ctx) try { this.build(); } catch { this.ctx = null; } if (this.ctx?.state === 'suspended') this.ctx.resume().catch(() => {}); }
  private build() {
    const x = this.ctx = new AudioContext({ latencyHint: 'interactive' }), limit = x.createDynamicsCompressor(); this.out = x.createGain(); this.out.gain.value = 0; this.tap = x.createAnalyser(); this.out.connect(limit).connect(this.tap).connect(x.destination);
    this.noise = x.createBuffer(1, x.sampleRate * 2, x.sampleRate); const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const osc = (type: OscillatorType, to: AudioNode, gain: number) => { const o = x.createOscillator(), g = x.createGain(); o.type = type; g.gain.value = gain; o.connect(g).connect(to); o.start(); return o; }, hiss = (type: BiquadFilterType, freq: number, q: number) => { const s = x.createBufferSource(), f = x.createBiquadFilter(), g = x.createGain(); s.buffer = this.noise; s.loop = true; f.type = type; f.frequency.value = freq; f.Q.value = q; g.gain.value = 0; s.connect(f).connect(g).connect(this.out); s.start(0, Math.random()); return g; };
    const f = x.createBiquadFilter(), g = x.createGain(), drive = x.createWaveShaper(), n = x.createGain(), ns = x.createBufferSource(); f.type = 'lowpass'; f.Q.value = 1.2; g.gain.value = 0; drive.curve = new Float32Array(257).map((_, i) => Math.tanh((i / 128 - 1) * 2.2)); drive.connect(f).connect(g).connect(this.out); ns.buffer = this.noise; ns.loop = true; n.gain.value = 0; ns.connect(n).connect(drive); ns.start();
    this.eng = { a: osc('sawtooth', drive, .42), b: osc('square', drive, .22), c: osc('triangle', drive, .5), f, g, n }; this.skid = hiss('bandpass', 1150, 5); this.wind = hiss('bandpass', 520, .5); this.rain = hiss('highpass', 2600, .4); this.jet = hiss('bandpass', 1900, .8);
    for (let i = 0; i < 2; i++) { const p = x.createStereoPanner(), sg = x.createGain(), sf = x.createBiquadFilter(); sf.type = 'lowpass'; sf.frequency.value = 2400; sg.gain.value = 0; sf.connect(sg).connect(p).connect(this.out); this.sir.push({ o: osc('square', sf, .5), g: sg, p, f: sf }); }
  }
  private to(p: AudioParam, v: number, k = .05) { p.setTargetAtTime(v, this.ctx!.currentTime, k); }
  /** Một tiếng ngắn: tạp âm lọc, thêm tiếng trầm nếu có. */
  private burst(gain: number, freq: number, len: number, low = 0, type: BiquadFilterType = 'bandpass') {
    const x = this.ctx!, t = x.currentTime, s = x.createBufferSource(), f = x.createBiquadFilter(), g = x.createGain(); s.buffer = this.noise; f.type = type; f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(Math.max(60, freq * .4), t + len); f.Q.value = .8; g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(.0008, t + len); s.connect(f).connect(g).connect(this.out); s.start(t, Math.random()); s.stop(t + len);
    if (low) { const o = x.createOscillator(), h = x.createGain(); o.frequency.setValueAtTime(low, t); o.frequency.exponentialRampToValueAtTime(low * .4, t + len * .8); h.gain.setValueAtTime(gain * 1.1, t); h.gain.exponentialRampToValueAtTime(.0008, t + len); o.connect(h).connect(this.out); o.start(t); o.stop(t + len); }
  }
  /** Gọi sau mỗi bước mô phỏng để không sót cú đánh nào. */
  blows(l: Event[]) {
    if (!this.ctx || this.ctx.state !== 'running') return; for (const e of l) switch (e.k) {
      case 'swing': this.burst(.16, 900, .12); break; case 'hit': this.burst(.55, 700, .13, 130); break; case 'heavy': this.burst(.8, 480, .2, 95); break; case 'throw': this.burst(.7, 300, .28, 75); break; case 'finish': this.burst(1, 380, .4, 60); this.burst(.5, 2600, .25); break;
      case 'block': this.burst(.4, 1500, .09, 210); break; case 'parry': this.burst(.6, 3200, .16, 420); break; case 'break': this.burst(.8, 2200, .3, 160); break; case 'zap': for (let i = 0; i < 6; i++) setTimeout(() => this.ctx && this.burst(.35, 4200, .05), i * 55); break; case 'ko': this.burst(.5, 200, .3, 60); break; }
  }
  /** Cập nhật mỗi khung hình. live = false thì tắt dần (menu, tạm dừng). */
  frame(g: Game, dt: number, live: boolean, yaw: number, rain: boolean) {
    const x = this.ctx; if (!x || x.state !== 'running') return; this.to(this.out.gain, live && !this.mute ? this.vol * this.vol * .9 : 0, .06); if (!live) return; this.t += dt;
    const me = g.me, foot = !!g.foot, v = Math.abs(me.fwd), gear = v < 2 ? 0 : Math.min(5, Math.floor(v / 12.2)), want = v < 2 ? .12 : .3 + (v - gear * 12.2) / 12.2 * .55 + gear * .03, E = this.eng, gas = !foot && (me.boosting || want > this.rpm || v > 3); this.rpm += (Math.min(1.1, want + (me.boosting ? .12 : 0)) - this.rpm) * Math.min(1, dt * (want < this.rpm ? 9 : 5));
    const hz = 34 + this.rpm * 118; this.to(E.a.frequency, hz, .02); this.to(E.b.frequency, hz * .5, .02); this.to(E.c.frequency, hz * 2.01, .02); this.to(E.f.frequency, 240 + this.rpm * (gas ? 2100 : 1100), .04); this.to(E.g.gain, foot ? .035 : .09 + this.rpm * .13); this.to(E.n.gain, .05 + this.rpm * .1);
    this.to(this.skid.gain, me.slip > 2.2 && v > 4 ? Math.min(.42, (me.slip - 2) * .07) : 0, .04); this.to(this.wind.gain, Math.min(.2, (v / 74) ** 2 * .24), .1); this.to(this.rain.gain, rain ? .05 : 0, .3); this.to(this.jet.gain, me.boosting ? .2 : 0, .06); if (me.boosting && !this.boost) this.burst(.4, 1600, .35); this.boost = me.boosting;
    if (me.hit > this.hit + .1 && me.hit > .14) { this.burst(Math.min(1, me.hit * 1.3), 900, .18 + me.hit * .35, 85); if (me.hit > .45) this.burst(me.hit * .5, 4200, .5, 0, 'highpass'); } this.hit = me.hit;
    // Hai xe cảnh sát đang đuổi gần nhất hú còi; tới gần thì đổi giọng nhanh hơn.
    const at = g.foot?.me ?? me, near: [number, Car][] = g.chase.on && g.chase.alert ? g.chase.cops.filter(c => !c.dead && c.hunt).map(c => [Math.hypot(c.x - at.x, c.z - at.z), c] as [number, Car]).sort((a, b) => a[0] - b[0]).slice(0, 2) : [];
    this.sir.forEach((s, i) => { const n = near[i]; if (!n || n[0] > 190) { this.to(s.g.gain, 0, .2); return; } const [d, c] = n, a = Math.atan2(c.x - at.x, c.z - at.z) - yaw, w = d < 26 ? (Math.sin(this.t * 19 + i) > 0 ? 1 : .35) : .5 + .5 * Math.sin(this.t * (1.7 + i * .23) + i * 2); this.to(s.o.frequency, 620 + w * 640, .03); this.to(s.g.gain, .075 / (1 + (d / 26) ** 1.6) * (foot ? .45 : 1), .08); this.to(s.p.pan, Math.max(-1, Math.min(1, -Math.sin(a) * Math.min(1, d / 14))), .08); this.to(s.f.frequency, 3000 / (1 + d / 70), .1); });
  }
  /** Độ lớn đang phát, dùng cho bài test. */
  get level() { if (!this.tap) return 0; const b = new Float32Array(this.tap.fftSize); this.tap.getFloatTimeDomainData(b); return Math.sqrt(b.reduce((s, v) => s + v * v, 0) / b.length); }
}
