let _AU = 0;
let _WA = 0;
let _SU = 0;

function AUD(gest?: boolean): void {
  try {
    const nav = navigator as Navigator & { audioSession?: { type: string } };
    if (nav.audioSession && nav.audioSession.type !== "playback") nav.audioSession.type = "playback";
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!AC && Ctx) AC = new Ctx();
    if (AC) {
      if (AC.state !== "running") void AC.resume();
      if (!_AU) {
        const b = AC.createBuffer(1, 1, 22050);
        const s = AC.createBufferSource();
        s.buffer = b;
        s.connect(AC.destination);
        s.start(0);
        if (AC.state === "running") _AU = 1;
      }
    }
    if (gest && typeof Audio !== "undefined") {
      if (typeof voiceUnlockEl === "function") {
        _WA = 1;
        voiceUnlockEl();
      } else if (!_WA) {
        _WA = 1;
        const a = new Audio("data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA");
        a.setAttribute("playsinline", "");
        void a.play()?.catch?.(() => {});
      }
    }
    if (gest && typeof voiceWarmup === "function") voiceWarmup();
    if (gest && snd && !_SU && window.speechSynthesis) {
      _SU = 1;
      const ss = speechSynthesis as SpeechSynthesis & { resume?: () => void };
      if (ss.paused) ss.resume?.();
      const u = new SpeechSynthesisUtterance(" ");
      u.lang = LOC;
      u.volume = 0;
      speechSynthesis.speak(u);
    }
  } catch (e) {}
}

let NB: AudioBuffer | undefined;
let MB: { in: BiquadFilterNode; dry: GainNode } | null = null;
let MG: GainNode | null = null;
let SG: GainNode | null = null;

function nb(): AudioBuffer {
  if (!NB) {
    NB = AC!.createBuffer(1, AC!.sampleRate, AC!.sampleRate);
    const d = NB.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  return NB;
}

function bus(): { in: BiquadFilterNode; dry: GainNode } | null {
  AUD();
  if (!AC) return null;
  if (MB) return MB;
  const cp = AC.createDynamicsCompressor();
  cp.threshold.value = -22;
  cp.knee.value = 24;
  cp.ratio.value = 5;
  cp.attack.value = 0.006;
  cp.release.value = 0.25;
  const mg = AC.createGain();
  mg.gain.value = 0.6;
  mg.connect(cp);
  cp.connect(AC.destination);
  const lp = AC.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.value = 5000;
  lp.Q.value = 0.4;
  lp.connect(mg);
  const dl = AC.createDelay(1);
  const fb = AC.createGain();
  const ef = AC.createBiquadFilter();
  const wt = AC.createGain();
  dl.delayTime.value = 0.19;
  fb.gain.value = 0.26;
  ef.type = "lowpass";
  ef.frequency.value = 2200;
  wt.gain.value = 0.2;
  lp.connect(dl);
  dl.connect(ef);
  ef.connect(fb);
  fb.connect(dl);
  ef.connect(wt);
  wt.connect(mg);
  MB = { in: lp, dry: mg };
  return MB;
}

function env(q: GainNode, t: number, d: number, v: number, a: number, e = 0.0001): void {
  q.gain.setValueAtTime(0.0001, t);
  q.gain.linearRampToValueAtTime(v, t + a);
  q.gain.exponentialRampToValueAtTime(e, t + d);
  q.gain.setValueAtTime(0, t + d + 0.01);
}

function ton(fr: number, d: number, t?: OscillatorType, s?: number, v?: number): void {
  try {
    const B = bus();
    if (!B || !AC) return;
    const o = AC.createOscillator();
    const n = AC.createGain();
    const T = AC.currentTime + (s || 0);
    o.type = t || "sine";
    o.frequency.value = fr;
    o.connect(n);
    n.connect(B.dry);
    env(n, T, d, v || 0.15, 0.012);
    o.start(T);
    o.stop(T + d + 0.03);
  } catch (e) {}
}

const tone = (fr: number, d: number, t?: OscillatorType, s?: number, v?: number): void => {
  if (snd) ton(fr, d, t, s, v);
};

function note(
  fr: number,
  t: number,
  d: number,
  ty: OscillatorType,
  v: number,
  out: AudioNode,
  det?: number,
): void {
  const o = AC!.createOscillator();
  const q = AC!.createGain();
  o.type = ty;
  o.frequency.value = fr;
  if (det) o.detune.value = det;
  o.connect(q);
  q.connect(out);
  env(q, t, d, v, Math.min(0.03, d / 4));
  o.start(t);
  o.stop(t + d + 0.03);
}

function kick(t: number, v: number, out: AudioNode): void {
  const o = AC!.createOscillator();
  const q = AC!.createGain();
  o.frequency.setValueAtTime(130, t);
  o.frequency.exponentialRampToValueAtTime(48, t + 0.12);
  env(q, t, 0.24, v, 0.005, 0.001);
  o.connect(q);
  q.connect(out);
  o.start(t);
  o.stop(t + 0.28);
}

function nz(
  t: number,
  d: number,
  v: number,
  out: AudioNode,
  type: BiquadFilterType,
  fq: number,
  Q: number,
): void {
  const sr = AC!.createBufferSource();
  const fl = AC!.createBiquadFilter();
  const q = AC!.createGain();
  sr.buffer = nb();
  sr.loop = true;
  fl.type = type;
  fl.frequency.value = fq;
  fl.Q.value = Q;
  sr.connect(fl);
  fl.connect(q);
  q.connect(out);
  env(q, t, d, v, 0.004, 0.0005);
  sr.start(t, Math.random() * 0.5);
  sr.stop(t + d + 0.03);
}

const hat = (t: number, v: number, out: AudioNode, open?: boolean): void =>
  nz(t, open ? 0.3 : 0.05, v, out, "highpass", 6500, 0.5);
const snare = (t: number, v: number, out: AudioNode): void =>
  nz(t, 0.14, v, out, "bandpass", 1900, 0.7);
const crash = (t: number, v: number, out: AudioNode): void =>
  nz(t, 1.4, v, out, "highpass", 3800, 0.5);

function clap(): void {
  if (!snd) return;
  try {
    const B = bus();
    if (!B || !AC) return;
    const b = AC.createBuffer(1, AC.sampleRate * 2, AC.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) {
      d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 2) * (Math.random() < 0.3 ? 1 : 0.15);
    }
    const sr = AC.createBufferSource();
    const q = AC.createGain();
    q.gain.value = 0.22;
    sr.buffer = b;
    sr.connect(q);
    q.connect(B.dry);
    sr.start(AC.currentTime + 0.8);
  } catch (e) {}
}

const mf = (n: number): number => 440 * Math.pow(2, (n - 69) / 12);

function brass(n: number, t: number, d: number, v: number, out: AudioNode): void {
  const fr = mf(n);
  note(fr, t, d, "sawtooth", v * 0.5, out);
  note(fr, t, d, "triangle", v, out);
  note(fr / 2, t, d, "sine", v * 0.5, out);
}

function fan(): void {
  if (!snd) return;
  try {
    const B = bus();
    if (!B || !AC) return;
    const o = B.in;
    const t = AC.currentTime + 0.05;
    const H: [number, number[], number, number][] = [
      [0, [72, 76, 79, 84], 0.28, 36],
      [0.3, [72, 76, 79, 84], 0.28, 36],
      [0.6, [74, 78, 81, 86], 0.28, 38],
      [0.9, [76, 79, 83, 88], 0.28, 40],
      [1.2, [79, 83, 86, 91], 0.28, 43],
      [1.6, [72, 76, 79, 84, 88], 1.6, 36],
    ];
    H.forEach(([k, ch, d, bs]) => {
      ch.forEach(n => brass(n, t + k, d, 0.035, o));
      note(mf(bs), t + k, d + 0.1, "sine", 0.16, o);
      kick(t + k, 0.2, o);
    });
    for (let k = 0; k < 1.6; k += 0.15) hat(t + k, 0.03, o);
    crash(t + 1.6, 0.05, o);
    clap();
  } catch (e) {}
}

function sigla(): number {
  if (!snd) return 0;
  try {
    const B = bus();
    if (!B || !AC) return 0;
    const go = (): void => {
      if (!AC || !B || !snd || $("intro")?.classList.contains("out")) return;
      if (!SG) {
        SG = AC.createGain();
        SG.connect(B.in);
      }
      SG.gain.cancelScheduledValues?.(AC.currentTime);
      SG.gain.setValueAtTime(1, AC.currentTime);
      const o = SG;
      const bt = 60 / 132;
      const t = AC.currentTime + 0.12;
      const at = (b: number): number => t + b * bt;
      for (let b = 0; b < 4; b += 0.5) {
        const n = [53, 57, 60, 65, 69, 72, 77, 81][Math.round(b * 2)];
        brass(n, at(b), bt * 0.45, 0.03, o);
        if (b % 1 === 0) note(mf(41), at(b), bt * 0.9, "sine", 0.13, o);
      }
      for (let k = 0; k < 12; k++) snare(at(2 + k * 0.1667), 0.03 + k * 0.007, o);
      const mel: [number, number, number][] = [
        [4, 0.5, 72], [4.5, 0.5, 77], [5, 0.5, 81], [5.5, 0.5, 84], [6, 1, 81], [7, 1, 77],
        [8, 0.5, 79], [8.5, 0.5, 79], [9, 0.5, 81], [9.5, 0.5, 82], [10, 1, 84], [11, 1, 81],
        [12, 0.5, 82], [12.5, 0.5, 81], [13, 0.5, 79], [13.5, 0.5, 77],
      ];
      mel.forEach(([b, d, n]) => brass(n, at(b), d * bt * 0.92, 0.045, o));
      const chords: [number, number[]][] = [
        [4, [65, 69, 72]],
        [6, [65, 69, 72]],
        [8, [70, 74, 77]],
        [10, [72, 76, 79]],
        [12, [67, 70, 74]],
        [14, [67, 72, 76]],
      ];
      chords.forEach(([b, ch]) => ch.forEach(n => brass(n, at(b), bt * 1.8, 0.02, o)));
      for (let b = 4; b < 16; b += 1) {
        kick(at(b), 0.2, o);
        if (b % 2 === 1) snare(at(b), 0.07, o);
        note(mf(b < 8 ? 41 : b < 12 ? 46 : 48), at(b), bt * 0.8, "sine", 0.14, o);
      }
      for (let b = 4; b < 16; b += 0.5) hat(at(b), 0.025, o, b % 1 === 0.5);
      [41, 53, 60, 65, 69, 72, 77].forEach(n => brass(n, at(16), bt * 2.2, 0.04, o));
      kick(at(16), 0.26, o);
      crash(at(16), 0.07, o);
      snare(at(15.5), 0.08, o);
      snare(at(15.75), 0.09, o);
      clap();
    };
    if (AC.state === "running") go();
    else void AC.resume().then(go).catch(() => {});
    return 8.4;
  } catch (e) {
    return 0;
  }
}

const fx = {
  ok: (): void => [523, 659, 784].forEach((fr, i) => tone(fr, 0.25, "triangle", i * 0.1)),
  no: (): void => {
    tone(220, 0.3, "triangle", 0, 0.12);
    tone(165, 0.4, "triangle", 0.15, 0.12);
  },
  bk: (): void => [400, 300, 200, 120].forEach((fr, i) => tone(fr, 0.3, "triangle", i * 0.15, 0.12)),
  tap: (): void => tone(560, 0.022, "triangle", 0, 0.035),
  flip: (): void => tone(740, 0.038, "sine", 0, 0.035),
  tick: (p?: number): void => tone(980 - (p || 0) * 200, 0.026, "triangle", 0, 0.055),
};

interface MusicPattern {
  bpm: number;
  ch: [number, number[]][];
  step: (s: number, t: number, o: AudioNode, du: number) => void;
}

const PAT: Record<MusicMode, MusicPattern> = {
  calm: {
    bpm: 96,
    ch: [[261.6, [0, 4, 7]], [220, [0, 3, 7]], [174.6, [0, 4, 7]], [196, [0, 4, 7]]],
    step(s, t, o, du) {
      const [r, iv] = this.ch[(s >> 4) & 3];
      const p = s & 15;
      const fr = (i: number): number => r * Math.pow(2, i / 12);
      if (p === 0) iv.forEach(i => note(fr(i), t, du * 16, "triangle", 0.03, o));
      if ([0, 6, 8, 14].includes(p)) note(r / 2, t, du * 3, "sine", 0.12, o);
      if (p === 0 || p === 8) kick(t, 0.16, o);
      if (p % 2 === 0) {
        hat(t, 0.02, o, p === 14);
        note(fr(iv[[0, 1, 2, 1, 2, 1, 0, 1][p >> 1]]) * 2, t, du * 2.4, "triangle", 0.04, o);
      }
    },
  },
  susp: {
    bpm: 112,
    ch: [[110, [0, 3, 7]], [87.3, [0, 4, 7]], [73.4, [0, 3, 7]], [82.4, [0, 4, 7]]],
    step(s, t, o, du) {
      const [r, iv] = this.ch[(s >> 4) & 3];
      const p = s & 15;
      const fr = (i: number): number => r * Math.pow(2, i / 12);
      if (p === 0) {
        note(r, t, du * 16, "triangle", 0.03, o);
        note(r / 2, t, du * 16, "sine", 0.09, o);
        iv.forEach(i => note(fr(i) * 4, t, du * 16, "triangle", 0.014, o));
      }
      if ([0, 3, 8, 11].includes(p)) kick(t, p % 8 === 0 ? 0.22 : 0.14, o);
      if (p % 4 === 2) note(fr(iv[(p >> 2) % 3]) * 4, t, du * 2, "triangle", 0.012, o);
      if (p % 2 === 1) hat(t, 0.012 + ((s % 64) / 64) * 0.02, o);
    },
  },
};

const MVOL = 0.45;
let DKT = 0;

function duck(on: boolean): void {
  clearTimeout(DKT);
  if (!AC) return;
  try {
    if (MG) MG.gain.setTargetAtTime(on ? MVOL * 0.24 : MVOL, AC.currentTime, on ? 0.07 : 0.25);
    if (SG) SG.gain.setTargetAtTime(on ? 0.16 : 1, AC.currentTime, on ? 0.06 : 0.28);
  } catch (e) {}
  if (on) DKT = setTimeout(() => duck(false), 22000);
}

function music(mode: MusicMode | null): void {
  if (mode === mm) return;
  mm = mode || undefined;
  clearInterval(MS);
  if (MG && AC) {
    const old = MG;
    try {
      old.gain.setTargetAtTime(0, AC.currentTime, 0.12);
      setTimeout(() => {
        try { old.disconnect(); } catch (e) {}
      }, 1500);
    } catch (e) {}
    MG = null;
  }
  if (!mus || !mode) return;
  const B = bus();
  if (!B || !AC) return;
  const my = AC.createGain();
  my.gain.value = MVOL;
  my.connect(B.in);
  MG = my;
  const P = PAT[mode];
  const du = 60 / P.bpm / 4;
  let s = 0;
  let nx = AC.currentTime + 0.1;
  MS = setInterval(() => {
    if (!AC || AC.state !== "running") return;
    if (nx < AC.currentTime - 0.1) nx = AC.currentTime + 0.05;
    while (nx < AC.currentTime + 0.6) {
      P.step(s++, nx, my, du);
      nx += du;
    }
  }, 200);
}

let _V_CACHE: SpeechSynthesisVoice[] = [];
function refreshVoices(): void {
  try {
    const l = typeof speechSynthesis !== "undefined" ? speechSynthesis.getVoices?.() : 0;
    if (l && l.length) _V_CACHE = l;
  } catch (e) {}
}
try {
  if (typeof speechSynthesis !== "undefined") {
    refreshVoices();
    if ("onvoiceschanged" in speechSynthesis) speechSynthesis.onvoiceschanged = refreshVoices;
  }
} catch (e) {}

const ORD_IT: Record<string, string> = { "1ª": "prima", "2ª": "seconda", "3ª": "terza", "1°": "primo", "2°": "secondo", "3°": "terzo" };

function pickV(F: boolean): SpeechSynthesisVoice | null {
  refreshVoices();
  const all = _V_CACHE.length ? _V_CACHE : speechSynthesis.getVoices();
  const vs = all.filter(x => x.lang.replace("_", "-").toLowerCase().startsWith(LANG));
  if (!vs.length) return null;
  const re = F
    ? /elsa|isabella|fabiola|palma|pierina|imelda|alice|federica|paola|emma|bianca|chiara|giulia|carla|silvia|female|donna|fiona|samantha|zira|susan|karen|moira|victoria|google italiano/i
    : /diego|giuseppe|benigno|cataldo|gianni|luca|matteo|rinaldo|giorgio|vittorio|adriano|emanuele|cosimo|male|uomo|daniel|david|alex|fred|mark|george|james/i;
  const bad = /eloquence|espeak|festival|mbrola|novelty|\b(eddy|flo|reed)\b|grand(ma|pa)|rocko|sandy|shelley|albert|bad news|bahh|bells|boing|bubbles|cellos|deranged|good news|hysterical|jester|junior|kathy|organ|superstar|trinoids|whisper|wobble|zarvox/i;
  const q = (x: SpeechSynthesisVoice): number => {
    const nm = x.name || "";
    let s = (bad.test(nm) ? -20 : 0) + (/compact/i.test(nm) ? -3 : 0);
    s += /neural|natural|wavenet|studio|multilingual/i.test(nm) ? 12 : /premium|enhanced|siri|network/i.test(nm) ? 8 : 0;
    s += /google|samsung/i.test(nm) ? 5 : /microsoft|apple/i.test(nm) ? 1 : 0;
    if (x.localService === false) s += 3;
    if (re.test(nm)) s += 3;
    return s;
  };
  return vs.slice().sort((x, y) => q(y) - q(x))[0];
}

const IT_U = [
  "", "uno", "due", "tre", "quattro", "cinque", "sei", "sette", "otto", "nove",
  "dieci", "undici", "dodici", "tredici", "quattordici", "quindici", "sedici", "diciassette", "diciotto", "diciannove",
];
const IT_T = ["", "", "venti", "trenta", "quaranta", "cinquanta", "sessanta", "settanta", "ottanta", "novanta"];

function itNum(n: number, accent = true): string {
  if (!Number.isFinite(n) || n < 0) return String(n);
  if (n === 0) return "zero";
  if (n < 20) return IT_U[n];
  if (n < 100) {
    const t = Math.floor(n / 10);
    const u = n % 10;
    let s = IT_T[t];
    if (u === 1 || u === 8) s = s.slice(0, -1);
    return s + (u === 3 && accent ? "tré" : IT_U[u]);
  }
  if (n < 1000) {
    const h = Math.floor(n / 100);
    const r = n % 100;
    return (h === 1 ? "cento" : IT_U[h] + "cento") + (r ? itNum(r, accent) : "");
  }
  if (n < 1000000) {
    const k = Math.floor(n / 1000);
    const r = n % 1000;
    return (k === 1 ? "mille" : itNum(k, false) + "mila") + (r ? itNum(r, accent) : "");
  }
  if (n < 1000000000) {
    const m = Math.floor(n / 1000000);
    const r = n % 1000000;
    return (m === 1 ? "un milione" : itNum(m, true) + " milioni") + (r ? " " + itNum(r, accent) : "");
  }
  return String(n);
}

function speechTxt(m: string): string {
  let t = TR(m)
    .replace(/\s*[🤖🎉🏆🎁🎡⏱✨👉🔥🔔👏💰🪙🎯⚡🔊🎙✅❌]\uFE0F?/g, "")
    .replace(/\s*·\s*|\s+[—–]\s+/g, ", ")
    .replace(/×/g, LANG === "it" ? "volte" : "times")
    .replace(/−/g, LANG === "it" ? "meno " : "minus ")
    .replace(/\+/g, LANG === "it" ? "più " : "plus ");
  if (LANG === "it") {
    t = t
      .replace(/\b(PASSA|BANCAROTTA|EXPRESS|JOLLY)\b/g, x => x[0] + x.slice(1).toLowerCase())
      .replace(/\b([1-3][ª°])(?=\s|$|[.,!?:;])/g, (_, o: string) => ORD_IT[o] || o)
      .replace(/Ci sono 1 ([A-Z])\b/g, "C'è una $1")
      .replace(/\b1 ([A-Z])\b(?=[.,!…\s]|$)/g, "una $1")
      .replace(/(C'è una |Ci sono \d+ |Nessuna |lettera |scopre )([A-Z])\b/g, (_, p: string, l: string) => p + (LET_IT[l] || l))
      .replace(/\b([A-Z])(?=(?:,\s*[A-Z]\b|\s+ed\s+[A-Z]\b))/g, (_, l: string) => String(LET_IT[l] || l))
      .replace(/\b(?:ed|e)\s+([A-Z])\b(?=[.,:;\s]|$)/g, (s: string, l: string) => s.slice(0, -1) + (LET_IT[l] || l))
      .replace(/(^|[^\d.,])(\d{1,3}(?:\.\d{3})+|\d+)(?![\d°]|[.,]\d)/g, (full: string, pre: string, numStr: string) => {
        const val = Number(numStr.replace(/\./g, ""));
        return Number.isSafeInteger(val) && val <= 999999999 ? pre + itNum(val) : full;
      });
  }
  return t.replace(/ {2,}/g, " ").trim();
}

let TKT = 0;
let SAY_END = 0;
let SAY_T = 0;
let SAY_KEEP = 0;

function sayClear(): void {
  clearTimeout(SAY_T);
  SAY_T = 0;
  clearInterval(SAY_KEEP);
  SAY_KEEP = 0;
  SAY_END = 0;
  try {
    voiceStop();
  } catch (e) {}
}

const sayRem = (): number => Math.max(0, SAY_END - Date.now());

function talkFx(on: boolean, ms?: number): void {
  const h = $("host");
  if (!h) return;
  clearTimeout(TKT);
  h.classList.toggle("talk", !!on);
  if (on) TKT = setTimeout(() => h.classList.remove("talk"), ms || 2400);
}

function say(m: string, w?: string, onDone?: () => void): void {
  sayClear();
  const vId = LANG === "it" && typeof voiceMatch === "function" ? voiceMatch(m) : null;
  const customTxt = vId && typeof voiceTxtForSpeech === "function" ? voiceTxtForSpeech(vId, m) : "";
  const txt = speechTxt(customTxt || m);
  const F = w === "S";
  const sad = w === "sad";
  const joy = w === "joy";
  const baseRate = F ? 1.06 : sad ? 0.94 : joy ? 1.04 : 1.02;
  const len = txt.length;
  const boost = len > 130 ? 0.13 : len > 85 ? 0.09 : len > 55 ? 0.04 : 0;
  const rate = +(baseRate + boost).toFixed(2);
  const est = Math.max(1600, Math.round((len * 94) / rate) + 950);
  talkFx(true, Math.min(22000, est));
  SAY_END = Date.now() + est;
  let fired = false;
  const done = (): void => {
    if (fired) return;
    fired = true;
    clearTimeout(SAY_T);
    SAY_T = 0;
    clearInterval(SAY_KEEP);
    SAY_KEEP = 0;
    if (onDone) onDone();
  };
  const vClip = vId && typeof voiceGet === "function" ? voiceGet(vId) : undefined;
  const speakTts = (): void => {
    if (onDone && !fired) {
      clearTimeout(SAY_T);
      SAY_T = setTimeout(done, est);
    }
    if (!snd || !window.speechSynthesis) {
      duck(false);
      return;
    }
    const id = ++sv;
    try {
      speechSynthesis.cancel();
      setTimeout(() => {
        if (id !== sv) return;
        const u = new SpeechSynthesisUtterance(txt);
        u.lang = LOC;
        u.voice = pickV(F);
        u.pitch = F ? 1.04 : sad ? 0.84 : joy ? 1.04 : 1.0;
        u.rate = rate;
        u.onstart = () => {
          if (id !== sv) return;
          duck(true);
          talkFx(true, Math.min(24000, est + 1500));
          if (onDone && !fired) {
            clearTimeout(SAY_T);
            SAY_T = setTimeout(done, Math.max(est + 2500, Math.round(est * 1.4)));
          }
        };
        u.onend = u.onerror = () => {
          if (id !== sv) return;
          clearInterval(SAY_KEEP);
          SAY_KEEP = 0;
          duck(false);
          talkFx(false);
          SAY_END = 0;
          if (onDone && !fired) {
            clearTimeout(SAY_T);
            SAY_T = setTimeout(done, 450);
          }
        };
        const ss = speechSynthesis as SpeechSynthesis & { resume?: () => void };
        if (ss.paused) ss.resume?.();
        speechSynthesis.speak(u);
        if (len > 110 && typeof ss.resume === "function") {
          clearInterval(SAY_KEEP);
          SAY_KEEP = setInterval(() => {
            if (id !== sv) {
              clearInterval(SAY_KEEP);
              SAY_KEEP = 0;
              return;
            }
            try {
              ss.resume?.();
            } catch (e) {}
          }, 5000);
        }
      }, 80);
    } catch (e) {
      duck(false);
    }
  };
  if (vClip && vClip.data && typeof voicePlayClip === "function") {
    const vEst = Math.max(1500, Math.round((vClip.dur || 3.5) * 1000) + 500);
    talkFx(true, Math.min(25000, vEst));
    SAY_END = Date.now() + vEst;
    if (!snd) {
      duck(false);
      if (onDone) SAY_T = setTimeout(done, vEst);
      return;
    }
    const id = ++sv;
    try {
      if (window.speechSynthesis) speechSynthesis.cancel();
    } catch (e) {}
    const ok = voicePlayClip(
      vClip,
      () => {
        if (id === sv) done();
      },
      () => {
        if (id === sv) speakTts();
      },
    );
    if (ok) return;
  }
  speakTts();
}

function togFs(): void {
  try {
    if (!document.fullscreenElement) {
      const el = document.documentElement;
      if (el.requestFullscreen) void el.requestFullscreen();
      else if (el.webkitRequestFullscreen) void el.webkitRequestFullscreen();
    } else {
      if (document.exitFullscreen) void document.exitFullscreen();
      else if (document.webkitExitFullscreen) void document.webkitExitFullscreen();
    }
  } catch (e) {}
}

document.addEventListener("fullscreenchange", () => {
  const b = $("bFs");
  if (b) b.textContent = document.fullscreenElement ? "🗗" : "⛶";
});

function tog(k: string): void {
  AUD(true);
  if (k === "s") {
    snd = !snd;
    if (!snd) {
      if (window.speechSynthesis) speechSynthesis.cancel();
      duck(false);
    }
    $("bSnd").textContent = snd ? "🔊 Voci" : "🔇 Voci";
    if (snd) say("Benvenuti a Gira la ruota!");
  } else {
    mus = !mus;
    mm = undefined;
    $("bMus").textContent = mus ? "🎵 Musica" : "🔇 Musica";
    music(mus ? "calm" : null);
  }
}
