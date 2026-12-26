const SELK = "rb_topics_v1";
const KNOWN_TPK = "rb_known_topics_v2";
const HK = "rb_seen_v1";
const USEK = "rb_used_cnt_v1";
const RETK = "rb_retired_v1";
const SRCK = "rb_sources_v1";
const DEF_SRCK = "rb_def_sources_v1";
const LIVEK = "rb_live_v1";
const CUSTK = "rb_custom_v1";
const TP_OVRK = "rb_topic_ovr_v1";
const TP_ADDK = "rb_topic_add_v1";
const PH_OVRK = "rb_phrase_ovr_v1";

const INIT_SRC: Record<string, string[]> = Object.fromEntries(
  TOPICS.map(t => [t.k, t.srcs ? [...t.srcs] : t.ph[0] && t.ph[0].s ? [t.ph[0].s] : []]),
);
const DEF_SRC: Record<string, string> = Object.fromEntries(
  TOPICS.map(t => [t.k, (t.srcs && t.srcs[0]) || (t.ph[0] && t.ph[0].s) || ""]),
);

const jGet = <T>(k: string, fb: T): T => {
  try {
    const v = JSON.parse(localStorage.getItem(k) || "null");
    return v == null ? fb : (v as T);
  } catch (e) {
    return fb;
  }
};

const jSet = (k: string, v: unknown): boolean => {
  try {
    localStorage.setItem(k, JSON.stringify(v));
    return true;
  } catch (e) {
    return false;
  }
};

const normUrls = (v: unknown): string[] =>
  (Array.isArray(v) ? v : typeof v === "string" ? [v] : [])
    .map(x => String(x || "").trim())
    .filter(Boolean);

const isAppLocked = (): boolean => typeof APP_LOCKED !== "undefined" && APP_LOCKED;

function getTopics(): Topic[] {
  if (isAppLocked()) {
    return TOPICS.map(t => ({ ...t, ph: [...t.ph], builtin: true }));
  }
  const ovr = jGet<Record<string, TopicOverride>>(TP_OVRK, {});
  const phOvr = jGet<Record<string, PhraseOverride>>(PH_OVRK, {});
  const add = jGet<CustomTopicDef[]>(TP_ADDK, []);
  const base: Topic[] = TOPICS.map(t => {
    const o = ovr[t.k] || {};
    const nmText: PhraseText = o.nm
      ? typeof o.nm === "string"
        ? { it: o.nm, en: o.nm }
        : { it: o.nm.it, en: o.nm.en }
      : t.nm;
    const ph = o.rep
      ? []
      : t.ph
          .filter(p => !(phOvr[p.id] && phOvr[p.id].del))
          .map(p => {
            const po = phOvr[p.id];
            if (!po) return p;
            const hVal = po.th
              ? typeof po.th === "string"
                ? { it: po.th, en: po.th }
                : po.th
              : p.h;
            return {
              ...p,
              t: po.t ?? p.t,
              n: po.n ?? p.n,
              s: po.s ?? p.s,
              w: po.w ?? p.w,
              em: po.em ?? p.em,
              ...(hVal ? { h: hVal } : {}),
            };
          });
    return { ...t, em: o.em || t.em, nm: nmText, rep: !!o.rep, ph, builtin: true };
  });
  const extra: Topic[] = (Array.isArray(add) ? add : []).map(t => ({
    ...t,
    nm: typeof t.nm === "string" ? { it: t.nm, en: t.nm } : t.nm || { it: "Nuovo", en: "New" },
    ph: Array.isArray(t.ph) ? t.ph : [],
    builtin: false,
  }));
  return [...base, ...extra];
}

function getSrcList(k: string): string[] {
  if (isAppLocked()) return [...(INIT_SRC[k] || [])];
  const s = normUrls(jGet<Record<string, string[] | string>>(SRCK, {})[k]);
  if (s.length) return s;
  const d = normUrls(jGet<Record<string, string[] | string>>(DEF_SRCK, {})[k]);
  if (d.length) return d;
  return [...(INIT_SRC[k] || [])];
}

const getSrc = (k: string): string => getSrcList(k)[0] || "";

function getExtra(k: string): Phrase[] {
  if (isAppLocked()) return [];
  const lv = jGet<Record<string, Phrase[]>>(LIVEK, {})[k] || [];
  const cu = jGet<Record<string, Phrase[]>>(CUSTK, {})[k] || [];
  return [...lv, ...cu];
}

const allKeys = (): string[] => getTopics().filter(t => t.ph.length || getExtra(t.k).length).map(t => t.k);
const allTopicKeys = (): string[] => getTopics().map(t => t.k);

let SEL: Set<string> = (() => {
  const known = new Set(jGet<string[]>(KNOWN_TPK, []));
  const curBuilt = TOPICS.map(t => t.k);
  const newBuilt = curBuilt.filter(k => !known.has(k));
  if (newBuilt.length) jSet(KNOWN_TPK, curBuilt);
  try {
    const a = JSON.parse(localStorage.getItem(SELK) || "null");
    if (Array.isArray(a)) {
      const b = a.filter((k: string) => allTopicKeys().includes(k));
      newBuilt.forEach(k => {
        if (!b.includes(k)) b.push(k);
      });
      if (b.length) {
        if (newBuilt.length) jSet(SELK, b);
        return new Set(b);
      }
    }
  } catch (e) {}
  return new Set(allTopicKeys());
})();

const selSave = (): void => {
  jSet(SELK, [...SEL]);
};

const useMap = (): Record<string, number> => jGet<Record<string, number>>(USEK, {});
const retMap = (): Record<string, string[]> => jGet<Record<string, string[]>>(RETK, {});

function activePhrasesForTopic(t: Topic): Phrase[] {
  if (isAppLocked()) return [...t.ph];
  const all = [...getExtra(t.k), ...t.ph];
  const ret = new Set(retMap()[t.k] || []);
  const act = all.filter(p => !ret.has(p.id));
  return act.length ? act : all;
}

function mapPool(t: Topic, p: Phrase): PoolPhrase {
  return {
    ...p,
    em: p.em || t.em,
    s: p.s || (t.srcs && t.srcs[0]) || "",
    tk: t.k,
    tn: t.nm[LANG],
    tx: typeof p.t === "string" ? p.t : p.t[LANG] || p.t.it || p.t.en || "",
    nt: typeof p.n === "string" ? p.n : (p.n && (p.n[LANG] || p.n.it || p.n.en)) || "",
    th: p.h
      ? typeof p.h === "string"
        ? p.h
        : p.h[LANG] || p.h.it || p.h.en || t.nm[LANG]
      : THM[p.id]
        ? THM[p.id][LANG === "it" ? 0 : 1]
        : t.nm[LANG],
  };
}

function mkPool(keys: Set<string>): PoolPhrase[] {
  return getTopics()
    .filter(t => keys.has(t.k))
    .flatMap(t => activePhrasesForTopic(t).map(p => mapPool(t, p)))
    .filter(p => p.tx);
}

function togTopic(k: string, re?: () => void): void {
  if (SEL.has(k)) SEL.delete(k);
  else SEL.add(k);
  selSave();
  if (re) re();
}

let TP_ED_HOOK: (() => boolean) | null = null;

function tpRender(): void {
  if (!isAppLocked() && TP_ED_HOOK && TP_ED_HOOK()) return;
  const L = $("tpl");
  L.innerHTML = "";
  let sum = 0;
  const locked = isAppLocked();
  const topics = getTopics();
  topics.forEach(t => {
    const n = activePhrasesForTopic(t).length;
    const on = SEL.has(t.k);
    if (on) sum += n;
    const lbl = t.em + " " + (t.nm[LANG] || t.nm.it) + (locked ? "" : " (" + n + ")");
    const b = mkBtn(lbl, () => togTopic(t.k, tpRender), on ? "chip on" : "chip");
    b.setAttribute("aria-pressed", on ? "true" : "false");
    L.appendChild(b);
  });
  const keys = allTopicKeys();
  const allOn = keys.length > 0 && keys.every(k => SEL.has(k));
  const allBtn = mkBtn(TR("TUTTI"), tpAll, "chip alt-all" + (allOn ? " on" : ""));
  allBtn.setAttribute("aria-pressed", allOn ? "true" : "false");
  L.appendChild(allBtn);
  const tpn = $("tpn");
  if (!SEL.size) {
    tpn.className = "edst err";
    tpn.textContent = TR("Nessun argomento selezionato: toccane almeno uno oppure premi TUTTI.");
  } else if (locked) {
    tpn.className = "hid";
    tpn.textContent = "";
  } else {
    tpn.className = "ref";
    tpn.textContent = TR(sum + " frasi disponibili. Se i quesiti non bastano, completo con altri argomenti.");
  }
  renderSeenInfo();
}

function renderSeenInfo(): void {
  const el = $("seenInfo");
  if (!el) return;
  if (!SEL.size) { el.innerHTML = ""; return; }
  const u = useMap();
  const list = mkPool(SEL);
  const tot = list.length;
  const fresh = list.filter(p => !(u[p.id] || 0)).length;
  const seen = tot - fresh;
  el.innerHTML =
    fresh + "/" + tot + " " + (LANG === "en" ? "new phrases left" : "frasi nuove rimaste") +
    (seen > 0
      ? ' · <a href="#" onclick="resetSeen();return false" style="color:inherit;text-decoration:underline">' +
        (LANG === "en" ? "Reset history" : "Azzera cronologia") +
        "</a>"
      : "");
}

function resetSeen(): void {
  openConfirm(
    "Vuoi azzerare la cronologia delle frasi già giocate?",
    () => { jSet(USEK, {}); jSet(HK, {}); tpRender(); },
    LANG === "en" ? "YES" : "SI",
    "NO",
  );
}

function tpAll(): void {
  const keys = allTopicKeys();
  const allOn = keys.length > 0 && keys.every(k => SEL.has(k));
  SEL = allOn ? new Set() : new Set(keys);
  selSave();
  tpRender();
  if (typeof renderEd === "function" && $("edBox") && !isHid("edBox")) renderEd();
}

const hist = (): HistoryMap => jGet<HistoryMap>(HK, {});

function markSeen(id: string): void {
  const u = useMap();
  u[id] = (u[id] || 0) + 1;
  jSet(USEK, u);
  if (!g || !g.hum || !g.hum.length) return;
  const h = hist();
  const ts = Date.now();
  g.hum.forEach(n => {
    const k = n.trim().toLowerCase();
    (h[k] = h[k] || {})[id] = ts;
  });
  jSet(HK, h);
}

function seenScore(hum: string[]): (id: string) => number {
  const h = hist();
  const ks = hum.map(n => n.trim().toLowerCase());
  return (id: string) => Math.max(0, ...ks.map(k => (h[k] || {})[id] || 0));
}

function pickFrom(arr: PoolPhrase[], k: number, sc: (id: string) => number, used: Set<string>): PoolPhrase[] {
  const out: PoolPhrase[] = [];
  const u = useMap();
  const rr = (list: PoolPhrase[]): void => {
    const gr: Record<string, PoolPhrase[]> = {};
    list.forEach(p => (gr[p.tk] = gr[p.tk] || []).push(p));
    const ks = sh(Object.keys(gr));
    ks.forEach(t => {
      gr[t] = sh(gr[t]).sort((x, y) => (u[x.id] || 0) - (u[y.id] || 0) || sc(x.id) - sc(y.id));
    });
    while (out.length < k && ks.some(t => gr[t].length)) {
      for (const t of ks) {
        if (out.length >= k) break;
        const q = gr[t].shift();
        if (q) {
          out.push(q);
          used.add(q.id);
        }
      }
    }
  };
  const av = arr.filter(q => !used.has(q.id));
  rr(av.filter(q => !(u[q.id] || 0) && !sc(q.id)));
  if (out.length < k) rr(av.filter(q => ((u[q.id] || 0) > 0 || sc(q.id)) && !used.has(q.id)));
  return out;
}

function showCard(q?: PoolPhrase): void {
  const p = q || g.P[g.i];
  const C = $("card");
  if (!p) return;
  C.innerHTML =
    '<div class="cem">' +
    (p.img ? '<img src="' + esc(p.img) + '" alt="">' : esc(p.em || "❔")) +
    '</div><div class="cnt">' +
    esc(p.nt || "") +
    '<a href="' +
    esc(p.s || "") +
    '" target="_blank" rel="noopener">Fonte: ' +
    esc(p.w || "") +
    " ↗</a></div>";
  vis("card", 1);
}

const conLeft = (): boolean => [...CONS].some(l => !g.used.has(l));
const vowLeft = (): boolean => [..."AEIOU"].some(l => !g.used.has(l));
const letterPresent = (vw: boolean): boolean =>
  !!(g && g.txt && [...g.txt].some(c => isL(c) && "AEIOU".includes(norm(c)) === vw && !g.used.has(norm(c))));
const conPresentLeft = (): boolean => letterPresent(false);
const vowPresentLeft = (): boolean => letterPresent(true);

const PLAY_MODES = new Set(["full", "m0", "m1", "m2", "m3", "a", "e", "f", "u", "final"]);

function play(m: string): void {
  if (!SAVED) return;
  if (!SEL.size) {
    tpRender();
    return;
  }
  if (!PLAY_MODES.has(m)) m = "full";
  AUD();
  go(SAVED.n, SAVED.ns, SAVED.cp, SAVED.df, m);
}

function rawDefaultPool(filterKeys?: Set<string>): PoolPhrase[] {
  return TOPICS.filter(t => !filterKeys || filterKeys.has(t.k))
    .flatMap(t => t.ph.map(p => mapPool(t, p)))
    .filter(p => p.tx);
}
