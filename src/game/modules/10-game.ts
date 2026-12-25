let NR = 3;
let NC = 0;
let DX = 1;
let SAVED: SavedSetup | null = null;

function step(id: string): void {
  ["s1", "s1b", "s1c", "s2", "s3", "sHelp"].forEach(k => $(k).classList.toggle("hid", k !== id));
}

function btns(id: string, from: number, to: number, fn: (i: number) => void, def?: number): void {
  const b = $(id);
  b.innerHTML = "";
  for (let i = from; i <= to; i++) {
    const e = mkBtn(String(i), () => fn(i));
    e.style.width = "52px";
    if (i === def) e.style.outline = "3px solid var(--ac)";
    b.appendChild(e);
  }
}

function choose(n: number): void {
  NR = n;
  if (n < 10) {
    $("cpuHint").textContent = "(da 0 a " + (10 - n) + ")";
    btns("npc", 0, 10 - n, pickCpu, 0);
    step("s1b");
  } else pickCpu(0);
}

function pickCpu(c: number): void {
  NC = c;
  if (c > 0) step("s1c");
  else nameStep();
}

function pickDiff(d: number): void {
  DX = d;
  nameStep();
}

function nameStep(): void {
  $("ni").innerHTML = "";
  for (let i = 0; i < NR; i++) {
    const e = mkEl("input");
    e.maxLength = 14;
    e.placeholder = TR("Giocatore ") + (i + 1);
    e.style.margin = "3px 0";
    $("ni").appendChild(e);
  }
  step("s2");
}

function back(to: string): void {
  step(to);
}

function begin(): void {
  const ns = [...$("ni").children].map(
    (e, i) => ((e as HTMLInputElement).value || "").trim() || TR("Giocatore ") + (i + 1),
  );
  const cp = ns.map(() => false);
  const pool = sh(CPU.slice());
  for (let i = 0; i < NC; i++) {
    ns.push(pool[i % pool.length] + (i >= pool.length ? " " + (i + 1) : "") + " 🤖");
    cp.push(true);
  }
  SAVED = { n: NR + NC, ns, cp, df: DX };
  step("s3");
  tpRender();
  renderDon();
}

function stopTimers(): void {
  cancelAnimationFrame(SPR);
  clearInterval(FI);
  [RT, HT, FT, ACT, AVT, AIT, NXT].forEach(clearTimeout);
  NXT = 0;
  sayClear();
  if (typeof crowdStop === "function") crowdStop();
}

function tiedWinners(): number[] {
  const m = Math.max(...g.bank);
  return g.bank.reduce<number[]>((a, v, i) => (v === m ? (a.push(i), a) : a), []);
}

const isTiePending = (): boolean => !!(g && ((g.ult && !g.tie && tiedWinners().length > 1) || g.tieRetry));

const fastElig = (): number[] => (g.tie && g.tie.length ? g.tie : [...Array(g.n).keys()]);

function go(n: number, nms: string[], cp: boolean[], df: number, mode = "full"): void {
  AUD();
  stopTimers();
  const hum = nms.filter((_, i) => !cp[i]);
  const sc = seenScore(hum);
  const used = new Set<string>();
  let pool = pickFrom(mkPool(SEL), 13, sc, used);
  let fill = false;
  for (const src of [() => mkPool(new Set(allKeys())), () => rawDefaultPool()]) {
    if (pool.length >= 13) break;
    fill = true;
    pool = pool.concat(pickFrom(src(), 13 - pool.length, sc, used));
  }
  const an =
    pickFrom(mkPool(new Set(["ani"])), 1, sc, used)[0] ||
    pickFrom(rawDefaultPool(new Set(["ani"])), 1, sc, used)[0] ||
    pool[0];
  const m: PoolPhrase[] = pool
    .slice(0, 4)
    .map((p, k) => ({ ...p, k, lab: "MANCHE " + (k + 1) + "/5 · " + p.th.toUpperCase() }));
  const E: PoolPhrase = { ...pool[4], k: "e", lab: "ROUND EXPRESS · " + pool[4].th.toUpperCase() };
  const v: PoolPhrase[] = pool
    .slice(5, 8)
    .map((p, j) => ({ ...p, k: "f", j: j + 1, lab: "ROUND VELOCE " + (j + 1) + "/3 · " + p.th.toUpperCase() }));
  const U: PoolPhrase = { ...pool[8], k: "u", lab: "ULTIMO ROUND · " + pool[8].th.toUpperCase() };
  const F = pool.slice(9, 12);
  const A: PoolPhrase = { ...an, k: "a", lab: "MANCHE 5/5 · REGNO ANIMALE · " + an.th.toUpperCase() };
  const P: PoolPhrase[] =
    mode === "full"
      ? [...m, A, E, ...v, U]
      : mode === "f"
        ? v
        : mode === "u"
          ? [U]
          : mode === "a"
            ? [A]
            : mode === "e"
              ? [E]
              : mode[0] === "m" && mode.length === 2
                ? [m[+mode[1]]]
                : [];
  g = {
    n,
    nm: nms,
    cp,
    df,
    mode,
    hum,
    fill,
    note: fill ? " Pochi quesiti per gli argomenti scelti: completo con altri argomenti." : "",
    i: 0,
    cur: 0,
    rs: Array(n).fill(0),
    bank: Array(n).fill(0),
    rw: Array(n).fill(0),
    best: Array(n).fill(0),
    fp: Array(n).fill(0),
    fw: Array(n).fill(0),
    jh: -1,
    ja: false,
    can: false,
    spun: false,
    used: new Set(),
    solTried: new Set(),
    val: 0,
    P,
    F,
    sp: pool[12],
    fi: -1,
    nextStarter: 0,
    roundStart: 0,
  };
  vis("start");
  visIds(["game", "bMenu", "bc"], 1);
  visIds(["cmp", "tm", "tt", "fin", "bNew", "bShareFin"]);
  $("finSt").textContent = "";
  $("fr").innerHTML = "";
  music("calm");
  if (mode === "final") startFinal();
  else load();
}

const isJollyRound = (p: PoolPhrase): boolean => typeof p.k === "number" || p.k === "a" || p.k === "e";

function load(): void {
  const p = g.P[g.i];
  vis("card");
  markSeen(p.id);
  clearTimeout(NXT);
  NXT = 0;
  clearT();
  g.txt = p.tx;
  g.ref = p.n;
  g.lab = p.lab;
  g.fast = p.k === "f" || !!p.tie;
  g.ult = p.k === "u" && !p.tie;
  g.exp = p.k === "e";
  g.expRun = false;
  g.tie = p.tie ? tiedWinners() : undefined;
  g.tieRetry = false;
  g.val = 0;
  g.used = new Set();
  g.rs = Array(g.n).fill(0);
  g.cur = g.tie ? g.tie[0] : ((g.nextStarter != null ? g.nextStarter : g.i) % g.n);
  g.roundStart = g.cur;
  g.done = false;
  g.can = false;
  g.spun = false;
  const jOk = isJollyRound(p);
  if (!jOk) g.jh = -1;
  g.pen = "";
  g.missMsg = "";
  g.last = false;
  g.tried = new Set();
  g.solTried = new Set();
  g.passCount = 0;
  g.samiraCalls = 0;
  g.minus3Spoken = false;
  g.lowTimeSpoken = false;
  vis("bNext");
  vis("wheelbox", !g.fast);
  setRoundTheme(p, false);
  jwheel(jOk && !g.ja);
  ewheel(!!g.exp);
  setRainbow(typeof p.k === "number" ? (p.k + 1) * 1000 : p.k === "a" || p.k === "e" || p.k === "u" ? 5000 : 1000);
  build();
  if (g.fast) {
    startFast(p);
    return;
  }
  if (g.ult) {
    startUlt(p);
    return;
  }
  if (!conPresentLeft()) {
    startLast();
    return;
  }
  const themeTurn = "Tema: " + p.th + ". Tocca a " + nm(g.cur) + "." + (g.i === 0 ? g.note : "");
  const hasIntroClip = typeof voiceGet === "function" && !!voiceGet("intro_welcome");
  setPh(
    "spin",
    (g.i === 0 ? "Benvenuti a Gira la ruota! " : "") + themeTurn,
    undefined,
    g.i === 0 && hasIntroClip ? themeTurn : undefined,
  );
}

function mphase(): void {
  music(["cons", "vow", "fastrun", "sol", "finalWait", "finalPick", "ultPick", "ultSolve", "expPick"].includes(ph) ? "susp" : "calm");
}

function setPh(p: Phase, m: string, w?: string, spk?: string): void {
  ph = p;
  $("msg").textContent = m;
  say(spk !== undefined ? spk : m, w);
  mphase();
  ui();
}

function ui(): void {
  const cpu = !!g.cp[g.cur];
  const a = ph === "spin" && !g.done;
  const K = ["cons", "vow", "finalPick", "ultPick", "expPick"].includes(ph);
  const noCons = !conPresentLeft();
  const sp = a && !cpu && !noCons && !g.last && !g.ult;
  $("disc").classList.toggle("tap", sp);
  vis("whint", sp);
  const vl = vowPresentLeft();
  vis("bVow", ((a && g.can) || ph === "last") && !cpu);
  vis("bPass", ph === "last" && !cpu);
  vis("bAv", ph === "review");
  $("wheelbox").classList.toggle("off", !!g.done || ((!!g.last || noCons || !!g.expRun) && !g.ult));
  const bVow = $<HTMLButtonElement>("bVow");
  bVow.disabled = g.rs[g.cur] < 250 || !vl;
  bVow.title = TR(
    !vl
      ? "Nessuna vocale rimasta sul tabellone"
      : g.rs[g.cur] < 250
        ? "Servono 250 crediti per comprare una vocale"
        : "",
  );
  const spHum = g.tie && ph === "fastrun" ? g.tie.filter(i => !g.cp[i] && !(g.out && g.out.has(i))) : [];
  const solUsed = !g.ult && !g.tie && !g.expRun && g.solTried.has(g.cur);
  vis(
    "bSol",
    ((a || (ph === "finalPick" && g.fi === 2) || ph === "finalWait" || ph === "last" || ph === "ultSolve" || ph === "expPick") &&
      !cpu) ||
      spHum.length === 1,
  );
  const bSol = $<HTMLButtonElement>("bSol");
  bSol.disabled = solUsed;
  bSol.title = TR(solUsed ? "Hai già usato il tuo tentativo per questo tabellone" : "");
  bSol.textContent = TR(g.final || g.ult || g.tie ? "DO LA SOLUZIONE" : solUsed ? "TENTATIVO USATO" : "RISOLVI");
  vis("bJol", ph === "pen" && !cpu);
  vis("bAcc", ph === "pen" && !cpu);
  vis(
    "act",
    ((a || ph === "last" || ph === "pen" || (ph === "finalPick" && g.fi === 2) || ph === "finalWait" || ph === "ultSolve" || ph === "expPick") &&
      !cpu) ||
      spHum.length === 1 ||
      ph === "review",
  );
  vis("kb", K && !cpu);
  vis("sol", ph === "sol" && !cpu);
  vis("solBtns", ph === "sol" && !cpu);
  vis("fb", ph === "fastrun");
  if (ph === "fastrun") fbSync();
  $("bCan").textContent = g.final ? "Salta ▶" : "Annulla";
  if (K && !cpu) kb();
  render();
  syncWheelLed();
  aiKick();
  if (typeof salottoSync === "function") salottoSync();
}

function kb(): void {
  const K = $("kb");
  K.innerHTML = "";
  const fq = g.fq || { c: 0, v: 0 };
  for (const l of ALPHA) {
    const vw = "AEIOU".includes(l);
    if ((ph === "cons" && vw) || (ph === "vow" && !vw)) continue;
    const b = mkBtn(l, () => (ph === "finalPick" ? fpick(l) : ph === "ultPick" ? ultPick(l) : ph === "expPick" ? expPick(l) : pick(l)));
    b.disabled = ph === "finalPick" ? g.used.has(l) || (g.pend || []).includes(l) || (vw ? fq.v <= 0 : fq.c <= 0) : g.used.has(l);
    K.appendChild(b);
  }
}

let HT = 0;

function nextT(m: string, w?: string, spk?: string, immediate?: boolean): void {
  g.cur = (g.cur + 1) % g.n;
  g.can = false;
  g.spun = false;
  const t = m + (g.n > 1 ? " Tocca a " + nm(g.cur) + "." : " Riprova!");
  clearTimeout(HT);
  $("msg").textContent = t;
  const turnSpk =
    spk === undefined &&
    !/(Passa!|Bancarotta!|Lettera assente|Nessuna |perde tutto il montepremi)/i.test(m) &&
    typeof voiceGet === "function" &&
    voiceGet("samira_your_turn")
      ? "È il tuo turno, gira la ruota!"
      : undefined;
  if (spk !== "") say(spk !== undefined ? spk : turnSpk || t, turnSpk ? "S" : w);
  if (immediate) {
    turnFx();
    if (!conPresentLeft()) startLast(undefined, spk === "");
    else {
      ph = "spin";
      mphase();
      ui();
    }
    return;
  }
  ph = "turn";
  mphase();
  turnFx();
  ui();
  HT = setTimeout(() => {
    if (ph === "turn" && g && !g.done) {
      if (!conPresentLeft()) startLast();
      else {
        ph = "spin";
        ui();
      }
    }
  }, Math.max(3000, sayRem() + 300));
}

function canPlayerActInLast(i: number): boolean {
  if (!g || g.done) return false;
  return !g.solTried.has(i) || (vowPresentLeft() && g.rs[i] >= 250);
}

function startLast(m?: string, quiet?: boolean): void {
  g.last = true;
  g.can = false;
  g.spun = false;
  g.passCount = 0;
  g.lastHits = 0;
  const vl = vowPresentLeft();
  const canBuy = vl && g.rs[g.cur] >= 250;
  const canSol = !g.solTried.has(g.cur);
  let msg =
    (m ? m + " " : "") +
    "Sul tabellone non ci sono più consonanti! Ruota disattivata. Tocca a " +
    nm(g.cur) +
    ": ";
  if (canBuy && canSol) msg += "compra una vocale o dai la soluzione.";
  else if (canBuy) msg += "compra una vocale o passa (tentativo di soluzione già usato).";
  else if (canSol) msg += "vocali esaurite o crediti insufficienti. Dai la soluzione o passa.";
  else msg += "nessuna mossa disponibile. Passa.";
  let spk: string | undefined = quiet ? "" : undefined;
  if (!quiet && typeof voiceGet === "function") {
    if (canBuy && canSol && voiceGet("samira_buy_or_solve")) spk = "Compra una vocale o dai la soluzione!";
    else if (!canBuy && canSol && voiceGet("samira_no_vowels")) spk = "Vocali finite o crediti esauriti: dai la soluzione o passa.";
  }
  setPh("last", msg, "S", spk);
}

function lastNext(m: string, isPass: boolean, immediate?: boolean): void {
  g.passCount = isPass ? (g.passCount || 0) + 1 : 0;
  if (g.solTried.size >= g.n) {
    roundVoid((m ? m + " " : "") + "Tutti i giocatori hanno esaurito il loro tentativo di soluzione!");
    return;
  }
  let eligible = false;
  for (let p = 0; p < g.n; p++) {
    if (canPlayerActInLast(p)) {
      eligible = true;
      break;
    }
  }
  if (!eligible || g.passCount >= g.n) {
    roundVoid((m ? m + " " : "") + "Nessun giocatore può dare la soluzione o comprare vocali.");
    return;
  }
  let i = g.cur;
  let steps = 0;
  do {
    i = (i + 1) % g.n;
    steps++;
  } while (!canPlayerActInLast(i) && steps < g.n);
  if (!canPlayerActInLast(i)) {
    roundVoid((m ? m + " " : "") + "Tutti i giocatori hanno esaurito mosse e tentativi.");
    return;
  }
  g.cur = i;
  g.can = false;
  g.spun = false;
  const canBuy = vowPresentLeft() && g.rs[g.cur] >= 250;
  const canSol = !g.solTried.has(g.cur);
  let t = (m ? m + " " : "") + "Tocca a " + nm(g.cur) + ": ";
  if (canBuy && canSol) t += "compra una vocale o dai la soluzione.";
  else if (canBuy) t += "compra una vocale o passa.";
  else t += "dai la soluzione o passa.";
  clearTimeout(HT);
  $("msg").textContent = t;
  if (immediate) {
    ph = "last";
    mphase();
    turnFx();
    ui();
    return;
  }
  ph = "turn";
  say(t);
  mphase();
  turnFx();
  ui();
  HT = setTimeout(() => {
    if (ph === "turn" && g && !g.done) {
      ph = "last";
      ui();
    }
  }, Math.max(2600, sayRem() + 300));
}

function lastPass(): void {
  if (ph !== "last") return;
  lastNext(nm(g.cur) + " passa.", true);
}

function roundVoid(m?: string): void {
  clearTimeout(HT);
  g.done = true;
  if (!g.tie) g.nextStarter = ((g.roundStart != null ? g.roundStart : g.cur) + 1) % g.n;
  ph = "end";
  music(null);
  fx.bk();
  setTimeout(mphase, 2500);
  $("msg").textContent =
    (m ? m + " " : "") + "Nessuno ha indovinato: nessuno si aggiudica il premio della manche. La frase era: " + (g.txt || "") + ".";
  say($("msg").textContent || "");
  ui();
  showNext();
}

function applyPen(spinnerName?: string): void {
  if (ph !== "pen" && ph !== "x") return;
  const declinedJolly = ph === "pen" && !spinnerName;
  const v = g.pen;
  const mmTxt = g.missMsg;
  g.pen = "";
  g.missMsg = "";
  if (v === "MISS") {
    fx.no();
    if (declinedJolly) {
      sayClear();
      if (g.last) lastNext(mmTxt || "Lettera assente.", false, true);
      else nextT(mmTxt || "Lettera assente.", undefined, "", true);
    } else {
      if (g.last) lastNext(mmTxt || "Lettera assente.", false);
      else nextT(mmTxt || "Lettera assente.");
    }
    return;
  }
  if (v === "BANCAROTTA") {
    g.rs[g.cur] = 0;
    g.bank[g.cur] = 0;
    fx.bk();
    if (typeof crowdPlay === "function") crowdPlay("crowd_ooh");
  } else fx.no();
  const lbl = v === "PASSA" ? "Passa!" : "Bancarotta!";
  if (declinedJolly) {
    sayClear();
    nextT(lbl + " Che peccato.", undefined, "", true);
    return;
  }
  const spk = spinnerName ? spinnerName + ", " + lbl + " Che peccato." : lbl + " Che peccato.";
  nextT(lbl + " Che peccato.", undefined, spk);
}

function useJ(): void {
  if (ph !== "pen") return;
  const v = g.pen;
  g.jh = -1;
  g.pen = "";
  g.missMsg = "";
  fx.ok();
  if (v === "MISS") {
    if (g.last) {
      const vl = vowPresentLeft();
      const canBuy = vl && g.rs[g.cur] >= 250;
      const canSol = !g.solTried.has(g.cur);
      let msg = "Jolly usato: mantieni il turno! ";
      if (canBuy && canSol) msg += "Compra un’altra vocale o dai la soluzione.";
      else if (canBuy) msg += "Compra un’altra vocale o passa.";
      else msg += "Dai la soluzione o passa.";
      setPh("last", msg);
    } else setPh("spin", "Jolly usato: mantieni il turno! Gira ancora.");
    return;
  }
  setPh("spin", "Jolly usato: i tuoi punti restano intatti. Gira ancora.");
}

function buyV(): void {
  if (!((ph === "spin" && g.can) || ph === "last") || g.rs[g.cur] < 250 || !vowPresentLeft()) return;
  g.rs[g.cur] -= 250;
  setPh("vow", "Scegli una vocale. Costa 250.");
}

function pick(l: string): void {
  if (!g || g.done) return;
  const vw = "AEIOU".includes(l);
  const c = ph === "cons";
  const v = ph === "vow";
  if (g.used.has(l) || !((c && !vw && g.spun) || (v && vw))) return;
  g.used.add(l);
  const txt = g.txt || "";
  const n = [...txt].filter(x => norm(x) === l).length;
  let pts = 0;
  if (c) {
    g.spun = false;
    pts = g.val * n;
  }
  g.rs[g.cur] += pts;
  if (n > 0) fx.ok();
  else {
    fx.no();
    sadFx();
  }
  if ([...txt].every(x => !isL(x) || g.used.has(norm(x)))) {
    win();
    return;
  }
  const m = n > 0 ? "Ci sono " + n + " " + l + (pts ? ". " + pts + " punti." : ".") : "Nessuna " + l + ".";
  if (n === 0 && g.jh === g.cur && (!g.last || canPlayerActInLast(g.cur))) {
    g.pen = "MISS";
    g.missMsg = m;
    setPh("pen", m + " " + nm(g.cur) + ", hai il jolly! Vuoi usarlo per mantenere il turno?", "S");
    return;
  }
  if (g.last) {
    if (n === 0) {
      lastNext(m, false);
      return;
    }
    g.passCount = 0;
    g.lastHits = (g.lastHits || 0) + 1;
    const vl = vowPresentLeft();
    const canBuy = vl && g.rs[g.cur] >= 250;
    const canSol = !g.solTried.has(g.cur);
    let msg = m + " ";
    if (canBuy && canSol) msg += "Compra un’altra vocale o dai la soluzione.";
    else if (canBuy) msg += "Compra un’altra vocale o passa.";
    else if (canSol) msg += "Vocali finite o crediti esauriti. Dai la soluzione o passa.";
    else msg += "Vocali finite. Tentativo di soluzione già usato. Passa.";
    setPh("last", msg, "S", g.lastHits === 1 ? msg : m);
    return;
  }
  if (c && !conPresentLeft()) {
    startLast(m);
    return;
  }
  if (n === 0) {
    const missSpk =
      typeof voiceGet === "function" && voiceGet("samira_no_letter") ? "Peccato, questa lettera non c'è." : undefined;
    nextT(m, "S", missSpk);
  } else {
    g.can = true;
    let spk: string | undefined;
    if (n >= 2 && typeof voiceGet === "function" && voiceGet("samira_great_call")) {
      g.samiraCalls = (g.samiraCalls || 0) + 1;
      if (g.samiraCalls % 3 === 1) spk = "Ottima chiamata! Continua così.";
    }
    setPh("spin", m, "S", spk);
  }
}

function solveUI(): void {
  if (ph === "fastrun" && g.tie) {
    const h = g.tie.find(i => !g.cp[i] && !(g.out && g.out.has(i)));
    if (h != null) fbuzz(h);
    return;
  }
  if (!(ph === "spin" || (ph === "finalPick" && g.fi === 2) || ph === "finalWait" || ph === "last" || ph === "ultSolve" || ph === "expPick")) return;
  if (!g.ult && !g.expRun && g.solTried && g.solTried.has(g.cur)) return;
  if (g.final) ftPause();
  if (g.ult) clearT();
  g.prev = ph;
  ph = "sol";
  if (window.speechSynthesis) speechSynthesis.cancel();
  mphase();
  $("msg").textContent = "Scrivi la frase o detta con il microfono della tastiera.";
  ui();
  const ans = $<HTMLInputElement>("ans");
  ans.value = "";
  try {
    ans.focus({ preventScroll: true });
  } catch (e) {
    ans.focus();
  }
}

function cancelS(): void {
  if (ph !== "sol") return;
  try {
    RC && RC.abort();
  } catch (e) {}
  if (g.final) {
    if (g.sv) g.sv[g.fi] = false;
    review(false, "", "skip");
    return;
  }
  if (g.fast) {
    fastOut(g.cur, " rinuncia");
    return;
  }
  if (g.ult) {
    ultNext(nm(g.cur) + " rinuncia.");
    return;
  }
  ph = g.prev || "spin";
  $("msg").textContent = "Tocca a " + nm(g.cur) + ".";
  mphase();
  ui();
}

function dict(): void {
  $<HTMLInputElement>("ans").focus();
  const R = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!R) {
    $("msg").textContent = "Tocca 🎤 sulla tastiera per dettare.";
    return;
  }
  try {
    const rec = new R();
    RC = rec;
    rec.lang = LOC;
    rec.onresult = e => {
      $<HTMLInputElement>("ans").value = e.results[0][0].transcript;
      solve();
    };
    rec.onerror = () => {
      $("msg").textContent = "Tocca 🎤 sulla tastiera per dettare.";
    };
    rec.onstart = () => $<HTMLInputElement>("ans").blur();
    rec.start();
    $("msg").textContent = "Ti ascolto…";
  } catch (e) {
    $("msg").textContent = "Tocca 🎤 sulla tastiera per dettare.";
  }
}

function solve(): void {
  if (ph !== "sol" || !g || g.done) return;
  const ans = $<HTMLInputElement>("ans");
  const rawAns = (ans.value || "").trim();
  if (!rawAns && !(g.cp && g.cp[g.cur])) {
    $("msg").textContent = "Scrivi o detta la risposta prima di confermare.";
    ans.focus();
    return;
  }
  const ok = isMatch(rawAns, g.txt || "");
  try {
    RC && RC.abort();
  } catch (e) {}
  if (g.final) {
    const a = ans.value;
    if (g.sv) g.sv[g.fi] = ok;
    if (ok) {
      fx.ok();
      winFx();
    } else {
      fx.no();
      sadFx();
    }
    review(ok, a, "");
    return;
  }
  if (g.fast) {
    if (ok) fastWin(g.cur);
    else {
      sadFx();
      fastOut(g.cur, " sbaglia");
    }
    return;
  }
  if (g.expRun) {
    if (ok) win();
    else expBust(nm(g.cur) + " sbaglia!");
    return;
  }
  if (g.ult) {
    if (ok) win();
    else {
      fx.no();
      sadFx();
      ultNext(nm(g.cur) + " sbaglia!");
    }
    return;
  }
  g.solTried.add(g.cur);
  if (ok) {
    win();
    return;
  }
  fx.no();
  sadFx();
  if (g.solTried.size >= g.n) {
    roundVoid(nm(g.cur) + " sbaglia: tutti i tentativi di soluzione sono esauriti!");
    return;
  }
  if (g.last || !conPresentLeft()) {
    lastNext(nm(g.cur) + " sbaglia.", false);
    return;
  }
  nextT(nm(g.cur) + " sbaglia! Tentativo di soluzione esaurito.");
}

function win(): void {
  clearT();
  g.done = true;
  const b = g.tie ? 0 : Math.max(g.rs[g.cur], 0);
  const p = b + WIN_BONUS;
  const w = g.cur;
  if (!g.tie) g.nextStarter = w;
  g.rs[w] = p;
  g.bank[w] += p;
  g.rw[w]++;
  if (p > g.best[w]) g.best[w] = p;
  ph = "end";
  music(null);
  fan();
  if (typeof crowdPlay === "function") crowdPlay(p >= 5000 ? "crowd_applause_big" : "crowd_applause_win");
  winFx();
  setTimeout(mphase, 3500);
  const wMsg = g.tie
    ? nm(w) + " vince lo spareggio e incassa " + loc(p) + " punti!"
    : nm(w) +
      " indovina e incassa " +
      loc(p) +
      " punti (" +
      loc(b) +
      " dal tabellone + " +
      loc(WIN_BONUS) +
      " bonus round)." +
      (isTiePending() ? " Parità in testa: si va allo spareggio!" : "");
  $("msg").textContent = wMsg;
  const comp = !isTiePending() && typeof voiceGet === "function" && voiceGet("samira_compliments");
  say(comp ? "Bravissimo! Ottima soluzione!" : wMsg, comp ? "S" : undefined);
  ui();
  showNext();
}

function rank(): string {
  return g.bank
    .map((x, i): [number, number] => [x, i])
    .sort((a, c) => c[0] - a[0])
    .map((r, k) => k + 1 + "° " + esc(nm(r[1])) + ": " + r[0])
    .join("<br>");
}

function nextP(): void {
  clearTimeout(NXT);
  NXT = 0;
  if (isTiePending()) {
    const usedIds = new Set(g.P.map(x => x.id).concat(g.F.map(x => x.id)));
    const sp =
      (!g.tieRetry && g.sp && !usedIds.has(g.sp.id) ? g.sp : null) ||
      pickFrom(mkPool(SEL), 1, () => 0, usedIds)[0] ||
      pickFrom(mkPool(new Set(allKeys())), 1, () => 0, usedIds)[0] ||
      g.F[0] ||
      g.P[0];
    g.P.push({ ...sp, k: "u", tie: true, lab: "SPAREGGIO · " + sp.th.toUpperCase() });
    g.i++;
    load();
    return;
  }
  if (g.i >= g.P.length - 1) {
    if (g.mode === "full") startFinal();
    else endSingle();
    return;
  }
  g.i++;
  load();
}

function endSingle(): void {
  clearTimeout(NXT);
  NXT = 0;
  clearT();
  ph = "end2";
  g.done = true;
  vis("bNext");
  visIds(["fin", "bShareFin", "bNew"], 1);
  $("fe").innerHTML = "";
  $("fm").textContent = "Round concluso!";
  say("Round concluso!");
  $("fr").innerHTML = "<p><b>Classifica</b><br>" + rank() + "</p>";
  $("finSt").textContent = "";
  ui();
  autoMenu(8);
}

let _CFG_CB: (() => void) | null = null;

function openConfirm(msg: string, onYes: () => void, yesTxt?: string, noTxt?: string): void {
  _CFG_CB = typeof onYes === "function" ? onYes : null;
  $("menuMsg").textContent = TR(msg);
  $("bMenuYes").textContent = TR(yesTxt || (LANG === "en" ? "YES" : "SI"));
  $("bMenuNo").textContent = TR(noTxt || "NO");
  vis("menuDlg", 1);
}

function askMenu(): void {
  openConfirm("Stai tornando al menù principale, sei sicuro?", menu);
}

function closeMenuDlg(): void {
  _CFG_CB = null;
  vis("menuDlg");
}

function confirmMenu(): void {
  const fn = _CFG_CB;
  closeMenuDlg();
  if (fn) fn();
}

function menu(): void {
  closeMenuDlg();
  ph = "";
  stopTimers();
  cancelAnimationFrame(_WL);
  _WL = 0;
  clearT();
  $("cd").textContent = "";
  try {
    speechSynthesis.cancel();
  } catch (e) {}
  music("calm");
  ewheel(false);
  jwheel(true);
  setRoundTheme(null, false);
  visIds(["start", "bc", "wheelbox"], 1);
  visIds(["game", "bMenu", "fin", "bNew", "bShareFin"]);
  $("finSt").textContent = "";
  step("s3");
  tpRender();
  if (typeof salottoSync === "function") salottoSync();
}

let FT = 0;
let ACT = 0;
let NXT = 0;

function showNext(): void {
  clearTimeout(NXT);
  NXT = 0;
  showCard();
  $("bNext").textContent = isTiePending()
    ? "SPAREGGIO!"
    : g.i >= g.P.length - 1
      ? g.mode === "full"
        ? "VERSO LA RUOTA DELLE MERAVIGLIE"
        : "FINE ROUND"
      : "PROSSIMA FRASE";
  vis("bNext", 1);
  if (g && g.done && ph === "end") {
    const goAuto = (): void => {
      NXT = 0;
      if (!g || !g.done || ph !== "end" || isHid("bNext")) return;
      const rem = sayRem();
      if (rem > 250) {
        NXT = setTimeout(goAuto, Math.min(rem + 250, 4000));
        return;
      }
      say("Andiamo alla prossima frase.", "S", () => {
        if (g && g.done && ph === "end" && !isHid("bNext")) nextP();
      });
    };
    NXT = setTimeout(goAuto, 5000);
  }
}

function fbSync(): void {
  const out = g.out!;
  [...$("fb").children].forEach(el => {
    const b = el as HTMLButtonElement;
    b.disabled = out.has(+(b.dataset.p || 0));
  });
}

function startFast(p: PoolPhrase): void {
  g.out = new Set();
  g.rv = 0;
  g.order = sh(g.tiles!.map((_, i) => i));
  $("fb").innerHTML = "";
  const elig = fastElig();
  elig.forEach(i => {
    if (!g.cp[i]) {
      const b = mkBtn("✋ " + g.nm[i], () => fbuzz(i));
      b.dataset.p = String(i);
      b.style.background = PC[i % PC.length];
      $("fb").appendChild(b);
    }
  });
  setPh(
    "fastrun",
    p.tie
      ? "Spareggio tra " +
          elig.map(nm).join(", ") +
          "! Le lettere compaiono una alla volta ogni 2 secondi: premi «Do la soluzione» o il tuo nome quando sai la risposta! Chi vince guadagna 1.000 punti. Tema: " +
          p.th +
          "."
      : (p.j === 1
          ? "Round veloce! Le lettere compaiono una alla volta, una ogni 2 secondi. Tocca il tuo nome per risolvere: prima indovini, più punti vinci. Premio +2.000 se indovini tutte e 3 le frasi! "
          : "") +
          "Tema: " +
          p.th +
          ".",
  );
  fastGo();
}

function fastGo(): void {
  clearTimeout(FT);
  FT = setTimeout(fastStep, 2000);
}

function fastStep(): void {
  if (ph !== "fastrun") return;
  const tiles = g.tiles!;
  const n = tiles.length;
  if (cpuTry()) return;
  const rv = g.rv || 0;
  if (rv >= n - 1) {
    fastCancel();
    return;
  }
  const t = tiles[g.order![rv]];
  g.rv = rv + 1;
  t.rv = true;
  g.used.add(t.dataset.l || "");
  tone(880, 0.06, "square", 0, 0.06);
  render();
  if (typeof salottoSync === "function") salottoSync();
  fastGo();
}

function cpuTry(): boolean {
  const d = DF[g.df];
  const tiles = g.tiles!;
  const rv = g.rv || 0;
  const out = g.out!;
  const elig = fastElig();
  const r = tiles.length ? rv / tiles.length : 1;
  for (const i of sh(elig.filter(idx => g.cp[idx] && !out.has(idx)))) {
    if (Math.random() < solveP(r)) {
      g.hid = tiles.length - rv;
      if (Math.random() < d.base + d.k * r) {
        fastWin(i);
        return true;
      }
      out.add(i);
      fx.no();
      if (elig.every(idx => out.has(idx))) {
        fastCancel();
        return true;
      }
      $("msg").textContent = nm(i) + " prova a risolvere e sbaglia: è fuori da questa frase.";
      fbSync();
    }
  }
  return false;
}

function fbuzz(i: number): void {
  if (ph !== "fastrun" || g.out!.has(i) || (g.tie && !g.tie.includes(i))) return;
  clearTimeout(FT);
  g.cur = i;
  g.hid = g.tiles!.length - (g.rv || 0);
  g.prev = "fastrun";
  ph = "sol";
  $("msg").textContent = nm(i) + " prenota! Scrivi la frase.";
  say($("msg").textContent || "");
  mphase();
  ui();
  const ans = $<HTMLInputElement>("ans");
  ans.value = "";
  ans.focus();
}

function fastOut(i: number, w: string): void {
  const out = g.out!;
  out.add(i);
  fx.no();
  if (fastElig().every(idx => out.has(idx))) {
    fastCancel();
    return;
  }
  ph = "fastrun";
  $("msg").textContent = nm(i) + w + ": è fuori da questa frase.";
  say($("msg").textContent || "");
  mphase();
  ui();
  fastGo();
}

function fastWin(i: number): void {
  clearTimeout(FT);
  g.cur = i;
  g.done = true;
  if (!g.tie) g.nextStarter = i;
  const hid = g.hid || 0;
  const b = g.tie ? 0 : 100 * Math.max(1, hid);
  if (!g.fw) g.fw = Array(g.n).fill(0);
  if (!g.tie) g.fw[i] = (g.fw[i] || 0) + 1;
  const sweep = !g.tie && g.fw[i] === 3 ? FAST_SWEEP_BONUS : 0;
  const p = b + WIN_BONUS + sweep;
  g.rs[i] = p;
  g.bank[i] += p;
  g.rw[i]++;
  if (p > g.best[i]) g.best[i] = p;
  ph = "end";
  music(null);
  fan();
  if (typeof crowdPlay === "function") crowdPlay(p >= 5000 ? "crowd_applause_big" : "crowd_applause_win");
  if (g.tie) winFx();
  setTimeout(mphase, 3500);
  const fwMsg = g.tie
    ? nm(i) + " vince lo spareggio e incassa " + loc(p) + " punti!"
    : nm(i) +
      " indovina! +" +
      loc(p) +
      " punti (" +
      loc(b) +
      " dal tabellone + " +
      loc(WIN_BONUS) +
      " bonus round" +
      (sweep ? " + " + loc(sweep) + " premio 3/3" : "") +
      ", " +
      hid +
      " lettere ancora nascoste).";
  $("msg").textContent = fwMsg;
  const fComp = !g.tie && typeof voiceGet === "function" && voiceGet("samira_compliments");
  say(fComp ? "Bravissimo! Ottima soluzione!" : fwMsg, fComp ? "S" : undefined);
  ui();
  showNext();
}

function fastCancel(): void {
  clearTimeout(FT);
  g.done = true;
  if (g.tie) g.tieRetry = true;
  else g.nextStarter = ((g.roundStart != null ? g.roundStart : 0) + 1) % g.n;
  ph = "end";
  fx.bk();
  $("msg").textContent =
    "Nessuno ha indovinato: tabellone annullato, nessun punto. La frase era: " +
    (g.txt || "") +
    "." +
    (g.tie ? " Si va a un altro tabellone di spareggio!" : "");
  say($("msg").textContent || "");
  mphase();
  ui();
  showNext();
}

function startUlt(p: PoolPhrase): void {
  ph = "x";
  g.ultTurns = 0;
  ui();
  const m =
    "Ultimo round! Tema: " +
    p.th +
    ". La conduttrice gira la ruota (5.000 o cifra + 1.000).";
  $("msg").textContent = m;
  mphase();
  clearTimeout(RT);
  say(m, undefined, () => {
    if (g && g.ult && !g.done) {
      ph = "spin";
      spin();
    }
  });
}

function ultValReady(v: number): void {
  g.val = v === 5000 ? 5000 : v + 1000;
  if (v === 5000 && typeof crowdPlay === "function") crowdPlay("crowd_applause_big");
  const desc =
    v === 5000
      ? "È uscito 5.000! Ogni consonante vale 5.000 punti."
      : "È uscito " + v + " (+1.000): ogni consonante vale " + loc(g.val) + " punti!";
  setPh("ultPick", desc + " Tocca a " + nm(g.cur) + ": chiama una lettera.", "S");
}

function ultPick(l: string): void {
  if (!g || !g.ult || g.done || ph !== "ultPick" || g.used.has(l)) return;
  g.used.add(l);
  const txt = g.txt || "";
  const vw = "AEIOU".includes(l);
  const n = [...txt].filter(x => norm(x) === l).length;
  const pts = !vw && n > 0 ? g.val * n : 0;
  if (pts) g.rs[g.cur] += pts;
  if (n > 0) fx.ok();
  else {
    fx.no();
    sadFx();
  }
  if ([...txt].every(x => !isL(x) || g.used.has(norm(x)))) {
    win();
    return;
  }
  const info =
    n > 0
      ? "Ci sono " + n + " " + l + (pts ? " (+" + loc(pts) + " punti)" : " (vocale: 0 punti)") + "."
      : "Nessuna " + l + ".";
  g.ultTurns = (g.ultTurns || 0) + 1;
  ph = "ultSolve";
  const msg = info + " 5 secondi per premere «DO LA SOLUZIONE»!";
  $("msg").textContent = msg;
  say(g.ultTurns === 1 || g.ultTurns === 5 ? msg : info, "S");
  ui();
  startT(5, () => {
    if (g && g.ult && !g.done && ph === "ultSolve") ultNext("Tempo scaduto!");
  });
}

function ultNext(reason?: string): void {
  clearT();
  if (!g || !g.ult || g.done) return;
  g.cur = (g.cur + 1) % g.n;
  turnFx();
  setPh("ultPick", (reason ? reason + " " : "") + "Tocca a " + nm(g.cur) + ": chiama una lettera.", "S");
}

function expBust(reason: string): void {
  g.expRun = false;
  g.expHits = 0;
  g.expNoConsSpoken = false;
  g.rs[g.cur] = 0;
  g.bank[g.cur] = 0;
  fx.bk();
  if (typeof crowdPlay === "function") crowdPlay("crowd_ooh");
  sadFx();
  nextT(reason + " " + nm(g.cur) + " perde tutto il montepremi!");
}

function expPick(l: string): void {
  if (!g || g.done || ph !== "expPick" || !g.expRun || g.used.has(l)) return;
  g.used.add(l);
  const txt = g.txt || "";
  const vw = "AEIOU".includes(l);
  const n = [...txt].filter(x => norm(x) === l).length;
  if (n === 0) {
    expBust("Nessuna " + l + ".");
    return;
  }
  const pts = vw ? 0 : 500 * n;
  if (pts) g.rs[g.cur] += pts;
  fx.ok();
  if ([...txt].every(x => !isL(x) || g.used.has(norm(x)))) {
    win();
    return;
  }
  g.expHits = (g.expHits || 0) + 1;
  const info = "Ci sono " + n + " " + l + (vw ? " (vocale gratis: 0 punti)." : " (+" + loc(pts) + " punti).");
  const consLeft = conPresentLeft();
  const msg = info + (!consLeft ? " Consonanti finite: chiama una vocale o risolvi!" : " Chiama un’altra lettera o risolvi!");
  let spk = info;
  if (!consLeft) {
    if (!g.expNoConsSpoken) {
      g.expNoConsSpoken = true;
      spk = msg;
    }
  } else if (g.expHits === 1 || g.expHits === 4) {
    spk = msg;
  }
  setPh("expPick", msg, "S", spk);
}

function autoMenu(s: number): void {
  clearTimeout(ACT);
  let t = s;
  const tk = (): void => {
    $("cd").textContent = "Ritorno al menu tra " + t + " s…";
    if (t-- <= 0) {
      menu();
      return;
    }
    ACT = setTimeout(tk, 1000);
  };
  tk();
}
