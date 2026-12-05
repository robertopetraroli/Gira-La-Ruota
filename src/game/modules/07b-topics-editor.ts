function cleanBoardTxt(s: unknown): string {
  const tx = String(s || "")
    .replace(/<[^>]+>/g, " ")
    .replace(/[\r\n\t]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toUpperCase();
  if (!tx || /\d/.test(tx) || tx.length < 10 || tx.length > 50) return "";
  const ws = tx.split(" ");
  if (ws.some(w => w.length > 12) || ws.length < 2) return "";
  return tx;
}

function cleanManualTxt(s: unknown): string {
  const tx = String(s || "")
    .replace(/<[^>]+>/g, " ")
    .replace(/[\r\n\t]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toUpperCase();
  if (!tx || /\d/.test(tx) || tx.length < 4 || tx.length > 52) return "";
  const ws = tx.split(" ");
  if (ws.some(w => w.length > 14)) return "";
  return tx;
}

async function fetchOneUrl(k: string, url: string, idxOff: number, timeoutMs?: number): Promise<Phrase[]> {
  const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
  const tm = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs || 5500) : 0;
  const res = await fetch(url, ctrl ? { signal: ctrl.signal } : undefined);
  if (tm) clearTimeout(tm);
  if (!res.ok) throw new Error("HTTP " + res.status);
  const body = await res.text();
  const ct = (res.headers.get("content-type") || "").toLowerCase();
  const out: Phrase[] = [];
  const host = (() => {
    try {
      return new URL(url).hostname.replace(/^www\./, "");
    } catch (e) {
      return "Web";
    }
  })();
  const pushLv = (idx: number, tx: string, s: string, it: string, en: string, w?: string): void => {
    out.push({ id: "lv_" + k + "_" + idxOff + "_" + idx, t: { it: tx, en: tx }, em: "🌐", s, w: w || host, n: { it, en } });
  };
  if (ct.includes("json") || body.trim().startsWith("[") || body.trim().startsWith("{")) {
    const j = JSON.parse(body);
    const arr: Record<string, unknown>[] = Array.isArray(j) ? j : j.items || j.phrases || j.data || [];
    arr.forEach((rawItem, idx) => {
      const x = rawItem as {
        t?: string | PhraseText;
        title?: string;
        s?: string;
        link?: string;
        w?: string;
        n?: string | PhraseText;
        description?: string;
      };
      const tx = cleanBoardTxt(
        typeof rawItem === "string"
          ? rawItem
          : x.t
            ? typeof x.t === "string"
              ? x.t
              : x.t[LANG] || x.t.it
            : x.title,
      );
      if (tx) {
        const itD = String(x.n ? (typeof x.n === "string" ? x.n : x.n[LANG] || x.n.it) : x.description || "Fonte esterna aggiornata").slice(0, 140);
        const enD = String(x.n ? (typeof x.n === "string" ? x.n : x.n.en || x.n.it) : x.description || "Updated external source").slice(0, 140);
        pushLv(idx, tx, x.s || x.link || url, itD, enD, x.w);
      }
    });
  } else if (body.includes("<item") || body.includes("<entry")) {
    const doc = new DOMParser().parseFromString(body, "text/xml");
    [...doc.querySelectorAll("item,entry")].slice(0, 12).forEach((el, idx) => {
      const titleEl = el.querySelector("title");
      const descEl = el.querySelector("description,summary");
      const linkEl = el.querySelector("link");
      const tx = cleanBoardTxt(titleEl ? titleEl.textContent : "");
      const ds = (descEl ? descEl.textContent || "" : "").replace(/<[^>]+>/g, " ").trim().slice(0, 140);
      const lk = (linkEl && (linkEl.getAttribute("href") || linkEl.textContent)) || url;
      if (tx) pushLv(idx, tx, lk, ds || "Notizia estratta in tempo reale.", ds || "Extracted in real time.");
    });
  } else {
    const doc = new DOMParser().parseFromString(body, "text/html");
    const metaEl = doc.querySelector('meta[name="description"]') as HTMLMetaElement | null;
    const meta = ((metaEl && metaEl.content) || "Estratto dalla pagina.").slice(0, 140);
    [...doc.querySelectorAll("h1,h2,h3,article a")].slice(0, 30).forEach((el, idx) => {
      const tx = cleanBoardTxt(el.textContent);
      if (tx && !out.some(o => (typeof o.t === "string" ? o.t : o.t.it) === tx)) pushLv(idx, tx, url, meta, meta);
    });
  }
  return out;
}

function saveTopicSrcs(k: string, urls: string[], saveAsDef: boolean): void {
  const clean = normUrls(urls);
  const src = jGet<Record<string, string[]>>(SRCK, {});
  const def = jGet<Record<string, string[]>>(DEF_SRCK, {});
  if (clean.length) {
    src[k] = clean;
    if (saveAsDef) def[k] = clean;
    else delete def[k];
  } else {
    delete src[k];
    if (!saveAsDef) delete def[k];
  }
  jSet(SRCK, src);
  jSet(DEF_SRCK, def);
}

const pTextKey = (p: Phrase): string =>
  (typeof p.t === "string" ? p.t : p.t.it || p.t.en || "").trim().toUpperCase();

async function refreshTopic(
  k: string,
  stEl?: HTMLElement | null,
  urlsOverride?: string[],
  btnEl?: HTMLButtonElement | null,
): Promise<void> {
  const t = getTopics().find(x => x.k === k);
  if (!t) return;
  const tName = t.nm[LANG] || t.nm.it;
  const tpn = $("tpn");
  if (btnEl) {
    btnEl.disabled = true;
    btnEl.classList.add("busy");
  }
  const list = normUrls(urlsOverride || getSrcList(k)).filter(u => /^https?:\/\//i.test(u));
  if (stEl) {
    stEl.className = "edst";
    stEl.textContent = list.length
      ? TR("⏳ Estrazione da " + list.length + (list.length === 1 ? " fonte…" : " fonti…"))
      : TR("⏳ Aggiornamento frasi…");
  }
  if (tpn) tpn.textContent = TR("⏳ Aggiornamento frasi: ") + tName + "…";

  const u = useMap();
  const rm = retMap();
  const retSet = new Set(rm[k] || []);
  const lv = jGet<Record<string, Phrase[]>>(LIVEK, {});
  const oldLv = lv[k] || [];
  const cu = jGet<Record<string, Phrase[]>>(CUSTK, {})[k] || [];
  const blockTexts = new Set(
    [...oldLv, ...cu, ...t.ph]
      .filter(p => (u[p.id] || 0) >= 2 || retSet.has(p.id))
      .map(pTextKey),
  );

  let okCnt = 0;
  const fetched: Phrase[] = [];
  if (list.length && typeof fetch === "function") {
    const res = await Promise.allSettled(list.map((url, i) => fetchOneUrl(k, url, i)));
    res.forEach(r => {
      if (r.status === "fulfilled" && r.value.length) {
        okCnt++;
        r.value.forEach(p => {
          const pk = pTextKey(p);
          if (pk && !blockTexts.has(pk) && !fetched.some(m => pTextKey(m) === pk)) fetched.push(p);
        });
      }
    });
  }

  const lvOver = oldLv.filter(p => (u[p.id] || 0) >= 2);
  const lvKeep = oldLv.filter(p => (u[p.id] || 0) < 2 && !fetched.some(x => pTextKey(x) === pTextKey(p)));
  const newLv = [...fetched, ...lvKeep].slice(0, 15);
  if (newLv.length) lv[k] = newLv;
  else delete lv[k];
  jSet(LIVEK, lv);

  const nonLv = [...cu, ...t.ph];
  const nonLvAct = nonLv.filter(p => !retSet.has(p.id));
  const overNonLv = nonLvAct.filter(p => (u[p.id] || 0) >= 2).sort((a, b) => (u[b.id] || 0) - (u[a.id] || 0));
  const minKeep = Math.min(nonLv.length + newLv.length, 6);
  const canRetire = Math.max(0, newLv.length + nonLvAct.length - minKeep);
  const toRetire = overNonLv.slice(0, canRetire);
  toRetire.forEach(p => retSet.add(p.id));

  const replaced = lvOver.length + toRetire.length;
  let cycled = false;
  if (!fetched.length && !replaced && (retSet.size > 0 || (nonLv.length > 0 && nonLv.every(p => (u[p.id] || 0) >= 2)))) {
    retSet.clear();
    nonLv.forEach(p => {
      delete u[p.id];
    });
    cycled = true;
    jSet(USEK, u);
  }
  if (retSet.size) rm[k] = [...retSet];
  else delete rm[k];
  jSet(RETK, rm);

  tpRender();
  const activeCount = activePhrasesForTopic(t).length;
  const cntEl = stEl?.parentElement?.querySelector(".edtop small");
  if (cntEl) {
    const nLv = (lv[k] || []).length;
    const nCu = cu.length;
    cntEl.textContent = activeCount + (nLv ? " (" + nLv + " live)" : "") + (nCu ? " +" + nCu + " JSON" : "");
  }
  const msg = fetched.length
    ? "✅ " +
      tName +
      ": +" +
      fetched.length +
      TR(" frasi dalle fonti") +
      (replaced ? " · " + replaced + TR(" usate più volte sostituite") : "") +
      "."
    : replaced
      ? "🔄 " +
        tName +
        ": " +
        replaced +
        TR(replaced === 1 ? " frase ripetuta sostituita" : " frasi ripetute sostituite") +
        " (" +
        activeCount +
        TR(" pronte).")
      : cycled
        ? "🔄 " + tName + ": " + TR("ciclo frasi rinnovato (") + activeCount + TR(" pronte).")
        : "🔄 " + tName + ": " + TR("nessuna frase ripetuta da sostituire (") + activeCount + TR(" pronte).");

  if (!stEl && tpn) tpn.textContent = msg;
  if (stEl) {
    if (fetched.length) {
      stEl.className = "edst ok";
      stEl.textContent = TR(
        "✅ Estratte " +
          fetched.length +
          " frasi live da " +
          okCnt +
          "/" +
          list.length +
          (list.length === 1 ? " fonte!" : " fonti!"),
      );
    } else if (list.length) {
      stEl.className = replaced || cycled ? "edst ok" : "edst err";
      stEl.textContent = replaced || cycled ? msg : TR("Siti non raggiungibili/CORS o nessuna frase adatta trovata.");
    } else {
      stEl.className = "edst err";
      stEl.textContent = TR("Nessun URL valido inserito.");
    }
  }
  if (btnEl) {
    btnEl.disabled = false;
    btnEl.classList.remove("busy");
  }
}

function togEd(): void {
  const show = isHid("edBox");
  if (show) renderEd();
  vis("edBox", show);
}

function renderEd(statusMsg?: string): void {
  const B = $("edBox");
  B.innerHTML = "<b>⚙ Argomenti, caselle & più fonti</b><br>";
  const lv = jGet<Record<string, Phrase[]>>(LIVEK, {});
  const cu = jGet<Record<string, Phrase[]>>(CUSTK, {});
  const def = jGet<Record<string, string[]>>(DEF_SRCK, {});
  const addUrlRow = (box: HTMLElement, val: string, ph: string, onSave?: () => void): void => {
    const w = mkEl("div", "edinp");
    const inp = mkIn("url", val, ph);
    if (onSave) inp.onchange = onSave;
    w.append(
      inp,
      mkBtn("✕", () => {
        if (box.children.length > 1) w.remove();
        else inp.value = "";
        if (onSave) onSave();
      }, "alt", onSave ? "Rimuovi fonte" : ""),
    );
    box.appendChild(w);
  };
  const readBoxUrls = (box: HTMLElement): string[] =>
    [...box.querySelectorAll("input[type=url]")].map(i => (i as HTMLInputElement).value.trim());

  getTopics().forEach(t => {
    const row = mkEl("div", "edr");
    const urls = getSrcList(t.k);
    if (!urls.length) urls.push("");
    const nLv = (lv[t.k] || []).length;
    const nCu = (cu[t.k] || []).length;
    const top = mkEl("div", "edtop");
    const chk = mkIn("checkbox");
    chk.checked = SEL.has(t.k);
    chk.title = "Includi argomento";
    chk.onchange = () => {
      if (chk.checked) SEL.add(t.k);
      else SEL.delete(t.k);
      selSave();
      tpRender();
    };
    const emIn = mkIn("text", t.em, "", "edem", 4);
    emIn.title = "Emoji";
    const nmIn = mkIn("text", t.nm[LANG] || t.nm.it, "Nome argomento", "ednm");
    const cnt = mkEl("small", "", t.ph.length + (nLv ? "+" + nLv + " live" : "") + (nCu ? "+" + nCu + " JSON" : ""));
    top.append(chk, emIn, nmIn, cnt);
    if (!t.builtin) {
      top.appendChild(
        mkBtn("🗑", () => {
          jSet(TP_ADDK, jGet<CustomTopicDef[]>(TP_ADDK, []).filter(x => x.k !== t.k));
          [SRCK, DEF_SRCK].forEach(sk => {
            const m = jGet<Record<string, string[]>>(sk, {});
            delete m[t.k];
            jSet(sk, m);
          });
          SEL.delete(t.k);
          if (!SEL.size) SEL = new Set(allTopicKeys());
          selSave();
          tpRender();
          renderEd();
        }, "alt", "Elimina argomento"),
      );
    }
    const saveMeta = (): void => {
      const em = emIn.value.trim() || t.em;
      const nameVal = nmIn.value.trim() || t.nm[LANG] || t.nm.it;
      if (t.builtin) {
        const ovr = jGet<Record<string, TopicOverride>>(TP_OVRK, {});
        ovr[t.k] = { ...(ovr[t.k] || {}), em, nm: { it: nameVal, en: nameVal } };
        jSet(TP_OVRK, ovr);
      } else {
        jSet(
          TP_ADDK,
          jGet<CustomTopicDef[]>(TP_ADDK, []).map(x =>
            x.k === t.k ? { ...x, em, nm: { it: nameVal, en: nameVal } } : x,
          ),
        );
      }
      tpRender();
    };
    emIn.onchange = nmIn.onchange = saveMeta;

    const srcsBox = mkEl("div", "edsrcs");
    const chkDef = mkIn("checkbox");
    chkDef.checked = !!def[t.k];
    const saveSrc = (): void => saveTopicSrcs(t.k, readBoxUrls(srcsBox), chkDef.checked);
    const phUrl = (INIT_SRC[t.k] && INIT_SRC[t.k][0]) || "https://...";
    urls.forEach(u => addUrlRow(srcsBox, u, phUrl, saveSrc));

    const act = mkEl("div", "edact");
    const lblDef = mkEl("label", "edopt");
    chkDef.onchange = saveSrc;
    lblDef.append(chkDef, document.createTextNode("⭐ Salva tra i predefiniti"));
    const st = mkEl("span", "edst");
    st.id = "eds_" + t.k;
    const bUpd = mkBtn("🔄 Aggiorna", () => {
      const u = readBoxUrls(srcsBox);
      saveTopicSrcs(t.k, u, chkDef.checked);
      void refreshTopic(t.k, st, u, bUpd);
    });
    act.append(mkBtn("+ Aggiungi fonte", () => addUrlRow(srcsBox, "", phUrl, saveSrc), "alt"), lblDef, bUpd);
    if (t.builtin) {
      const lblRep = mkEl("label", "edopt");
      const chkRep = mkIn("checkbox");
      chkRep.checked = !!t.rep;
      chkRep.onchange = () => {
        const ovr = jGet<Record<string, TopicOverride>>(TP_OVRK, {});
        ovr[t.k] = { ...(ovr[t.k] || {}), rep: chkRep.checked };
        jSet(TP_OVRK, ovr);
        tpRender();
        renderEd();
      };
      lblRep.append(chkRep, document.createTextNode("Sostituisci frasi iniziali"));
      act.appendChild(lblRep);
    }
    row.append(top, srcsBox, act, st);
    B.appendChild(row);
  });

  const nw = mkEl("div", "ednew");
  nw.id = "edNew";
  nw.innerHTML = "<b>➕ Aggiungi nuovo argomento</b>";
  const nt = mkEl("div", "edtop");
  nt.style.marginTop = "6px";
  const nem = mkIn("text", "📚", "", "edem", 4);
  const nnm = mkIn("text", "", "Nome nuovo argomento (es. Storia)", "ednm");
  nt.append(nem, nnm);
  const nsrcs = mkEl("div", "edsrcs");
  addUrlRow(nsrcs, "", "https://... (fonte)");
  const nact = mkEl("div", "edact");
  const nlbl = mkEl("label", "edopt");
  const nchk = mkIn("checkbox");
  nchk.checked = true;
  nlbl.append(nchk, document.createTextNode("⭐ Salva tra i predefiniti"));
  nact.append(
    mkBtn("+ Aggiungi fonte", () => addUrlRow(nsrcs, "", "https://... (fonte)"), "alt"),
    nlbl,
    mkBtn("➕ Aggiungi argomento", () => {
      const name = nnm.value.trim();
      if (!name) {
        nnm.focus();
        return;
      }
      const k = "cu_" + Date.now();
      const em = nem.value.trim() || "📚";
      const urls = readBoxUrls(nsrcs).filter(Boolean);
      const add = jGet<CustomTopicDef[]>(TP_ADDK, []);
      add.push({ k, em, nm: { it: name, en: name } });
      jSet(TP_ADDK, add);
      if (urls.length) saveTopicSrcs(k, urls, nchk.checked);
      SEL.add(k);
      selSave();
      tpRender();
      renderEd(TR("✅ Argomento ") + "«" + name + "»" + TR(" aggiunto!"));
    }),
  );
  nw.append(nt, nsrcs, nact);
  B.appendChild(nw);

  const bar = mkEl("div");
  bar.style.cssText = "display:flex;flex-wrap:wrap;gap:6px;margin-top:8px";
  const fi = mkIn("file", "", "", "hid");
  fi.accept = ".json,application/json";
  fi.onchange = impQ;
  const stBar = mkEl("span", statusMsg ? "edst ok" : "edst", statusMsg || "");
  stBar.id = "edStBar";

  const phrWrap = mkEl("div", "edphr hid");
  phrWrap.id = "edPhrBox";
  const jsonWrap = mkEl("div", "edphr hid");
  jsonWrap.id = "edJsonBox";

  const bTogPhr = mkBtn(TR("👁 Vedi / Modifica frasi"), () => {
    const show = phrWrap.classList.contains("hid");
    phrWrap.classList.toggle("hid", !show);
    bTogPhr.textContent = show ? TR("✖ Chiudi elenco frasi") : TR("👁 Vedi / Modifica frasi");
    if (show) renderPhraseEditor(phrWrap, stBar);
  }, "alt");

  const bTogJson = mkBtn(TR("📝 Apri testo JSON"), () => {
    const show = jsonWrap.classList.contains("hid");
    jsonWrap.classList.toggle("hid", !show);
    if (show) renderJsonEditor(jsonWrap, stBar);
  }, "alt");

  bar.append(
    mkBtn("📤 Esporta JSON", () => { void expQ(stBar, jsonWrap); }, "alt"),
    mkBtn("📋 Copia JSON", () => { void copyQ(stBar); }, "alt"),
    mkBtn("📥 Importa JSON", () => fi.click(), "alt"),
    bTogPhr,
    bTogJson,
    fi,
    mkBtn("🗑 Ripristina", () => {
      openConfirm("Vuoi ripristinare fonti e argomenti predefiniti? Le modifiche personalizzate andranno perse.", () => {
        try {
          [SRCK, DEF_SRCK, LIVEK, CUSTK, TP_OVRK, TP_ADDK, PH_OVRK, RETK].forEach(k => localStorage.removeItem(k));
        } catch (e) {}
        SEL = new Set(TOPICS.map(t => t.k));
        selSave();
        tpRender();
        renderEd(TR("↺ Fonti e argomenti iniziali ripristinati."));
      });
    }, "alt"),
  );
  B.append(bar, stBar, phrWrap, jsonWrap);
}

let ED_TP_FLT = "all";
let ED_SEARCH = "";

function phraseTextObj(v: PhraseText | string | undefined, fallback = ""): PhraseText {
  if (typeof v === "string") return { it: v, en: v };
  if (v && typeof v === "object") {
    const it = String(v.it || v.en || fallback);
    const en = String(v.en || v.it || fallback);
    return { it, en };
  }
  return { it: fallback, en: fallback };
}

function buildExportData(): {
  version: number;
  fullExport: boolean;
  exportedAt: string;
  totalPhrases: number;
  topics: Array<{
    k: string;
    em: string;
    nm: PhraseText;
    sources: string[];
    isDefaultSources: boolean;
    replaceBuiltins: boolean;
    phrases: Array<{
      id: string;
      origin: "builtin" | "custom" | "live";
      t: PhraseText;
      n: PhraseText;
      th: PhraseText;
      s: string;
      w: string;
      em: string;
    }>;
  }>;
} {
  const def = jGet<Record<string, string[]>>(DEF_SRCK, {});
  const lv = jGet<Record<string, Phrase[]>>(LIVEK, {});
  const cu = jGet<Record<string, Phrase[]>>(CUSTK, {});
  let totalPhrases = 0;
  const topics = getTopics().map(t => {
    const mapItem = (p: Phrase, origin: "builtin" | "custom" | "live") => {
      totalPhrases++;
      const thDefault = THM[p.id] ? { it: THM[p.id][0], en: THM[p.id][1] } : t.nm;
      return {
        id: p.id,
        origin,
        t: phraseTextObj(p.t),
        n: phraseTextObj(p.n),
        th: p.h ? phraseTextObj(p.h) : thDefault,
        s: p.s || getSrc(t.k) || "",
        w: p.w || "",
        em: p.em || t.em,
      };
    };
    return {
      k: t.k,
      em: t.em,
      nm: t.nm,
      sources: getSrcList(t.k),
      isDefaultSources: !!def[t.k],
      replaceBuiltins: !!t.rep,
      phrases: [
        ...t.ph.map(p => mapItem(p, "builtin")),
        ...(cu[t.k] || []).map(p => mapItem(p, "custom")),
        ...(lv[t.k] || []).map(p => mapItem(p, "live")),
      ],
    };
  });
  return {
    version: 2,
    fullExport: true,
    exportedAt: new Date().toISOString(),
    totalPhrases,
    topics,
  };
}

function renderPhraseEditor(wrap: HTMLElement, stBar: HTMLElement): void {
  wrap.innerHTML = "";
  const allTopics = getTopics();
  const topBar = mkEl("div", "edphr-bar");
  const sel = mkEl("select");
  const optAll = mkEl("option", "", TR("Tutti gli argomenti"));
  optAll.value = "all";
  sel.appendChild(optAll);
  allTopics.forEach(t => {
    const opt = mkEl("option", "", t.em + " " + (t.nm[LANG] || t.nm.it));
    opt.value = t.k;
    sel.appendChild(opt);
  });
  sel.value = allTopics.some(t => t.k === ED_TP_FLT) ? ED_TP_FLT : "all";
  const qIn = mkIn("text", ED_SEARCH, TR("Cerca frase o tema..."));
  topBar.append(sel, qIn);

  const addBox = mkEl("div", "edph");
  const addTxt = mkIn("text", "", TR("Nuova frase (es. LA LUCE DEL MONDO)"));
  const addNote = mkIn("text", "", TR("Nota / fonte (opzionale)"));
  const addAct = mkEl("div", "edph-act");
  const addTopic = mkEl("select");
  allTopics.forEach(t => {
    const opt = mkEl("option", "", t.em + " " + (t.nm[LANG] || t.nm.it));
    opt.value = t.k;
    addTopic.appendChild(opt);
  });
  if (sel.value !== "all") addTopic.value = sel.value;
  addAct.append(
    addTopic,
    mkBtn(TR("➕ Aggiungi frase"), () => {
      const tx = cleanManualTxt(addTxt.value);
      if (!tx) {
        stSet(stBar, TR("Testo non valido (4-52 caratteri, senza numeri, parole max 14 lettere)."), true);
        return;
      }
      const tk = addTopic.value || allTopics[0]?.k || "bib";
      const cu = jGet<Record<string, Phrase[]>>(CUSTK, {});
      const nt = addNote.value.trim();
      (cu[tk] = cu[tk] || []).unshift({
        id: "cu_" + Date.now(),
        t: { it: tx, en: tx },
        n: { it: nt, en: nt },
        s: getSrc(tk) || DEF_SRC[tk] || "",
        w: "Custom",
      });
      jSet(CUSTK, cu);
      tpRender();
      addTxt.value = "";
      addNote.value = "";
      stSet(stBar, TR("Frase aggiunta!"));
      drawList();
    }),
  );
  addBox.append(addTxt, addNote, addAct);

  const list = mkEl("div", "edphr-list");
  const drawList = (): void => {
    list.innerHTML = "";
    const flt = sel.value;
    const term = qIn.value.trim().toLowerCase();
    const lv = jGet<Record<string, Phrase[]>>(LIVEK, {});
    const cu = jGet<Record<string, Phrase[]>>(CUSTK, {});
    let count = 0;

    getTopics()
      .filter(t => flt === "all" || t.k === flt)
      .forEach(t => {
        const rows: Array<{ p: Phrase; origin: "builtin" | "custom" | "live" }> = [
          ...(cu[t.k] || []).map(p => ({ p, origin: "custom" as const })),
          ...(lv[t.k] || []).map(p => ({ p, origin: "live" as const })),
          ...t.ph.map(p => ({ p, origin: "builtin" as const })),
        ];
        rows.forEach(({ p, origin }) => {
          const tObj = phraseTextObj(p.t);
          const nObj = phraseTextObj(p.n);
          const thObj = p.h ? phraseTextObj(p.h) : THM[p.id] ? { it: THM[p.id][0], en: THM[p.id][1] } : t.nm;
          const hay = (tObj.it + " " + tObj.en + " " + nObj.it + " " + thObj.it + " " + p.id).toLowerCase();
          if (term && !hay.includes(term)) return;
          count++;
          const card = mkEl("div", "edph");
          const hd = mkEl("div", "edph-hd");
          hd.append(
            mkEl("span", "", t.em + " " + (t.nm[LANG] || t.nm.it) + " · " + (thObj[LANG] || thObj.it)),
            mkEl("span", "", "#" + p.id + " (" + origin + ")"),
          );
          const inIt = mkIn("text", tObj.it, "IT");
          const inEn = mkIn("text", tObj.en, "EN");
          const inNt = mkIn("text", nObj[LANG] || nObj.it, TR("Nota / fonte"));
          const act = mkEl("div", "edph-act");
          act.append(
            mkBtn(TR("💾 Salva"), () => {
              const txIt = cleanManualTxt(inIt.value);
              const txEn = cleanManualTxt(inEn.value || txIt);
              if (!txIt || !txEn) {
                stSet(stBar, TR("Testo non valido (4-52 caratteri, senza numeri, parole max 14 lettere)."), true);
                return;
              }
              const ntVal = inNt.value.trim();
              if (origin === "builtin") {
                const phOvr = jGet<Record<string, PhraseOverride>>(PH_OVRK, {});
                phOvr[p.id] = {
                  ...(phOvr[p.id] || {}),
                  t: { it: txIt, en: txEn },
                  n: { it: LANG === "it" ? ntVal : nObj.it, en: LANG === "en" ? ntVal : nObj.en || ntVal },
                };
                jSet(PH_OVRK, phOvr);
              } else {
                const key = origin === "custom" ? CUSTK : LIVEK;
                const map = jGet<Record<string, Phrase[]>>(key, {});
                map[t.k] = (map[t.k] || []).map(x =>
                  x.id === p.id
                    ? {
                        ...x,
                        t: { it: txIt, en: txEn },
                        n: { it: LANG === "it" ? ntVal : nObj.it, en: LANG === "en" ? ntVal : nObj.en || ntVal },
                      }
                    : x,
                );
                jSet(key, map);
              }
              inIt.value = txIt;
              inEn.value = txEn;
              tpRender();
              stSet(stBar, TR("Frase salvata!"));
            }),
            mkBtn("🗑", () => {
              if (origin === "builtin") {
                const phOvr = jGet<Record<string, PhraseOverride>>(PH_OVRK, {});
                phOvr[p.id] = { ...(phOvr[p.id] || {}), del: true };
                jSet(PH_OVRK, phOvr);
              } else {
                const key = origin === "custom" ? CUSTK : LIVEK;
                const map = jGet<Record<string, Phrase[]>>(key, {});
                map[t.k] = (map[t.k] || []).filter(x => x.id !== p.id);
                if (!map[t.k].length) delete map[t.k];
                jSet(key, map);
              }
              tpRender();
              stSet(stBar, TR("Frase rimossa!"));
              drawList();
            }, "alt"),
          );
          card.append(hd, inIt, inEn, inNt, act);
          list.appendChild(card);
        });
      });

    if (!count) list.appendChild(mkEl("small", "edst", TR("Nessuna frase trovata.")));
  };

  sel.onchange = () => {
    ED_TP_FLT = sel.value;
    if (sel.value !== "all") addTopic.value = sel.value;
    drawList();
  };
  qIn.oninput = () => {
    ED_SEARCH = qIn.value;
    drawList();
  };
  wrap.append(topBar, addBox, list);
  drawList();
}

function renderJsonEditor(wrap: HTMLElement, stBar: HTMLElement): void {
  wrap.innerHTML = "";
  const ta = mkEl("textarea", "edjson") as HTMLTextAreaElement;
  ta.value = JSON.stringify(buildExportData(), null, 2);
  const act = mkEl("div", "edph-act");
  act.append(
    mkBtn(TR("✅ Applica JSON"), () => {
      applyImportedJson(ta.value, stBar);
    }),
    mkBtn("📋 Copia JSON", () => {
      void copyQ(stBar, ta.value);
    }, "alt"),
  );
  wrap.append(ta, act);
}

async function copyTextFallback(txt: string): Promise<boolean> {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(txt);
      return true;
    }
  } catch (e) {}
  try {
    const ta = mkEl("textarea");
    ta.value = txt;
    ta.style.cssText = "position:fixed;opacity:0";
    document.body.appendChild(ta);
    ta.select();
    const ok = !!document.execCommand("copy");
    ta.remove();
    return ok;
  } catch (e) {
    return false;
  }
}

async function copyQ(stBar?: HTMLElement, rawJson?: string): Promise<void> {
  const txt = rawJson || JSON.stringify(buildExportData(), null, 2);
  const ok = await copyTextFallback(txt);
  if (stBar) {
    stSet(
      stBar,
      ok ? TR("✅ Tutte le frasi copiate negli appunti in JSON!") : TR("Impossibile copiare automaticamente."),
      !ok,
    );
  }
}

async function expQ(stBar?: HTMLElement, jsonWrap?: HTMLElement): Promise<void> {
  const data = buildExportData();
  const json = JSON.stringify(data, null, 2);
  if (jsonWrap && !jsonWrap.classList.contains("hid")) {
    const ta = jsonWrap.querySelector("textarea");
    if (ta) ta.value = json;
  }
  let shared = false;
  try {
    const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
    const isTouch = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent || "");
    if (isTouch && typeof File !== "undefined" && nav.share && nav.canShare) {
      const file = new File([json], "gira_la_ruota_quesiti.json", { type: "application/json" });
      if (nav.canShare({ files: [file] })) {
        await nav.share({ files: [file], title: TR("Gira la ruota") });
        shared = true;
      }
    }
  } catch (e: unknown) {
    if (e && typeof e === "object" && "name" in e && (e as { name?: string }).name === "AbortError") return;
  }
  if (!shared) {
    try {
      const a = mkEl("a");
      a.href = URL.createObjectURL(new Blob([json], { type: "application/json;charset=utf-8" }));
      a.download = "gira_la_ruota_quesiti.json";
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    } catch (e) {}
  }
  const el = stBar || $("edStBar");
  if (el) {
    stSet(
      el,
      TR("✅ JSON esportato con tutte le ") +
        data.totalPhrases +
        TR(" frasi! Se non parte il download, usa «📋 Copia JSON» o «📝 Apri testo JSON»."),
    );
  }
}

function applyImportedJson(raw: string, stBar?: HTMLElement): boolean {
  try {
    const d = JSON.parse(String(raw || ""));
    if (Array.isArray(d)) {
      const cu = jGet<Record<string, Phrase[]>>(CUSTK, {});
      d.forEach((rawQ, i) => {
        if (!rawQ || typeof rawQ !== "object") return;
        const q = rawQ as Partial<Phrase> & { tk?: string };
        const tk = q.tk && allTopicKeys().includes(q.tk) ? q.tk : "att";
        const tx = cleanManualTxt(typeof q.t === "string" ? q.t : (q.t && q.t.it) || "");
        if (tx) {
          (cu[tk] = cu[tk] || []).push({
            id: "cu_" + Date.now() + "_" + i,
            t: typeof q.t === "object" && q.t ? q.t : { it: tx, en: tx },
            em: q.em || "📝",
            s: q.s || getSrc(tk) || DEF_SRC[tk] || "",
            w: q.w || "Custom",
            n: typeof q.n === "object" && q.n ? q.n : { it: q.n || "", en: q.n || "" },
          });
        }
      });
      jSet(CUSTK, cu);
    } else if (d && typeof d === "object" && Array.isArray(d.topics)) {
      const src = jGet<Record<string, string[]>>(SRCK, {});
      const def = jGet<Record<string, string[]>>(DEF_SRCK, {});
      const ovr = jGet<Record<string, TopicOverride>>(TP_OVRK, {});
      const phOvr = jGet<Record<string, PhraseOverride>>(PH_OVRK, {});
      const cu = jGet<Record<string, Phrase[]>>(CUSTK, {});
      const lv = jGet<Record<string, Phrase[]>>(LIVEK, {});
      const add: CustomTopicDef[] = [];
      const builtMap = new Map(TOPICS.map(t => [t.k, t]));

      (d.topics as Array<Record<string, unknown>>).forEach((rawTp, ti) => {
        if (!rawTp || typeof rawTp !== "object") return;
        const tk = String(rawTp.k || ("cu_" + Date.now() + "_" + ti)).trim();
        const em = String(rawTp.em || "📚").trim() || "📚";
        const nm = phraseTextObj(rawTp.nm as PhraseText | string | undefined, tk);
        const urls = normUrls(rawTp.sources);
        if (urls.length) {
          src[tk] = urls;
          if (rawTp.isDefaultSources) def[tk] = urls;
        }
        const built = builtMap.get(tk);
        const replaceBuiltins = !!rawTp.replaceBuiltins;
        if (built) {
          ovr[tk] = { em, nm, rep: replaceBuiltins };
        } else {
          add.push({ k: tk, em, nm });
        }

        if (Array.isArray(rawTp.phrases)) {
          const builtPhMap = new Map((built ? built.ph : []).map(p => [p.id, p]));
          const seenBuiltIds = new Set<string>();
          const nextCu: Phrase[] = [];
          const nextLv: Phrase[] = [];

          (rawTp.phrases as Array<Record<string, unknown>>).forEach((rp, pi) => {
            if (!rp || typeof rp !== "object") return;
            const pid = String(rp.id || ("cu_" + Date.now() + "_" + ti + "_" + pi));
            const rawT = rp.t as PhraseText | string | undefined;
            const itRaw = typeof rawT === "string" ? rawT : rawT?.it || rawT?.en || "";
            const enRaw = typeof rawT === "string" ? rawT : rawT?.en || rawT?.it || "";
            const txIt = cleanManualTxt(itRaw) || cleanManualTxt(enRaw);
            const txEn = cleanManualTxt(enRaw) || txIt;
            const disabled = !!(rp.disabled || rp.del);

            if (builtPhMap.has(pid)) {
              seenBuiltIds.add(pid);
              const orig = builtPhMap.get(pid)!;
              const origT = phraseTextObj(orig.t);
              const origN = phraseTextObj(orig.n);
              const origTh = THM[orig.id] ? { it: THM[orig.id][0], en: THM[orig.id][1] } : built!.nm;
              const newN = phraseTextObj(rp.n as PhraseText | string | undefined);
              const newTh = rp.th ? phraseTextObj(rp.th as PhraseText | string) : origTh;
              const newS = rp.s != null ? String(rp.s) : orig.s || "";
              const newW = rp.w != null ? String(rp.w) : orig.w || "";
              const newEm = rp.em != null ? String(rp.em) : orig.em || built!.em;

              if (disabled) {
                phOvr[pid] = { del: true };
              } else {
                const diff: PhraseOverride = {};
                if (txIt && (txIt !== origT.it || txEn !== origT.en)) diff.t = { it: txIt, en: txEn };
                if (newN.it !== origN.it || newN.en !== origN.en) diff.n = newN;
                if (newTh.it !== origTh.it || newTh.en !== origTh.en) diff.th = newTh;
                if (newS !== (orig.s || (built!.srcs && built!.srcs[0]) || "")) diff.s = newS;
                if (newW !== (orig.w || "")) diff.w = newW;
                if (newEm !== (orig.em || built!.em)) diff.em = newEm;
                if (Object.keys(diff).length) phOvr[pid] = diff;
                else delete phOvr[pid];
              }
            } else if (!disabled && txIt) {
              const target = rp.origin === "live" ? nextLv : nextCu;
              target.push({
                id: pid,
                t: { it: txIt, en: txEn },
                n: phraseTextObj(rp.n as PhraseText | string | undefined),
                ...(rp.th ? { h: phraseTextObj(rp.th as PhraseText | string) } : {}),
                em: rp.em ? String(rp.em) : em,
                s: rp.s ? String(rp.s) : urls[0] || DEF_SRC[tk] || "",
                w: rp.w ? String(rp.w) : rp.origin === "live" ? "Web" : "Custom",
              });
            }
          });

          if (built && d.fullExport && !replaceBuiltins) {
            built.ph.forEach(bp => {
              if (!seenBuiltIds.has(bp.id)) phOvr[bp.id] = { del: true };
            });
          }
          if (nextCu.length) cu[tk] = nextCu;
          else delete cu[tk];
          if (nextLv.length) lv[tk] = nextLv;
          else delete lv[tk];
        }
      });

      jSet(SRCK, src);
      jSet(DEF_SRCK, def);
      jSet(TP_OVRK, ovr);
      jSet(TP_ADDK, add);
      jSet(PH_OVRK, phOvr);
      jSet(CUSTK, cu);
      jSet(LIVEK, lv);
    } else if (d && typeof d === "object") {
      if (d.sources) jSet(SRCK, d.sources);
      if (d.defSources) jSet(DEF_SRCK, d.defSources);
      if (d.topicOvr) jSet(TP_OVRK, d.topicOvr);
      if (d.topicAdd) jSet(TP_ADDK, d.topicAdd);
      if (d.phraseOvr) jSet(PH_OVRK, d.phraseOvr);
      if (d.custom) jSet(CUSTK, d.custom);
      if (d.live) jSet(LIVEK, d.live);
    } else throw new Error("invalid");

    SEL = new Set(allTopicKeys());
    selSave();
    tpRender();
    if (stBar) stSet(stBar, TR("✅ JSON importato!"));
    else renderEd(TR("✅ JSON importato!"));
    return true;
  } catch (err) {
    if (stBar) stSet(stBar, "⚠️ " + TR("File non valido."), true);
    else renderEd("⚠️ " + TR("File non valido."));
    return false;
  }
}

function impQ(e: Event): void {
  const inp = e.target as HTMLInputElement;
  const file = inp.files && inp.files[0];
  if (!file) return;
  const r = new FileReader();
  r.onload = () => {
    applyImportedJson(String(r.result || ""));
    inp.value = "";
  };
  r.readAsText(file);
}

let TP_EDIT = false;

function saveTopicLabel(t: Topic, emVal: string, nameVal: string): void {
  const em = emVal.trim() || t.em;
  const nmText = nameVal.trim() || t.nm[LANG] || t.nm.it;
  if (t.builtin) {
    const ovr = jGet<Record<string, TopicOverride>>(TP_OVRK, {});
    const prev = ovr[t.k] && typeof ovr[t.k].nm === "object" ? (ovr[t.k].nm as PhraseText) : t.nm;
    ovr[t.k] = { ...(ovr[t.k] || {}), em, nm: { ...prev, [LANG]: nmText } };
    jSet(TP_OVRK, ovr);
  } else {
    jSet(
      TP_ADDK,
      jGet<CustomTopicDef[]>(TP_ADDK, []).map(x => {
        if (x.k !== t.k) return x;
        const prev = typeof x.nm === "object" ? x.nm : { it: String(x.nm || nmText), en: String(x.nm || nmText) };
        return { ...x, em, nm: { ...prev, [LANG]: nmText } };
      }),
    );
  }
}

function togTpEdit(): void {
  TP_EDIT = !TP_EDIT;
  const b = $("bTpEd");
  if (b) b.textContent = TR(TP_EDIT ? "✓ Fine" : "✏️ Modifica");
  tpRender();
}

function renderTpInlineEd(): void {
  const L = $("tpl");
  L.innerHTML = "";
  getTopics().forEach(t => {
    const row = mkEl("div", "tp-erow");
    const emIn = mkIn("text", t.em, "", "edem", 4);
    emIn.title = "Emoji";
    const nmIn = mkIn("text", t.nm[LANG] || t.nm.it, "Nome argomento", "ednm", 40);
    const save = (): void => {
      saveTopicLabel(t, emIn.value, nmIn.value);
      if ($("edBox") && !isHid("edBox")) renderEd();
      stSet("tpn", TR("✅ Nome argomento salvato!"));
    };
    emIn.onchange = nmIn.onchange = save;
    const bSave = mkBtn("💾", save, "alt", TR("Salva nome"));
    row.append(emIn, nmIn, bSave);
    L.appendChild(row);
  });
  const tpn = $("tpn");
  tpn.className = "ref";
  tpn.textContent = TR("Modifica icona o testo e premi 💾 (oppure ✓ Fine per tornare alla scelta).");
}

TP_ED_HOOK = () => {
  if (!TP_EDIT) return false;
  renderTpInlineEd();
  return true;
};


