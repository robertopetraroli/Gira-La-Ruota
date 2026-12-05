function setBoard(m?: string): void {
  g.showAll = false;
  g.ending = false;
  g.solTried = new Set();
  visIds(["card", "cmp"]);
  g.fpos = false;
  g.txt = g.F[g.fi].tx;
  markSeen(g.F[g.fi].id);
  g.pend = [];
  clearTimeout(RT);
  setRoundTheme(g.F[g.fi], true);
  build();
  let t = "";
  if (g.fi === 0) {
    g.used = new Set(["R", "S", "T", "E"]);
    g.fq = { c: 3, v: 1 };
    ph = "finalPick";
    t = "Tabellone 1: la CPU scopre R, S, T ed E. Scegli 3 consonanti e 1 vocale: il tempo non scorre finché non le hai scelte. Un solo tentativo.";
  } else if (g.fi === 1) {
    g.used = new Set();
    g.fpos = true;
    const tiles = g.tiles || [];
    tiles.forEach(x => {
      if (x.wf || x.wl) {
        x.rv = true;
        g.used.add(x.dataset.l || "");
      }
    });
    ph = "finalReveal";
    t = "Tabellone 2: la CPU scopre la prima e l’ultima lettera di ogni parola. Un solo tentativo: premi «Do la soluzione» prima che scada il tempo.";
    RT = setTimeout(() => {
      if (ph === "finalReveal") {
        ph = "finalWait";
        ftStart();
        mphase();
        ui();
      }
    }, 900 + tiles.filter(x => x.rv).length * 70);
  } else {
    g.used = new Set();
    g.fq = { c: 99, v: 1 };
    ph = "finalPick";
    ftStart();
    t = "Tabellone 3: chiama le lettere una alla volta (una sola vocale). Ogni lettera sbagliata toglie 3 secondi. Un solo tentativo: premi «Do la soluzione» quando vuoi.";
  }
  $("msg").textContent = (m ? m + " " : "") + t;
  say($("msg").textContent || "");
  $<HTMLInputElement>("ans").value = "";
  mphase();
  ui();
}

function startFinal(): void {
  const b = g.bank;
  const m = Math.max(...b);
  const w = b.indexOf(m);
  g.w = w;
  g.cur = w;
  g.final = true;
  g.fast = false;
  g.ult = false;
  g.exp = false;
  g.expRun = false;
  g.jh = -1;
  ewheel(false);
  jwheel(false);
  g.done = false;
  g.last = false;
  g.passCount = 0;
  g.solTried = new Set();
  g.pz = sh(PRZ.slice()).slice(0, 3);
  g.sv = [false, false, false];
  g.fi = 0;
  g.fails = 0;
  g.cho = null;
  g.pzN = 0;
  g.rev = new Set();
  g.tl = 120000;
  g.tOn = false;
  g.pend = [];
  visIds(["bc", "fin", "tm", "tt"], 1);
  visIds(["bNext", "wheelbox", "bNew", "bShareFin"]);
  $("fe").innerHTML = "";
  $("fr").innerHTML = "";
  $("finSt").textContent = "";
  setRoundTheme(g.F[0], true);
  clearInterval(FI);
  clearT();
  ftBar();
  $("tt").textContent = "Il tempo parte dopo la scelta delle lettere.";
  $("fm").textContent =
    "Ruota delle Meraviglie! " +
    nm(w) +
    " (" +
    loc(m) +
    " punti): tre tabelloni in 2 minuti. Un solo tentativo per tabellone; ogni tabellone indovinato sblocca il premio corrispondente.";
  setBoard();
}

let AVT = 0;

function diffHtml(a: string, sl: string): [string, string] {
  const nz = (w: string): string => [...w].filter(isL).map(norm).join("");
  const S = sl.split(/\s+/).filter(Boolean);
  const A = a.split(/\s+/).filter(Boolean);
  const ss = new Set(S.map(nz));
  const as = new Set(A.map(nz));
  return [
    A.map(w => '<span class="' + (ss.has(nz(w)) ? "okw" : "badw") + '">' + esc(w) + "</span>").join(" "),
    S.map(w => '<span class="' + (as.has(nz(w)) ? "okw" : "missw") + '">' + esc(w) + "</span>").join(" "),
  ];
}

function fakeWrong(): string {
  const txt = g.txt || "";
  const w = txt.split(" ");
  const pl = mkPool(new Set(allKeys())).flatMap(q => q.tx.split(" ")).filter(x => x.length > 2 && !w.includes(x));
  const o = w.slice();
  const k = Math.max(1, Math.floor(w.length / 3));
  for (let i = 0; i < k; i++) o[Math.floor(Math.random() * o.length)] = pl[Math.floor(Math.random() * pl.length)] || "XYZ";
  const res = o.join(" ");
  return isMatch(res, txt) ? "RISPOSTA NON CORRETTA" : res;
}

function review(ok: boolean, a: string, why: string): void {
  try {
    RC && RC.abort();
  } catch (e) {}
  ftPause();
  clearTimeout(RT);
  ph = "review";
  g.showAll = true;
  const k = g.fi + 1;
  const cpu = g.cp && g.cp[g.cur];
  const head =
    why === "time"
      ? "Tempo scaduto! Ecco la soluzione del tabellone."
      : ok
        ? (why === "complete" ? "Tabellone completo! Premio " : "Esatto! Premio ") + k + " sbloccato."
        : why === "skip"
          ? "Tabellone saltato: premio " + k + " perso."
          : "Soluzione sbagliata: premio " + k + " perso.";
  $("msg").textContent = head;
  say(head);
  if (ok && typeof crowdPlay === "function") crowdPlay("crowd_applause_win");
  let h = "";
  const txt = g.txt || "";
  if (a && !ok) {
    const d = diffHtml(a, txt);
    h += "<b>" + (cpu ? nm(g.cur) + " ha risposto: " : "La tua risposta: ") + "</b>" + d[0] + "<br><b>Soluzione: </b>" + d[1];
  } else {
    const d = diffHtml(txt, txt);
    h += "<b>Soluzione: </b>" + d[0];
  }
  $("cmp").innerHTML = h;
  vis("cmp", 1);
  showCard(g.F[g.fi]);
  mphase();
  ui();
  clearTimeout(AVT);
  if (cpu) {
    AVT = setTimeout(() => {
      if (ph === "review") avanti();
    }, Math.max(6500, sayRem() + 1200));
  }
}

function avanti(): void {
  if (ph !== "review") return;
  clearTimeout(AVT);
  visIds(["cmp", "card"]);
  g.showAll = false;
  if (g.ending) {
    g.ending = false;
    finalPrizes("Tempo scaduto! Non si può più dare la soluzione.");
    return;
  }
  nextBoard("");
}

function revealRest(): void {
  const rev = g.rev || (g.rev = new Set<number>());
  const sv = g.sv || [];
  const pz = g.pz || [];
  const left = [0, 1, 2].filter(k => sv[k] && k !== g.cho && !rev.has(k));
  if (!left.length) {
    finalEnd();
    return;
  }
  ph = "reveal";
  const kept = g.cho != null ? pz[g.cho] : 0;
  prizeUI();
  ui();
  let i = 0;
  const step = (): void => {
    if (ph !== "reveal") return;
    if (i >= left.length) {
      finalEnd();
      return;
    }
    const k = left[i];
    const intro = i === 0 ? "Vediamo cosa lascia qua…" : "Avrà fatto bene ad accettare?";
    $("msg").textContent = intro;
    say(intro, undefined, () => {
      if (ph !== "reveal") return;
      rev.add(k);
      fx.ok();
      const v = pz[k];
      prizeUI();
      const c =
        v > kept
          ? "Che peccato: nel premio " + (k + 1) + " c’erano " + loc(v) + " punti!"
          : "Premio " + (k + 1) + ": " + loc(v) + " punti. Ha fatto bene ad accettare!";
      $("msg").textContent = c;
      i++;
      say(c, undefined, step);
    });
  };
  RT = setTimeout(step, 500);
}

function nextBoard(m?: string): void {
  try {
    RC && RC.abort();
  } catch (e) {}
  g.fi++;
  if (g.fi > 2) {
    finalPrizes();
    return;
  }
  setBoard(m);
}

function startReveal(): void {
  ph = "finalReveal";
  const L = (g.pend || []).slice();
  g.pend = [];
  const intro = "Ora scopro le lettere scelte…";
  $("msg").textContent = intro;
  mphase();
  ui();
  let i = 0;
  const txt = g.txt || "";
  const st = (): void => {
    if (ph !== "finalReveal") return;
    if (i >= L.length) {
      ph = "finalWait";
      $("msg").textContent = "Il tempo parte ora! Premi «Do la soluzione» prima che scada.";
      say($("msg").textContent || "");
      ftStart();
      mphase();
      ui();
      return;
    }
    const l = L[i++];
    g.used.add(l);
    const n = [...txt].filter(x => norm(x) === l).length;
    if (n > 0) fx.ok();
    else fx.no();
    if ([...txt].every(x => !isL(x) || g.used.has(norm(x)))) {
      if (g.sv) g.sv[g.fi] = true;
      review(true, "", "complete");
      return;
    }
    $("msg").textContent = n > 0 ? "Ci sono " + n + " " + l + "." : "Nessuna " + l + ".";
    ui();
    say($("msg").textContent || "", "S", st);
  };
  say(intro, undefined, st);
}

function fpick(l: string): void {
  const pend = g.pend!;
  const fq = g.fq!;
  if (ph !== "finalPick" || g.used.has(l) || pend.includes(l)) return;
  const vw = "AEIOU".includes(l);
  if (vw ? fq.v <= 0 : fq.c <= 0) return;
  if (g.cp[g.cur] && !AIRUN) return;
  if (vw) fq.v--;
  else fq.c--;
  if (g.fi === 0) {
    pend.push(l);
    fx.ok();
    if (fq.c <= 0 && fq.v <= 0) {
      startReveal();
      return;
    }
    $("msg").textContent =
      "Scelte: " +
      pend.join(", ") +
      ". Ancora " +
      fq.c +
      (fq.c === 1 ? " consonante e " : " consonanti e ") +
      fq.v +
      (fq.v === 1 ? " vocale." : " vocali.");
    say(l, "S");
    ui();
    return;
  }
  g.used.add(l);
  const txt = g.txt || "";
  const n = [...txt].filter(x => norm(x) === l).length;
  if (n > 0) fx.ok();
  else fx.no();
  if ([...txt].every(x => !isL(x) || g.used.has(norm(x)))) {
    if (g.sv) g.sv[g.fi] = true;
    review(true, "", "complete");
    return;
  }
  if (n === 0) ftHit(3);
  if (ph !== "finalPick") return;
  const m = n > 0 ? "Ci sono " + n + " " + l + "." : "Nessuna " + l + ". −3 secondi.";
  $("msg").textContent = m + (fq.v ? " Vocale disponibile: 1." : " Vocale usata.");
  let spk3 = m;
  if (n === 0 && !g.minus3Spoken && typeof voiceGet === "function" && voiceGet("samira_minus_3s")) {
    g.minus3Spoken = true;
    spk3 = "Lettera assente: meno tre secondi!";
  }
  say(spk3, "S");
  ui();
}

function prizeUI(): void {
  const F = $("fe");
  F.innerHTML = "";
  const sv = g.sv!;
  const pz = g.pz!;
  const rev = g.rev!;
  [0, 1, 2].forEach(k => {
    const isRev = rev.has(k);
    const b = mkBtn(
      (sv[k] ? "🎁 Busta " : "🔒 Busta ") + (k + 1) + (isRev ? ": " + loc(pz[k]) : ""),
      () => pickPrize(k),
    );
    b.disabled = ph !== "prize" || !sv[k] || isRev;
    F.appendChild(b);
  });
  if (g.cho != null && ph === "prize") {
    F.appendChild(
      mkBtn("✅ TIENI LA BUSTA " + (g.cho + 1) + " (" + loc(pz[g.cho]) + ")", keepPrize, "alt"),
    );
  }
}

function finalPrizes(tm?: string): void {
  ftPause();
  clearTimeout(RT);
  clearT();
  try {
    RC && RC.abort();
  } catch (e) {}
  const n = g.sv!.filter(Boolean).length;
  g.cho = null;
  g.pzN = 0;
  g.rev = new Set();
  vis("bc");
  if (!n) {
    finalEnd((tm ? tm + " " : "") + "Nessun tabellone indovinato: nessun premio.");
    return;
  }
  ph = "prize";
  $("msg").textContent = "Scegli una busta!";
  $("fm").textContent =
    (tm ? tm + " " : "") +
    nm(g.w!) +
    ": " +
    n +
    (n > 1 ? " tabelloni indovinati" : " tabellone indovinato") +
    ". Scegli una delle buste sbloccate" +
    (n > 1 ? "; potrai cambiarla con un’altra." : ".");
  say($("fm").textContent || "");
  prizeUI();
  ui();
}

function pickPrize(k: number): void {
  const sv = g.sv!;
  const pz = g.pz!;
  const rev = g.rev!;
  if (ph !== "prize" || !sv[k] || rev.has(k)) return;
  if (g.cp[g.w!] && !AIRUN) return;
  const prev = g.cho != null ? pz[g.cho] : null;
  const step = g.pzN || 0;
  ph = "x";
  prizeUI();
  ui();
  const intro =
    step === 0
      ? "Vediamo cosa ha trovato!"
      : step === 1
        ? (prev || 0) <= 5000
          ? "Avrà fatto bene a cambiare?"
          : "Vediamo se migliora la situazione, quanto ci sarà?"
        : "Vediamo cosa troverà!";
  $("msg").textContent = intro;
  clearTimeout(RT);
  say(intro, undefined, () => {
    if (!g || g.done || ph !== "x") return;
    g.cho = k;
    rev.add(k);
    g.pzN = step + 1;
    const v = pz[k];
    const left = [0, 1, 2].filter(j => sv[j] && !rev.has(j)).length;
    let resMsg = "";
    let tone: string | undefined;
    if (step === 0) {
      fx.ok();
      resMsg =
        "Busta " +
        (k + 1) +
        ": " +
        loc(v) +
        " punti! " +
        (left ? "Vuoi cambiare busta o tenere questo premio?" : "Non ci sono altre buste tra cui scegliere.");
    } else if (step === 1) {
      if (v > (prev || 0)) {
        fx.ok();
        if (typeof crowdPlay === "function") crowdPlay(v >= 15000 ? "crowd_applause_big" : "crowd_applause_win");
        winFx();
        tone = "joy";
        resMsg = "Bravo/a, hai fatto bene! Hai trovato " + loc(v) + " punti!";
      } else {
        fx.no();
        if (typeof crowdPlay === "function") crowdPlay("crowd_ooh");
        sadFx();
        tone = "sad";
        resMsg = "Peccato, hai trovato una cifra più bassa! Qui ci sono " + loc(v) + " punti.";
      }
      if (left) resMsg += " Che vuoi fare, vuoi cambiare?";
    } else {
      if (v > (prev || 0)) {
        fx.ok();
        fan();
        if (typeof crowdPlay === "function") crowdPlay("crowd_applause_big");
        winFx();
        party();
        tone = "joy";
        resMsg = "Bravissimo/a, hai fatto benissimo. Complimenti! Hai vinto " + loc(v) + " punti!";
      } else {
        fx.no();
        if (typeof crowdPlay === "function") crowdPlay("crowd_ooh");
        sadFx(4500);
        tone = "sad";
        resMsg =
          "Peccato, non è stata la scelta migliore. Ma ti aspettiamo alla prossima puntata per riprovarci! Non ti demoralizzare e goditi la cifra che hai vinto nel corso della partita!";
      }
    }
    $("msg").textContent = resMsg;
    $("fm").textContent = "Busta " + (k + 1) + ": " + loc(v) + " punti!";
    if (step >= 2) {
      g.bank[g.w!] += v;
      prizeUI();
      ui();
      say(resMsg, tone, () => {
        if (g && !g.done) finalEnd(resMsg, true);
      });
      return;
    }
    say(resMsg, tone);
    ph = "prize";
    prizeUI();
    ui();
  });
}

function keepPrize(): void {
  const w = g.w!;
  if (ph !== "prize" || g.cho == null) return;
  if (g.cp[w] && !AIRUN) return;
  g.bank[w] += g.pz![g.cho];
  revealRest();
}

function finalEnd(m?: string, quiet?: boolean): void {
  ftPause();
  clearTimeout(RT);
  clearT();
  clearTimeout(AIT);
  sayClear();
  ph = "end2";
  g.done = true;
  music(null);
  const w = g.w!;
  const pz = g.pz!;
  const sv = g.sv!;
  const p = g.cho != null ? pz[g.cho] : 0;
  const tot = g.bank[w] || 0;
  const prev = Math.max(0, tot - p);
  if (p > 0) {
    g.fp[w] += p;
    if (!quiet) {
      fan();
      if (typeof crowdPlay === "function") crowdPlay(p >= 15000 ? "crowd_applause_big" : "crowd_applause_win");
    }
  } else if (!quiet) fx.bk();
  setTimeout(mphase, 3500);
  $("fe").innerHTML = "";
  const outro = "Grazie a tutti per aver seguito il programma, vi aspettiamo alla prossima partita!";
  const totTxt =
    p > 0 && prev > 0
      ? nm(w) +
        ": " +
        loc(p) +
        " punti alla Ruota delle Meraviglie + " +
        loc(prev) +
        " delle manche precedenti = montepremi totale " +
        loc(tot) +
        " punti!"
      : nm(w) + " conclude con un montepremi totale di " + loc(tot) + " punti!";
  const totSpk =
    p > 0 && prev > 0 && !quiet
      ? nm(w) +
        " porta a casa " +
        loc(p) +
        " punti alla Ruota delle Meraviglie, per un montepremi totale di " +
        loc(tot) +
        " punti!"
      : nm(w) + " conclude con un montepremi totale di " + loc(tot) + " punti!";
  $("msg").textContent = outro;
  $("fm").textContent = (m ? m + " " : "") + totTxt;
  const endAuto = (): void => {
    if (g && g.mode !== "full" && ph === "end2") autoMenu(10);
  };
  if (LANG === "it" && typeof voiceGet === "function" && voiceGet("fin_outro")) {
    say((!quiet && m ? m + " " : "") + totSpk, undefined, () => {
      if (g && ph === "end2") say(outro, undefined, endAuto);
    });
  } else {
    say((!quiet && m ? m + " " : "") + totSpk + " " + outro, undefined, endAuto);
  }
  let lb = "";
  if (g.mode === "full" && !g.saved) {
    g.saved = true;
    const ok = lbAdd();
    lb =
      "<p><b>🏆 Classifica generale</b><br>" +
      lbHtml(10) +
      (ok ? "" : "<br><small>(classifica non salvabile su questo dispositivo)</small>") +
      "</p>";
  }
  $("fr").innerHTML =
    "<p>Premi: " +
    pz
      .map(
        (x, k) =>
          k + 1 + " = " + loc(x) + (k === g.cho ? " ✓" : "") + (sv[k] ? "" : " (non sbloccato)"),
      )
      .join(" · ") +
    "</p><p><b>Classifica della partita</b><br>" +
    rank() +
    "</p>" +
    lb;
  $("finSt").textContent = "";
  visIds(["bShareFin", "bNew"], 1);
  ui();
  if (p > 0 && !quiet) party();
}
