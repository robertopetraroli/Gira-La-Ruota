let _salottoLast = "";

function openSalotto(): void {
  try {
    if (window.parent && window.parent !== window) {
      window.parent.postMessage({ type: "giralaruota:salotto:open" }, window.location.origin);
      return;
    }
  } catch (e) {}
  openConfirm("La modalità Sala amici (QR) funziona nell'app online Gira la ruota.", () => {}, "OK", "Chiudi");
}

function salottoBoardMask(): string[][] {
  if (!g || !g.txt) return [];
  const showAll = !!(g.done || g.showAll);
  const useTileRv = !!(g.fast || g.fpos);
  const tiles = g.tiles || [];
  let ti = 0;
  return layout(g.txt)
    .filter(r => r.length > 0)
    .map(row => {
      const cells: string[] = [];
      for (let i = 0; i < row.length; i++) {
        const ch = row[i];
        if (ch === " ") {
          cells.push(" ");
        } else if (!isL(ch)) {
          cells.push(ch);
        } else {
          const tile = tiles[ti++];
          const rev = showAll || (useTileRv ? !!(tile && tile.rv) : g.used.has(norm(ch)));
          cells.push(rev ? ch.toUpperCase() : "_");
        }
      }
      return cells;
    });
}

function salottoSync(force?: boolean): void {
  try {
    if (!window.parent || window.parent === window) return;
  } catch (e) {
    return;
  }
  const inGame = !!g && !isHid("game");
  const snap = inGame
    ? {
        inGame: true,
        phase: ph,
        lab: ($("cat") && $("cat").textContent) || g.lab || "",
        cur: g.cur,
        n: g.n,
        names: g.nm.slice(0, g.n),
        cp: g.cp.slice(0, g.n),
        rs: g.rs.slice(0, g.n),
        bank: g.bank.slice(0, g.n),
        val: g.val || 0,
        used: [...g.used],
        pend: (g.pend || []).slice(),
        fq: g.fq ? { c: g.fq.c, v: g.fq.v } : null,
        canBuyVowel: !$<HTMLButtonElement>("bVow").disabled && !isHid("bVow"),
        canSolve: !$<HTMLButtonElement>("bSol").disabled && !isHid("bSol"),
        solUsed: !g.ult && !g.tie && !g.expRun && g.solTried.has(g.cur),
        last: !!g.last,
        fast: !!g.fast,
        ult: !!g.ult,
        expRun: !!g.expRun,
        final: !!g.final,
        fi: g.fi,
        jh: g.jh,
        out: g.out ? [...g.out] : [],
        tie: g.tie ? g.tie.slice() : null,
        done: !!g.done,
        sv: g.sv ? g.sv.slice() : [],
        rev: g.rev ? [...g.rev] : [],
        cho: g.cho != null ? g.cho : null,
        pz: g.pz ? g.pz.slice() : [],
        msg: ($("msg") && $("msg").textContent) || "",
        conLeft: conPresentLeft(),
        vowLeft: vowPresentLeft(),
        boardMask: salottoBoardMask(),
        lang: LANG,
      }
    : { inGame: false };
  const sig = JSON.stringify(snap);
  if (!force && sig === _salottoLast) return;
  _salottoLast = sig;
  try {
    window.parent.postMessage({ type: "giralaruota:salotto:state", state: snap }, window.location.origin);
  } catch (e) {}
}

function salottoHandleMsg(e: MessageEvent): void {
  if (!e || e.source !== window.parent || e.origin !== window.location.origin) return;
  const d = e.data;
  if (!d || typeof d !== "object") return;
  if (d.type === "salotto:requestState") {
    salottoSync(true);
    return;
  }
  if (d.type === "salotto:startMatch") {
    const names = Array.isArray(d.names) ? d.names.map((x: unknown) => String(x || "").trim()).filter(Boolean) : [];
    if (!names.length) return;
    const cpuCount = Math.max(0, Math.min(10 - names.length, Number(d.cpuCount) || 0));
    const diff = d.cpuDiff === 0 || d.cpuDiff === 2 ? d.cpuDiff : 1;
    const allNames = names.slice();
    const cp = allNames.map(() => false);
    const pool = sh(CPU.slice());
    for (let i = 0; i < cpuCount; i++) {
      allNames.push(pool[i % pool.length] + (i >= pool.length ? " " + (i + 1) : "") + " 🤖");
      cp.push(true);
    }
    try {
      endIntro();
    } catch (err) {}
    SAVED = { n: allNames.length, ns: allNames, cp, df: diff };
    go(allNames.length, allNames, cp, diff, "full");
    salottoSync(true);
    return;
  }
  if (d.type === "salotto:cmd" && g && !isHid("game")) {
    const seat = Number(d.seatIndex);
    const cmd = d.cmd;
    if (!cmd || typeof cmd !== "object" || !Number.isInteger(seat) || seat < 0 || seat >= g.n || g.cp[seat]) return;
    if (cmd.action === "buzz") {
      if (ph === "fastrun") fbuzz(seat);
      salottoSync(true);
      return;
    }
    if (cmd.action === "next") {
      if (ph === "review" && g.cur === seat) avanti();
      else if (ph === "end" && !isHid("bNext")) nextP();
      salottoSync(true);
      return;
    }
    if (g.cur !== seat) return;
    switch (cmd.action) {
      case "spin":
        tapWheel();
        break;
      case "pickLetter": {
        const L = norm(String(cmd.letter || "")).slice(0, 1);
        if (!/^[A-Z]$/.test(L)) break;
        if (ph === "finalPick") fpick(L);
        else if (ph === "ultPick") ultPick(L);
        else if (ph === "expPick") expPick(L);
        else if (ph === "cons" || ph === "vow") pick(L);
        break;
      }
      case "buyVowel":
        buyV();
        break;
      case "solveStart":
        solveUI();
        break;
      case "solveSubmit":
        if (ph === "sol") {
          const ans = $<HTMLInputElement>("ans");
          if (ans) ans.value = String(cmd.text || "").slice(0, 120);
          solve();
        }
        break;
      case "solveCancel":
        cancelS();
        break;
      case "pass":
        lastPass();
        break;
      case "jolly":
        if (cmd.use) useJ();
        else applyPen();
        break;
      case "prizePick":
        pickPrize(Number(cmd.index));
        break;
      case "prizeKeep":
        keepPrize();
        break;
    }
    salottoSync(true);
  }
}

try {
  window.addEventListener("message", salottoHandleMsg);
} catch (e) {}
