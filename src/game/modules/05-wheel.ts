function jwheel(on: boolean): void {
  const w: SegmentValue = on ? "JOLLY" : 100;
  if (SEG[JI] !== w) {
    SEG[JI] = w;
    draw();
  }
}

function ewheel(on: boolean): void {
  const w: SegmentValue = on ? "EXPRESS" : 600;
  let ch = 0;
  EI.forEach(i => {
    if (SEG[i] !== w) {
      SEG[i] = w;
      ch = 1;
    }
  });
  if (ch) draw();
}

function setRainbow(v: SegmentValue): void {
  if (SEG[RI] !== v) {
    SEG[RI] = v;
    draw();
  }
}

const WC: Record<string, string[]> = {
  "100": ["#74f5eb", "#18c4be", "#0b8890", "#044f59"], // Turchese brillante
  "200": ["#86f7ad", "#22cc6f", "#0d9148", "#055729"], // Verde Smeraldo
  "300": ["#82b7ff", "#2b73f5", "#1545b5", "#0b2266"], // Blu Zaffiro
  "400": ["#9ba4ff", "#4e56e8", "#2a2fb0", "#131669"], // Indaco Reale
  "500": ["#ff88d6", "#e8349f", "#b01470", "#6b0742"], // Magenta Lampone
  "600": ["#ffae63", "#e85914", "#ad3406", "#691b02"], // Corallo Arancio
  "700": ["#de8eff", "#a438d9", "#721aa1", "#420a61"], // Viola Ametista
  "800": ["#ff8592", "#e62843", "#ae0f28", "#680415"], // Rosso Rubino
  W: ["#cfd5ea", "#e6eaf8", "#f4f6fd", "#ffffff"],     // Bianco Perla (PASSA)
  K: ["#4b4e63", "#2b2d3c", "#161722", "#07070c"],     // Nero Ossidiana (BANCAROTTA)
  J: ["#ffe58a", "#ffd34d", "#ebb300", "#d9a000"],     // Oro Zecchino (JOLLY)
  E: ["#ffe58a", "#ffc247", "#e88c00", "#d9a000"],     // Oro Ambra (EXPRESS)
};

function wedgeColorKey(v: SegmentValue, index: number): string {
  if (v === "JOLLY") return "J";
  if (v === "EXPRESS") return "E";
  if (index === RI) return "R";
  if (v === "PASSA") return "W";
  if (v === "BANCAROTTA") return "K";
  const k = String(v);
  return WC[k] ? k : "300";
}

let _WC: HTMLCanvasElement | null = null;
let _WCKey = "";
let _WL = 0;
let _WLT = 0;

const _HAS_REAL_CANVAS = (() => {
  try {
    const el = document.createElement("canvas");
    return typeof el.width === "number" && typeof el.getContext === "function";
  } catch (e) {
    return false;
  }
})();

function ledBrightness(tSec?: number): number {
  const t = typeof tSec === "number" && isFinite(tSec) ? tSec : 0;
  const w = 0.72 * Math.sin(t * 2.6) + 0.28 * Math.sin(t * 6.3 + 0.7);
  return Math.max(0.5, Math.min(1, 0.75 + 0.25 * w));
}

function paintHub(c: CanvasRenderingContext2D, b?: number | null, alpha?: number | null): void {
  const Ri = 52;
  const al = alpha == null ? 1 : alpha;
  const br = Math.max(0.5, Math.min(1, b == null ? 1 : b));
  const u = (br - 0.5) * 2;
  const mix = (a: number[], z: number[], k: number): string =>
    "rgb(" + [0, 1, 2].map(i => Math.round(a[i] + (z[i] - a[i]) * k)).join(",") + ")";

  c.save();
  c.globalAlpha = al;
  const halo = c.createRadialGradient(0, 0, Ri * 0.72, 0, 0, Ri + 22);
  halo.addColorStop(0, "rgba(255,244,188," + (0.22 + 0.52 * u).toFixed(3) + ")");
  halo.addColorStop(0.55, "rgba(255,220,115," + (0.08 + 0.28 * u).toFixed(3) + ")");
  halo.addColorStop(1, "rgba(255,210,90,0)");
  c.beginPath();
  c.arc(0, 0, Ri + 22, 0, 7);
  c.fillStyle = halo;
  c.fill();

  const hg = c.createRadialGradient(0, 0, 2, 0, 0, Ri);
  hg.addColorStop(0, mix([184, 162, 104], [255, 255, 248], u));
  hg.addColorStop(0.52, mix([160, 132, 62], [255, 236, 158], u));
  hg.addColorStop(0.92, mix([126, 98, 34], [244, 198, 72], u));
  hg.addColorStop(1, mix([104, 78, 24], [218, 165, 42], u));
  c.beginPath();
  c.arc(0, 0, Ri, 0, 7);
  c.fillStyle = hg;
  c.fill();

  const rg = c.createLinearGradient(-Ri, -Ri, Ri, Ri);
  rg.addColorStop(0, mix([198, 170, 96], [255, 248, 205], u));
  rg.addColorStop(0.5, mix([146, 114, 42], [242, 196, 68], u));
  rg.addColorStop(1, mix([190, 158, 82], [255, 240, 175], u));
  c.strokeStyle = rg;
  c.lineWidth = 6;
  c.stroke();

  c.beginPath();
  c.arc(0, 0, Ri - 8, 0, 7);
  c.strokeStyle = "rgba(255,248,210," + (0.22 + 0.48 * u).toFixed(3) + ")";
  c.lineWidth = 1.5;
  c.stroke();

  for (let k = 0; k < 12; k++) {
    const ag = (k * Math.PI) / 6;
    const lx = Math.cos(ag) * 35;
    const ly = Math.sin(ag) * 35;
    const lg = c.createRadialGradient(lx, ly, 0.4, lx, ly, 6.5);
    lg.addColorStop(0, "rgba(255,255,245," + (0.42 + 0.58 * u).toFixed(3) + ")");
    lg.addColorStop(0.5, "rgba(255,232,148," + (0.18 + 0.52 * u).toFixed(3) + ")");
    lg.addColorStop(1, "rgba(255,215,100,0)");
    c.beginPath();
    c.arc(lx, ly, 6.5, 0, 7);
    c.fillStyle = lg;
    c.fill();
    c.beginPath();
    c.arc(lx, ly, 2.4, 0, 7);
    c.fillStyle = mix([210, 185, 112], [255, 255, 250], u);
    c.fill();
  }

  const dg = c.createRadialGradient(-14, -16, 2, 0, 0, Ri - 6);
  dg.addColorStop(0, "rgba(255,255,255," + (0.18 + 0.44 * u).toFixed(3) + ")");
  dg.addColorStop(0.65, "rgba(255,248,220," + (0.04 + 0.16 * u).toFixed(3) + ")");
  dg.addColorStop(1, "rgba(255,235,170,0)");
  c.beginPath();
  c.arc(0, 0, Ri - 4, 0, 7);
  c.fillStyle = dg;
  c.fill();
  if (c.canvas && c.canvas.dataset) c.canvas.dataset.led = br.toFixed(3);
  c.restore();
  c.globalAlpha = 1;
}

function paintWheelBody(
  c: CanvasRenderingContext2D,
  W: number,
  seg: SegmentValue[],
  o: WheelOptions | null,
): void {
  const n = seg.length;
  const a = (2 * Math.PI) / n;
  const Ro = 280;
  const Ri = 52;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.clearRect(0, 0, W, W);
  c.translate(W / 2, W / 2);
  c.scale(W / 600, W / 600);
  c.globalAlpha = 1;
  if (o && o.rot) c.rotate(o.rot);
  c.globalAlpha = o && o.rim != null ? o.rim : 1;
  c.beginPath();
  c.arc(0, 0, 297, 0, 7);
  c.fillStyle = "#8d93a8";
  c.fill();
  c.beginPath();
  c.arc(0, 0, 288, 0, 7);
  c.fillStyle = "#1a1a2e";
  c.fill();

  for (let k = 0; k < 96; k++) {
    c.save();
    c.rotate((k * Math.PI) / 48);
    c.fillStyle = k % 2 ? "#dfe2ee" : "#6e7490";
    c.fillRect(283, -3, 13, 6);
    c.restore();
  }

  seg.forEach((v, i) => {
    const w = o && o.w ? o.w(i) : null;
    if (w && w.al <= 0.01) return;
    c.save();
    const a0 = -Math.PI / 2 + i * a;
    const a1 = a0 + a;
    const mid = a0 + a / 2;
    const num = typeof v === "number";
    const ty = wedgeColorKey(v, i);
    if (w) {
      c.globalAlpha = w.al;
      c.rotate(w.ro);
      c.translate(Math.cos(mid) * w.d, Math.sin(mid) * w.d);
      c.scale(w.sc, w.sc);
    } else {
      c.globalAlpha = 1;
    }
    c.beginPath();
    c.arc(0, 0, Ro, a0, a1);
    c.arc(0, 0, Ri, a1, a0, true);
    c.closePath();
    const gr = c.createLinearGradient(
      Math.cos(mid) * Ri,
      Math.sin(mid) * Ri,
      Math.cos(mid) * Ro,
      Math.sin(mid) * Ro,
    );
    if (ty === "R") {
      const stops: [number, string][] = [
        [0, "#d6f2a0"],
        [0.2, "#7ae85c"],
        [0.4, "#34de48"],
        [0.6, "#f0dc3a"],
        [0.8, "#ff9a28"],
        [1, "#ff3a86"],
      ];
      stops.forEach(([q, k]) => gr.addColorStop(q, k));
    } else {
      const stops = WC[ty] || WC["300"];
      const pos = [0, 0.36, 0.74, 1];
      stops.forEach((col, idx) => gr.addColorStop(pos[idx] ?? idx / Math.max(1, stops.length - 1), col));
    }
    c.fillStyle = gr;
    c.fill();
    c.strokeStyle = "rgba(12,12,40,.7)";
    c.lineWidth = 2;
    c.stroke();
    if (ty === "R") {
      c.save();
      c.clip();
      for (let k = 0; k < 80; k++) {
        const h1 = (((Math.sin(k * 12.9898) * 43758.5453) % 1) + 1) % 1;
        const h2 = (((Math.sin(k * 78.233) * 12345.678) % 1) + 1) % 1;
        const r = Ri + h1 * (Ro - Ri);
        const t = a0 + h2 * a;
        c.fillStyle = k % 3 ? "rgba(255,255,255,.85)" : "rgba(40,40,90,.45)";
        c.fillRect(Math.cos(t) * r, Math.sin(t) * r, 2.4, 2.4);
      }
      c.restore();
    }
    const tv = num ? String(v) : TR(v);
    const put = (ch: string, r: number, fs: number, fill: string, st: string): void => {
      c.save();
      c.rotate(mid);
      c.translate(r, 0);
      c.rotate(Math.PI / 2);
      c.font = "bold " + fs + "px Arial Black,Arial,Helvetica,sans-serif";
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.lineJoin = "round";
      c.lineWidth = Math.max(3, fs * 0.17);
      c.strokeStyle = st;
      c.strokeText(ch, 0, 0);
      c.fillStyle = fill;
      c.fillText(ch, 0, 0);
      c.restore();
    };
    if (num) {
      const L2 = [...tv];
      const rOut = 236;
      const rIn = L2.length >= 4 ? 116 : 132;
      const st2 = (rOut - rIn) / Math.max(1, L2.length - 1);
      L2.forEach((ch, k) => {
        const r = rOut - k * st2;
        const fs = Math.min(42, Math.max(22, r * 0.195));
        put(ch, r, fs, ty === "R" ? "#15123d" : "#f1e43a", ty === "R" ? "rgba(255,255,255,.7)" : "#161640");
      });
      c.save();
      c.rotate(mid);
      c.fillStyle = "#f1e43a";
      c.beginPath();
      c.moveTo(Ri + 22, 0);
      c.lineTo(Ri + 8, -7);
      c.lineTo(Ri + 8, 7);
      c.closePath();
      c.fill();
      c.restore();
    } else {
      const L = [...tv];
      const rOut = 248;
      const rIn = L.length > 6 ? 92 : 108;
      const st = (rOut - rIn) / Math.max(1, L.length - 1);
      const fs = Math.min(34, st * 1.12);
      L.forEach((ch, k) => {
        const r = rOut - k * st;
        put(
          ch,
          r,
          Math.min(fs, r * 0.24),
          v === "PASSA" ? "#1c1f4d" : v === "JOLLY" || v === "EXPRESS" ? "#3a2600" : "#ffffff",
          v === "PASSA" || v === "JOLLY" || v === "EXPRESS" ? "rgba(255,255,255,0)" : "rgba(0,0,0,.6)",
        );
      });
    }
    c.restore();
  });

  c.globalAlpha = o && o.rim != null ? o.rim : 1;
  for (let i = 0; i < n; i++) {
    const ang = -Math.PI / 2 + i * a;
    const px = Math.cos(ang) * 283;
    const py = Math.sin(ang) * 283;
    c.beginPath();
    c.arc(px + 1, py + 2, 4.5, 0, 7);
    c.fillStyle = "rgba(0,0,0,.45)";
    c.fill();
    const pg = c.createRadialGradient(px - 1.5, py - 1.5, 1, px, py, 5);
    pg.addColorStop(0, "#ffffff");
    pg.addColorStop(0.45, "#cfd6ec");
    pg.addColorStop(1, "#525870");
    c.beginPath();
    c.arc(px, py, 4.5, 0, 7);
    c.fillStyle = pg;
    c.fill();
    c.strokeStyle = "#1a1a2e";
    c.lineWidth = 1;
    c.stroke();
  }

  c.globalAlpha = o && o.hub != null ? o.hub : 1;
  const r = c.createRadialGradient(-80, -90, 10, 0, 0, 300);
  r.addColorStop(0, "rgba(255,255,255,.22)");
  r.addColorStop(0.5, "rgba(255,255,255,0)");
  r.addColorStop(1, "rgba(0,0,0,.28)");
  c.beginPath();
  c.arc(0, 0, 288, 0, 7);
  c.fillStyle = r;
  c.fill();
  c.globalAlpha = 1;
}

function paintWheel(
  c: CanvasRenderingContext2D,
  W: number,
  seg: SegmentValue[],
  o: WheelOptions | null,
): void {
  const br = o && o.led != null ? o.led : ledBrightness((typeof performance !== "undefined" ? performance.now() : Date.now()) / 1000);
  if (!o && W === 600 && _HAS_REAL_CANVAS) {
    const key = seg.join(",") + "|" + LANG;
    if (!_WC || _WCKey !== key) {
      try {
        const oc = _WC || document.createElement("canvas");
        oc.width = 600;
        oc.height = 600;
        const octx = oc.getContext("2d");
        if (octx) {
          paintWheelBody(octx, 600, seg, null);
          _WC = oc;
          _WCKey = key;
        }
      } catch (e) {
        _WC = null;
      }
    }
    if (_WC) {
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.clearRect(0, 0, W, W);
      c.drawImage(_WC, 0, 0);
      c.translate(W / 2, W / 2);
      c.scale(W / 600, W / 600);
      paintHub(c, br, 1);
      return;
    }
  }
  paintWheelBody(c, W, seg, o);
  paintHub(c, br, o && o.hub != null ? o.hub : 1);
}

function draw(): void {
  const ctx = $<HTMLCanvasElement>("wheel").getContext("2d");
  if (ctx) paintWheel(ctx, 600, SEG, null);
}

function wheelLedTick(now: number): void {
  _WL = 0;
  const gEl = $("game");
  const wb = $("wheelbox");
  if (!gEl || gEl.classList.contains("hid") || !wb || wb.classList.contains("hid")) return;
  if (!_WLT || now - _WLT >= 33) {
    _WLT = now;
    draw();
  }
  _WL = requestAnimationFrame(wheelLedTick);
}

function syncWheelLed(): void {
  if (!_HAS_REAL_CANVAS) return;
  const gEl = $("game");
  const wb = $("wheelbox");
  const on = !!(gEl && !gEl.classList.contains("hid") && wb && !wb.classList.contains("hid"));
  if (on && !_WL) _WL = requestAnimationFrame(wheelLedTick);
  else if (!on && _WL) {
    cancelAnimationFrame(_WL);
    _WL = 0;
  }
}

let IT = 0, IWT = 0, IWR = 0;
const INTSEG: SegmentValue[] = S.slice();
const ez = (x: number): number => {
  x = Math.max(0, Math.min(1, x));
  return 1 - Math.pow(1 - x, 3);
};
INTSEG[JI] = "JOLLY";

function introRender(t: number): void {
  const ctx = $<HTMLCanvasElement>("iw").getContext("2d");
  if (!ctx) return;
  const led = ledBrightness(t > 0 ? t : (typeof performance !== "undefined" ? performance.now() : Date.now()) / 1000);
  if (t <= 0) {
    paintWheel(ctx, 760, INTSEG, { rot: 0, rim: 1, hub: 1, led });
    return;
  }
  paintWheel(ctx, 760, INTSEG, {
    rot: t > 2.6 ? ez((t - 2.6) / 4.4) * Math.PI * 3.2 : 0,
    rim: 0.12 + 0.88 * ez((t - 1.8) / 0.9),
    hub: 0.3 + 0.7 * ez((t - 2) / 0.8),
    led,
    w: (i: number) => {
      const e = ez((t - 0.15 - i * 0.075) / 0.75);
      return { d: (1 - e) * 340, ro: -(1 - e) * 0.9, sc: 0.55 + 0.45 * e, al: Math.min(1, e * 2.5) };
    },
  });
}

(() => {
  const st = $("istars");
  if (!st) return;
  for (let k = 0; k < 34; k++) {
    const e = mkEl("i");
    const sz = (2 + Math.random() * 3.2).toFixed(1);
    e.style.left = (Math.random() * 100).toFixed(1) + "%";
    e.style.top = (Math.random() * 100).toFixed(1) + "%";
    e.style.width = sz + "px";
    e.style.height = sz + "px";
    if (k % 3 === 0) e.style.background = "#ffd60a";
    e.style.setProperty("--d", (5 + Math.random() * 6).toFixed(1) + "s");
    e.style.setProperty("--tw", (2.2 + Math.random() * 3).toFixed(1) + "s");
    e.style.animationDelay = (-Math.random() * 6).toFixed(1) + "s";
    st.appendChild(e);
  }
})();

function introFrame(now: number): void {
  introRender((now - IWT) / 1000);
  IWR = requestAnimationFrame(introFrame);
}

function endIntro(): void {
  clearTimeout(IT);
  cancelAnimationFrame(IWR);
  const i = $("intro");
  if (i.classList.contains("out")) return;
  i.classList.add("out");
  setTimeout(() => i.classList.add("hid"), 1300);
}

function startIntro(): void {
  const i = $("intro");
  if (i.classList.contains("play")) {
    endIntro();
    return;
  }
  AUD(true);
  i.classList.add("play");
  $("ib2").textContent = "⏭ Salta";
  const d = sigla();
  IWT = performance.now();
  IWR = requestAnimationFrame(introFrame);
  const wClip = typeof voiceGet === "function" ? voiceGet("intro_welcome") : undefined;
  const wMs = wClip ? Math.round((wClip.dur || 3.82) * 1000) : 1700;
  const leadMs = wClip ? Math.max(1700, wMs + 450) : 1700;
  const speakDelay = Math.max(0, d * 1000 - leadMs);
  IT = setTimeout(endIntro, Math.max(1500, d * 1000, speakDelay + wMs + 350));
  setTimeout(() => {
    if (!i.classList.contains("out")) say("Benvenuti a Gira la ruota!");
  }, speakDelay);
}

let SW = { on: false, x: 0, y: 0, t: 0, hold: 0, skip: false, auto: 0 };
let SPR = 0;
let PTRT = 0;

function ptrHit(): void {
  const p = $("ptr");
  if (!p) return;
  p.classList.add("hit");
  clearTimeout(PTRT);
  PTRT = setTimeout(() => p.classList.remove("hit"), 45);
}

function tapWheel(): void {
  if (SW.skip) {
    SW.skip = false;
    SW.hold = 0;
    return;
  }
  if (!g || g.done || ph !== "spin" || g.ult || (g.cp && g.cp[g.cur])) return;
  if (g.last || !conPresentLeft()) {
    const msg = "Consonanti esaurite sul tabellone: la ruota è disattivata! Compra una vocale o dai la soluzione.";
    $("msg").textContent = msg;
    say(msg);
    return;
  }
  const h = SW.hold;
  SW.hold = 0;
  spin(0, h);
}

function spin(extra?: number, hold?: number): void {
  if (ph !== "spin" || g.last || !conPresentLeft()) return;
  clearTimeout(SW.auto);
  SW.on = false;
  ph = "x";
  g.can = false;
  ui();
  const h = Math.max(0, Math.min(2600, hold == null ? 350 : hold));
  const k = h / 2600;
  const dur = Math.round(2800 + k * 4600);
  const base = 720 + Math.round(k * 1080);
  const from = rot;
  const delta = base + (extra || 0) + Math.floor(Math.random() * 360);
  const t0 = performance.now();
  const stepDeg = 360 / (SEG.length * 4);
  let lastTick = Math.floor(from / stepDeg);
  cancelAnimationFrame(SPR);
  const step = (now: number): void => {
    const p = Math.min(1, (now - t0) / dur);
    const ease = 1 - Math.pow(1 - p, 3.2);
    rot = from + delta * ease;
    $("wheel").style.transform = "rotate(" + rot + "deg)";
    const curTick = Math.floor(rot / stepDeg);
    if (curTick !== lastTick) {
      lastTick = curTick;
      ptrHit();
      fx.tick(p);
    }
    if (p < 1) SPR = requestAnimationFrame(step);
    else {
      rot = from + delta;
      res();
    }
  };
  SPR = requestAnimationFrame(step);
}

function res(): void {
  const v = SEG[Math.floor((((360 - (rot % 360)) % 360) / (360 / SEG.length)))];
  if (g && g.ult) {
    if (typeof v !== "number") {
      ph = "x";
      ui();
      const wLbl = v === "PASSA" ? "Passa! Che peccato" : v === "BANCAROTTA" ? "Bancarotta! Che peccato" : String(v);
      const m = "È uscito " + wLbl + ": la conduttrice gira di nuovo la ruota!";
      $("msg").textContent = m;
      clearTimeout(RT);
      say(m, undefined, () => {
        if (g && g.ult && !g.done) {
          ph = "spin";
          spin();
        }
      });
    } else ultValReady(v);
    return;
  }
  const c = nm(g.cur);
  if (v === "JOLLY") {
    if (g.ja) setPh("spin", "Il jolly di questa partita è già stato assegnato. Gira ancora.", undefined, c + ", Jolly!");
    else {
      g.ja = true;
      g.jh = g.cur;
      jwheel(false);
      fx.ok();
      setPh("spin", "Jolly per " + c + "! Lo userai contro una penalità o una lettera sbagliata. Gira ancora.", undefined, c + ", Jolly!");
    }
  } else if (v === "EXPRESS") {
    g.expRun = true;
    g.expHits = 0;
    g.expNoConsSpoken = false;
    fx.ok();
    setPh(
      "expPick",
      "EXPRESS! " +
        c +
        " ha il tabellone tutto per sé: chiama una lettera per volta (+500 a consonante, vocali gratis) o risolvi. Se sbagli perdi tutto!",
      undefined,
      c + ", Express!",
    );
  } else if (v === "BANCAROTTA" || v === "PASSA") {
    g.pen = v;
    g.missMsg = "";
    const pLbl = v === "PASSA" ? "Passa" : "Bancarotta";
    if (g.jh === g.cur) {
      setPh(
        "pen",
        c + ", hai il jolly! Vuoi usarlo contro " + (v === "PASSA" ? "il Passa" : "la Bancarotta") + "?",
        undefined,
        c + ", " + pLbl + "! Che peccato.",
      );
    } else {
      applyPen(c);
    }
  } else {
    g.val = v;
    g.spun = true;
    if (conPresentLeft()) setPh("cons", c + ": " + v + " punti per ogni consonante. Scegline una.", undefined, c + ", " + loc(v));
    else startLast("Consonanti finite sul tabellone!");
  }
}
