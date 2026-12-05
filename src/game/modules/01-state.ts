let LANG: Lang = (() => {
  try {
    const x = localStorage.getItem("rb_lang_v1");
    if (x === "it" || x === "en") return x;
  } catch (e) {}
  return String(navigator.language || "it").toLowerCase().startsWith("it") ? "it" : "en";
})();

const LOC = LANG === "it" ? "it-IT" : "en-US";
const ALPHA = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const CONS = "BCDFGHJKLMNPQRSTVWXYZ";
const th = (n: number): number => (n <= 14 ? 0 : n <= 27 ? 1 : n <= 40 ? 2 : 3);

const S: SegmentValue[] = [
  600, "PASSA", 800, 400, 100, 500, 300, "BANCAROTTA",
  800, 200, 600, 300, 500, "PASSA", 400, 200,
  700, 100, 500, "BANCAROTTA", 1000, 200, 700, 300,
];
const RI = 20;
const JI = 17;
const EI = [0, 10];
const WIN_BONUS = 1000;
const FAST_SWEEP_BONUS = 2000;

const PC = ["#e0189a", "#e8930c", "#1f5fe0", "#18a05a", "#7a3fd0", "#d0342c", "#0e9bb0", "#8a8f1a", "#c04080", "#555fa0"];
const PK = ["R", "S", "T", "L", "N", "E"];
const PRZ = [100, 1000, 5000, 10000, 15000, 20000, 30000, 50000, 100000, 200000];
const RL: [string, string][] = [
  ["m0", "Manche 1"],
  ["m1", "Manche 2"],
  ["m2", "Manche 3"],
  ["m3", "Manche 4"],
  ["a", "Regno animale"],
  ["e", "Round Express"],
  ["f", "Round veloce (3 frasi)"],
  ["u", "Ultimo round"],
  ["final", "Ruota delle Meraviglie (finale)"],
];

const $ = <T extends HTMLElement = HTMLElement>(id: string): T => document.getElementById(id) as T;
const sh = <T>(a: T[]): T[] => a.sort(() => Math.random() - 0.5);
const norm = (c: string): string => c.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase();
const isL = (c: string): boolean => /[A-Z]/.test(norm(c));
const f = (s: string): string => [...s].map(norm).filter(c => /[A-Z0-9]/.test(c)).join("");

function isMatch(ans: string, sol: string): boolean {
  const a = f(ans), b = f(sol);
  return !!a && a === b;
}

let g: GameState;
let rot = 0;
let ph: Phase = "";
let snd = true;
let mus = true;
let AC: AudioContext | undefined;
let TI = 0;
let RC: SpeechRecognitionLike | null | undefined;
let TC: (() => void) | undefined;
let MS = 0;
let mm: string | undefined;
let sv = 0;
let NN = 0;
let SEG: SegmentValue[] = S.slice();

const ESC_MAP: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};
const esc = (s: string): string => s.replace(/[&<>"']/g, c => ESC_MAP[c] || c);
const nm = (i: number): string => g.nm[i];

function mkEl<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  cls?: string,
  txt?: string,
): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (txt) e.textContent = txt;
  return e;
}

function mkBtn(txt: string, fn: () => void, cls?: string, ttl?: string): HTMLButtonElement {
  const b = mkEl("button", cls, txt);
  b.type = "button";
  if (ttl) b.title = ttl;
  b.onclick = fn;
  return b;
}

function mkIn(type: string, val?: string, ph?: string, cls?: string, max?: number): HTMLInputElement {
  const e = mkEl("input", cls);
  e.type = type;
  if (val != null) e.value = val;
  if (ph) e.placeholder = ph;
  if (max) e.maxLength = max;
  return e;
}

function stSet(el: string | HTMLElement | null, msg: string, err?: boolean): void {
  const e = typeof el === "string" ? $(el) : el;
  if (e) {
    e.className = "edst " + (err ? "err" : "ok");
    e.textContent = msg;
  }
}

const vis = (id: string, show?: unknown): void => { $(id).classList.toggle("hid", !show); };
const isHid = (id: string): boolean => $(id).classList.contains("hid");
const visIds = (ids: string[], show?: unknown): void => ids.forEach(k => vis(k, show));
const loc = (n: number): string => n.toLocaleString(LOC);

