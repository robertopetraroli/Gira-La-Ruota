const LBK = "rb_classifica_v1";

function lbGet(): Record<string, LeaderboardEntry> { return jGet<Record<string, LeaderboardEntry>>(LBK, {}); }
function lbSet(o: Record<string, LeaderboardEntry>): boolean { return jSet(LBK, o); }

let LBS: LeaderboardSortKey = "pts";

function lbAdd(): boolean {
  const lb = lbGet();
  const mx = Math.max(...g.bank);
  g.nm.forEach((n, i) => {
    if (g.cp[i]) return;
    const pts = Math.max(0, +g.bank[i] || 0);
    const k = n.trim().toLowerCase();
    const e: LeaderboardEntry = lb[k] || {
      name: n.trim(),
      pts: 0,
      games: 0,
      wins: 0,
      rw: 0,
      best: 0,
      fp: 0,
      last: 0,
    };
    e.name = n.trim();
    e.pts = Math.max(0, (+e.pts || 0) + pts);
    e.games = (+e.games || 0) + 1;
    if (mx > 0 && g.bank[i] === mx) e.wins = (+e.wins || 0) + 1;
    e.rw = (+e.rw || 0) + Math.max(0, +(g.rw ? g.rw[i] : 0) || 0);
    e.best = Math.max(+e.best || 0, +(g.best ? g.best[i] : 0) || 0);
    e.fp = (+e.fp || 0) + Math.max(0, +(g.fp ? g.fp[i] : 0) || 0);
    e.last = Date.now();
    lb[k] = e;
  });
  return lbSet(lb);
}

function lbHtml(top: number, sk?: LeaderboardSortKey): string {
  const s: LeaderboardSortKey = sk || LBS;
  const a = Object.values(lbGet()).sort((x, y) => (y[s] || 0) - (x[s] || 0) || (y.pts || 0) - (x.pts || 0));
  return a.length
    ? a
        .slice(0, top)
        .map((e, i) => {
          const md = i < 3 ? ["🥇", "🥈", "🥉"][i] : i + 1 + "°";
          const w = e.wins || 0;
          const rw = e.rw || 0;
          const bs = e.best || 0;
          const fp = e.fp || 0;
          return (
            '<div class="lbr"><b>' +
            md +
            " " +
            esc(e.name) +
            "</b>: <b>" +
            loc(e.pts || 0) +
            '</b><span class="lbs">' +
            TR(
              e.games +
                (e.games === 1 ? " partita" : " partite") +
                " · " +
                w +
                (w === 1 ? " vittoria" : " vittorie") +
                " · " +
                rw +
                " manche · Record: " +
                loc(bs) +
                " · Finale: " +
                loc(fp),
            ) +
            "</span></div>"
          );
        })
        .join("")
    : TR("Nessun punteggio registrato.");
}

function renderLB(msg?: string): void {
  const v = $("lbv");
  v.innerHTML = "";
  const h = mkEl("div");
  h.innerHTML = "<b>" + TR("🏆 Classifica generale") + "</b>";
  v.appendChild(h);

  const tabs = mkEl("div", "lbt");
  (
    [
      ["pts", "Punti"],
      ["wins", "Vittorie"],
      ["best", "Record"],
      ["fp", "Finale"],
    ] as [LeaderboardSortKey, string][]
  ).forEach(([k, lb]) =>
    tabs.appendChild(
      mkBtn(TR(lb), () => {
        LBS = k;
        renderLB();
      }, "chip" + (LBS === k ? " on" : "")),
    ),
  );
  v.appendChild(tabs);

  const list = mkEl("div");
  list.innerHTML = lbHtml(20, LBS);
  v.appendChild(list);

  const bar = mkEl("div", "lbt");
  const fi = mkIn("file", "", "", "hid");
  fi.accept = ".json";
  fi.onchange = impLB;
  const bR = mkBtn(TR("🗑 Azzera classifica"), () => resetLB(bR), "alt");
  bar.append(
    mkBtn(TR("📤 Esporta"), expLB, "alt"),
    mkBtn(TR("📥 Importa"), () => fi.click(), "alt"),
    fi,
    mkBtn(TR("📋 Condividi"), () => {
      void shareLB();
    }, "alt"),
    bR,
  );
  v.appendChild(bar);

  const st = mkEl("small", "edst" + (msg ? " ok" : ""), msg);
  st.id = "lbst";
  v.appendChild(st);
}

function showLB(): void {
  const show = isHid("lbv");
  if (show) renderLB();
  vis("lbv", show);
}

function resetLB(_btn?: HTMLElement): void {
  openConfirm("Sei sicuro di voler azzerare la classifica generale?", () => {
    lbSet({});
    renderLB(TR("Classifica azzerata."));
  });
}

function expLB(): void {
  const data = { v: 1, ts: Date.now(), lb: lbGet(), hist: hist() };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const a = mkEl("a");
  a.href = URL.createObjectURL(blob);
  a.download = "gira-la-ruota-salvataggio.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1500);
  stSet("lbst", TR("Salvataggio esportato!"));
}

function impLB(ev: Event): void {
  const inp = ev.target as HTMLInputElement;
  const fl = inp.files && inp.files[0];
  if (!fl) return;
  const r = new FileReader();
  r.onload = () => {
    try {
      const o = JSON.parse(String(r.result || ""));
      const src = o && typeof o === "object" && o.lb && typeof o.lb === "object" ? o.lb : o;
      if (!src || typeof src !== "object" || Array.isArray(src)) throw new Error("invalid");
      const cur = lbGet();
      let n = 0;
      for (const [k, rawV] of Object.entries(src as Record<string, Partial<LeaderboardEntry>>)) {
        if (!rawV || typeof rawV !== "object" || typeof rawV.name !== "string") continue;
        const key = k.trim().toLowerCase();
        const e: LeaderboardEntry = cur[key] || {
          name: rawV.name,
          pts: 0,
          games: 0,
          wins: 0,
          rw: 0,
          best: 0,
          fp: 0,
          last: 0,
        };
        e.name = rawV.name;
        for (const f of ["pts", "games", "wins", "rw", "fp"] as const) e[f] = (e[f] || 0) + (+(rawV[f] || 0) || 0);
        e.best = Math.max(e.best || 0, +(rawV.best || 0) || 0);
        e.last = Math.max(e.last || 0, +(rawV.last || 0) || 0);
        cur[key] = e;
        n++;
      }
      if (!n) throw new Error("empty");
      lbSet(cur);
      if (o.hist && typeof o.hist === "object") {
        const h = hist();
        for (const [pk, pv] of Object.entries(o.hist as HistoryMap)) {
          if (pv && typeof pv === "object") h[pk] = { ...(h[pk] || {}), ...pv };
        }
        jSet(HK, h);
      }
      renderLB(TR("Importazione completata!"));
    } catch (e) {
      stSet("lbst", TR("File non valido."), true);
    }
  };
  r.readAsText(fl);
  inp.value = "";
}

function formatLBText(top?: number, sk?: LeaderboardSortKey): string {
  const s: LeaderboardSortKey = sk || LBS;
  const a = Object.values(lbGet())
    .sort((x, y) => (y[s] || 0) - (x[s] || 0) || (y.pts || 0) - (x.pts || 0))
    .slice(0, top || 10);
  if (!a.length) return "";
  const lbl =
    s === "wins"
      ? TR("Vittorie")
      : s === "best"
        ? TR("Record")
        : s === "fp"
          ? TR("Finale")
          : TR("Punti");
  return (
    "🏆 " +
    TR("Gira la ruota") +
    " — " +
    TR("Classifica generale") +
    " (" +
    lbl +
    ")\n" +
    a
      .map((e, i) => {
        const md = i < 3 ? ["🥇", "🥈", "🥉"][i] : i + 1 + "°";
        return (
          md +
          " " +
          e.name +
          ": " +
          loc(e.pts || 0) +
          " pt · " +
          (e.wins || 0) +
          " W · " +
          TR("Record: ") +
          loc(e.best || 0)
        );
      })
      .join("\n")
  );
}

async function shareText(txt: string, stElId: string): Promise<boolean> {
  if (!txt) {
    stSet(stElId, TR("Nessun punteggio da condividere."), true);
    return false;
  }
  try {
    if (navigator.share) {
      await navigator.share({ title: TR("Gira la ruota"), text: txt });
      stSet(stElId, TR("Classifica condivisa!"));
      return true;
    }
  } catch (e: unknown) {
    if (e && typeof e === "object" && "name" in e && (e as { name?: string }).name === "AbortError") {
      return false;
    }
  }
  let copied = false;
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(txt);
      copied = true;
    }
  } catch (e) {}
  if (!copied) {
    const ta = mkEl("textarea");
    ta.value = txt;
    ta.style.cssText = "position:fixed;opacity:0";
    document.body.appendChild(ta);
    ta.select();
    try {
      copied = !!document.execCommand("copy");
    } catch (x) {}
    ta.remove();
  }
  stSet(stElId, copied ? TR("Classifica copiata negli appunti!") : TR("Impossibile copiare automaticamente."), !copied);
  return copied;
}

async function shareLB(): Promise<boolean> {
  return shareText(formatLBText(10, LBS), "lbst");
}

async function shareCurrentRank(): Promise<boolean> {
  clearTimeout(ACT);
  if ($("cd")) $("cd").textContent = "";
  const parts: string[] = [];
  if (g && g.bank && g.nm) {
    const rows = g.bank
      .map((x, i): [number, number] => [x, i])
      .sort((a, c) => c[0] - a[0])
      .map((r, k) => {
        const md = k < 3 ? ["🥇", "🥈", "🥉"][k] : k + 1 + "°";
        return md + " " + nm(r[1]) + ": " + loc(r[0]) + " pt";
      });
    parts.push("🎡 " + TR("Gira la ruota") + " — " + TR("Classifica della partita") + "\n" + rows.join("\n"));
  }
  const gen = formatLBText(5, "pts");
  if (gen) parts.push(gen);
  return shareText(parts.join("\n\n"), "finSt");
}
