const FC = LANG === "it" ? "NRLTSCDMPVGBFZHQJKWXY" : "TNSRHLDCMFPGWYBVKXJQZ";
const FV = "EAIOU";

interface CpuProfile {
  t: [number, number];
  fq: number;
  vow: number;
  jol: number;
  base: number;
  k: number;
  thr: [number, number, number, number];
  fp: number;
}

const DF: CpuProfile[] = [
  { t: [3400, 5000], fq: 0.15, vow: 0.15, jol: 0.5, base: 0.25, k: 0.5, thr: [0.6, 0.1, 0.8, 0.5], fp: 0.045 },
  { t: [2600, 3800], fq: 0.6, vow: 0.35, jol: 0.8, base: 0.45, k: 0.5, thr: [0.45, 0.2, 0.6, 0.55], fp: 0.19 },
  { t: [1800, 2800], fq: 0.95, vow: 0.5, jol: 1, base: 0.65, k: 0.4, thr: [0.3, 0.25, 0.45, 0.7], fp: 0.43 },
];

let AIT = 0;
let AIRUN = false;

const cpuNow = (): boolean =>
  !!(
    g &&
    g.cp &&
    g.cp[g.cur] &&
    !g.done &&
    ["spin", "cons", "vow", "pen", "sol", "prize", "finalPick", "finalWait", "last", "ultPick", "ultSolve", "expPick"].includes(ph)
  );

function aiKick(): void {
  clearTimeout(AIT);
  if (!cpuNow()) return;
  const d = DF[g.df];
  const baseWait =
    ph === "ultSolve"
      ? 1400 + Math.random() * 1200
      : (d.t[0] + Math.random() * (d.t[1] - d.t[0])) * (ph === "sol" && g.final ? 1.5 : 1);
  const remSay = ph === "ultSolve" ? 0 : sayRem() + 350;
  AIT = setTimeout(aiStep, Math.max(baseWait, remSay));
}

const ratio = (): number => {
  const T = g.tiles || [];
  return T.length
    ? T.filter(t => (g.fast || g.fpos ? t.rv : g.used.has(t.dataset.l || ""))).length / T.length
    : 1;
};

function aiAct(msg: string, fn: () => void, ms?: number): void {
  clearTimeout(AIT);
  $("msg").textContent = msg;
  say(msg);
  AIT = setTimeout(() => {
    if (!cpuNow()) return;
    const t = AIT;
    AIRUN = true;
    try {
      fn();
    } finally {
      AIRUN = false;
    }
    if (AIT === t && cpuNow()) aiKick();
  }, Math.max(ms || 1500, sayRem() + 250));
}

const solveP = (r: number): number => {
  const t = DF[g.df].thr;
  return r >= t[2] ? t[3] : r >= t[0] ? t[1] : 0;
};

function aiLetter(v: boolean): string | null {
  const pool = [...(v ? FV : FC)].filter(l => !g.used.has(l) && !(g.pend || []).includes(l));
  return pool.length ? (Math.random() < DF[g.df].fq ? pool[0] : pool[Math.floor(Math.random() * pool.length)]) : null;
}

function aiSolve(): void {
  g.prev = ph;
  setPh("sol", nm(g.cur) + " prova a risolvere…");
}

function aiStep(): void {
  if (!cpuNow()) return;
  AIRUN = true;
  try {
    const d = DF[g.df];
    const r = ratio();
    const N = nm(g.cur);
    if (ph === "spin") {
      if (!conPresentLeft()) {
        startLast();
        return;
      }
      const canSol = !g.solTried.has(g.cur);
      if (g.can) {
        const canBuy = vowPresentLeft() && g.rs[g.cur] >= 250;
        const smartVow =
          g.df === 0
            ? Math.random() < d.vow
            : r <= 0.72 && g.rs[g.cur] >= 500 && Math.random() < d.vow;
        if (canBuy && smartVow) {
          AIRUN = false;
          aiAct(N + " compra una vocale…", buyV, 1500);
          return;
        }
      }
      if (canSol && Math.random() < solveP(r)) {
        aiSolve();
        return;
      }
      AIRUN = false;
      aiAct(N + " gira la ruota…", () => spin(), 1500);
    } else if (ph === "cons") {
      const l = aiLetter(false);
      if (l) {
        AIRUN = false;
        aiAct(N + " chiama la lettera " + l + "…", () => pick(l), 1700);
      } else if (!conPresentLeft()) {
        startLast();
      } else if (!g.solTried.has(g.cur)) {
        aiSolve();
      } else {
        nextT(N + " passa.");
      }
    } else if (ph === "vow") {
      const l = aiLetter(true);
      if (l) {
        AIRUN = false;
        aiAct(N + " chiama la lettera " + l + "…", () => pick(l), 1700);
      } else if (!g.solTried.has(g.cur)) {
        aiSolve();
      } else if (g.last) {
        lastNext(N + " passa.", true);
      } else {
        nextT(N + " passa.");
      }
    } else if (ph === "pen") {
      AIRUN = false;
      const pJ =
        g.pen === "BANCAROTTA"
          ? g.rs[g.cur] + g.bank[g.cur] > 0
            ? [0.65, 0.92, 1][g.df]
            : 0.25
          : g.pen === "MISS"
            ? g.rs[g.cur] >= 500
              ? [0.55, 0.65, 0.75][g.df]
              : [0.35, 0.3, 0.25][g.df]
            : g.rs[g.cur] >= 800
              ? [0.55, 0.45, 0.35][g.df]
              : [0.45, 0.2, 0.1][g.df];
      if (Math.random() < pJ) aiAct(N + " usa il jolly…", useJ, 1600);
      else aiAct(N + " sceglie di non usare il jolly…", applyPen, 1600);
    } else if (ph === "last") {
      const canBuy = vowPresentLeft() && g.rs[g.cur] >= 250;
      const canSol = !g.solTried.has(g.cur);
      if (canBuy && (r < 0.75 || !canSol) && Math.random() < d.vow * 0.6) {
        AIRUN = false;
        aiAct(N + " compra una vocale…", buyV, 1500);
        return;
      }
      if (canSol) {
        aiSolve();
        return;
      }
      AIRUN = false;
      aiAct(N + " passa.", lastPass, 1500);
    } else if (ph === "finalPick" || ph === "finalWait") {
      const finSol = (): void => {
        ftPause();
        g.prev = ph;
        setPh("sol", N + " dà la soluzione…");
      };
      if (ph === "finalWait") {
        finSol();
        return;
      }
      const fq = g.fq || { c: 0, v: 0 };
      const v0 = fq.v > 0 && (g.fi === 0 ? fq.c <= 0 || Math.random() < 0.3 : Math.random() < 0.35);
      if (g.fi === 2) {
        const T = [0.62, 0.52, 0.42][g.df];
        if (r >= T || (g.tl != null && g.tl < 12000) || (!conLeft() && fq.v <= 0)) {
          finSol();
          return;
        }
      }
      const l = aiLetter(v0) || aiLetter(!v0);
      if (l) {
        AIRUN = false;
        aiAct(N + " chiama la lettera " + l + "…", () => fpick(l), 1500);
      } else finSol();
    } else if (ph === "ultPick") {
      const wantVow = Math.random() < d.vow * 0.35;
      const l = aiLetter(wantVow) || aiLetter(!wantVow);
      if (l) {
        AIRUN = false;
        aiAct(N + " chiama la lettera " + l + "…", () => ultPick(l), 1400);
      } else {
        clearT();
        aiSolve();
      }
    } else if (ph === "ultSolve") {
      if (r >= 0.72 || Math.random() < solveP(r)) {
        clearT();
        aiSolve();
      }
    } else if (ph === "expPick") {
      const T = [0.72, 0.62, 0.52][g.df];
      if (r >= T || Math.random() < solveP(r) || (!conPresentLeft() && !vowPresentLeft())) {
        aiSolve();
      } else {
        const wantVow = vowPresentLeft() && Math.random() < d.vow * 0.35;
        const l = aiLetter(wantVow) || aiLetter(!wantVow);
        if (l) {
          AIRUN = false;
          aiAct(N + " chiama la lettera " + l + "…", () => expPick(l), 1500);
        } else aiSolve();
      }
    } else if (ph === "prize") {
      AIRUN = false;
      const pz = g.pz || [];
      const svArr = g.sv || [];
      const rev = g.rev || new Set<number>();
      if (g.cho == null) {
        const av = [0, 1, 2].filter(k => svArr[k]);
        const k = av[Math.floor(Math.random() * av.length)];
        aiAct(N + " sceglie il premio " + (k + 1) + "…", () => pickPrize(k), 1700);
      } else {
        const v = pz[g.cho];
        const left = [0, 1, 2].filter(j => svArr[j] && !rev.has(j));
        const sw = left.length && (g.df === 0 ? Math.random() < 0.3 : v < [0, 10000, 15000][g.df]);
        if (sw) {
          const k = left[Math.floor(Math.random() * left.length)];
          aiAct(N + " cambia premio…", () => pickPrize(k), 1700);
        } else {
          aiAct(N + " tiene il premio " + (g.cho + 1) + ".", keepPrize, 1700);
        }
      }
    } else if (ph === "sol") {
      const rr = g.final ? Math.min(0.95, [0.14, 0.42, 0.78][g.df] * (0.6 + 0.8 * r)) : d.base + d.k * r;
      const ok = Math.random() < rr;
      $<HTMLInputElement>("ans").value = ok ? g.txt || "" : g.final ? fakeWrong() : "?";
      solve();
    }
  } finally {
    AIRUN = false;
  }
}
