const CAPS = [12, 14, 14, 12];

interface LayoutBranch {
  c: number;
  l: [number, string][];
}

function layout(txt: string): string[] {
  const w = txt.split(" ");
  const n = w.length;
  const memo: Record<number, LayoutBranch | null> = {};
  const go = (i: number, r: number): LayoutBranch | null => {
    if (i === n) return { c: 0, l: [] };
    if (r > 3) return null;
    const k = i * 4 + r;
    if (k in memo) return memo[k];
    let best: LayoutBranch | null = null;
    for (let j = i + 1; j <= n; j++) {
      const ln = w.slice(i, j).join(" ");
      if (ln.length > CAPS[r]) break;
      const sub = go(j, r + 1);
      if (!sub) continue;
      const c = (CAPS[r] - ln.length) ** 2 + sub.c;
      if (!best || c < best.c) best = { c, l: [[r, ln], ...sub.l] };
    }
    return (memo[k] = best);
  };
  let best: { key: number; l: [number, string][] } | null = null;
  for (let st = 0; st < 4; st++) {
    const o = go(0, st);
    if (!o) continue;
    const u = o.l.length;
    const key = u * 1e6 + Math.abs(st - Math.floor((4 - u) / 2)) * 1e4 + o.c;
    if (!best || key < best.key) best = { key, l: o.l };
  }
  const rows = ["", "", "", ""];
  if (best) best.l.forEach(([r, t]) => { rows[r] = t; });
  else {
    let r = 0;
    let cur = "";
    w.forEach(x => {
      const cap = CAPS[Math.min(r, 3)];
      if (cur && (cur + " " + x).length > cap) {
        if (r < 3) {
          rows[r] = cur;
          r++;
          cur = x;
        } else {
          cur = (cur + " " + x).slice(0, cap);
        }
      } else {
        cur = cur ? cur + " " + x : x;
      }
    });
    if (cur) {
      rows[Math.min(r, 3)] = rows[Math.min(r, 3)]
        ? (rows[Math.min(r, 3)] + " " + cur).slice(0, CAPS[3])
        : cur.slice(0, CAPS[Math.min(r, 3)]);
    }
  }
  return rows;
}

function fsz(): void {
  const B = $("board");
  const w = B && B.clientWidth;
  if (typeof w === "number" && w > 0) {
    B.style.setProperty("--fs", Math.max(11, Math.min(52, Math.floor((w / 14) * 0.66))) + "px");
  }
}

function build(): void {
  const B = $("board");
  B.innerHTML = "";
  g.tiles = [];
  B.style.gridTemplateColumns = "repeat(14,minmax(0,1fr))";
  layout(g.txt || "").forEach((tx, r) => {
    const cap = CAPS[r];
    const off = (14 - cap) / 2;
    const pd = Math.floor((cap - tx.length) / 2);
    const fl: Record<number, number> = {};
    let ps = 0;
    tx.split(" ").forEach(w => {
      const ix: number[] = [];
      for (let q = 0; q < w.length; q++) if (isL(w[q])) ix.push(ps + q);
      if (ix.length) {
        fl[ix[0]] = 1;
        fl[ix[ix.length - 1]] = (fl[ix[ix.length - 1]] || 0) | 2;
      }
      ps += w.length + 1;
    });
    for (let c = 0; c < 14; c++) {
      const t = mkEl("div") as TileElement;
      const k = c - off;
      if (k < 0 || k >= cap) t.className = "nc";
      else {
        const ch = tx[k - pd];
        if (!ch || ch === " ") t.className = "bl";
        else {
          t.className = "t";
          if (isL(ch)) {
            t.innerHTML = '<div class="f"><div class="fr"></div><div class="bk">' + ch + "</div></div>";
            t.dataset.l = norm(ch);
            t.rv = false;
            const flg = fl[k - pd] || 0;
            t.wf = !!(flg & 1);
            t.wl = !!(flg & 2);
            g.tiles!.push(t);
          } else {
            t.innerHTML = '<div class="pn">' + ch + "</div>";
          }
        }
      }
      B.appendChild(t);
    }
  });
  fsz();
}

function hostFx(cls: string, ms: number, key: "_TPT" | "_WNT" | "_SDT"): void {
  const h = $("host");
  if (!h) return;
  h.classList.remove("sad", "win", "tap");
  void h.offsetWidth;
  h.classList.add(cls);
  clearTimeout(window[key]);
  window[key] = setTimeout(() => h.classList.remove(cls), ms);
}
const tap = (): void => hostFx("tap", 1650, "_TPT");

function turnFx(): void {
  const b = $("board");
  if (!b) return;
  b.classList.remove("turn-fx");
  void b.offsetWidth;
  b.classList.add("turn-fx");
}

function render(): void {
  const fp = g.final && g.fi >= 0 && g.F && g.F[g.fi];
  $("cat").textContent = g.final
    ? "FINALE · RUOTA DELLE MERAVIGLIE" +
      (fp && ["sol", "finalPick", "finalWait", "finalReveal", "review"].includes(ph)
        ? " · TABELLONE " + (g.fi + 1) + "/3" + (fp.th ? " · " + fp.th.toUpperCase() : "")
        : "")
    : g.lab || "";
  $("ref").textContent = "";
  let k = 0;
  (g.tiles || []).forEach(t => {
    const on = !!(g.done || g.showAll || (g.fast || g.fpos ? t.rv : g.used.has(t.dataset.l || "")));
    if (on && !t.classList.contains("r")) {
      const dl = 500 + k++ * 150;
      t.style.transitionDelay = dl + "ms";
      setTimeout(() => {
        if (t.classList.contains("r")) {
          t.classList.add("flash");
          fx.flip();
          setTimeout(() => t.classList.remove("flash"), 1200);
        }
      }, dl);
    }
    t.classList.toggle("r", on);
  });
  if (k) tap();
  const pIdx = g.final ? [g.w != null ? g.w : g.cur] : [...Array(g.n).keys()];
  $("sc").innerHTML = pIdx
    .map(
      i =>
        '<div class="p' +
        (i === g.cur && !g.done && (!g.fast || ph === "sol") ? " on" : "") +
        '"><div class="nme">' +
        (i === g.cur && !g.done && (!g.fast || ph === "sol") ? "▶ " : "") +
        esc(g.nm[i]) +
        (g.jh === i ? " 🃏" : "") +
        '</div><div class="amt" style="background:' +
        PC[i % PC.length] +
        '">' +
        loc(g.rs[i]) +
        "</div><small>Totale " +
        loc(g.bank[i]) +
        "</small></div>",
    )
    .join("");
}

function setRoundTheme(p: { k?: number | string; tk?: string } | null, isFinal: boolean): void {
  if (!p && !isFinal) {
    document.body.classList.remove("in-round");
    document.body.removeAttribute("data-ctx");
    return;
  }
  document.body.classList.add("in-round");
  let ctx = "custom";
  if (isFinal) ctx = "final";
  else if (p && p.k === "f") ctx = "fast";
  else if (p && p.k === "u") ctx = "ult";
  else if (p && p.k === "a") ctx = "ani";
  else if (p && p.k === "e") ctx = "exp";
  else if (p && p.tk && /^(bib|spo|att|not|usa|mob|agg|ani|cin|lin|geo|cib)$/.test(p.tk)) {
    ctx = p.tk;
  }
  document.body.setAttribute("data-ctx", ctx);
}

function party(): void {
  const c = mkEl("div", "cf fix");
  const cols = ["#ff3b5c", "#ff9f1c", "#ffd60a", "#2ec4b6", "#4361ee", "#b5179e", "#ffffff"];
  for (let i = 0; i < 90; i++) {
    const e = mkEl("i");
    e.style.left = Math.random() * 100 + "%";
    e.style.background = cols[i % 7];
    e.style.animationDuration = 2.4 + Math.random() * 3.2 + "s";
    e.style.animationDelay = Math.random() * 2.6 + "s";
    c.appendChild(e);
  }
  document.body.appendChild(c);
  setTimeout(() => {
    try { c.remove(); } catch (e) {}
  }, 8500);
}

const winFx = (): void => hostFx("win", 2300, "_WNT");
const sadFx = (ms?: number): void => hostFx("sad", ms || 2000, "_SDT");
