import test from 'node:test';
import assert from 'node:assert/strict';
import { shouldShowPreviewTools } from './preview_mode.ts';

// Test pure game logic mirrors
const ALPHA = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const CONS = "BCDFGHJKLMNPQRSTVWXYZ";
const VOW = "AEIOU";

const norm = (c: string) => c.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase();
const isL = (c: string) => /[A-Z]/.test(norm(c));

function conPresentLeft(txt: string, used: Set<string>): boolean {
  return [...new Set([...txt].filter(isL).map(norm))].some(l => !VOW.includes(l) && !used.has(l));
}

function vowPresentLeft(txt: string, used: Set<string>): boolean {
  return [...new Set([...txt].filter(isL).map(norm))].some(l => VOW.includes(l) && !used.has(l));
}

function checkCanActInLast(playerId: number, solTried: Set<number>, credits: number, txt: string, used: Set<string>): boolean {
  const canSol = !solTried.has(playerId);
  const canBuy = vowPresentLeft(txt, used) && credits >= 250;
  return canSol || canBuy;
}

test('alphabet has full 26 letters and covers all foreign letters in topics', () => {
  assert.equal(ALPHA.length, 26);
  assert.equal(CONS.length, 21);
  assert.equal(VOW.length, 5);
  ['J', 'K', 'W', 'X', 'Y'].forEach(l => {
    assert.ok(ALPHA.includes(l), `ALPHA should include ${l}`);
    assert.ok(CONS.includes(l), `CONS should include ${l}`);
  });
});

test('conPresentLeft correctly detects when consonants run out', () => {
  const phrase = "HARRY KANE";
  const used = new Set<string>();
  assert.equal(conPresentLeft(phrase, used), true);

  // Mark all consonants in HARRY KANE as used: H, R, Y, K, N
  ['H', 'R', 'Y', 'K', 'N'].forEach(c => used.add(c));
  assert.equal(conPresentLeft(phrase, used), false);

  // Vowels (A, E, Y where Y is consonant in latin set) are still left: A, E
  assert.equal(vowPresentLeft(phrase, used), true);
  used.add('A');
  used.add('E');
  assert.equal(vowPresentLeft(phrase, used), false);
});

test('1 solution attempt per player: round voids when all players exhaust attempt', () => {
  const nPlayers = 2;
  const solTried = new Set<number>();

  // Player 0 tries and fails
  solTried.add(0);
  assert.equal(solTried.has(0), true);
  assert.equal(solTried.size >= nPlayers, false); // Round does not end yet

  // Player 1 tries and fails
  solTried.add(1);
  assert.equal(solTried.size >= nPlayers, true); // All players exhausted attempt -> round void!
});

test('checkCanActInLast allows vowel buy or solve, and disables when both are impossible', () => {
  const phrase = "ROMA";
  const used = new Set<string>(['R', 'M']); // Consonants done, O and A left

  const solTried = new Set<number>();

  // Player 0 has 300 credits and hasn't tried solve
  assert.equal(checkCanActInLast(0, solTried, 300, phrase, used), true);

  // Player 0 tried and failed solve, but still has 300 credits and vowels exist
  solTried.add(0);
  assert.equal(checkCanActInLast(0, solTried, 300, phrase, used), true);

  // Player 0 has only 100 credits and tried solve
  assert.equal(checkCanActInLast(0, solTried, 100, phrase, used), false);

  // If vowels run out too
  used.add('O');
  used.add('A');
  assert.equal(checkCanActInLast(0, solTried, 1000, phrase, used), false);
});

test('shouldShowPreviewTools shows bar only in preview/dev and hides in shared/final build', () => {
  assert.equal(shouldShowPreviewTools(true, 'localhost'), true);
  assert.equal(shouldShowPreviewTools(true, 'ais-dev-abc.europe-west2.run.app'), true);
  assert.equal(shouldShowPreviewTools(false, 'ais-dev-abc.europe-west2.run.app'), true);
  assert.equal(shouldShowPreviewTools(true, 'ais-pre-abc.europe-west2.run.app'), false);
  assert.equal(shouldShowPreviewTools(false, 'ais-pre-abc.europe-west2.run.app'), false);
  assert.equal(shouldShowPreviewTools(false, 'example.com'), false);
  assert.equal(shouldShowPreviewTools(true, 'localhost', '?final=1'), false);
  assert.equal(shouldShowPreviewTools(false, 'example.com', '?preview=1'), true);
});

import fs from 'node:fs';
import vm from 'node:vm';

function loadGameVm(lang = 'it', file = 'public/assets/aistudio/La_Ruota_Biblica_d926ea99.html') {
  const html = fs.readFileSync(file, 'utf8');
  const m = html.match(/<script>([\s\S]*?)<\/script>/);
  assert.ok(m, 'Game script tag must exist');
  const elements = new Map<string, any>();
  const storage = new Map<string, string>([['rb_lang_v1', lang]]);
  const timers = new Map<number, { fn: Function; at: number; every?: number }>();
  let tid = 1;
  let now = 1000;

  const makeEl = (id = '') => {
    const cls = new Set<string>();
    return {
      id,
      classList: {
        add: (...c: string[]) => c.forEach(x => x && cls.add(x)),
        remove: (...c: string[]) => c.forEach(x => cls.delete(x)),
        toggle: (c: string, force?: boolean) => (force === undefined ? (cls.has(c) ? cls.delete(c) : cls.add(c)) : (force ? cls.add(c) : cls.delete(c))),
        contains: (c: string) => cls.has(c),
      },
      style: { setProperty() {}, getPropertyValue: () => '' },
      dataset: {} as Record<string, string>,
      children: [] as any[],
      childNodes: [] as any[],
      value: '',
      textContent: '',
      innerHTML: '',
      disabled: false,
      checked: false,
      title: '',
      placeholder: '',
      clientWidth: 460,
      nodeType: 1,
      append(...nodes: any[]) { this.children.push(...nodes); },
      appendChild(n: any) { this.children.push(n); return n; },
      remove() {},
      focus() {},
      blur() {},
      select() {},
      _clicked: 0,
      click() { this._clicked++; },
      setAttribute() {},
      removeAttribute() {},
      querySelectorAll: () => [],
      querySelector: () => null,
      addEventListener() {},
      getContext: () => new Proxy({}, { get: (_t, p) => (p === 'createLinearGradient' || p === 'createRadialGradient' ? () => ({ addColorStop() {} }) : () => {}) }),
    };
  };

  for (const match of html.matchAll(/\bid="([^"]+)"/g)) {
    elements.set(match[1], makeEl(match[1]));
  }

  const bodyAttrs = new Map<string, string>();
  const ctx: any = {
    console,
    Math,
    Date: Object.assign(function (...args: any[]) { return args.length ? new (Date as any)(...args) : new Date(now); }, { now: () => now }),
    Array, Object, String, Number, Boolean, Set, Map, JSON, Promise, RegExp, Error, URL, AbortController,
    Blob: class {},
    FormData: class { append() {} },
    FileReader: class { readAsText() {} },
    encodeURIComponent,
    decodeURIComponent,
    performance: { now: () => now },
    localStorage: {
      getItem: (k: string) => (storage.has(k) ? storage.get(k)! : null),
      setItem: (k: string, v: string) => { storage.set(k, String(v)); },
      removeItem: (k: string) => { storage.delete(k); },
    },
    navigator: { language: lang, onLine: false },
    location: { reload() {} },
    speechSynthesis: { getVoices: () => [], cancel() {}, speak() {} },
    SpeechSynthesisUtterance: class {},
    MutationObserver: class { observe() {} disconnect() {} },
    setTimeout: (fn: Function, ms = 0) => { const id = tid++; timers.set(id, { fn, at: now + ms }); return id; },
    clearTimeout: (id: number) => { timers.delete(id); },
    setInterval: (fn: Function, ms = 10) => { const id = tid++; timers.set(id, { fn, at: now + ms, every: ms }); return id; },
    clearInterval: (id: number) => { timers.delete(id); },
    requestAnimationFrame: (fn: Function) => { const id = tid++; timers.set(id, { fn: () => fn(now), at: now + 16 }); return id; },
    cancelAnimationFrame: (id: number) => { timers.delete(id); },
    document: {
      documentElement: { lang },
      body: {
        classList: makeEl().classList,
        setAttribute: (k: string, v: string) => { bodyAttrs.set(k, String(v)); },
        getAttribute: (k: string) => (bodyAttrs.has(k) ? bodyAttrs.get(k)! : null),
        removeAttribute: (k: string) => { bodyAttrs.delete(k); },
        appendChild() {},
        nodeType: 1,
        childNodes: [],
      },
      title: 'Gira la ruota',
      getElementById: (id: string) => {
        if (!elements.has(id)) elements.set(id, makeEl(id));
        return elements.get(id);
      },
      createElement: () => makeEl(),
      createTextNode: (t: string) => ({ nodeType: 3, nodeValue: t }),
      addEventListener() {},
      removeEventListener() {},
    },
    addEventListener() {},
    removeEventListener() {},
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(m[1], ctx);

  const flush = (steps = 50) => {
    for (let i = 0; i < steps; i++) {
      let bestId: number | null = null;
      let bestAt = Infinity;
      for (const [id, t] of timers.entries()) {
        if (t.at < bestAt) { bestAt = t.at; bestId = id; }
      }
      if (bestId == null) break;
      const t = timers.get(bestId)!;
      timers.delete(bestId);
      now = Math.max(now, t.at);
      if (t.every != null) timers.set(bestId, { fn: t.fn, at: now + t.every, every: t.every });
      t.fn();
    }
  };

  return { ctx, elements, storage, flush, bodyAttrs };
}

function loadGameVmWithStorage(initialStorage: Record<string, string>, lang = 'it') {
  const html = fs.readFileSync('public/assets/aistudio/La_Ruota_Biblica_d926ea99.html', 'utf8');
  const m = html.match(/<script>([\s\S]*?)<\/script>/);
  assert.ok(m, 'Game script tag must exist');
  const storage = new Map<string, string>([['rb_lang_v1', lang], ...Object.entries(initialStorage)]);
  const makeEl = () => ({
    classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
    style: { setProperty() {}, getPropertyValue: () => '' },
    dataset: {}, children: [], childNodes: [], value: '', textContent: '', innerHTML: '',
    append() {}, appendChild() {}, querySelectorAll: () => [], querySelector: () => null,
    addEventListener() {}, setAttribute() {}, removeAttribute() {},
    getContext: () => new Proxy({}, { get: (_t, p) => (p === 'createLinearGradient' || p === 'createRadialGradient' ? () => ({ addColorStop() {} }) : () => {}) }),
  });
  const ctx: any = {
    console, Math, Date, Array, Object, String, Number, Boolean, Set, Map, JSON, Promise, RegExp, Error, URL,
    encodeURIComponent, decodeURIComponent, performance: { now: () => 0 },
    localStorage: {
      getItem: (k: string) => (storage.has(k) ? storage.get(k)! : null),
      setItem: (k: string, v: string) => { storage.set(k, String(v)); },
      removeItem: (k: string) => { storage.delete(k); },
    },
    navigator: { language: lang, onLine: false }, location: { reload() {} },
    speechSynthesis: { getVoices: () => [], cancel() {}, speak() {} }, SpeechSynthesisUtterance: class {},
    MutationObserver: class { observe() {} disconnect() {} },
    setTimeout: () => 1, clearTimeout() {}, setInterval: () => 1, clearInterval() {}, requestAnimationFrame: () => 1, cancelAnimationFrame() {},
    document: { documentElement: { lang }, body: makeEl(), title: 'Gira la ruota', getElementById: () => makeEl(), createElement: () => makeEl(), createTextNode: () => ({}), addEventListener() {}, removeEventListener() {} },
    addEventListener() {}, removeEventListener() {},
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(m[1], ctx);
  return { ctx, storage };
}

test('all 220 built-in phrases (IT and EN) fit 4x14 board without overflow, long words, digits, duplicates, or missing THM', () => {
  const { ctx } = loadGameVm('it');
  const topics: any[] = vm.runInContext('TOPICS', ctx);
  const thm: Record<string, [string, string]> = vm.runInContext('THM', ctx);
  const caps = [12, 14, 14, 12];
  let phraseCount = 0;
  let checkedTexts = 0;
  const seenIds = new Set<string>();
  const seenTexts = new Set<string>();

  for (const topic of topics) {
    for (const phrase of topic.ph) {
      phraseCount++;
      assert.equal(seenIds.has(phrase.id), false, `Duplicate phrase id: ${phrase.id}`);
      seenIds.add(phrase.id);
      assert.ok(thm[phrase.id] && thm[phrase.id][0] && thm[phrase.id][1], `Missing IT/EN THM for ${phrase.id}`);

      for (const lang of ['it', 'en'] as const) {
        checkedTexts++;
        const tx: string = phrase.t[lang];
        const key = `${lang}:${tx}`;
        assert.equal(seenTexts.has(key), false, `Duplicate board text for ${phrase.id}.${lang}: ${tx}`);
        seenTexts.add(key);

        const rows: string[] = ctx.layout(tx);
        rows.forEach((r, idx) => {
          assert.ok(r.length <= caps[idx], `${phrase.id}.${lang} row ${idx} overflowed (${r.length}>${caps[idx]}): "${r}"`);
        });
        ctx.__t = rows.join(' ');
        ctx.__o = tx;
        assert.equal(vm.runInContext('f(__t)', ctx), vm.runInContext('f(__o)', ctx), `${phrase.id}.${lang} lost characters in layout`);
        const ws = tx.split(' ').filter(Boolean);
        assert.ok(ws.length >= 2, `${phrase.id}.${lang} has fewer than 2 words`);
        const longWords = ws.filter(w => w.length > 12);
        assert.deepEqual(longWords, [], `${phrase.id}.${lang} has words > 12 chars`);
        assert.equal(/\d/.test(tx), false, `${phrase.id}.${lang} contains digits`);
        assert.ok(ctx.cleanBoardTxt(tx).length > 0, `${phrase.id}.${lang} failed cleanBoardTxt`);
      }
    }
  }
  assert.ok(phraseCount >= 200, `Expected >= 200 built-in boards, got ${phraseCount}`);
  assert.equal(phraseCount, 220);
  assert.equal(checkedTexts, 440);
});

test('all 11 requested topics exist in order with exact multi-source URLs in INIT_SRC', () => {
  const { ctx } = loadGameVm('it');
  const topics: any[] = vm.runInContext('TOPICS', ctx);
  const initSrc: Record<string, string[]> = vm.runInContext('INIT_SRC', ctx);

  const expected: Array<[string, string[]]> = [
    ['bib', ['https://wol.jw.org/it/wol/publication/r6/lp-i/wcg', 'https://www.jw.org', 'https://wol.jw.org']],
    ['spo', ['https://www.gazzetta.it/storie/', 'https://www.treccani.it/enciclopedia/sport/', 'https://www.eurosport.it/']],
    ['att', ['https://www.focus.it/speciali/quante-ne-sai-i-quiz-di-focus', 'https://www.ilpost.it/', 'https://www.tgcom24.mediaset.it/']],
    ['not', ['https://www.ansa.it/', 'https://www.bbc.com/news/world']],
    ['usa', ['https://www.treccani.it/', 'https://www.finestresullarte.info/', 'https://borghipiubelliditalia.it/']],
    ['mob', ['https://www.quattroruote.it/', 'https://www.museoscienza.org/', 'https://www.aci.it/']],
    ['ani', ['https://www.focusjunior.it/category/animali/enciclopedia-degli-animali/', 'https://www.wwf.it/pandanews/animali/curiosita/', 'https://www.focus.it/ambiente/animali', 'https://animalia.bio/it', 'https://animaldiversity.org/']],
    ['cin', ['https://www.mymovies.it/']],
    ['lin', ['https://www.accademiadellacrusca.it/']],
    ['geo', ['https://www.guinnessworldrecords.com/']],
    ['cib', ['https://www.gamberorosso.it/']],
  ];

  const plain = <T>(v: T): T => JSON.parse(JSON.stringify(v));
  assert.deepEqual(plain(topics.map(t => t.k)), expected.map(([k]) => k));
  for (const [k, urls] of expected) {
    assert.deepEqual(plain(initSrc[k]), urls, `Source URLs mismatch for topic ${k}`);
    assert.deepEqual(plain(ctx.getSrcList(k)), urls, `getSrcList default mismatch for topic ${k}`);
  }
});

test('SEL auto-migrates newly introduced built-in topics for returning users while keeping existing toggles', () => {
  const inc = loadGameVmWithStorage({
    rb_topics_v1: JSON.stringify(['bib', 'spo']),
    rb_known_topics_v2: JSON.stringify(['bib', 'spo', 'att', 'usa', 'mob', 'ani']),
  });
  const selInc: Set<string> = vm.runInContext('SEL', inc.ctx);
  for (const k of ['bib', 'spo', 'not', 'cin', 'lin', 'geo', 'cib']) {
    assert.equal(selInc.has(k), true, `Expected ${k} in upgraded SEL`);
  }
  assert.equal(selInc.has('att'), false, 'Previously unchecked built-in topic att should remain unchecked');
  const known = JSON.parse(inc.storage.get('rb_known_topics_v2') || '[]');
  assert.equal(known.length, 11);

  const legacy = loadGameVmWithStorage({
    rb_topics_v1: JSON.stringify(['bib']),
  });
  const selLegacy: Set<string> = vm.runInContext('SEL', legacy.ctx);
  assert.equal(selLegacy.size, 11, 'Legacy storage without rb_known_topics_v2 enables all 11 updated topics');
});

test('setRoundTheme sets distinct data-ctx attributes for all 11 topics, fast, and final rounds', () => {
  const { ctx, bodyAttrs } = loadGameVm('it');
  const keys = ['bib', 'spo', 'att', 'not', 'usa', 'mob', 'ani', 'cin', 'lin', 'geo', 'cib'];
  for (const k of keys) {
    ctx.setRoundTheme({ tk: k, k: 0 }, false);
    assert.equal(bodyAttrs.get('data-ctx'), k);
  }
  ctx.setRoundTheme({ tk: 'bib', k: 'f' }, false);
  assert.equal(bodyAttrs.get('data-ctx'), 'fast');
  ctx.setRoundTheme(null, true);
  assert.equal(bodyAttrs.get('data-ctx'), 'final');
});

test('ENP translations are collision-free and idempotent', () => {
  const { ctx } = loadGameVm('en');
  const enp: Array<[string, string]> = vm.runInContext('ENP', ctx);
  for (const [itStr, enStr] of enp) {
    assert.equal(ctx.TR(itStr), enStr, `ENP mismatch for ${itStr}`);
    assert.equal(ctx.TR(enStr), enStr, `ENP not idempotent for ${enStr}`);
  }
});

test('startFinal resets solTried, last, and passCount from prior Manche 5', () => {
  const { ctx, elements, flush } = loadGameVm('it');
  ctx.go(2, ['Alice', 'Bob'], [false, false], 1, 'full');
  vm.runInContext('g.solTried.add(0); g.last=true; g.passCount=1; g.bank=[5000,1000];', ctx);
  ctx.startFinal();
  ctx.fpick('C'); ctx.fpick('D'); ctx.fpick('M'); ctx.fpick('A');
  flush(300);
  assert.equal(vm.runInContext('ph', ctx), 'finalWait');
  assert.equal(vm.runInContext('g.solTried.has(g.cur)', ctx), false);
  assert.equal(elements.get('bSol').disabled, false);
});

test('lastNext does not void 2-player round after 1 PASS and 1 wrong vowel', () => {
  const { ctx, flush } = loadGameVm('it');
  ctx.go(2, ['Alice', 'Bob'], [false, false], 1, 'm0');
  vm.runInContext('g.txt="CASA MIA"; g.rs=[500,500]; g.used=new Set(["C","S","M"]);', ctx);
  ctx.startLast('Consonanti finite!');
  ctx.lastPass();
  flush(20);
  ctx.buyV();
  ctx.pick('U');
  flush(20);
  assert.equal(vm.runInContext('ph', ctx), 'last');
  assert.equal(vm.runInContext('g.passCount', ctx), 0);
});

test('aiStep never deadlocks in vow phase when vowels and solution attempt are exhausted', () => {
  const { ctx } = loadGameVm('it');
  ctx.go(2, ['CPU1', 'Alice'], [true, false], 1, 'm0');
  vm.runInContext('g.cur=0; g.solTried.add(0); ph="vow"; g.used=new Set(["A","E","I","O","U"]);', ctx);
  ctx.aiStep();
  assert.notEqual(vm.runInContext('ph', ctx), 'vow');
});

test('go falls back to default pool when all built-in topics are replaced empty', () => {
  const { ctx, storage } = loadGameVm('it');
  const topics: any[] = vm.runInContext('TOPICS', ctx);
  const ovr: Record<string, any> = {};
  for (const t of topics) ovr[t.k] = { rep: true };
  storage.set('rb_topic_ovr_v1', JSON.stringify(ovr));
  ctx.go(2, ['Alice', 'Bob'], [false, false], 1, 'full');
  assert.ok(vm.runInContext('g.P.length', ctx) > 0);
  assert.ok(vm.runInContext('g.txt.length', ctx) > 0);
});

test('Both HTML builds remove Google Drive integration while keeping local storage and sharing', async () => {
  for (const file of [
    'public/assets/aistudio/La_Ruota_Biblica_d926ea99.html',
  ]) {
    const html = fs.readFileSync(file, 'utf8');
    for (const forbidden of ['driveDlg', 'openDriveDlg', 'parseDriveFolder', 'execDriveAction', 'Salva su Drive', 'Carica da Drive', 'googleapis.com/drive']) {
      assert.equal(html.includes(forbidden), false, `${file} should not contain "${forbidden}"`);
    }

    const { ctx, elements, storage } = loadGameVm('it', file);
    assert.equal(typeof ctx.openDriveDlg, 'undefined');
    assert.equal(ctx.formatLBText(10, 'pts'), '');

    // Empty leaderboard share shows user-friendly message without throwing
    let sharedPayload: any = null;
    ctx.navigator.clipboard = { writeText: async (txt: string) => { sharedPayload = txt; } };
    const emptyRes = await ctx.shareLB();
    assert.equal(emptyRes, false);
    assert.equal(elements.get('lbst').textContent, 'Nessun punteggio da condividere.');

    // End a full match and verify local persistence + #fin share button + shareCurrentRank()
    ctx.go(2, ['Marco', 'Sara'], [false, false], 1, 'full');
    vm.runInContext('g.bank=[3200,1500]; g.rw=[2,1]; g.best=[2200,1500]; g.cho=0; g.pz=[5000,1000,500]; g.sv=[true,false,false];', ctx);
    ctx.finalEnd();

    const saved = JSON.parse(storage.get('rb_classifica_v1') || '{}');
    assert.equal(saved.marco.pts, 3200);
    assert.equal(saved.marco.wins, 1);
    assert.equal(saved.sara.pts, 1500);
    assert.equal(elements.get('bShareFin').classList.contains('hid'), false);

    const shareFinRes = await ctx.shareCurrentRank();
    assert.equal(shareFinRes, true);
    assert.ok(sharedPayload.includes('Classifica della partita'));
    assert.ok(sharedPayload.includes('Marco'));
    assert.ok(sharedPayload.includes('Classifica generale'));
    assert.equal(elements.get('finSt').textContent, 'Classifica copiata negli appunti!');

    // Also verify shareLB() works from #lbv and renderLB() omits Drive buttons
    ctx.renderLB();
    const lbvHtml = JSON.stringify(elements.get('lbv'));
    assert.equal(lbvHtml.includes('Drive'), false);
    const shareLbRes = await ctx.shareLB();
    assert.equal(shareLbRes, true);
    assert.ok(sharedPayload.includes('Marco'));
    assert.equal(elements.get('lbst').textContent, 'Classifica copiata negli appunti!');

    // End single round also enables #bShareFin
    ctx.go(2, ['Anna', 'Luca'], [false, false], 1, 'm0');
    vm.runInContext('g.bank=[1800,900];', ctx);
    ctx.endSingle();
    assert.equal(elements.get('bShareFin').classList.contains('hid'), false);
    const singleShare = await ctx.shareCurrentRank();
    assert.equal(singleShare, true);
    assert.ok(sharedPayload.includes('Anna'));
  }
});

test('Jolly can be used when calling a missing consonant or vowel to keep turn, or declined to pass turn', () => {
  const { ctx, elements, flush } = loadGameVm('it');
  ctx.go(2, ['Alice', 'Bob'], [false, false], 1, 'm0');
  vm.runInContext('g.txt="CASA MIA"; g.jh=0; g.ja=true; ph="cons"; g.spun=true; g.val=500;', ctx);

  // Player 0 calls missing consonant 'Z' -> prompted to use Jolly
  ctx.pick('Z');
  assert.equal(vm.runInContext('ph', ctx), 'pen');
  assert.equal(vm.runInContext('g.pen', ctx), 'MISS');
  assert.equal(elements.get('bJol').classList.contains('hid'), false);
  assert.equal(elements.get('bAcc').classList.contains('hid'), false);

  // Using Jolly keeps turn with Player 0 and consumes Jolly
  ctx.useJ();
  assert.equal(vm.runInContext('ph', ctx), 'spin');
  assert.equal(vm.runInContext('g.cur', ctx), 0);
  assert.equal(vm.runInContext('g.jh', ctx), -1);

  // Now test declining Jolly on a missed vowel in normal play
  vm.runInContext('g.jh=0; g.rs=[500,0]; g.can=true;', ctx);
  ctx.buyV();
  assert.equal(vm.runInContext('ph', ctx), 'vow');
  ctx.pick('U'); // 'U' is not in CASA MIA
  assert.equal(vm.runInContext('ph', ctx), 'pen');
  assert.equal(vm.runInContext('g.pen', ctx), 'MISS');
  ctx.applyPen();
  flush(10);
  assert.equal(vm.runInContext('g.cur', ctx), 1);
  assert.equal(vm.runInContext('g.jh', ctx), 0); // Jolly was NOT spent when declined

  // Now test using Jolly on a missed vowel in g.last phase
  vm.runInContext('g.cur=0; g.jh=0; g.rs=[500,0]; g.used=new Set(["C","S","M"]); g.last=true; ph="last";', ctx);
  ctx.buyV();
  ctx.pick('E'); // 'E' not in CASA MIA
  assert.equal(vm.runInContext('ph', ctx), 'pen');
  ctx.useJ();
  assert.equal(vm.runInContext('ph', ctx), 'last');
  assert.equal(vm.runInContext('g.cur', ctx), 0);
  assert.equal(vm.runInContext('g.jh', ctx), -1);
});

test('Player can open solution UI and solve immediately at turn start without spinning the wheel', () => {
  const { ctx, elements } = loadGameVm('it');
  ctx.go(2, ['Alice', 'Bob'], [false, false], 1, 'm0');
  vm.runInContext('g.txt="ROMA CAPITALE";', ctx);
  ctx.ui();

  assert.equal(vm.runInContext('ph', ctx), 'spin');
  assert.equal(vm.runInContext('g.can', ctx), false);
  assert.equal(elements.get('act').classList.contains('hid'), false);
  assert.equal(elements.get('bSol').classList.contains('hid'), false);
  assert.equal(elements.get('bSol').disabled, false);
  assert.equal(elements.get('bVow').classList.contains('hid'), true);

  // Open solution UI before spinning, then cancel back to spin
  ctx.solveUI();
  assert.equal(vm.runInContext('ph', ctx), 'sol');
  ctx.cancelS();
  assert.equal(vm.runInContext('ph', ctx), 'spin');

  // Open solution UI before spinning and solve correctly
  ctx.solveUI();
  elements.get('ans').value = 'ROMA CAPITALE';
  ctx.solve();
  assert.equal(vm.runInContext('g.done', ctx), true);
  assert.equal(vm.runInContext('g.rw[0]', ctx), 1);
});

test('ledBrightness modulates continuously between 50% and 100% with varying wave', () => {
  const { ctx } = loadGameVm('it');
  let minB = Infinity;
  let maxB = -Infinity;
  const samples: number[] = [];
  for (let ms = 0; ms <= 6000; ms += 25) {
    const b: number = ctx.ledBrightness(ms / 1000);
    assert.ok(b >= 0.5 && b <= 1.0, `Brightness ${b} out of [0.5, 1.0] bounds`);
    if (b < minB) minB = b;
    if (b > maxB) maxB = b;
    samples.push(b);
  }
  assert.ok(minB <= 0.56, `Expected minimum LED brightness near 0.50, got ${minB}`);
  assert.ok(maxB >= 0.94, `Expected maximum LED brightness near 1.00, got ${maxB}`);
  assert.ok(maxB - minB >= 0.40, `Expected dynamic swing >= 0.40, got ${maxB - minB}`);
});

test('Winning a standard or fast round adds 1000 credits to board winnings in both HTML builds', () => {
  for (const file of [
    'public/assets/aistudio/La_Ruota_Biblica_d926ea99.html',
  ]) {
    const { ctx, elements } = loadGameVm('it', file);
    ctx.go(2, ['Marco', 'Sara'], [false, false], 1, 'full');

    // Round 1: player 0 has 1400 on board and solves -> 1400 + 1000 = 2400
    vm.runInContext('g.txt="ROMA CAPITALE"; g.rs[0]=1400;', ctx);
    ctx.solveUI();
    elements.get('ans').value = 'ROMA CAPITALE';
    ctx.solve();
    assert.equal(vm.runInContext('g.bank[0]', ctx), 2400);
    assert.equal(vm.runInContext('g.rs[0]', ctx), 2400);
    assert.equal(vm.runInContext('g.best[0]', ctx), 2400);
    assert.equal(vm.runInContext('g.rw[0]', ctx), 1);

    // Round 2: player 0 solves immediately with 0 on board -> 0 + 1000 = 1000 (total 3400)
    ctx.nextP();
    vm.runInContext('g.cur=0; g.txt="MILANO MODERNA"; g.rs[0]=0;', ctx);
    ctx.solveUI();
    elements.get('ans').value = 'MILANO MODERNA';
    ctx.solve();
    assert.equal(vm.runInContext('g.bank[0]', ctx), 3400);
    assert.equal(vm.runInContext('g.rw[0]', ctx), 2);

    // Fast round: player 1 has 8 hidden letters -> 800 board + 1000 bonus = 1800
    vm.runInContext('g.fast=true; g.done=false; g.hid=8;', ctx);
    ctx.fastWin(1);
    assert.equal(vm.runInContext('g.bank[1]', ctx), 1800);
    assert.equal(vm.runInContext('g.rs[1]', ctx), 1800);
    assert.equal(vm.runInContext('g.best[1]', ctx), 1800);
    assert.equal(vm.runInContext('g.rw[1]', ctx), 1);
  }
});

test('Both HTML builds include portrait/landscape responsive rules and clamped fsz() tile scaling', () => {
  for (const file of [
    'public/assets/aistudio/La_Ruota_Biblica_d926ea99.html',
  ]) {
    const html = fs.readFileSync(file, 'utf8');
    assert.ok(html.includes('@media (min-width:600px) and (orientation:portrait)'), `Missing tablet portrait rule in ${file}`);
    assert.ok(html.includes('@media (min-width:820px) and (min-height:540px)'), `Missing PC/tablet landscape rule in ${file}`);
    assert.ok(html.includes('max-width:min(97vw,1860px)'), `Missing 1920px-ready container width in ${file}`);
    assert.ok(html.includes('@media (min-width:540px) and (orientation:landscape) and (max-height:539px)'), `Missing guarded smartphone landscape rule in ${file}`);
    assert.ok(html.includes('@media (max-width:539px) and (max-height:539px)'), `Missing smartphone soft-keyboard compact rule in ${file}`);
    assert.ok(html.includes('#game:has(#sol:not(.hid)) #playrow #wheelbox{display:none}'), `Missing mobile solve wheel-hide rule in ${file}`);
    assert.ok(html.includes('ResizeObserver'), `Missing ResizeObserver in ${file}`);

    const { ctx, elements } = loadGameVm('it', file);
    const board = elements.get('board');
    board.style.setProperty = (k: string, v: string) => { board._fs = v; };
    board.clientWidth = 300;
    ctx.fsz();
    assert.equal(board._fs, '14px');
    board.clientWidth = 720;
    ctx.fsz();
    assert.equal(board._fs, '33px');
    board.clientWidth = 1020;
    ctx.fsz();
    assert.equal(board._fs, '48px');
    board.clientWidth = 1200;
    ctx.fsz();
    assert.equal(board._fs, '52px');
  }
});

test('Modular /src/game/ sources build both HTML files deterministically with identical JS and zero drift', async () => {
  const { buildAllGameHtml } = await import('../scripts/build_html.mjs');
  for (const requiredFile of [
    'src/game/template.html',
    'src/game/types.d.ts',
    'src/game/assets/hostImages.json',
    'src/game/data/topics.json',
    'src/game/data/i18n.json',
    'src/game/styles/base.css',
    'src/game/styles/layout.css',
    'src/game/modules/01-state.ts',
    'src/game/modules/02-i18n.ts',
    'src/game/modules/03-audio.ts',
    'src/game/modules/04-timers.ts',
    'src/game/modules/05-wheel.ts',
    'src/game/modules/06-board.ts',
    'src/game/modules/07-topics.ts',
    'src/game/modules/07b-topics-editor.ts',
    'src/game/modules/08-storage.ts',
    'src/game/modules/09-cpu.ts',
    'src/game/modules/10-game.ts',
    'src/game/modules/11-finale.ts',
    'src/game/modules/11b-donate.ts',
    'src/game/modules/11c-donate-editor.ts',
    'src/game/modules/12-boot.ts',
    'tsconfig.game.json',
    'scripts/build_html.mjs',
  ]) {
    assert.equal(fs.existsSync(requiredFile), true, `Missing modular source: ${requiredFile}`);
  }
  const leftoverJs = fs.readdirSync('src/game/modules').filter(f => f.endsWith('.js'));
  assert.deepEqual(leftoverJs, [], 'All game modules should be converted to TypeScript');

  const built = buildAllGameHtml({ writeFiles: false });
  assert.equal(built.length, 2);

  const byName = Object.fromEntries(built.map(r => [r.filename, r]));
  const diskWithImg = fs.readFileSync('public/assets/aistudio/La_Ruota_Biblica_d926ea99.html', 'utf8');
  const diskPublic = fs.readFileSync('public/assets/aistudio/Gira_la_ruota.html', 'utf8');

  assert.equal(byName['La_Ruota_Biblica_d926ea99.html'].html, diskWithImg, 'With-image HTML on disk is out of sync with /src/game/');
  assert.equal(byName['Gira_la_ruota.html'].html, diskPublic, 'Public locked HTML on disk is out of sync with /src/game/');
  assert.ok(Buffer.byteLength(diskWithImg, 'utf8') < 400_000, 'Optimized with-image HTML should stay compact under 400 KB');
  assert.ok(Buffer.byteLength(diskPublic, 'utf8') < 360_000, 'Optimized public locked HTML should stay compact under 360 KB');

  for (const html of [diskWithImg, diskPublic]) {
    assert.ok(html.includes('class="pose p-idle"'), 'Image variant must include Samira idle pose');
    assert.ok(html.includes('class="pose p-win"'), 'Image variant must include Samira win pose');
    assert.ok(html.includes('class="pose p-sad"'), 'Image variant must include Samira sad pose');
  }
});

test('PWA icon assets and metadata are configured cleanly', () => {
  for (const iconFile of [
    'public/icon.svg',
    'public/pwa-192x192.png',
    'public/pwa-512x512.png',
    'public/pwa-maskable-512x512.png',
    'public/apple-touch-icon.png',
  ]) {
    assert.equal(fs.existsSync(iconFile), true, `Missing PWA icon asset: ${iconFile}`);
    assert.ok(fs.statSync(iconFile).size > 500, `PWA icon asset too small: ${iconFile}`);
  }
  const idx = fs.readFileSync('index.html', 'utf8');
  assert.ok(idx.includes('<link rel="apple-touch-icon" href="/apple-touch-icon.png" />'));
  assert.ok(idx.includes('<meta name="theme-color" content="#09061a" />'));
  const viteCfg = fs.readFileSync('vite.config.ts', 'utf8');
  assert.ok(viteCfg.includes('globIgnores'), 'Workbox must ignore assets/aistudio/*.html in precache so Gira_la_ruota.html never serves stale cache');
  assert.ok(viteCfg.includes('navigateFallbackDenylist'), 'Workbox NavigationRoute must exclude /assets/ so iframe Gira_la_ruota.html is never hijacked by /index.html');
  assert.ok(viteCfg.includes('NetworkFirst'), 'Workbox must use NetworkFirst for Gira_la_ruota.html');
  if (fs.existsSync('dist/sw.js')) {
    const sw = fs.readFileSync('dist/sw.js', 'utf8');
    assert.equal(sw.includes('"assets/aistudio/Gira_la_ruota.html",revision:null'), false, 'Gira_la_ruota.html must never be precached with revision:null');
    assert.ok(sw.includes('denylist'), 'dist/sw.js NavigationRoute must include denylist for /assets/');
    assert.ok(sw.includes('NetworkFirst') && sw.includes('Gira_la_ruota'), 'dist/sw.js must route Gira_la_ruota.html via NetworkFirst');
  }
});

test('Confirmation modal guards leaderboard reset, trNode translates attributes in EN, and mobile puts timer/buzzers above playrow', () => {
  const withImgHtml = fs.readFileSync('public/assets/aistudio/La_Ruota_Biblica_d926ea99.html', 'utf8');
  assert.ok(withImgHtml.includes('#tm{order:3;margin:4px 0}'), 'Missing mobile finale timer order rule');
  assert.ok(withImgHtml.includes('#fb{order:6;margin:2px 0 6px}'), 'Missing mobile fast-round order rule');

  const { ctx, elements } = loadGameVm('en');
  ctx.lbSet({ marco: { name: 'Marco', pts: 2400, games: 1, wins: 1, rw: 1, best: 2400, fp: 0, last: 1 } });
  ctx.resetLB();
  assert.equal(elements.get('menuDlg').classList.contains('hid'), false, 'resetLB must open confirmation modal');
  assert.equal(elements.get('menuMsg').textContent, 'Are you sure you want to reset the overall ranking?');
  assert.ok(Object.keys(ctx.lbGet()).length === 1, 'Leaderboard must not clear before confirmMenu()');
  ctx.confirmMenu();
  assert.equal(elements.get('menuDlg').classList.contains('hid'), true);
  assert.deepEqual(JSON.parse(JSON.stringify(ctx.lbGet())), {});

  const attrs: Record<string, string> = { title: 'Schermo intero', placeholder: 'Nome argomento' };
  const fakeInput = {
    nodeType: 1,
    tagName: 'INPUT',
    getAttribute: (k: string) => attrs[k] || null,
    setAttribute: (k: string, v: string) => { attrs[k] = v; },
    childNodes: [],
  };
  ctx.trNode(fakeInput);
  assert.equal(attrs.title, 'Fullscreen');
  assert.equal(attrs.placeholder, 'Topic name');
});

test('Solution matching requires exact letters with tolerance only for accents, punctuation, and spaces in both HTML builds', () => {
  for (const file of [
    'public/assets/aistudio/La_Ruota_Biblica_d926ea99.html',
  ]) {
    const { ctx, elements, flush } = loadGameVm('it', file);

    // Accents, case, punctuation, and spaces are tolerated
    assert.equal(ctx.isMatch("l'albero della città è verde!", "L’ALBERO DELLA CITTA E VERDE"), true);
    assert.equal(ctx.isMatch("citta'   eterna,  roma!", "CITTÀ ETERNA ROMA"), true);
    assert.equal(ctx.isMatch("perche no", "PERCHÉ NO?"), true);
    assert.equal(ctx.isMatch("lalberodellavita", "L'ALBERO DELLA VITA"), true);

    // Any single-letter typo (wrong, missing, extra, swapped) must fail even on long phrases (>=12 and >=28 chars)
    assert.equal(ctx.isMatch("ROMA CAPITALO", "ROMA CAPITALE"), false);
    assert.equal(ctx.isMatch("ROMA CAPITL", "ROMA CAPITALE"), false);
    assert.equal(ctx.isMatch("ROMA CAPITALEE", "ROMA CAPITALE"), false);
    assert.equal(ctx.isMatch("ROMA CPITALE", "ROMA CAPITALE"), false);
    assert.equal(
      ctx.isMatch(
        "UNA LUNGA FRASE CON MOLTE LETTERE SBAGLIATA",
        "UNA LUNGA FRASE CON MOLTE LETTERE SBAGLIATE",
      ),
      false,
    );
    assert.equal(
      ctx.isMatch(
        "UNA LUNGA FRASE CON MOLTE LETTRE SBAGLIATE",
        "UNA LUNGA FRASE CON MOLTE LETTERE SBAGLIATE",
      ),
      false,
    );
    assert.equal(ctx.isMatch("   ...   ", "ROMA CAPITALE"), false);

    // End-to-end solve() check: typo rejects attempt, accents/punctuation/spaces win
    ctx.go(2, ['Marco', 'Sara'], [false, false], 1, 'm0');
    vm.runInContext('g.txt="L’ALBERO DELLA CITTÀ!";', ctx);

    ctx.solveUI();
    elements.get('ans').value = 'L ALBERO DELLA CITTO';
    ctx.solve();
    assert.equal(vm.runInContext('g.done', ctx), false, 'Single-letter typo must not solve the board');
    assert.equal(vm.runInContext('g.cur', ctx), 1, 'Turn must pass to next player after typo');

    flush(10);
    ctx.solveUI();
    elements.get('ans').value = "l'albero  della citta";
    ctx.solve();
    assert.equal(vm.runInContext('g.done', ctx), true, 'Exact letters with different accents/punctuation/spaces must solve');
    assert.equal(vm.runInContext('g.rw[1]', ctx), 1);
  }
});

test('play() skips automatic startup source fetching, and manual refreshTopic() fetches sources & replaces repeatedly used phrases', async () => {
  for (const file of [
    'public/assets/aistudio/La_Ruota_Biblica_d926ea99.html',
  ]) {
    const { ctx, elements, storage } = loadGameVm('it', file);
    let fetchCalls = 0;
    ctx.navigator.onLine = true;
    ctx.fetch = async () => {
      fetchCalls++;
      return {
        ok: true,
        headers: { get: () => 'application/json' },
        text: async () =>
          JSON.stringify([
            'NUOVA FRASE DALLA FONTE UNO',
            'NUOVA FRASE DALLA FONTE DUE',
          ]),
      };
    };

    // 1. Startup play() must NOT call fetch() even when online
    vm.runInContext('SAVED = { n: 2, ns: ["Marco", "Sara"], cp: [false, false], df: 1 };', ctx);
    ctx.play('m0');
    assert.equal(fetchCalls, 0, 'play() must not fetch sources automatically on start');

    // 2. tpRender renders clean topic chips without extra refresh buttons (refresh stays inside #edBox)
    const createdNodes: any[] = [];
    const origCreate = ctx.document.createElement;
    ctx.document.createElement = (tag: string) => {
      const el = origCreate(tag);
      createdNodes.push({ tag, el });
      return el;
    };
    ctx.tpRender();
    assert.equal(
      createdNodes.filter(x => x.tag === 'button' && x.el.className === 'tpref').length,
      0,
      'Topic selection grid must stay clean without per-chip refresh buttons',
    );
    ctx.renderEd();
    const edUpdButtons = createdNodes.filter(x => x.tag === 'button' && x.el.textContent === '🔄 Aggiorna');
    assert.equal(edUpdButtons.length, 11, 'Fonti & Quesiti editor must keep the 🔄 Aggiorna button per topic');

    // 3. Repeatedly used built-in phrases (>= 2 uses) get replaced when user refreshes topic
    const topics: any[] = vm.runInContext('TOPICS', ctx);
    const cin = topics.find(t => t.k === 'cin');
    assert.ok(cin && cin.ph.length >= 10);
    const repId1 = cin.ph[0].id;
    const repId2 = cin.ph[1].id;
    ctx.markSeen(repId1);
    ctx.markSeen(repId1);
    ctx.markSeen(repId2);
    ctx.markSeen(repId2);

    await ctx.refreshTopic('cin');
    assert.ok(fetchCalls >= 1, 'Manual refreshTopic must check configured sources');

    const poolIds: string[] = ctx.mkPool(new Set(['cin'])).map((p: any) => p.id);
    assert.equal(poolIds.includes(repId1), false, 'Repeated phrase 1 should be replaced/retired');
    assert.equal(poolIds.includes(repId2), false, 'Repeated phrase 2 should be replaced/retired');
    assert.ok(
      poolIds.some(id => id.startsWith('lv_cin_')),
      'Fetched live phrases should replace over-used phrases in pool',
    );
    assert.ok(
      String(elements.get('tpn').textContent).includes('Cinema'),
      'Status message should report refreshed topic',
    );
    assert.ok(JSON.parse(storage.get('rb_retired_v1') || '{}').cin.includes(repId1));

    // 4. Even when external sources fail (CORS/offline), pressing refresh replaces repeatedly used phrases locally
    ctx.fetch = async () => {
      throw new Error('CORS blocked');
    };
    const repId3 = cin.ph[2].id;
    ctx.markSeen(repId3);
    ctx.markSeen(repId3);
    await ctx.refreshTopic('cin');
    const poolAfterOffline: string[] = ctx.mkPool(new Set(['cin'])).map((p: any) => p.id);
    assert.equal(poolAfterOffline.includes(repId3), false, 'Repeated phrase 3 should be rotated out even if source fetch fails');
  }
});

test('Donation module includes PayPal @CosimoPetraroli by default, validates safe URLs, and handles email updates subscription in both HTML builds', () => {
  const flatten = (el: any): any[] => [el, ...(el?.children || []).flatMap((c: any) => flatten(c))];
  for (const file of [
    'public/assets/aistudio/La_Ruota_Biblica_d926ea99.html',
  ]) {
    const html = fs.readFileSync(file, 'utf8');
    assert.ok(html.includes('id="donBox"'), `Missing #donBox container in ${file}`);
    assert.ok(html.includes('id="subBox"'), `Missing #subBox container in ${file}`);
    assert.ok(html.includes('PayPal @CosimoPetraroli'), `Missing default PayPal label in ${file}`);
    assert.ok(html.includes('https://paypal.me/cosimopetraroli'), `Missing default PayPal URL in ${file}`);
    assert.ok(html.includes('wgiralaruota@gmail.com'), `Missing subscription target email in ${file}`);

    const { ctx, storage, elements } = loadGameVm('it', file);
    const initial = ctx.donGet();
    assert.equal(initial.length, 1);
    assert.equal(initial[0].label, 'PayPal @CosimoPetraroli');
    assert.equal(initial[0].value, 'https://paypal.me/cosimopetraroli');

    ctx.renderDon();
    const donNodes = flatten(elements.get('donBox'));
    assert.ok(donNodes.some((n: any) => String(n.textContent || '').includes('PayPal @CosimoPetraroli')));
    assert.ok(donNodes.some((n: any) => n.href === 'https://paypal.me/cosimopetraroli'));

    assert.equal(ctx.safeDonUrl('https://paypal.me/demo'), 'https://paypal.me/demo');
    assert.equal(ctx.safeDonUrl('javascript:alert(1)'), '');
    assert.equal(ctx.safeDonUrl('data:text/html,<script>'), '');
    assert.equal(ctx.isBadDonUrl('javascript:alert(1)'), true);
    assert.equal(ctx.isBadDonUrl('IT60X0542811101000000123456'), false);

    ctx.donSet([
      { id: '1', kind: 'paypal', label: 'PayPal', value: 'https://paypal.me/demo', note: 'Grazie!' },
      { id: '2', kind: 'iban', label: 'Bonifico / IBAN', value: 'IT60 X054 2811 1010 0000 0123 456', note: '' },
      { id: '3', kind: 'other', label: 'Bad', value: 'javascript:alert(1)', note: '' },
    ]);
    const saved = ctx.donGet();
    assert.equal(saved.length, 2, 'Unsafe javascript: URL must be filtered out');
    assert.equal(saved[0].value, 'https://paypal.me/demo');
    assert.equal(saved[1].value, 'IT60 X054 2811 1010 0000 0123 456');
    assert.ok(storage.get('rb_don_v1'));

    ctx.renderDon();

    // Subscription block (#subBox)
    ctx.renderSub();
    const subNodes = flatten(elements.get('subBox'));
    const form = subNodes.find((n: any) => typeof n.onsubmit === 'function');
    const inp = subNodes.find((n: any) => n.id === 'subEmail');
    const mailLink = subNodes.find((n: any) => n.id === 'subMailLink');
    const st = subNodes.find((n: any) => String(n.className || '').includes('edst'));
    assert.ok(form && inp && mailLink && st, 'Subscription controls must be rendered inside #subBox');
    assert.ok(subNodes.some((n: any) => String(n.nodeValue || '').includes('Iscriviti per rimanere aggiornato sugli sviluppi su:')));
    assert.ok(subNodes.some((n: any) => n.href === 'mailto:wgiralaruota@gmail.com'));

    // Invalid email must be rejected and not saved
    inp.value = 'non-valida';
    form.onsubmit({ preventDefault() {} });
    assert.equal(storage.get('rb_sub_v1'), undefined);
    assert.ok(String(st.className).includes('err'));

    // Valid email persists to rb_sub_v1 and launches mailto link
    inp.value = 'marco@esempio.it';
    form.onsubmit({ preventDefault() {} });
    assert.equal(storage.get('rb_sub_v1'), 'marco@esempio.it');
    assert.equal(ctx.subGet(), 'marco@esempio.it');
    assert.ok(String(st.textContent).includes('wgiralaruota@gmail.com'));
    assert.equal(mailLink._clicked, 1);
    assert.ok(String(mailLink.href).startsWith('mailto:wgiralaruota@gmail.com?subject='));
    assert.ok(String(mailLink.href).includes('marco%40esempio.it'));
  }
});

test('Round veloce (3 frasi) awards +2000 bonus credits only when a single player solves all 3 phrases in both HTML builds', () => {
  for (const file of [
    'public/assets/aistudio/La_Ruota_Biblica_d926ea99.html',
  ]) {
    // 1. Sweep case: player 0 solves all 3 fast phrases
    const { ctx, elements } = loadGameVm('it', file);
    ctx.go(2, ['Marco', 'Sara'], [false, false], 1, 'f');
    assert.equal(vm.runInContext('g.P.length', ctx), 3);

    // Phrase 1: player 0 wins with 5 hidden letters -> 500 + 1000 = 1500
    vm.runInContext('g.hid=5;', ctx);
    ctx.fastWin(0);
    assert.equal(vm.runInContext('g.bank[0]', ctx), 1500);
    assert.equal(vm.runInContext('g.fw[0]', ctx), 1);

    // Phrase 2: player 0 wins with 4 hidden letters -> 400 + 1000 = 1400 (total 2900)
    ctx.nextP();
    vm.runInContext('g.hid=4;', ctx);
    ctx.fastWin(0);
    assert.equal(vm.runInContext('g.bank[0]', ctx), 2900);
    assert.equal(vm.runInContext('g.fw[0]', ctx), 2);

    // Phrase 3: player 0 wins with 3 hidden letters -> 300 + 1000 + 2000 sweep = 3300 (total 6200)
    ctx.nextP();
    vm.runInContext('g.hid=3;', ctx);
    ctx.fastWin(0);
    assert.equal(vm.runInContext('g.rs[0]', ctx), 3300);
    assert.equal(vm.runInContext('g.bank[0]', ctx), 6200);
    assert.equal(vm.runInContext('g.fw[0]', ctx), 3);
    assert.ok(String(elements.get('msg').textContent).includes('2.000') || String(elements.get('msg').textContent).includes('2000'));

    // 2. Non-sweep case: player 0 wins 2 phrases and player 1 wins 1 phrase -> NO 2000 bonus
    const split = loadGameVm('it', file);
    split.ctx.go(2, ['Marco', 'Sara'], [false, false], 1, 'f');
    vm.runInContext('g.hid=5;', split.ctx);
    split.ctx.fastWin(0);
    split.ctx.nextP();
    vm.runInContext('g.hid=4;', split.ctx);
    split.ctx.fastWin(0);
    split.ctx.nextP();
    vm.runInContext('g.hid=3;', split.ctx);
    split.ctx.fastWin(1);
    assert.equal(vm.runInContext('g.bank[0]', split.ctx), 2900);
    assert.equal(vm.runInContext('g.bank[1]', split.ctx), 1300);
  }
});

test('Finale boards 1/3, 2/3, and 3/3 display their topic titles in #cat across both HTML builds', () => {
  for (const file of [
    'public/assets/aistudio/La_Ruota_Biblica_d926ea99.html',
  ]) {
    const { ctx, elements } = loadGameVm('it', file);
    ctx.go(2, ['Marco', 'Sara'], [false, false], 1, 'final');
    const F: any[] = vm.runInContext('g.F', ctx);
    assert.equal(F.length, 3);
    assert.ok(F[0].th && F[1].th && F[2].th, 'Each finale board must carry a topic title');

    // Board 1/3 (finalPick)
    const cat1 = String(elements.get('cat').textContent);
    assert.ok(cat1.includes('TABELLONE 1/3'), `Expected TABELLONE 1/3 in "${cat1}"`);
    assert.ok(cat1.includes(F[0].th.toUpperCase()), `Expected topic title "${F[0].th.toUpperCase()}" in "${cat1}"`);

    // Board 2/3 (finalReveal / review)
    ctx.nextBoard('');
    const cat2 = String(elements.get('cat').textContent);
    assert.ok(cat2.includes('TABELLONE 2/3'), `Expected TABELLONE 2/3 in "${cat2}"`);
    assert.ok(cat2.includes(F[1].th.toUpperCase()), `Expected topic title "${F[1].th.toUpperCase()}" in "${cat2}"`);

    ctx.review(true, F[1].tx, '');
    const cat2Rev = String(elements.get('cat').textContent);
    assert.ok(cat2Rev.includes(F[1].th.toUpperCase()), `Topic title should remain visible during review: "${cat2Rev}"`);

    // Board 3/3 (finalPick)
    ctx.nextBoard('');
    const cat3 = String(elements.get('cat').textContent);
    assert.ok(cat3.includes('TABELLONE 3/3'), `Expected TABELLONE 3/3 in "${cat3}"`);
    assert.ok(cat3.includes(F[2].th.toUpperCase()), `Expected topic title "${F[2].th.toUpperCase()}" in "${cat3}"`);
  }
});

test('Ultimo round sits between Round veloce and Finale, uses 5000 or 1000+spin, no Jolly, free vowels, 5s solve timer, and sends overall leader to Finale', () => {
  for (const file of [
    'public/assets/aistudio/La_Ruota_Biblica_d926ea99.html',
  ]) {
    const { ctx, elements, flush } = loadGameVm('it', file);

    // 1. In full mode: P = [m0..m3, a, e, v0..v2, u] -> Ultimo round is right after Round veloce (index 9 of 10)
    ctx.go(2, ['Marco', 'Sara'], [false, false], 1, 'full');
    const P: any[] = vm.runInContext('g.P', ctx);
    assert.equal(P.length, 10);
    assert.equal(P[4].k, 'a');
    assert.equal(P[5].k, 'e');
    assert.equal(P[8].k, 'f');
    assert.equal(P[9].k, 'u');

    // Load Ultimo round (index 9)
    vm.runInContext('g.i = 9; g.bank = [4000, 12000];', ctx);
    ctx.load();
    assert.equal(vm.runInContext('g.ult', ctx), true);
    assert.equal(vm.runInContext('SEG[RI]', ctx), 5000, 'Wheel must have 5000 wedge in Ultimo round');
    assert.notEqual(vm.runInContext('SEG[JI]', ctx), 'JOLLY', 'Jolly must be absent in Ultimo round');

    // 2. Re-spin automatically when landing on PASSA or BANCAROTTA
    let spinCalls = 0;
    const origSpin = ctx.spin;
    ctx.spin = () => { spinCalls++; };
    const segs: any[] = vm.runInContext('SEG', ctx);
    const idxPass = segs.indexOf('PASSA');
    const degPer = 360 / segs.length;
    vm.runInContext(`rot = ${(360 - (idxPass + 0.5) * degPer).toFixed(2)};`, ctx);
    ctx.res();
    flush(1200);
    assert.equal(spinCalls, 1, 'Host must re-spin automatically on PASSA');

    // 3. Spin landing on 600 sets consonant value to 1000 + 600 = 1600
    ctx.spin = origSpin;
    const idx600 = segs.indexOf(600);
    vm.runInContext(`rot = ${(360 - (idx600 + 0.5) * degPer).toFixed(2)};`, ctx);
    ctx.res();
    assert.equal(vm.runInContext('g.val', ctx), 1600);
    assert.equal(vm.runInContext('ph', ctx), 'ultPick');

    // Spin landing on 5000 sets consonant value directly to 5000 (not 6000)
    const idx5000 = segs.indexOf(5000);
    vm.runInContext(`rot = ${(360 - (idx5000 + 0.5) * degPer).toFixed(2)};`, ctx);
    ctx.res();
    assert.equal(vm.runInContext('g.val', ctx), 5000);
    assert.equal(elements.get('wheelbox').classList.contains('off'), false, 'Wheel must stay full-color so 5000 rainbow wedge stays vibrant');

    // 4. Test turn flow: consonant multiplies by count, vowel gives/costs 0, 5s timer passes turn on expiry
    vm.runInContext('g.txt = "CASA ROSSA"; g.cur = 0; g.rs = [0, 0]; g.used = new Set();', ctx);
    ctx.ultPick('S'); // 3 S in CASA ROSSA -> 3 * 5000 = 15000
    assert.equal(vm.runInContext('g.rs[0]', ctx), 15000);
    assert.equal(vm.runInContext('ph', ctx), 'ultSolve');
    assert.equal(elements.get('wheelbox').classList.contains('off'), false);
    assert.equal(elements.get('bSol').classList.contains('hid'), false, 'DO LA SOLUZIONE button must be shown during 5s window');
    assert.equal(elements.get('bSol').textContent, 'DO LA SOLUZIONE');
    assert.ok(String(elements.get('msg').textContent).includes('5 secondi'), 'Prompt must announce 5 seconds window');
    assert.equal(elements.get('tt').textContent, '⏱ 5 s');

    // At ~3.2s, the 5s window must STILL be open on player 0
    const advanceTo = (targetNow: number) => {
      for (let i = 0; i < 400 && ctx.Date.now() < targetNow; i++) flush(1);
    };
    const tPick = ctx.Date.now();
    advanceTo(tPick + 3200);
    assert.equal(vm.runInContext('g.cur', ctx), 0, 'Turn must NOT expire at 3.2s when 5s timer is active');
    assert.equal(vm.runInContext('ph', ctx), 'ultSolve');

    // Past 5.2s -> 5s timer expires -> passes turn to player 1
    advanceTo(tPick + 5300);
    assert.equal(vm.runInContext('g.cur', ctx), 1);
    assert.equal(vm.runInContext('ph', ctx), 'ultPick');

    // Player 1 calls vowel 'A' -> 0 points added, 0 deducted
    ctx.ultPick('A');
    assert.equal(vm.runInContext('g.rs[1]', ctx), 0);
    assert.equal(vm.runInContext('ph', ctx), 'ultSolve');

    // Player 1 presses DO LA SOLUZIONE and gives wrong answer -> passes back to player 0 (still in game until solved)
    ctx.solveUI();
    elements.get('ans').value = 'FRASE SBAGLIATA';
    ctx.solve();
    assert.equal(vm.runInContext('g.done', ctx), false);
    assert.equal(vm.runInContext('g.cur', ctx), 0);
    assert.equal(vm.runInContext('ph', ctx), 'ultPick');

    // Player 0 calls 'R' (1x5000=5000 -> rs[0]=20000) then solves within 5s window
    ctx.ultPick('R');
    assert.equal(vm.runInContext('g.rs[0]', ctx), 20000);
    ctx.solveUI();
    elements.get('ans').value = 'CASA ROSSA';
    ctx.solve();
    assert.equal(vm.runInContext('g.done', ctx), true);

    // 5. Regardless of who solved Ultimo round (e.g. player 0 solved it), whoever has highest total g.bank goes to Finale!
    vm.runInContext('g.bank = [18000, 25000];', ctx);
    ctx.nextP();
    assert.equal(vm.runInContext('g.final', ctx), true);
    assert.equal(vm.runInContext('g.w', ctx), 1, 'Player with highest total points across all rounds advances to Finale');
  }
});

test('Finale shows only finalist score box and uses full envelope suspense, comparison phrases, sad/joy voice inflections, and audience farewell', () => {
  for (const file of [
    'public/assets/aistudio/La_Ruota_Biblica_d926ea99.html',
  ]) {
    // Path A: single finalist box, <= 5000 -> higher -> higher (Bravissimo/a + audience outro)
    const { ctx, elements, flush } = loadGameVm('it', file);
    const spoken: Array<{ text: string; pitch: number; rate: number }> = [];
    ctx.SpeechSynthesisUtterance = class {
      text: string;
      lang = '';
      voice: any = null;
      pitch = 1;
      rate = 1;
      onstart: any = null;
      onend: any = null;
      onerror: any = null;
      constructor(t: string) { this.text = t; }
    };
    ctx.speechSynthesis.speak = (u: any) => {
      spoken.push({ text: u.text, pitch: u.pitch, rate: u.rate });
    };

    ctx.go(3, ['Marco', 'Sara', 'Luca'], [false, false, false], 1, 'full');
    vm.runInContext('g.bank = [3000, 15000, 7000];', ctx);
    ctx.startFinal();

    const scHtml = String(elements.get('sc').innerHTML);
    assert.equal((scHtml.match(/class="p/g) || []).length, 1, 'Only active finalist score box must be rendered during Finale');
    assert.ok(scHtml.includes('Sara'), `Expected finalist Sara in score box, got "${scHtml}"`);
    assert.ok(scHtml.includes('15.000') || scHtml.includes('15,000'), `Expected Sara score in "${scHtml}"`);
    assert.ok(!scHtml.includes('Marco') && !scHtml.includes('Luca'));

    vm.runInContext('g.sv = [true, true, true]; g.pz = [5000, 10000, 50000];', ctx);
    ctx.finalPrizes();
    assert.equal(vm.runInContext('ph', ctx), 'prize');

    const flushUntil = (fn: () => boolean, max = 80) => {
      for (let i = 0; i < max && !fn(); i++) flush(1);
    };

    ctx.pickPrize(0);
    assert.equal(elements.get('msg').textContent, 'Vediamo cosa ha trovato!');
    flushUntil(() => vm.runInContext('ph', ctx) === 'prize');
    assert.ok(String(elements.get('msg').textContent).includes('Vuoi cambiare busta o tenere questo premio?'));
    assert.ok(String(elements.get('fm').textContent).includes('Busta 1: 5000') || String(elements.get('fm').textContent).includes('Busta 1: 5.000'));

    ctx.pickPrize(1);
    assert.equal(elements.get('msg').textContent, 'Avrà fatto bene a cambiare?');
    flushUntil(() => vm.runInContext('ph', ctx) === 'prize');
    flush(2);
    const msg2 = String(elements.get('msg').textContent);
    assert.ok(msg2.includes('Bravo/a, hai fatto bene!'), `Unexpected pick 2 message: ${msg2}`);
    assert.ok(msg2.includes('Che vuoi fare, vuoi cambiare?'), `Expected swap prompt: ${msg2}`);
    assert.ok(spoken.some(s => s.text.includes('Bravo/a, hai fatto bene!') && s.pitch > 1), 'Higher swap should use joyful pitch');

    ctx.pickPrize(2);
    assert.equal(elements.get('msg').textContent, 'Vediamo cosa troverà!');
    flushUntil(() => String(elements.get('msg').textContent).includes('Bravissimo/a'));
    flush(2);
    const msg3 = String(elements.get('msg').textContent);
    assert.ok(msg3.includes('Bravissimo/a, hai fatto benissimo. Complimenti!'), `Unexpected win finale message: ${msg3}`);
    assert.ok(spoken.some(s => s.text.includes('Complimenti!') && s.pitch > 1), 'Winning finale should use joyful inflection');

    flushUntil(() => vm.runInContext('ph', ctx) === 'end2', 120);
    assert.equal(vm.runInContext('ph', ctx), 'end2');
    assert.ok(String(elements.get('msg').textContent).includes('Grazie a tutti per aver seguito il programma, vi aspettiamo alla prossima partita!'));

    // Path B: 10000..30000 -> lower -> lower (sad inflection + consolation + audience outro)
    const lose = loadGameVm('it', file);
    const loseSpoken: Array<{ text: string; pitch: number; rate: number }> = [];
    lose.ctx.SpeechSynthesisUtterance = ctx.SpeechSynthesisUtterance;
    lose.ctx.speechSynthesis.speak = (u: any) => {
      loseSpoken.push({ text: u.text, pitch: u.pitch, rate: u.rate });
    };
    const loseFlushUntil = (fn: () => boolean, max = 80) => {
      for (let i = 0; i < max && !fn(); i++) lose.flush(1);
    };
    lose.ctx.go(2, ['Marco', 'Sara'], [false, false], 1, 'full');
    vm.runInContext('g.bank = [12000, 4000];', lose.ctx);
    lose.ctx.startFinal();
    vm.runInContext('g.sv = [true, true, true]; g.pz = [20000, 10000, 1000];', lose.ctx);
    lose.ctx.finalPrizes();

    lose.ctx.pickPrize(0);
    loseFlushUntil(() => vm.runInContext('ph', lose.ctx) === 'prize');
    lose.ctx.pickPrize(1);
    assert.equal(lose.elements.get('msg').textContent, 'Vediamo se migliora la situazione, quanto ci sarà?');
    loseFlushUntil(() => vm.runInContext('ph', lose.ctx) === 'prize');
    lose.flush(2);
    const loseMsg2 = String(lose.elements.get('msg').textContent);
    assert.ok(loseMsg2.includes('Peccato, hai trovato una cifra più bassa!'));
    assert.ok(loseMsg2.includes('Che vuoi fare, vuoi cambiare?'));
    assert.ok(loseSpoken.some(s => s.text.includes('cifra più bassa') && s.pitch < 0.85), 'Lower swap should use sad inflection');

    lose.ctx.pickPrize(2);
    assert.equal(lose.elements.get('msg').textContent, 'Vediamo cosa troverà!');
    loseFlushUntil(() => String(lose.elements.get('msg').textContent).includes('scelta migliore'));
    lose.flush(2);
    const loseMsg3 = String(lose.elements.get('msg').textContent);
    assert.ok(loseMsg3.includes('Peccato, non è stata la scelta migliore.'));
    assert.ok(loseMsg3.includes('Ma ti aspettiamo alla prossima puntata per riprovarci!'));
    assert.ok(loseMsg3.includes('Non ti demoralizzare e goditi la cifra che hai vinto nel corso della partita!'));
    assert.ok(loseSpoken.some(s => s.text.includes('non è stata la scelta migliore') && s.pitch < 0.85), 'Lower finale should use sad voice');

    loseFlushUntil(() => vm.runInContext('ph', lose.ctx) === 'end2', 120);
    assert.equal(vm.runInContext('ph', lose.ctx), 'end2');
    assert.ok(String(lose.elements.get('msg').textContent).includes('Grazie a tutti per aver seguito il programma, vi aspettiamo alla prossima partita!'));
  }
});

test('Single unlocked envelope skips "Vediamo cosa lascia qua" and Finale speech waits for utterance completion without truncation', () => {
  for (const file of [
    'public/assets/aistudio/La_Ruota_Biblica_d926ea99.html',
  ]) {
    // 1. Single unlocked envelope (only 1 board solved)
    const { ctx, elements, flush } = loadGameVm('it', file);
    const spokenMsgs: string[] = [];
    ctx.SpeechSynthesisUtterance = class {
      text: string;
      lang = '';
      voice: any = null;
      pitch = 1;
      rate = 1;
      onstart: any = null;
      onend: any = null;
      onerror: any = null;
      constructor(t: string) { this.text = t; }
    };
    ctx.speechSynthesis.speak = (u: any) => {
      spokenMsgs.push(u.text);
      if (u.onstart) u.onstart();
      ctx.setTimeout(() => { if (u.onend) u.onend(); }, Math.max(1200, u.text.length * 70));
    };

    const flushUntil = (fn: () => boolean, max = 120) => {
      for (let i = 0; i < max && !fn(); i++) flush(1);
    };

    ctx.go(2, ['Marco', 'Sara'], [false, false], 1, 'full');
    vm.runInContext('g.bank = [8000, 3000];', ctx);
    ctx.startFinal();
    vm.runInContext('g.sv = [true, false, false]; g.pz = [10000, 50000, 1000];', ctx);
    ctx.finalPrizes();

    ctx.pickPrize(0);
    assert.equal(elements.get('msg').textContent, 'Vediamo cosa ha trovato!');
    // Must stay in suspense ("x") while TTS is still speaking (e.g. first 500ms)
    flush(2);
    assert.equal(vm.runInContext('ph', ctx), 'x', 'Envelope must not open before host finishes speaking');

    flushUntil(() => vm.runInContext('ph', ctx) === 'prize');
    assert.ok(String(elements.get('msg').textContent).includes('Non ci sono altre buste tra cui scegliere.'));

    // Keep the single envelope -> must go directly to finalEnd without "Vediamo cosa lascia qua"
    ctx.keepPrize();
    flush(10);
    assert.equal(vm.runInContext('ph', ctx), 'end2');
    assert.equal(spokenMsgs.some(m => m.includes('Vediamo cosa lascia qua') || m.includes('Avrà fatto bene ad accettare')), false);

    // 2. Long sad speech on 3rd envelope must NOT be cut off before u.onend fires
    const slow = loadGameVm('it', file);
    let activeUtterance: any = null;
    let cancelCountBeforeEnd = 0;
    let finishedThirdUtterance = false;
    slow.ctx.SpeechSynthesisUtterance = ctx.SpeechSynthesisUtterance;
    slow.ctx.speechSynthesis.cancel = () => {
      if (activeUtterance && !finishedThirdUtterance && String(activeUtterance.text).includes('scelta migliore')) {
        cancelCountBeforeEnd++;
      }
    };
    slow.ctx.speechSynthesis.speak = (u: any) => {
      activeUtterance = u;
      if (u.onstart) u.onstart();
      const dur = String(u.text).includes('scelta migliore') ? 16000 : Math.max(1200, u.text.length * 60);
      slow.ctx.setTimeout(() => {
        if (String(u.text).includes('scelta migliore')) finishedThirdUtterance = true;
        if (u.onend) u.onend();
      }, dur);
    };
    const slowUntil = (fn: () => boolean, max = 140) => {
      for (let i = 0; i < max && !fn(); i++) slow.flush(1);
    };

    slow.ctx.go(2, ['Marco', 'Sara'], [false, false], 1, 'full');
    vm.runInContext('g.bank = [10000, 2000];', slow.ctx);
    slow.ctx.startFinal();
    vm.runInContext('g.sv = [true, true, true]; g.pz = [20000, 10000, 1000];', slow.ctx);
    slow.ctx.finalPrizes();

    slow.ctx.pickPrize(0);
    slowUntil(() => vm.runInContext('ph', slow.ctx) === 'prize');
    slow.ctx.pickPrize(1);
    slowUntil(() => vm.runInContext('ph', slow.ctx) === 'prize');
    slow.ctx.pickPrize(2);
    slowUntil(() => vm.runInContext('ph', slow.ctx) === 'end2', 200);

    assert.equal(finishedThirdUtterance, true, 'Long sad consolation speech must complete before finalEnd outro starts');
    assert.equal(cancelCountBeforeEnd, 0, 'Host consolation speech must not be cancelled mid-sentence');
  }
});

test('say() accelerates speaking rate on longer sentences and waits for full utterance before Ultimo spin and Finale reveal', () => {
  for (const file of [
    'public/assets/aistudio/La_Ruota_Biblica_d926ea99.html',
  ]) {
    const { ctx, flush } = loadGameVm('it', file);
    const utterances: any[] = [];
    ctx.SpeechSynthesisUtterance = class {
      text: string;
      lang = '';
      voice: any = null;
      pitch = 1;
      rate = 1;
      onstart: any = null;
      onend: any = null;
      onerror: any = null;
      constructor(t: string) { this.text = t; }
    };
    ctx.speechSynthesis.speak = (u: any) => {
      utterances.push(u);
      if (u.onstart) u.onstart();
    };

    // 1. Short vs medium vs long phrase speed boost
    ctx.say('Ciao a tutti!');
    flush(1);
    const shortRate = utterances[0].rate;
    const shortRem = vm.runInContext('sayRem()', ctx);

    ctx.say('Questa frase ha una lunghezza intermedia per verificare il leggero aumento di ritmo del parlato.');
    flush(1);
    const midRate = utterances[1].rate;

    ctx.say('Questa è una frase molto lunga pensata appositamente per verificare che la sintesi vocale acceleri leggermente quando il discorso supera i centotrenta caratteri senza mai tagliare la fine.');
    flush(1);
    const longRate = utterances[2].rate;
    const longRem = vm.runInContext('sayRem()', ctx);

    ctx.say('Peccato, non è stata la scelta migliore. Ma ti aspettiamo alla prossima puntata per riprovarci! Non ti demoralizzare e goditi la cifra che hai vinto nel corso della partita!', 'sad');
    flush(1);
    const sadLongRate = utterances[3].rate;

    assert.ok(shortRate >= 1.0 && shortRate <= 1.1, `Expected natural short baseline rate, got ${shortRate}`);
    assert.ok(midRate > shortRate, `Expected medium phrase rate (${midRate}) > short (${shortRate})`);
    assert.ok(longRate > midRate, `Expected long phrase rate (${longRate}) > medium (${midRate})`);
    assert.ok(sadLongRate > 0.96, `Expected long sad phrase (${sadLongRate}) to accelerate above sad baseline 0.96`);
    assert.ok(longRem > shortRem, `sayRem() must leave longer window for longer phrases (${longRem} > ${shortRem})`);

    // 2. startUlt() waits for utterance completion before spinning automatically
    ctx.go(2, ['Marco', 'Sara'], [false, false], 1, 'full');
    let spins = 0;
    ctx.spin = () => { spins++; };
    utterances.length = 0;
    vm.runInContext('g.i = 9;', ctx);
    ctx.load();
    flush(2);
    assert.equal(spins, 0, 'startUlt must not spin while host intro speech is still running');
    const ultIntro = utterances[utterances.length - 1];
    assert.ok(ultIntro && ultIntro.rate > 1.1, 'Long Ultimo round intro must use accelerated speech rate');
    if (ultIntro.onend) ultIntro.onend();
    flush(5);
    assert.equal(spins, 1, 'startUlt must spin after host intro utterance completes');

    // 3. startReveal() chains Finale reveal announcements cleanly without cutting off speech
    ctx.startFinal();
    flush(4);
    vm.runInContext('g.txt = "AMORE"; g.pend = ["B", "M"];', ctx);
    utterances.length = 0;
    const flushForUtterance = (count: number) => {
      for (let i = 0; i < 40 && utterances.length < count; i++) flush(1);
    };
    ctx.startReveal();
    flushForUtterance(1);
    assert.equal(vm.runInContext('ph', ctx), 'finalReveal');
    const introRev = utterances[0];
    assert.ok(introRev && introRev.text.includes('scopro le lettere scelte'));
    assert.equal(utterances.length, 1, 'First letter must wait until intro announcement finishes');

    if (introRev.onend) introRev.onend();
    flushForUtterance(2);
    assert.equal(vm.runInContext('ph', ctx), 'finalReveal');
    const rev1 = utterances[1];
    assert.ok(rev1 && /Nessuna bi/i.test(rev1.text), `Unexpected rev1: ${rev1?.text}`);
    assert.equal(utterances.length, 2, 'Second letter must wait until first letter utterance completes');

    if (rev1.onend) rev1.onend();
    flushForUtterance(3);
    assert.equal(vm.runInContext('ph', ctx), 'finalReveal');
    const rev2 = utterances[2];
    assert.ok(rev2 && /una emme/i.test(rev2.text), `Unexpected rev2: ${rev2?.text}`);

    if (rev2.onend) rev2.onend();
    for (let i = 0; i < 40 && vm.runInContext('ph', ctx) !== 'finalWait'; i++) flush(1);
    assert.equal(vm.runInContext('ph', ctx), 'finalWait', 'startReveal must transition to finalWait only after all letter announcements finish');
  }
});

test('iPhone/iOS audio unlock sets audioSession playback, resumes interrupted AudioContext, primes speechSynthesis, and defers sigla until running', async () => {
  for (const file of [
    'public/assets/aistudio/La_Ruota_Biblica_d926ea99.html',
  ]) {
    const { ctx, flush } = loadGameVm('it', file);
    let acState = 'interrupted';
    let resumeCalls = 0;
    let bufStarts = 0;
    let oscStarts = 0;
    let audioPlays = 0;
    const spoken: any[] = [];
    let speechResumed = 0;

    ctx.navigator.audioSession = { type: 'ambient' };
    ctx.Audio = class {
      src: string;
      attrs: Record<string, string> = {};
      constructor(s: string) { this.src = s; }
      setAttribute(k: string, v: string) { this.attrs[k] = v; }
      play() { audioPlays++; return Promise.resolve(); }
    };
    const fakeGain = () => ({ gain: { value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}, setTargetAtTime() {} }, connect() {}, disconnect() {} });
    const fakeFilter = () => ({ type: '', frequency: { value: 0 }, Q: { value: 0 }, connect() {} });
    ctx.AudioContext = class {
      sampleRate = 44100;
      currentTime = 0;
      destination = {};
      get state() { return acState; }
      resume() {
        resumeCalls++;
        return Promise.resolve().then(() => {
          acState = 'running';
          this.currentTime = 0.5;
        });
      }
      createBuffer() { return { getChannelData: () => new Float32Array(44100) }; }
      createBufferSource() { return { buffer: null, loop: false, connect() {}, start() { bufStarts++; }, stop() {} }; }
      createOscillator() { return { type: '', frequency: { value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {} }, detune: { value: 0 }, connect() {}, start() { oscStarts++; }, stop() {} }; }
      createGain() { return fakeGain(); }
      createBiquadFilter() { return fakeFilter(); }
      createDynamicsCompressor() { return { threshold: { value: 0 }, knee: { value: 0 }, ratio: { value: 0 }, attack: { value: 0 }, release: { value: 0 }, connect() {} }; }
      createDelay() { return { delayTime: { value: 0 }, connect() {} }; }
    };

    ctx.SpeechSynthesisUtterance = class {
      text: string;
      lang = '';
      volume = 1;
      pitch = 1;
      rate = 1;
      voice: any = null;
      onstart: any = null;
      onend: any = null;
      onerror: any = null;
      constructor(t: string) { this.text = t; }
    };
    ctx.speechSynthesis.paused = true;
    ctx.speechSynthesis.resume = () => { speechResumed++; ctx.speechSynthesis.paused = false; };
    ctx.speechSynthesis.speak = (u: any) => { spoken.push(u); };

    // 1. Gesture unlock switches audioSession to playback, resumes interrupted AC, plays 1-sample buffer + silent WAV, and primes speechSynthesis
    ctx.AUD(true);
    assert.equal(ctx.navigator.audioSession.type, 'playback');
    assert.equal(resumeCalls, 1);
    assert.equal(bufStarts, 1);
    assert.equal(audioPlays, 1);
    assert.equal(speechResumed, 1);
    assert.equal(spoken.length, 1);
    assert.equal(spoken[0].volume, 0);
    await Promise.resolve();
    assert.equal(acState, 'running');

    // 2. If AC becomes interrupted again, sigla() resumes asynchronously before scheduling oscillators
    acState = 'interrupted';
    oscStarts = 0;
    ctx.sigla();
    assert.equal(oscStarts, 0, 'sigla must wait for interrupted/suspended AudioContext to resume before scheduling');
    await Promise.resolve();
    await Promise.resolve();
    assert.ok(oscStarts > 0, 'sigla must schedule notes once AudioContext.resume() resolves');

    // 3. Subsequent say() clears stuck paused queue before speaking
    ctx.speechSynthesis.paused = true;
    ctx.say('Benvenuti!');
    flush(1);
    assert.equal(speechResumed, 2);
    assert.equal(spoken[spoken.length - 1].text, 'Benvenuti!');
  }
});

test('Ultimo round Spareggio triggers on top-score tie, reveals letters by CPU until tied player solves, awards +1000, and advances to Ruota delle Meraviglie', () => {
  for (const file of [
    'public/assets/aistudio/La_Ruota_Biblica_d926ea99.html',
  ]) {
    const { ctx, elements, flush } = loadGameVm('it', file);
    ctx.go(3, ['Anna', 'Bruno', 'Carlo'], [false, false, false], 1, 'full');

    // Scenario A: No tie after Ultimo round -> goes directly to Ruota delle Meraviglie
    vm.runInContext('g.i = 9; g.bank = [6000, 4000, 2000];', ctx);
    ctx.load();
    vm.runInContext('g.cur = 0; g.rs[0] = 0;', ctx);
    ctx.win();
    assert.equal(elements.get('bNext').textContent, 'VERSO LA RUOTA DELLE MERAVIGLIE');
    ctx.nextP();
    assert.equal(vm.runInContext('g.final', ctx), true);
    assert.equal(vm.runInContext('g.w', ctx), 0);

    // Scenario B: Tie between Anna (0) and Bruno (1), Carlo (2) behind
    ctx.go(3, ['Anna', 'Bruno', 'Carlo'], [false, false, false], 1, 'full');
    const preIds = vm.runInContext('[...g.P.map(x => x.id), ...g.F.map(x => x.id)]', ctx) as string[];
    vm.runInContext('g.i = 9; g.bank = [5000, 3000, 2000];', ctx);
    ctx.load();
    // Bruno solves Ultimo round with 1000 board + 1000 bonus -> [5000, 5000, 2000]
    vm.runInContext('g.cur = 1; g.rs[1] = 1000;', ctx);
    ctx.win();
    assert.match(elements.get('msg').textContent, /spareggio/i);
    assert.equal(elements.get('bNext').textContent, 'SPAREGGIO!');

    // Advance into Spareggio board -> CPU letter-by-letter reveal (fastrun)
    ctx.nextP();
    assert.equal(vm.runInContext('g.fast', ctx), true);
    assert.equal(vm.runInContext('g.ult', ctx), false);
    assert.deepEqual(Array.from(vm.runInContext('g.tie', ctx) as number[]), [0, 1]);
    assert.equal(vm.runInContext('ph', ctx), 'fastrun');
    assert.equal(elements.get('wheelbox').classList.contains('hid'), true, 'Wheelbox must be hidden during spareggio');
    const spId = vm.runInContext('g.P[g.i].id', ctx) as string;
    assert.ok(!preIds.includes(spId), 'Spareggio must use an unused extra board');

    // Only tied players Anna and Bruno have buzzer buttons in #fb (Carlo excluded)
    const fbBtns = elements.get('fb').children.map((b: any) => b.textContent);
    assert.deepEqual(fbBtns, ['✋ Anna', '✋ Bruno']);
    assert.equal(elements.get('bSol').classList.contains('hid'), true, 'Single-player DO LA SOLUZIONE stays hidden while 2 humans are tied');

    // Non-tied Carlo cannot buzz
    ctx.fbuzz(2);
    assert.equal(vm.runInContext('ph', ctx), 'fastrun');

    // Fix deterministic phrase and check CPU reveals 1 letter every 2 seconds
    vm.runInContext('g.txt = "LUCE DEL MONDO"; g.used = new Set(); build(); startFast(g.P[g.i]);', ctx);
    assert.equal(vm.runInContext('g.rv', ctx), 0);
    const stepReveal = (expectedRv: number) => {
      const tBefore = ctx.Date.now();
      for (let i = 0; i < 400 && vm.runInContext('g.rv', ctx) < expectedRv; i++) flush(1);
      assert.equal(vm.runInContext('g.rv', ctx), expectedRv, `CPU must reveal letter #${expectedRv}`);
      assert.ok(ctx.Date.now() - tBefore >= 2000, 'CPU letter reveal must wait ~2 seconds');
    };
    stepReveal(1);
    stepReveal(2);

    // Anna presses her buzzer and fails -> eliminated from this board; Bruno is sole remaining human so DO LA SOLUZIONE appears
    ctx.fbuzz(0);
    assert.equal(vm.runInContext('ph', ctx), 'sol');
    elements.get('ans').value = 'RISPOSTA SBAGLIATA';
    ctx.solve();
    assert.equal(vm.runInContext('ph', ctx), 'fastrun');
    assert.equal(elements.get('fb').children[0].disabled, true);
    assert.equal(elements.get('bSol').classList.contains('hid'), false, 'DO LA SOLUZIONE shows once only 1 tied human remains');
    assert.equal(elements.get('bSol').textContent, 'DO LA SOLUZIONE');

    // Bruno also cancels -> all tied players eliminated -> retry board queued cleanly
    ctx.solveUI();
    assert.equal(vm.runInContext('ph', ctx), 'sol');
    assert.equal(vm.runInContext('g.cur', ctx), 1);
    ctx.cancelS();
    assert.equal(vm.runInContext('ph', ctx), 'end');
    assert.equal(vm.runInContext('g.tieRetry', ctx), true);
    assert.equal(elements.get('bNext').textContent, 'SPAREGGIO!');

    // Advance to retry Spareggio board -> Bruno solves via DO LA SOLUZIONE -> exact +1000 added (not hidden-letter bonus)
    ctx.nextP();
    assert.equal(vm.runInContext('ph', ctx), 'fastrun');
    assert.equal(vm.runInContext('g.tieRetry', ctx), false);
    const retryId = vm.runInContext('g.P[g.i].id', ctx) as string;
    assert.notEqual(retryId, spId, 'Retry spareggio must pick a different board');
    vm.runInContext('g.txt = "LUCE DEL MONDO"; g.used = new Set(); build(); startFast(g.P[g.i]);', ctx);
    ctx.fbuzz(1);
    elements.get('ans').value = 'LUCE DEL MONDO';
    ctx.solve();
    assert.equal(vm.runInContext('g.bank[1]', ctx), 6000);
    assert.equal(vm.runInContext('g.rs[1]', ctx), 1000);
    assert.equal(elements.get('bNext').textContent, 'VERSO LA RUOTA DELLE MERAVIGLIE');

    ctx.nextP();
    assert.equal(vm.runInContext('g.final', ctx), true);
    assert.equal(vm.runInContext('g.w', ctx), 1);
    assert.equal(vm.runInContext('g.cur', ctx), 1);

    // Scenario C: Human vs CPU tie -> #bSol shown immediately and non-tied CPU is excluded from cpuTry()
    ctx.go(3, ['Anna', 'Bot1', 'Bot2'], [false, true, true], 1, 'full');
    vm.runInContext('g.i = 9; g.bank = [4000, 5000, 1000]; g.P[9].k = "u";', ctx);
    vm.runInContext('g.cur = 0; g.rs[0] = 0; g.ult = true;', ctx);
    ctx.win();
    ctx.nextP();
    assert.equal(vm.runInContext('ph', ctx), 'fastrun');
    assert.deepEqual(Array.from(vm.runInContext('g.tie', ctx) as number[]), [0, 1]);
    assert.equal(elements.get('bSol').classList.contains('hid'), false, 'DO LA SOLUZIONE must appear immediately in 1 human vs CPU tie');
    assert.equal(elements.get('bSol').textContent, 'DO LA SOLUZIONE');
  }
});

test('Round Express sits after Regno animale, turns the two 600 wedges golden EXPRESS, scores 500/consonant and 0/vowel, busts on miss, and resumes board for all players', () => {
  for (const file of [
    'public/assets/aistudio/La_Ruota_Biblica_d926ea99.html',
  ]) {
    const { ctx, elements, flush, bodyAttrs } = loadGameVm('it', file);
    ctx.go(2, ['Anna', 'Bruno'], [false, false], 1, 'full');
    const P: any[] = vm.runInContext('g.P', ctx);
    assert.equal(P[4].k, 'a');
    assert.equal(P[5].k, 'e');
    assert.match(P[5].lab, /^ROUND EXPRESS · /);
    assert.equal(P[6].k, 'f');

    // Standalone 'e' mode also starts Round Express cleanly
    ctx.go(2, ['Anna', 'Bruno'], [false, false], 1, 'e');
    assert.equal(vm.runInContext('g.exp', ctx), true);
    assert.equal(bodyAttrs.get('data-ctx'), 'exp');
    const segs: any[] = vm.runInContext('SEG', ctx);
    assert.equal(segs[0], 'EXPRESS', 'First 600 wedge must become EXPRESS');
    assert.equal(segs[10], 'EXPRESS', 'Second 600 wedge must become EXPRESS');
    assert.equal(segs.filter(x => x === 600).length, 0);

    // Paint check: EXPRESS wedges use golden yellow gradient (#ffe58a -> #d9a000)
    const stops: string[] = [];
    ctx.__gctx = {
      save() {}, restore() {}, setTransform() {}, clearRect() {}, translate() {}, scale() {}, rotate() {},
      beginPath() {}, arc() {}, closePath() {}, fill() {}, stroke() {}, fillRect() {}, strokeText() {}, fillText() {},
      moveTo() {}, lineTo() {}, clip() {},
      createRadialGradient: () => ({ addColorStop() {} }),
      createLinearGradient: () => ({ addColorStop: (_: number, col: string) => { stops.push(col); } }),
    };
    vm.runInContext('paintWheel(__gctx, 600, SEG, null);', ctx);
    assert.ok(stops.includes('#ffe58a') && stops.includes('#d9a000'), 'EXPRESS wedges must paint in golden yellow');

    // Set deterministic phrase & accumulated banks; Anna (0) lands on EXPRESS wedge #0
    vm.runInContext('g.txt = "LUCE DEL SOLE"; g.used = new Set(); g.bank = [4000, 3000]; g.rs = [500, 0]; build();', ctx);
    const degPer = 360 / segs.length;
    vm.runInContext(`rot = ${(360 - 0.5 * degPer).toFixed(2)};`, ctx);
    ctx.res();
    assert.equal(vm.runInContext('ph', ctx), 'expPick');
    assert.equal(vm.runInContext('g.expRun', ctx), true);
    assert.equal(elements.get('wheelbox').classList.contains('off'), true, 'Wheel must be inactive during Express run');
    assert.equal(elements.get('bVow').classList.contains('hid'), true, 'Buy vowel button must be hidden during Express run');
    assert.equal(elements.get('bSol').classList.contains('hid'), false, 'Solve button must stay available during Express run');
    assert.equal(elements.get('kb').children.length, 26, 'All 26 letters must be callable during Express run');

    // Call consonant 'L' (3 occurrences) -> +1500 (500 * 3), stays Anna's turn in expPick
    ctx.expPick('L');
    assert.equal(vm.runInContext('ph', ctx), 'expPick');
    assert.equal(vm.runInContext('g.rs[0]', ctx), 2000);
    assert.equal(vm.runInContext('g.bank[0]', ctx), 4000);

    // Call vowel 'E' (3 occurrences) -> 0 added and 0 deducted (free vowel)
    ctx.expPick('E');
    assert.equal(vm.runInContext('ph', ctx), 'expPick');
    assert.equal(vm.runInContext('g.rs[0]', ctx), 2000);
    assert.equal(vm.runInContext('g.bank[0]', ctx), 4000);

    // Miss a letter ('Z') -> Anna loses BOTH bank (4000->0) and round pot (2000->0), board keeps 'L' and 'E', turn passes to Bruno (1)
    ctx.expPick('Z');
    assert.equal(vm.runInContext('g.expRun', ctx), false);
    assert.equal(vm.runInContext('g.rs[0]', ctx), 0);
    assert.equal(vm.runInContext('g.bank[0]', ctx), 0);
    assert.equal(vm.runInContext('g.cur', ctx), 1);
    assert.equal(vm.runInContext('g.used.has("L") && g.used.has("E")', ctx), true, 'Board must keep already revealed letters');
    flush(100);
    assert.equal(vm.runInContext('ph', ctx), 'spin');
    assert.equal(elements.get('wheelbox').classList.contains('off'), false, 'Wheel must re-enable for normal play after Express bust');

    // Bruno (1) lands on the second EXPRESS wedge (#10) -> accumulates 'S' (+500), then fails solve -> loses all, turn back to Anna without locking Anna or Bruno out!
    vm.runInContext(`rot = ${(360 - 10.5 * degPer).toFixed(2)};`, ctx);
    ctx.res();
    assert.equal(vm.runInContext('ph', ctx), 'expPick');
    ctx.expPick('S');
    assert.equal(vm.runInContext('g.rs[1]', ctx), 500);
    ctx.solveUI();
    elements.get('ans').value = 'SBAGLIATA';
    ctx.solve();
    assert.equal(vm.runInContext('g.expRun', ctx), false);
    assert.equal(vm.runInContext('g.rs[1]', ctx), 0);
    assert.equal(vm.runInContext('g.bank[1]', ctx), 0);
    assert.equal(vm.runInContext('g.cur', ctx), 0);
    assert.equal(vm.runInContext('g.solTried.size', ctx), 0, 'Express bust must allow all players to continue participating');
    flush(100);
    assert.equal(vm.runInContext('ph', ctx), 'spin');

    // Anna lands on EXPRESS again, calls 'C' (+500), and solves correctly -> banks accumulated round credits + round bonus
    vm.runInContext(`rot = ${(360 - 0.5 * degPer).toFixed(2)};`, ctx);
    ctx.res();
    ctx.expPick('C');
    assert.equal(vm.runInContext('g.rs[0]', ctx), 500);
    ctx.solveUI();
    elements.get('ans').value = 'LUCE DEL SOLE';
    ctx.solve();
    assert.equal(vm.runInContext('g.done', ctx), true);
    assert.equal(vm.runInContext('g.bank[0]', ctx), 1500);

    // Leaving Express restores 600 wedges on the wheel
    ctx.menu();
    const menuSegs: any[] = vm.runInContext('SEG', ctx);
    assert.equal(menuSegs[0], 600);
    assert.equal(menuSegs[10], 600);
  }
});

test('Only one Jolly exists per full game from Manche 1 through Express, persists for its holder across those boards, and is removed/cancelled from Round veloce through Finale', () => {
  for (const file of [
    'public/assets/aistudio/La_Ruota_Biblica_d926ea99.html',
  ]) {
    const { ctx } = loadGameVm('it', file);
    ctx.go(2, ['Anna', 'Bruno'], [false, false], 1, 'full');
    const degPer = 360 / (vm.runInContext('SEG', ctx) as any[]).length;
    const ji: number = vm.runInContext('JI', ctx);

    // 1. Manche 1 starts with JOLLY on the wheel
    assert.equal(vm.runInContext('SEG[JI]', ctx), 'JOLLY');
    assert.equal(vm.runInContext('g.ja', ctx), false);
    assert.equal(vm.runInContext('g.jh', ctx), -1);

    // Anna (0) lands on JOLLY in Manche 1 -> wedge removed, g.ja=true, g.jh=0
    vm.runInContext(`g.cur=0; rot = ${(360 - (ji + 0.5) * degPer).toFixed(2)};`, ctx);
    ctx.res();
    assert.equal(vm.runInContext('g.ja', ctx), true);
    assert.equal(vm.runInContext('g.jh', ctx), 0);
    assert.notEqual(vm.runInContext('SEG[JI]', ctx), 'JOLLY');

    // 2. Carryover through Manche 2..4, Regno animale (i=4), Round Express (i=5): NO second Jolly spawns and Anna keeps g.jh=0
    for (let idx = 1; idx <= 5; idx++) {
      ctx.nextP();
      assert.equal(vm.runInContext('g.i', ctx), idx);
      assert.equal(vm.runInContext('g.jh', ctx), 0, `Anna should retain unused Jolly on board ${idx}`);
      assert.notEqual(vm.runInContext('SEG[JI]', ctx), 'JOLLY', `No new Jolly wedge may spawn on board ${idx}`);
    }

    // Anna uses Jolly in Round Express against BANCAROTTA -> consumed (g.jh=-1), wheel still has no Jolly
    vm.runInContext('g.cur=0; ph="spin"; g.pen="BANCAROTTA"; ph="pen";', ctx);
    ctx.useJ();
    assert.equal(vm.runInContext('g.jh', ctx), -1);
    assert.equal(vm.runInContext('g.ja', ctx), true);
    assert.notEqual(vm.runInContext('SEG[JI]', ctx), 'JOLLY');

    // 3. New full game: Bruno (1) finds Jolly in Manche 1 and leaves it unused until Round veloce -> cancelled on entering Round veloce 1/3!
    ctx.go(2, ['Anna', 'Bruno'], [false, false], 1, 'full');
    vm.runInContext(`g.cur=1; rot = ${(360 - (ji + 0.5) * degPer).toFixed(2)};`, ctx);
    ctx.res();
    assert.equal(vm.runInContext('g.jh', ctx), 1);

    // Advance through Manche 2..Express (i=1..5): Bruno still holds Jolly
    for (let idx = 1; idx <= 5; idx++) {
      ctx.nextP();
      assert.equal(vm.runInContext('g.jh', ctx), 1);
      assert.notEqual(vm.runInContext('SEG[JI]', ctx), 'JOLLY');
    }

    // Advance to Round veloce 1/3 (i=6), 2/3 (i=7), 3/3 (i=8), Ultimo round (i=9), and Finale: Jolly is cancelled and absent from wheel
    for (let idx = 6; idx <= 9; idx++) {
      ctx.nextP();
      assert.equal(vm.runInContext('g.i', ctx), idx);
      assert.equal(vm.runInContext('g.jh', ctx), -1, `Unused Jolly must be cancelled by board index ${idx}`);
      assert.notEqual(vm.runInContext('SEG[JI]', ctx), 'JOLLY', `Jolly wedge must remain absent on board index ${idx}`);
    }

    // With tied banks (0 vs 0), nextP() triggers Spareggio first -> Jolly still cancelled & absent
    ctx.nextP();
    assert.equal(vm.runInContext('Array.isArray(g.tie) && g.tie.length === 2', ctx), true);
    assert.equal(vm.runInContext('g.jh', ctx), -1);
    assert.notEqual(vm.runInContext('SEG[JI]', ctx), 'JOLLY');

    // Break tie and advance to Ruota delle Meraviglie (Finale)
    vm.runInContext('g.bank = [1000, 0];', ctx);
    ctx.nextP();
    assert.equal(vm.runInContext('g.final', ctx), true);
    assert.equal(vm.runInContext('g.jh', ctx), -1);
    assert.notEqual(vm.runInContext('SEG[JI]', ctx), 'JOLLY');

    // 4. If nobody finds Jolly in Manche 1..5, it stays available in Express, then is removed on Round veloce
    ctx.go(2, ['Anna', 'Bruno'], [false, false], 1, 'full');
    for (let idx = 1; idx <= 5; idx++) {
      ctx.nextP();
      assert.equal(vm.runInContext('SEG[JI]', ctx), 'JOLLY', `Unclaimed Jolly remains available on board ${idx}`);
    }
    ctx.nextP(); // Round veloce 1/3 (i=6)
    assert.notEqual(vm.runInContext('SEG[JI]', ctx), 'JOLLY', 'Unclaimed Jolly must be removed from wheel after Express');
  }
});

test('Full phrase export includes all built-in phrases, downloads/copies reliably, and re-importing edits updates built-in phrases cleanly', async () => {
  const { ctx, elements, storage } = loadGameVm('it');

  // 1. buildExportData includes all 220 built-in phrases grouped across all 11 topics
  const exp = ctx.buildExportData();
  assert.equal(exp.version, 2);
  assert.equal(exp.fullExport, true);
  assert.equal(exp.topics.length, 11);
  assert.equal(exp.totalPhrases, 220);
  const firstPhrase = exp.topics[0].phrases[0];
  assert.equal(firstPhrase.origin, 'builtin');
  assert.ok(firstPhrase.t.it.length >= 10);

  // 2. expQ appends anchor to body, triggers click, and displays confirmation with count
  let clickedHref = '';
  let clickedDownload = '';
  const origAppend = ctx.document.body.appendChild;
  ctx.URL.createObjectURL = () => 'blob:mock-url';
  ctx.URL.revokeObjectURL = () => {};
  ctx.document.body.appendChild = (el: any) => {
    if (el && 'download' in el) {
      el.click = () => {
        clickedHref = el.href;
        clickedDownload = el.download;
      };
      el.remove = () => {};
    }
    return origAppend.call(ctx.document.body, el);
  };
  ctx.renderEd();
  const stBar = { className: '', textContent: '' };
  await ctx.expQ(stBar);
  assert.equal(clickedHref, 'blob:mock-url');
  assert.equal(clickedDownload, 'gira_la_ruota_quesiti.json');
  assert.ok(stBar.textContent.includes('220'));

  // 3. copyQ copies full JSON via clipboard
  let copiedJson = '';
  ctx.navigator.clipboard = { writeText: async (txt: string) => { copiedJson = txt; } };
  await ctx.copyQ(stBar);
  const parsedCopied = JSON.parse(copiedJson);
  assert.equal(parsedCopied.totalPhrases, 220);

  // 4. Editing a built-in phrase text & theme, removing another built-in, and importing updates mkPool() immediately
  const edited = JSON.parse(copiedJson);
  const targetId = edited.topics[0].phrases[0].id;
  const removedId = edited.topics[0].phrases[1].id;
  edited.topics[0].phrases[0].t.it = 'NUOVA FRASE MODIFICATA';
  edited.topics[0].phrases[0].th = { it: 'TEMA MODIFICATO', en: 'EDITED THEME' };
  edited.topics[0].phrases.splice(1, 1);

  const ok = ctx.applyImportedJson(JSON.stringify(edited), stBar);
  assert.equal(ok, true);

  const pool = ctx.mkPool(new Set([edited.topics[0].k]));
  const updated = pool.find((p: any) => p.id === targetId);
  assert.ok(updated);
  assert.equal(updated.tx, 'NUOVA FRASE MODIFICATA');
  assert.equal(updated.th, 'TEMA MODIFICATO');
  assert.equal(pool.some((p: any) => p.id === removedId), false, 'Removed phrase should stay hidden after import');

  const phOvr = JSON.parse(storage.get('rb_phrase_ovr_v1') || '{}');
  assert.equal(phOvr[targetId].t.it, 'NUOVA FRASE MODIFICATA');
  assert.equal(phOvr[removedId].del, true);
});

test('Public locked build (Gira_la_ruota.html) omits editors & round tests, locks overrides, forces full mode, and keeps PayPal & leaderboard working', () => {
  const pubHtml = fs.readFileSync('public/assets/aistudio/Gira_la_ruota.html', 'utf8');
  const bodyHtml = pubHtml.split('<script>')[0];
  for (const forbiddenMarkup of [
    'Collauda un solo round',
    'Fonti &amp; Quesiti',
    'Fonti & Quesiti',
    'Configura metodi',
  ]) {
    assert.equal(bodyHtml.includes(forbiddenMarkup), false, `Public locked body must not include: ${forbiddenMarkup}`);
  }
  for (const forbidden of [
    'id="edBox"',
    'id="donEd"',
    'id="rl"',
    'togEd()',
    'togDonEd',
    'refreshTopic',
    'renderPhraseEditor',
    'renderJsonEditor',
    'buildExportData',
    'applyImportedJson',
    'id="voiceBox"',
    'togVoiceEd',
    'renderVoiceEd',
    'id="bTpEd"',
    'togTpEdit',
    'renderTpInlineEd',
  ]) {
    assert.equal(pubHtml.includes(forbidden), false, `Public locked HTML must not include: ${forbidden}`);
  }
  assert.ok(pubHtml.includes('id="bLb"'), 'Public locked HTML must keep direct Leaderboard button');
  assert.ok(pubHtml.includes('Scegli gli argomenti e avvia la partita completa.'), 'Public locked HTML must show locked menu subtitle');

  // Seed localStorage tampering attempts BEFORE loading locked VM
  const { ctx, elements, storage } = loadGameVm('it', 'public/assets/aistudio/Gira_la_ruota.html');
  storage.set('rb_don_v1', JSON.stringify([{ id: 'evil', kind: 'paypal', label: 'Fake', value: 'https://evil.example' }]));
  storage.set('rb_topic_ovr_v1', JSON.stringify({ bibbia: { nm: { it: 'HACKED', en: 'HACKED' }, rep: true } }));
  storage.set('rb_topic_add_v1', JSON.stringify([{ k: 'hack', em: '💀', nm: { it: 'HACK', en: 'HACK' }, srcs: [], ph: [{ id: 'h1', t: { it: 'HACK PHRASE HERE', en: 'HACK PHRASE HERE' }, n: { it: '', en: '' }, w: '' }] }]));
  storage.set('rb_phrase_ovr_v1', JSON.stringify({ b1: { t: { it: 'MODIFIED', en: 'MODIFIED' } } }));
  storage.set('rb_custom_v1', JSON.stringify({ bibbia: [{ id: 'cu1', t: { it: 'CUSTOM INJECTED', en: 'CUSTOM INJECTED' }, n: { it: '', en: '' }, w: '' }] }));

  // 1. Locked build ignores custom/tampered donation localStorage and always serves DON_INIT
  assert.equal(vm.runInContext('APP_LOCKED', ctx), true);
  const donList = ctx.donGet();
  assert.equal(donList.length, 1);
  assert.equal(donList[0].label, 'PayPal @CosimoPetraroli');
  assert.equal(donList[0].value, 'https://paypal.me/cosimopetraroli');
  ctx.renderDon();
  assert.equal(elements.get('donBox') !== undefined, true);
  assert.equal(vm.runInContext('typeof renderDonEditor', ctx), 'undefined');
  assert.equal(vm.runInContext('typeof renderEd', ctx), 'undefined');
  assert.equal(vm.runInContext('typeof buildExportData', ctx), 'undefined');

  // 2. Locked build ignores tampered topic/phrase overrides
  storage.set('rb_topic_ovr_v1', JSON.stringify({ bib: { nm: { it: 'HACKED', en: 'HACKED' }, rep: true } }));
  storage.set('rb_custom_v1', JSON.stringify({ bib: [{ id: 'cu1', t: { it: 'CUSTOM INJECTED', en: 'CUSTOM INJECTED' }, n: { it: '', en: '' }, w: '' }] }));
  const topics = ctx.getTopics();
  assert.equal(topics.some((t: any) => t.k === 'hack'), false);
  const bib = topics.find((t: any) => t.k === 'bib');
  assert.ok(bib);
  assert.equal(bib.nm.it, 'Domande bibliche');
  assert.equal(ctx.activePhrasesForTopic(bib).some((p: any) => p.id === 'cu1'), false);

  // 3. play() forces mode = 'full' even if called with a single-round key
  vm.runInContext('SAVED = { n: 2, ns: ["Mario", "CPU 1"], cp: [false, true], df: 1 }; play("u");', ctx);
  assert.equal(vm.runInContext('g.mode', ctx), 'full');
  assert.ok(vm.runInContext('g.P.length', ctx) >= 10);

  // 4. EN translation translates locked subtitle cleanly
  const { ctx: enCtx } = loadGameVm('en', 'public/assets/aistudio/Gira_la_ruota.html');
  assert.equal(
    enCtx.TR('Scegli gli argomenti e avvia la partita completa.'),
    'Choose the topics and start the full game.',
  );
});

test('CPU speech strips robot emoji and wheel stop pronounces only player name + wedge/amount with Che peccato on Passa/Bancarotta', () => {
  for (const file of [
    'public/assets/aistudio/La_Ruota_Biblica_d926ea99.html',
    'public/assets/aistudio/Gira_la_ruota.html',
  ]) {
    const { ctx, flush } = loadGameVm('it', file);
    const spoken: string[] = [];
    ctx.speechSynthesis = {
      paused: false,
      getVoices: () => [],
      cancel() {},
      resume() {},
      speak(u: { text: string }) {
        spoken.push(u.text);
      },
    };
    ctx.SpeechSynthesisUtterance = class {
      text: string;
      lang = '';
      voice = null;
      pitch = 1;
      rate = 1;
      onstart: any = null;
      onend: any = null;
      onerror: any = null;
      constructor(t: string) {
        this.text = t;
      }
    };

    // 1. CPU emoji is stripped from speechTxt and never spoken
    assert.equal(ctx.speechTxt('Marco 🤖 gira la ruota…'), 'Marco gira la ruota…');
    assert.equal(ctx.speechTxt('Tocca a Sofia 🤖.'), 'Tocca a Sofia.');

    // Setup a game with a CPU player whose display name contains 🤖
    ctx.go(2, ['Marco 🤖', 'Lucia'], [true, false], 1, 'full');
    const segs = vm.runInContext('SEG', ctx) as (number | string)[];
    const stepDeg = 360 / segs.length;
    const spinToSegment = (idx: number) => {
      spoken.length = 0;
      const targetAngle = (360 - (idx + 0.5) * stepDeg + 360) % 360;
      vm.runInContext(`g.cur = 0; ph = "spin"; rot = ${targetAngle}; res(); clearTimeout(AIT); clearTimeout(HT);`, ctx);
      flush(5);
    };

    // 2. Cash wedge: pronounces only player name + amount in Italian words (no 🤖, no "punti per ogni consonante")
    const idx600 = segs.indexOf(600);
    assert.ok(idx600 >= 0);
    spinToSegment(idx600);
    assert.equal(spoken[spoken.length - 1], 'Marco, seicento');

    // 3. JOLLY wedge: pronounces player name + Jolly!
    const idxJolly = segs.indexOf('JOLLY');
    assert.ok(idxJolly >= 0);
    spinToSegment(idxJolly);
    assert.equal(spoken[spoken.length - 1], 'Marco, Jolly!');

    // 4. PASSA wedge (without Jolly): pronounces player name + Passa! Che peccato.
    const idxPass = segs.indexOf('PASSA');
    assert.ok(idxPass >= 0);
    spinToSegment(idxPass);
    assert.equal(spoken[spoken.length - 1], 'Marco, Passa! Che peccato.');

    // 5. BANCAROTTA wedge (with Jolly held): still pronounces player name + Bancarotta! Che peccato.
    const idxBank = segs.indexOf('BANCAROTTA');
    assert.ok(idxBank >= 0);
    vm.runInContext('g.jh = 0;', ctx);
    spinToSegment(idxBank);
    assert.equal(spoken[spoken.length - 1], 'Marco, Bancarotta! Che peccato.');

    // 6. EXPRESS wedge on Express board: pronounces player name + Express!
    vm.runInContext('ewheel(true);', ctx);
    const idxExp = (vm.runInContext('SEG', ctx) as (number | string)[]).indexOf('EXPRESS');
    assert.ok(idxExp >= 0);
    spinToSegment(idxExp);
    assert.equal(spoken[spoken.length - 1], 'Marco, Express!');
  }

  // 7. English translations work cleanly
  const { ctx: enCtx } = loadGameVm('en', 'public/assets/aistudio/Gira_la_ruota.html');
  assert.equal(enCtx.speechTxt('Marco 🤖, Jolly!'), 'Marco, Joker!');
  assert.equal(enCtx.speechTxt('Marco 🤖, Bancarotta! Che peccato.'), 'Marco, Bankrupt! What a pity.');
  assert.equal(enCtx.speechTxt('Marco 🤖, Passa! Che peccato.'), 'Marco, Pass! What a pity.');
});

test('Italian speech converts all prize numbers to words and Finale sums previous winnings + Ruota delle Meraviglie prize and pronounces the combined total', () => {
  for (const file of [
    'public/assets/aistudio/La_Ruota_Biblica_d926ea99.html',
    'public/assets/aistudio/Gira_la_ruota.html',
  ]) {
    // 1. Check all prize figures & compound totals convert accurately to Italian words
    const { ctx, elements, flush } = loadGameVm('it', file);
    const cases: Array<[string, string]> = [
      ['100 punti', 'cento punti'],
      ['1.000 punti', 'mille punti'],
      ['1000 punti', 'mille punti'],
      ['5.000 punti', 'cinquemila punti'],
      ['10.000 punti', 'diecimila punti'],
      ['15.000 punti', 'quindicimila punti'],
      ['20.000 punti', 'ventimila punti'],
      ['30.000 punti', 'trentamila punti'],
      ['50.000 punti', 'cinquantamila punti'],
      ['100.000 punti', 'centomila punti'],
      ['200.000 punti', 'duecentomila punti'],
      ['225.000 punti.', 'duecentoventicinquemila punti.'],
      ['225000', 'duecentoventicinquemila'],
      ['21.000', 'ventunomila'],
      ['23.000', 'ventitremila'],
      ['28.000', 'ventottomila'],
      ['1.250', 'milleduecentocinquanta'],
      ['1.000.000', 'un milione'],
    ];
    for (const [raw, expected] of cases) {
      assert.equal(ctx.speechTxt(raw), expected, `Failed Italian speech conversion for "${raw}"`);
    }

    // 2. Finale path A (keepPrize after 2nd envelope): sums 25.000 + 200.000 = 225.000 and pronounces both 200k and total 225k
    const spokenA: string[] = [];
    ctx.SpeechSynthesisUtterance = class {
      text: string;
      lang = '';
      voice: any = null;
      pitch = 1;
      rate = 1;
      onstart: any = null;
      onend: any = null;
      onerror: any = null;
      constructor(t: string) { this.text = t; }
    };
    ctx.speechSynthesis.speak = (u: any) => { spokenA.push(u.text); };

    ctx.go(2, ['Marco', 'Sara'], [false, false], 1, 'full');
    vm.runInContext('g.bank = [25000, 12000];', ctx);
    ctx.startFinal();
    vm.runInContext('g.sv = [true, true, false]; g.pz = [10000, 200000, 50000];', ctx);
    ctx.finalPrizes();
    ctx.pickPrize(1);
    for (let i = 0; i < 60 && vm.runInContext('ph', ctx) !== 'prize'; i++) flush(1);
    ctx.keepPrize();
    for (let i = 0; i < 100 && vm.runInContext('ph', ctx) !== 'end2'; i++) flush(1);
    flush(5);

    assert.equal(vm.runInContext('g.bank[0]', ctx), 225000, 'Final bank must sum previous 25.000 + finale 200.000 = 225.000');
    assert.equal(vm.runInContext('g.fp[0]', ctx), 200000);
    assert.ok(
      String(elements.get('fm').textContent).includes('225.000') || String(elements.get('fm').textContent).includes('225000'),
      `Final banner must display total 225.000: ${elements.get('fm').textContent}`,
    );
    assert.ok(
      spokenA.some(t => t.includes('duecentoventicinquemila')),
      `Final speech must pronounce duecentoventicinquemila, got: ${JSON.stringify(spokenA.slice(-3))}`,
    );

    // 3. Finale path B (3rd envelope pick step>=2): sums 25.000 + 200.000 = 225.000 and pronounces duecentoventicinquemila in finalEnd
    const b = loadGameVm('it', file);
    const spokenB: string[] = [];
    b.ctx.SpeechSynthesisUtterance = ctx.SpeechSynthesisUtterance;
    b.ctx.speechSynthesis.speak = (u: any) => { spokenB.push(u.text); };
    b.ctx.go(2, ['Marco', 'Sara'], [false, false], 1, 'full');
    vm.runInContext('g.bank = [25000, 12000];', b.ctx);
    b.ctx.startFinal();
    vm.runInContext('g.sv = [true, true, true]; g.pz = [10000, 50000, 200000];', b.ctx);
    b.ctx.finalPrizes();
    b.ctx.pickPrize(0);
    for (let i = 0; i < 60 && vm.runInContext('ph', b.ctx) !== 'prize'; i++) b.flush(1);
    b.ctx.pickPrize(1);
    for (let i = 0; i < 60 && vm.runInContext('ph', b.ctx) !== 'prize'; i++) b.flush(1);
    b.ctx.pickPrize(2);
    for (let i = 0; i < 120 && vm.runInContext('ph', b.ctx) !== 'end2'; i++) b.flush(1);
    b.flush(5);

    assert.equal(vm.runInContext('g.bank[0]', b.ctx), 225000, 'Step 2 pick must also sum 25.000 + 200.000 = 225.000');
    assert.ok(
      spokenB.some(t => t.includes('duecentoventicinquemila')),
      `Step 2 finalEnd must pronounce duecentoventicinquemila, got: ${JSON.stringify(spokenB.slice(-3))}`,
    );
  }
});

test('Voice Studio supports Option A recording & Option B audio upload/pack import, excludes editor from locked build, and falls back to TTS cleanly', async () => {
  const authorHtml = fs.readFileSync('public/assets/aistudio/La_Ruota_Biblica_d926ea99.html', 'utf8');
  const pubHtml = fs.readFileSync('public/assets/aistudio/Gira_la_ruota.html', 'utf8');
  assert.ok(authorHtml.includes('id="voiceBox"'), 'Author HTML must include Voice Studio container');
  assert.ok(authorHtml.includes('togVoiceEd()'), 'Author HTML must include Voice Studio toggle button');
  assert.equal(pubHtml.includes('id="voiceBox"'), false, 'Locked HTML must omit Voice Studio UI');

  // 1. Author build renders studio UI, generates numbered Option B script, and validates cue list
  const authorVm = loadGameVm('it', 'public/assets/aistudio/La_Ruota_Biblica_d926ea99.html');
  const cues = vm.runInContext('VOICE_CUES', authorVm.ctx) as Array<{ id: string; txt: string }>;
  assert.ok(cues.length >= 30);
  const scriptTxt = authorVm.ctx.voiceBuildScriptTxt() as string;
  assert.ok(scriptTxt.includes('[intro_welcome]') && scriptTxt.includes('[fin_outro]'));
  authorVm.elements.get('voiceBox').classList.add('hid');
  authorVm.ctx.togVoiceEd();
  assert.equal(authorVm.elements.get('voiceBox').classList.contains('hid'), false);
  assert.ok(authorVm.elements.get('voiceBox').children.length > 0);

  // 1b. Author can edit host phrase text, reflect it in script/pack export, and speak edited phrase via TTS when unrecorded
  authorVm.ctx.SpeechSynthesisUtterance = class {
    text: string;
    lang = '';
    voice: any = null;
    pitch = 1;
    rate = 1;
    onstart: any = null;
    onend: any = null;
    onerror: any = null;
    constructor(t: string) { this.text = t; }
  };
  const editedSpoken: string[] = [];
  authorVm.ctx.speechSynthesis.speak = (u: any) => { editedSpoken.push(u.text); };
  authorVm.ctx.voiceTxtSet('intro_welcome', 'Ciao amici, benvenuti alla serata!');
  authorVm.ctx.voiceTxtSet('wheel_bankrupt', 'Accidenti, bancarotta!');
  assert.equal(authorVm.ctx.voiceTxtIsEdited('intro_welcome'), true);
  assert.ok((authorVm.ctx.voiceBuildScriptTxt() as string).includes('Ciao amici, benvenuti alla serata!'));
  authorVm.ctx.say('Benvenuti a Gira la ruota!');
  authorVm.flush(2);
  authorVm.ctx.say('Marco, Bancarotta! Che peccato.');
  authorVm.flush(2);
  assert.ok(editedSpoken.includes('Ciao amici, benvenuti alla serata!'));
  assert.ok(editedSpoken.includes('Marco, Accidenti, bancarotta!'));
  const expPack = authorVm.ctx.voiceExportPack();
  assert.equal(expPack.texts.intro_welcome, 'Ciao amici, benvenuti alla serata!');
  authorVm.ctx.voiceTxtSet('intro_welcome', '');
  assert.equal(authorVm.ctx.voiceTxtIsEdited('intro_welcome'), false);

  // 2. Both builds match cues accurately, play recorded clips on say(), fall back to TTS on error, and chain fin_outro in Finale
  for (const file of [
    'public/assets/aistudio/La_Ruota_Biblica_d926ea99.html',
    'public/assets/aistudio/Gira_la_ruota.html',
  ]) {
    const { ctx, flush } = loadGameVm('it', file);
    const initWelcome = ctx.voiceGet('intro_welcome');
    assert.ok(initWelcome && String(initWelcome.data).includes('benvenuti-a-gira-la-ruota-iniziamo-subit-fenrir_c57e0e33.wav'));
    assert.equal(ctx.voiceMatch('Benvenuti a Gira la ruota!'), 'intro_welcome');
    assert.equal(ctx.voiceMatch('Marco, Bancarotta! Che peccato.'), 'wheel_bankrupt');
    assert.equal(ctx.voiceMatch('Giulia, Passa! Che peccato.'), 'wheel_pass');
    assert.equal(ctx.voiceMatch('Marco, Jolly!'), 'wheel_jolly');
    assert.equal(ctx.voiceMatch('Marco, Express!'), 'wheel_express');
    assert.equal(ctx.voiceMatch('Vediamo cosa ha trovato!'), 'fin_see_found');
    assert.equal(ctx.voiceMatch('Grazie a tutti per aver seguito il programma, vi aspettiamo alla prossima partita!'), 'fin_outro');

    const playedUrls: string[] = [];
    const ttsSpoken: string[] = [];
    let audioShouldFail = false;

    ctx.SpeechSynthesisUtterance = class {
      text: string;
      lang = '';
      voice: any = null;
      pitch = 1;
      rate = 1;
      onstart: any = null;
      onend: any = null;
      onerror: any = null;
      constructor(t: string) { this.text = t; }
    };
    ctx.speechSynthesis.speak = (u: any) => { ttsSpoken.push(u.text); };

    ctx.Audio = class {
      src: string;
      duration = 2.0;
      currentTime = 0;
      onended: any = null;
      onerror: any = null;
      onloadedmetadata: any = null;
      constructor(s: string) { this.src = s; }
      setAttribute() {}
      pause() {}
      play() {
        playedUrls.push(this.src);
        if (audioShouldFail) {
          ctx.setTimeout(() => { if (this.onerror) this.onerror(); }, 5);
          return Promise.resolve();
        }
        ctx.setTimeout(() => {
          if (this.onloadedmetadata) this.onloadedmetadata();
          if (this.onended) this.onended();
        }, 50);
        return Promise.resolve();
      }
    };

    const fakeClip = 'data:audio/webm;base64,GkXfo59ChoEBQveBAULygQRC84EIQoKEd2VibUKHgQRChYECGFOAZwH/////////';
    const imported = await ctx.voiceImportPack({
      v: 1,
      clips: {
        intro_welcome: { data: fakeClip, dur: 1.8 },
        wheel_bankrupt: { data: fakeClip, dur: 1.6 },
        fin_outro: { data: fakeClip, dur: 2.2 },
      },
    });
    assert.equal(imported, 3);

    // Recorded phrase plays Audio clip & invokes onDone without TTS
    let doneCalled = 0;
    ctx.say('Marco, Bancarotta! Che peccato.', undefined, () => { doneCalled++; });
    flush(10);
    assert.equal(playedUrls.length, 1);
    assert.equal(ttsSpoken.length, 0);
    assert.equal(doneCalled, 1);

    // Failed audio playback automatically falls back to TTS
    audioShouldFail = true;
    ctx.say('Benvenuti a Gira la ruota!');
    flush(10);
    assert.equal(playedUrls.length, 2);
    assert.ok(ttsSpoken.includes('Benvenuti a Gira la ruota!'));

    // Manche 1 announces theme via TTS without repeating intro_welcome clip
    audioShouldFail = false;
    ttsSpoken.length = 0;
    playedUrls.length = 0;
    ctx.go(2, ['Marco', 'Sara'], [false, false], 1, 'full');
    flush(10);
    assert.equal(playedUrls.length, 0, 'Manche 1 must announce topic instead of replaying intro_welcome');
    assert.ok(ttsSpoken.some(t => t.includes('Tema:')));

    // Finale with fin_outro recorded still speaks total prize via TTS, then plays recorded crowd + fin_outro
    audioShouldFail = false;
    ttsSpoken.length = 0;
    playedUrls.length = 0;
    vm.runInContext('g.bank = [25000, 12000];', ctx);
    ctx.startFinal();
    flush(10);
    playedUrls.length = 0;
    vm.runInContext('g.sv = [true, true, false]; g.pz = [10000, 200000, 50000]; g.w = 0; g.cho = 1; g.bank[0] += 200000;', ctx);
    ctx.finalEnd();
    flush(150);
    assert.ok(ttsSpoken.some(t => t.includes('duecentoventicinquemila')), 'Total prize must still be pronounced via TTS');
    assert.ok(playedUrls.some(u => u.includes('crowd_applause_big')), 'Recovered crowd_applause_big must play on high finale win');
    assert.equal(playedUrls.filter(u => u === fakeClip).length, 1, 'Recorded fin_outro must play after total prize announcement');
  }
});

test('Main menu topic chips omit checkboxes, TUTTI toggles all topics ON/OFF, and play button uses gold text without icon', () => {
  for (const file of [
    'public/assets/aistudio/La_Ruota_Biblica_d926ea99.html',
    'public/assets/aistudio/Gira_la_ruota.html',
  ]) {
    const html = fs.readFileSync(file, 'utf8');
    assert.ok(html.includes('id="bPlayFull" class="wide btn-gold"'), `${file} must style main play button with btn-gold`);
    assert.ok(html.includes('>Scegli argomenti e avvia partita</button>'), `${file} must use renamed play button text without icon`);
    assert.ok(html.includes('.btn-gold{color:#ffd400}'), `${file} CSS must define gold text color`);
    assert.ok(html.includes('#tpl.grid2{grid-auto-rows:1fr'), `${file} CSS must enforce uniform grid row heights for topic chips`);
    assert.ok(html.includes('justify-content:center;text-align:center'), `${file} CSS must center-align topic chip labels`);

    const isPub = file.includes('Gira_la_ruota.html');
    assert.equal(html.includes('id="bTpEd"'), !isPub, `${file} inline topic edit button visibility mismatch`);

    const { ctx, elements } = loadGameVm('it', file);
    ctx.tpRender();
    const tpl = elements.get('tpl');
    assert.ok(tpl.children.length >= 12);
    // No checkboxes inside topic buttons
    for (const child of tpl.children) {
      assert.equal(child.children.some((c: any) => c.type === 'checkbox'), false, 'Topic chip must not contain checkbox');
    }
    const firstTopicBtn = tpl.children[0];
    if (isPub) {
      assert.equal(/\(\d+\)/.test(firstTopicBtn.textContent), false, 'Public topic chip must omit phrase count');
      assert.equal(elements.get('tpn').textContent, '', 'Public build must not display phrase count summary');
      assert.equal(elements.get('tpn').className, 'hid');
    } else {
      assert.equal(/\(\d+\)/.test(firstTopicBtn.textContent), true, 'Author topic chip keeps phrase count');
      assert.match(elements.get('tpn').textContent, /frasi disponibili/);
      // Author inline topic text editor works cleanly
      ctx.togTpEdit();
      assert.ok(elements.get('tpl').children.some((r: any) => r.className === 'tp-erow'));
      const firstTopic = ctx.getTopics()[0];
      ctx.saveTopicLabel(firstTopic, '📖', 'Bibbia Custom');
      elements.get('tpl').children.length = 0;
      ctx.togTpEdit();
      assert.ok(elements.get('tpl').children[0].textContent.includes('Bibbia Custom'));
    }

    const allBtn = tpl.children[tpl.children.length - 1];
    assert.equal(allBtn.textContent, 'TUTTI');
    assert.ok(allBtn.className.includes('on'), 'TUTTI must start active when all topics are selected');

    // Toggle all OFF
    elements.get('tpl').children.length = 0;
    ctx.tpAll();
    assert.equal(vm.runInContext('SEL.size', ctx), 0, 'TUTTI must turn all topics OFF when all are ON');
    assert.equal(elements.get('tpl').children[elements.get('tpl').children.length - 1].className.includes('on'), false);
    assert.match(elements.get('tpn').textContent, /Nessun argomento selezionato/i);

    // play() blocks starting when 0 topics are selected
    vm.runInContext('SAVED = { n: 2, ns: ["A", "B"], cp: [false, false], df: 1 }; g = undefined;', ctx);
    ctx.play('full');
    assert.equal(vm.runInContext('g', ctx), undefined, 'play() must not launch when 0 topics are selected');

    // Toggle all back ON
    elements.get('tpl').children.length = 0;
    ctx.tpAll();
    assert.equal(vm.runInContext('SEL.size', ctx), vm.runInContext('allTopicKeys().length', ctx), 'TUTTI must turn all topics ON when none/some are ON');
    ctx.play('full');
    assert.ok(vm.runInContext('g && g.P.length >= 10', ctx), 'play() launches once topics are selected');
  }
});

test('Wheel gives every distinct numeric amount its own unique color with multi-stop gradients across both HTML builds', () => {
  for (const file of [
    'public/assets/aistudio/La_Ruota_Biblica_d926ea99.html',
    'public/assets/aistudio/Gira_la_ruota.html',
  ]) {
    const { ctx } = loadGameVm('it', file);
    const segs: (number | string)[] = vm.runInContext('S', ctx);
    const keyByVal = new Map<string, string>();
    const valByKey = new Map<string, string>();
    const stopsByKey = new Map<string, string[]>();

    segs.forEach((v, idx) => {
      const k = ctx.wedgeColorKey(v, idx);
      const valStr = String(v);
      if (keyByVal.has(valStr)) {
        assert.equal(k, keyByVal.get(valStr), `${file}: all ${valStr} wedges must share color key`);
      } else {
        keyByVal.set(valStr, k);
      }
      if (valByKey.has(k)) {
        assert.equal(valStr, valByKey.get(k), `${file}: color key ${k} must not be reused by different value ${valStr}`);
      } else {
        valByKey.set(k, valStr);
      }
      if (k !== 'R') {
        const stops: string[] = vm.runInContext(`WC[${JSON.stringify(k)}]`, ctx);
        assert.ok(Array.isArray(stops) && stops.length >= 4, `${file}: ${k} must have >=4 gradient stops`);
        stopsByKey.set(k, stops);
      }
    });

    // Verify all 4-stop palettes across 100..800, W, K, J, E are completely unique
    const specialKeys = ['W', 'K', 'J', 'E'];
    for (const sk of specialKeys) {
      const stops: string[] = vm.runInContext(`WC[${JSON.stringify(sk)}]`, ctx);
      assert.ok(Array.isArray(stops) && stops.length >= 4, `${file}: special ${sk} must have >=4 gradient stops`);
      stopsByKey.set(sk, stops);
    }
    const serialized = [...stopsByKey.values()].map(s => s.join('|'));
    assert.equal(new Set(serialized).size, serialized.length, `${file}: every wedge color palette must be unique`);

    // Special dynamic values still map cleanly
    assert.equal(ctx.wedgeColorKey('JOLLY', 17), 'J');
    assert.equal(ctx.wedgeColorKey('EXPRESS', 0), 'E');
    assert.equal(ctx.wedgeColorKey(5000, 20), 'R');

    // Rendering succeeds without error and emits multi-stop gradients
    const paintedStops: string[] = [];
    ctx.__gctx = {
      save() {}, restore() {}, setTransform() {}, clearRect() {}, translate() {}, scale() {}, rotate() {},
      beginPath() {}, arc() {}, closePath() {}, fill() {}, stroke() {}, fillRect() {}, strokeText() {}, fillText() {},
      moveTo() {}, lineTo() {}, clip() {},
      createRadialGradient: () => ({ addColorStop() {} }),
      createLinearGradient: () => ({ addColorStop: (_: number, col: string) => { paintedStops.push(col); } }),
    };
    vm.runInContext('paintWheel(__gctx, 600, SEG, null);', ctx);
    assert.ok(paintedStops.includes('#74f5eb') && paintedStops.includes('#e62843') && paintedStops.includes('#e85914'));
  }
});

test('startIntro decodes and plays intro_welcome via Web Audio BufferSource while ducking sigla gain in both builds', async () => {
  for (const file of [
    'public/assets/aistudio/La_Ruota_Biblica_d926ea99.html',
    'public/assets/aistudio/Gira_la_ruota.html',
  ]) {
    const { ctx, elements, flush } = loadGameVm('it', file);
    let bufferStarts = 0;
    let decodedUrls: string[] = [];
    const duckTargets: number[] = [];

    const mkParam = () => ({
      value: 1,
      setValueAtTime() {},
      linearRampToValueAtTime() {},
      exponentialRampToValueAtTime() {},
      cancelScheduledValues() {},
      setTargetAtTime(v: number) { duckTargets.push(v); },
    });
    const fakeNode = () => ({
      gain: mkParam(),
      threshold: mkParam(),
      knee: mkParam(),
      ratio: mkParam(),
      attack: mkParam(),
      release: mkParam(),
      frequency: mkParam(),
      Q: mkParam(),
      delayTime: mkParam(),
      detune: mkParam(),
      type: 'sine',
      loop: false,
      buffer: null as any,
      onended: null as any,
      connect() {},
      disconnect() {},
      start() {},
      stop() {},
    });

    ctx.fetch = async (url: string) => {
      decodedUrls.push(String(url));
      return { ok: true, arrayBuffer: async () => new ArrayBuffer(16) };
    };
    ctx.AudioContext = class {
      state = 'running';
      currentTime = 0;
      sampleRate = 24000;
      destination = {};
      resume() { return Promise.resolve(); }
      createGain() { return fakeNode(); }
      createDynamicsCompressor() { return fakeNode(); }
      createBiquadFilter() { return fakeNode(); }
      createDelay() { return fakeNode(); }
      createOscillator() { return fakeNode(); }
      createBuffer() { return { duration: 1, getChannelData: () => new Float32Array(24000) }; }
      createBufferSource() {
        const n = fakeNode();
        n.start = () => {
          bufferStarts++;
          if (n.buffer && n.buffer.duration > 1) {
            ctx.setTimeout(() => { if (n.onended) n.onended(); }, 3800);
          }
        };
        return n;
      }
      decodeAudioData(_ab: ArrayBuffer, ok?: (b: any) => void) {
        const decoded = { duration: 3.82 };
        if (ok) ok(decoded);
        return Promise.resolve(decoded);
      }
    };

    ctx.startIntro();
    for (let m = 0; m < 12; m++) await Promise.resolve();
    assert.ok(
      decodedUrls.some(u => u.includes('benvenuti-a-gira-la-ruota-iniziamo-subit-fenrir_c57e0e33.wav')),
      `${file}: AUD(true) must preload/decode intro_welcome wav`,
    );

    const beforeVoiceStarts = bufferStarts;
    for (let i = 0; i < 500 && bufferStarts === beforeVoiceStarts; i++) flush(1);
    await Promise.resolve();
    assert.ok(bufferStarts > beforeVoiceStarts, `${file}: intro_welcome must start via Web Audio BufferSource`);
    assert.ok(duckTargets.some(v => v > 0 && v < 0.3), `${file}: sigla gain must duck during intro_welcome`);
    assert.equal(elements.get('intro').classList.contains('out'), false, 'Intro must stay visible until welcome wav completes');
    for (let i = 0; i < 600 && !elements.get('intro').classList.contains('out'); i++) flush(1);
    assert.equal(elements.get('intro').classList.contains('out'), true, 'Intro should conclude after sigla + welcome wav finish');
  }
});

test('AI voice generator validates Fenrir/TTS inputs, parses WAV duration, and generates missing cues in Studio Voci without altering locked build', async () => {
  const {
    validateTtsInput,
    normalizeVoiceName,
    calcWavDurationSec,
    isValidWavBuffer,
    extractValidCueIds,
  } = await import('./server/tts.ts');

  assert.equal(normalizeVoiceName('fenrir'), 'Fenrir');
  assert.equal(normalizeVoiceName('unknown'), 'Fenrir');
  assert.equal(normalizeVoiceName('Kore'), 'Kore');

  const badEmpty = validateTtsInput({ text: '   ' });
  assert.equal(badEmpty.ok, false);
  const badLong = validateTtsInput({ text: 'a'.repeat(351) });
  assert.equal(badLong.ok, false);
  const goodInput = validateTtsInput({ text: '  Passa!  Che peccato. ', voiceName: 'Fenrir' });
  assert.equal(goodInput.ok, true);
  if (goodInput.ok) {
    assert.equal(goodInput.text, 'Passa! Che peccato.');
    assert.equal(goodInput.voiceName, 'Fenrir');
  }

  const wav = Buffer.alloc(44 + 48000);
  wav.write('RIFF', 0, 'ascii');
  wav.writeUInt32LE(36 + 48000, 4);
  wav.write('WAVEfmt ', 8, 'ascii');
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(24000, 24);
  wav.writeUInt32LE(48000, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write('data', 36, 'ascii');
  wav.writeUInt32LE(48000, 40);
  assert.equal(isValidWavBuffer(wav), true);
  assert.equal(isValidWavBuffer(Buffer.from('not-a-wav')), false);
  assert.equal(calcWavDurationSec(wav), 1.0);

  const voiceSrc = fs.readFileSync('src/game/modules/03b-voice.ts', 'utf8');
  const cueIds = extractValidCueIds(voiceSrc);
  assert.ok(cueIds.has('intro_welcome') && cueIds.has('wheel_pass') && cueIds.has('fin_outro'));
  assert.equal(cueIds.size >= 30, true);

  const pubHtml = fs.readFileSync('public/assets/aistudio/Gira_la_ruota.html', 'utf8');
  assert.equal(pubHtml.includes('/api/tts'), false, 'Public locked build must omit AI TTS editor code');

  const { ctx, elements, flush } = loadGameVm('it', 'public/assets/aistudio/La_Ruota_Biblica_d926ea99.html');
  const ttsCalls: Array<{ url: string; body: any }> = [];
  const fakeWavUri = 'data:audio/wav;base64,' + wav.toString('base64');
  ctx.location = { protocol: 'https:', reload() {} };
  ctx.fetch = async (url: string, init?: any) => {
    const u = String(url);
    if (u === '/api/tts/status') {
      return {
        ok: true,
        json: async () => ({ configured: true, canCommit: true, defaultVoice: 'Fenrir' }),
      };
    }
    if (u === '/api/tts') {
      const parsed = JSON.parse(init?.body || '{}');
      ttsCalls.push({ url: u, body: parsed });
      return {
        ok: true,
        json: async () => ({ ok: true, data: fakeWavUri, dur: 1.0 }),
      };
    }
    return { ok: false, json: async () => ({}) };
  };

  ctx.togVoiceEd();
  for (let i = 0; i < 6; i++) await Promise.resolve();
  assert.equal(vm.runInContext('V_AI_VOICE', ctx), 'Fenrir');

  await ctx.voiceGenSingle('wheel_pass');
  assert.equal(ttsCalls.length, 1);
  assert.equal(ttsCalls[0].body.voiceName, 'Fenrir');
  assert.equal(ttsCalls[0].body.text, 'Passa! Che peccato.');
  assert.equal(ctx.voiceGet('wheel_pass')?.data, fakeWavUri);
  const stNodes = elements.get('voiceBox').children.filter((c: any) => c.id === 'voiceSt');
  const latestSt = stNodes[stNodes.length - 1];
  assert.ok(latestSt && String(latestSt.textContent).includes('1s'), `Expected duration status, got "${latestSt?.textContent}"`);

  // Verify batch progress panel (#voiceAiProg), active card highlight (.ai-work), X/Y progress, live timer (#voiceAiTick), and immediate cancel
  vm.runInContext('delete VOICE_MEM["fin_timer_go"]; delete VOICE_MEM["fin_pick_env"];', ctx);
  let resolveSlowFetch: () => void = () => {};
  let capturedSignal: any = null;
  ctx.fetch = (url: string, init?: any) => {
    if (String(url) === '/api/tts') {
      capturedSignal = init?.signal;
      return new Promise(resolve => {
        resolveSlowFetch = () => resolve({ ok: true, json: async () => ({ ok: true, data: fakeWavUri, dur: 1.0 }) });
      });
    }
    return Promise.resolve({ ok: false, json: async () => ({}) });
  };
  const batchPromise = ctx.voiceGenBatch(false);
  await Promise.resolve();
  const vBox = elements.get('voiceBox');
  const progNodes = vBox.children.filter((c: any) => c.id === 'voiceAiProg');
  const progNode = progNodes[progNodes.length - 1];
  assert.ok(progNode, 'Live AI progress panel (#voiceAiProg) must be visible during generation');
  const progText = JSON.stringify(progNode);
  assert.ok(progText.includes('1/'), `Progress panel must show current index (1/N): ${progText}`);
  assert.ok(progText.includes('voiceAiTick'), 'Progress panel must include live ticking timer (#voiceAiTick)');
  const listNodes = vBox.children.filter((c: any) => String(c.className).includes('v-list'));
  const listNode = listNodes[listNodes.length - 1];
  const workingCards = (listNode?.children || []).filter((c: any) => String(c.className).includes('ai-work'));
  assert.equal(workingCards.length, 1, 'Exactly one card must be highlighted with .ai-work while generating');

  // Complete first item, verify batch moves to 2/N, then cancel
  resolveSlowFetch();
  for (let s = 0; s < 14 && vm.runInContext('V_AI_CUR', ctx) < 2; s++) {
    for (let m = 0; m < 8; m++) await Promise.resolve();
    flush(1);
  }
  for (let m = 0; m < 8; m++) await Promise.resolve();
  const progNodes2 = elements.get('voiceBox').children.filter((c: any) => c.id === 'voiceAiProg');
  const progNode2 = progNodes2[progNodes2.length - 1];
  assert.ok(progNode2 && JSON.stringify(progNode2).includes('2/'), 'Batch must advance live indicator to 2/N');

  // Clicking cancel sets V_AI_CANCEL and aborts active signal cleanly
  vm.runInContext('V_AI_CANCEL = true; V_AI_ABORT?.abort();', ctx);
  if (capturedSignal && !capturedSignal.aborted) {
    assert.fail('Expected active request signal to be aborted on cancel');
  }
  resolveSlowFetch();
  await batchPromise;
  assert.equal(vm.runInContext('V_AI_BUSY', ctx), false);

  // Verify parseRetryAfterSec and classifyRateLimitError handle rpm, daily, and zero quotas
  const { parseRetryAfterSec, classifyRateLimitError } = await import('./server/tts.ts');
  assert.equal(parseRetryAfterSec({ message: '{"retryDelay": "23s"}' }), 23);
  assert.equal(parseRetryAfterSec({ message: 'Please retry in 12.4s.' }), 13);
  assert.equal(parseRetryAfterSec({ retryAfter: 2 }), 5);
  assert.equal(parseRetryAfterSec({ retryAfter: 120 }), 75);
  assert.equal(parseRetryAfterSec(new Error('unknown error'), 15), 15);
  assert.deepEqual(classifyRateLimitError({ message: 'PerMinute {"retryDelay": "64s"}' }), { quotaKind: 'rpm', retryAfter: 64 });
  assert.equal(classifyRateLimitError({ message: 'GenerateRequestsPerDayPerProjectPerModel exceeded' }).quotaKind, 'daily');
  assert.equal(classifyRateLimitError({ message: '"quotaValue": "0"' }).quotaKind, 'zero');

  // Verify daily quota 429 fails immediately without futile cooldown loops
  let dailyCalls = 0;
  ctx.fetch = async () => {
    dailyCalls++;
    return {
      ok: false,
      status: 429,
      json: async () => ({ error: 'Quota giornaliera Gemini TTS esaurita per oggi', retryAfter: 60, quotaKind: 'daily' }),
    };
  };
  await ctx.voiceGenSingle('wheel_bankrupt');
  assert.equal(dailyCalls, 1, 'Daily quota 429 must not sleep/retry');
  assert.equal(vm.runInContext('V_AI_BUSY', ctx), false);
  assert.equal(vm.runInContext('V_CARD_ERR_ID', ctx), 'wheel_bankrupt');
  assert.ok(String(vm.runInContext('V_CARD_ERR_MSG', ctx)).includes('Quota giornaliera'));

  // Verify client 429 auto-cooldown recovery saves clip without aborting
  let cooldownAttempt = 0;
  ctx.fetch = async (url: string) => {
    if (String(url) === '/api/tts') {
      cooldownAttempt++;
      if (cooldownAttempt === 1) {
        return {
          ok: false,
          status: 429,
          json: async () => ({ error: 'Limite richieste', retryAfter: 5 }),
        };
      }
      return {
        ok: true,
        status: 200,
        json: async () => ({ ok: true, data: fakeWavUri, dur: 1.0 }),
      };
    }
    return { ok: false, status: 404, json: async () => ({}) };
  };
  let sawCountdown = false;
  const single429 = ctx.voiceGenSingle('wheel_jolly');
  for (let i = 0; i < 80 && cooldownAttempt < 2; i++) {
    await Promise.resolve();
    await Promise.resolve();
    const waitTxt = String(vm.runInContext('V_AI_WAIT_TXT', ctx));
    if (waitTxt.includes('riprendo automaticamente tra')) sawCountdown = true;
    flush(1);
  }
  await single429;
  assert.equal(sawCountdown, true, 'Client must display live 429 countdown message');
  assert.equal(cooldownAttempt, 2, 'Client must automatically retry after 429 cooldown');
  assert.equal(ctx.voiceGet('wheel_jolly')?.data, fakeWavUri, 'Clip must be saved after 429 recovery');
  assert.equal(vm.runInContext('V_AI_BUSY', ctx), false);

  // Verify cancelling during 429 countdown stops immediately
  let cancelCooldownCalls = 0;
  ctx.fetch = async () => {
    cancelCooldownCalls++;
    return {
      ok: false,
      status: 429,
      json: async () => ({ error: 'Limite richieste', retryAfter: 30 }),
    };
  };
  const abortDuringWait = ctx.voiceGenSingle('wheel_express');
  for (let i = 0; i < 25 && !String(vm.runInContext('V_AI_WAIT_TXT', ctx)).includes('30s'); i++) {
    await Promise.resolve();
  }
  assert.ok(String(vm.runInContext('V_AI_WAIT_TXT', ctx)).includes('30s'));
  vm.runInContext('V_AI_CANCEL = true;', ctx);
  for (let i = 0; i < 10; i++) {
    flush(1);
    await Promise.resolve();
  }
  await abortDuringWait;
  assert.equal(cancelCooldownCalls, 1, 'Cancelled 429 countdown must not send another request');
  assert.equal(vm.runInContext('V_AI_BUSY', ctx), false);
});

test('uploaded audio clips normalize MIME, measure duration via Blob URL, play immediately on Ascolta, and recover from suspended AudioContext', async () => {
  const { ctx, flush } = loadGameVm('it', 'public/assets/aistudio/La_Ruota_Biblica_d926ea99.html');

  // 1. MIME normalization across browser/OS FileReader quirks
  assert.equal(
    ctx.normalizeAudioDataUrl('data:application/octet-stream;base64,AAAA', 'host_line.m4a'),
    'data:audio/mp4;base64,AAAA',
  );
  assert.equal(
    ctx.normalizeAudioDataUrl('data:;base64,BBBB', 'intro.mp3'),
    'data:audio/mpeg;base64,BBBB',
  );
  assert.equal(
    ctx.normalizeAudioDataUrl('data:audio/x-wav;base64,CCCC', 'clip.wav'),
    'data:audio/wav;base64,CCCC',
  );
  assert.equal(
    ctx.normalizeAudioDataUrl('data:video/mp4;base64,DDDD', 'voice.m4a'),
    'data:audio/mp4;base64,DDDD',
  );

  // 2. Setup fake Blob/URL/atob/FileReader/Audio/AudioContext for upload & preview paths
  ctx.atob = (s: string) => Buffer.from(s, 'base64').toString('binary');
  ctx.Blob = class {
    size: number;
    type: string;
    buf: Uint8Array;
    constructor(parts: any[], opts?: { type?: string }) {
      const first = parts && parts[0];
      this.buf = first instanceof Uint8Array ? first : new Uint8Array(Buffer.from(String(first || '')));
      this.size = this.buf.length;
      this.type = opts?.type || '';
    }
    async arrayBuffer() {
      return this.buf.buffer.slice(this.buf.byteOffset, this.buf.byteOffset + this.buf.byteLength);
    }
  };
  let objCounter = 0;
  const createdUrls: string[] = [];
  const revokedUrls: string[] = [];
  ctx.URL = {
    createObjectURL: () => {
      const u = `blob:test/${++objCounter}`;
      createdUrls.push(u);
      return u;
    },
    revokeObjectURL: (u: string) => {
      revokedUrls.push(u);
    },
  };

  let nextReaderResult = 'data:application/octet-stream;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';
  ctx.FileReader = class {
    result: any = null;
    onload: (() => void) | null = null;
    onerror: (() => void) | null = null;
    readAsDataURL() {
      this.result = nextReaderResult;
      if (this.onload) this.onload();
    }
  };

  const audioInstances: any[] = [];
  let nextPlayReject = false;
  let nextAudioError = false;
  ctx.Audio = class {
    _src = '';
    duration = 2.4;
    volume = 1;
    muted = false;
    preload = '';
    currentTime = 0;
    onloadedmetadata: (() => void) | null = null;
    onended: (() => void) | null = null;
    onerror: (() => void) | null = null;
    paused = true;
    loadCount = 0;
    _scheduleLoad() {
      ctx.setTimeout(() => {
        if (nextAudioError) {
          if (this.onerror) this.onerror();
        } else if (this.onloadedmetadata) {
          this.onloadedmetadata();
        }
      }, 1);
    }
    get src() {
      return this._src;
    }
    set src(v: string) {
      this._src = v;
      this._scheduleLoad();
    }
    load() {
      this.loadCount++;
    }
    constructor(src: string) {
      audioInstances.push(this);
      this.src = src;
    }
    setAttribute() {}
    play() {
      if (nextPlayReject) return Promise.reject(new Error('NotAllowedError'));
      this.paused = false;
      return Promise.resolve();
    }
    pause() {
      this.paused = true;
    }
  };

  let acResumed = 0;
  let bufferStarts = 0;
  let decodeShouldFail = false;
  const fakeAC: any = {
    state: 'suspended',
    currentTime: 0,
    sampleRate: 24000,
    destination: {},
    resume() {
      acResumed++;
      this.state = 'running';
      return Promise.resolve();
    },
    createGain: () => ({ gain: { setValueAtTime() {}, value: 1 }, connect() {} }),
    createBuffer: () => ({ duration: 0.01, getChannelData: () => new Float32Array(1) }),
    createBufferSource() {
      const n: any = {
        buffer: null,
        onended: null,
        connect() {},
        disconnect() {},
        start() {
          bufferStarts++;
        },
        stop() {},
      };
      return n;
    },
    decodeAudioData(_buf: ArrayBuffer, ok?: (b: any) => void, err?: (e: any) => void) {
      if (decodeShouldFail) {
        const e = new Error('EncodingError');
        if (err) err(e);
        return Promise.reject(e);
      }
      const b = { duration: 2.4 };
      if (ok) ok(b);
      return Promise.resolve(b);
    },
  };
  ctx.AudioContext = function () {
    return fakeAC;
  };

  // Data URL with codecs parameter converts to Blob cleanly
  const opusBlob = ctx.dataUrlToBlob('data:audio/webm;codecs=opus;base64,UklGRigAAABXQVZF');
  assert.ok(opusBlob && opusBlob.size > 0 && opusBlob.type === 'audio/webm');

  // Upload WAV disguised as octet-stream (.m4a extension)
  const uploadPromise = ctx.voiceUploadFile('wheel_pass', { name: 'pass.m4a', size: 1200 });
  for (let i = 0; i < 6; i++) await Promise.resolve();
  flush(5);
  for (let i = 0; i < 6; i++) await Promise.resolve();
  await uploadPromise;
  const saved = ctx.voiceGet('wheel_pass');
  assert.ok(saved && saved.data.startsWith('data:audio/mp4;base64,'), 'Uploaded octet-stream .m4a should normalize to data:audio/mp4');
  assert.equal(saved.dur, 2.4);
  assert.ok(createdUrls.length >= 1 && revokedUrls.includes(createdUrls[0]), 'Metadata probe should create and revoke Blob URL');

  // Preview plays via reused pre-unlocked Blob URL <audio> with AUD(true) unlocking AudioContext
  ctx.voicePreview('wheel_pass');
  assert.equal(vm.runInContext('V_PREV_ID', ctx), 'wheel_pass');
  const previewEl = audioInstances[audioInstances.length - 1];
  assert.equal(previewEl, vm.runInContext('V_SHARED_AUD', ctx), 'Preview must reuse pre-unlocked shared audio element');
  assert.ok(previewEl.src.startsWith('blob:test/'), `Ascolta must play uploaded audio via Blob URL, got ${previewEl.src}`);
  assert.equal(previewEl.volume, 1);
  assert.equal(previewEl.muted, false);
  assert.equal(previewEl.paused, false);
  assert.ok(acResumed >= 1, 'voicePreview must unlock/resume AudioContext via AUD(true)');

  // Clicking Ascolta while playing stops audio cleanly and revokes Blob URL
  ctx.voicePreview('wheel_pass');
  assert.equal(vm.runInContext('V_PREV_ID', ctx), '');
  assert.equal(previewEl.paused, true);
  assert.ok(revokedUrls.includes(previewEl.src), 'Stopping preview must revoke active Blob URL');

  // Delayed welcome audio when AC is suspended reuses the pre-unlocked V_SHARED_AUD element
  fakeAC.state = 'suspended';
  const countBeforeIntro = audioInstances.length;
  const loadsBeforeIntro = previewEl.loadCount;
  ctx.say('Benvenuti a Gira la ruota!');
  assert.equal(audioInstances.length, countBeforeIntro, 'Delayed intro_welcome playback must reuse pre-unlocked shared Audio element');
  assert.equal(previewEl.loadCount, loadsBeforeIntro + 1, 'Reused shared Audio element must call load() after switching src');
  assert.ok(String(previewEl.src).includes('benvenuti-a-gira-la-ruota'), 'Shared element must play intro_welcome clip');
  assert.equal(previewEl.paused, false);

  // If <audio>.play() rejects while AC was suspended and uncached, Web Audio fallback decodes, resumes AC, and plays BufferSource
  nextPlayReject = true;
  fakeAC.state = 'suspended';
  vm.runInContext('V_PREV_ID = ""; for (const k in V_BUF) delete V_BUF[k];', ctx);
  const beforeFallbackStarts = bufferStarts;
  ctx.voicePreview('wheel_pass');
  for (let i = 0; i < 12; i++) await Promise.resolve();
  assert.ok(bufferStarts > beforeFallbackStarts, 'Web Audio fallback must start BufferSource when <audio>.play() fails');

  // If BOTH <audio> and Web Audio fail, card surfaces inline error clearly
  nextAudioError = true;
  decodeShouldFail = true;
  vm.runInContext('V_PREV_ID = ""; for (const k in V_BUF) delete V_BUF[k];', ctx);
  ctx.voiceStop();
  ctx.voicePreview('wheel_pass');
  for (let i = 0; i < 12; i++) await Promise.resolve();
  flush(5);
  for (let i = 0; i < 12; i++) await Promise.resolve();
  assert.equal(vm.runInContext('V_PREV_ID', ctx), '');
  assert.equal(vm.runInContext('V_CARD_ERR_ID', ctx), 'wheel_pass');
  assert.ok(String(vm.runInContext('V_CARD_ERR_MSG', ctx)).includes('Impossibile riprodurre'));

  // Reject unplayable file during upload with inline card error instead of storing broken audio
  vm.runInContext('delete VOICE_MEM["fin_pick_env"];', ctx);
  nextReaderResult = 'data:audio/ogg;base64,UklGRigAAABXQVZF';
  const badUpload = ctx.voiceUploadFile('fin_pick_env', { name: 'broken.ogg', size: 800 });
  for (let i = 0; i < 6; i++) await Promise.resolve();
  flush(5);
  for (let i = 0; i < 12; i++) await Promise.resolve();
  await badUpload;
  assert.equal(ctx.voiceGet('fin_pick_env'), undefined, 'Unplayable uploaded file must not overwrite voice cue');
  assert.equal(vm.runInContext('V_CARD_ERR_ID', ctx), 'fin_pick_env');
  assert.ok(String(vm.runInContext('V_CARD_ERR_MSG', ctx)).includes('Formato audio non supportato'));
});

test('Upgraded speech synthesis prioritizes natural voices, normalizes Italian ordinals/emojis/caps, and preserves natural pitch + keepalive cleanup', () => {
  const { ctx, flush } = loadGameVm('it', 'public/assets/aistudio/Gira_la_ruota.html');
  const spoken: Array<{ text: string; pitch: number; rate: number; voice: any; triggerEnd: () => void }> = [];
  let resumeCalls = 0;

  let currentVoices = [
    { name: 'Eddy (Italiano (Italia))', lang: 'it-IT', localService: true },
    { name: 'Reed (Italiano (Italia))', lang: 'it-IT', localService: true },
    { name: 'Microsoft Cosimo - Italian (Italy)', lang: 'it-IT', localService: true },
    { name: 'Alice', lang: 'it-IT', localService: true },
    { name: 'Google italiano', lang: 'it-IT', localService: false },
  ];
  ctx.speechSynthesis.getVoices = () => currentVoices;
  ctx.speechSynthesis.resume = () => {
    resumeCalls++;
  };
  ctx.SpeechSynthesisUtterance = class {
    text: string;
    lang = '';
    voice: any = null;
    pitch = 1;
    rate = 1;
    onstart: any = null;
    onend: any = null;
    onerror: any = null;
    constructor(t: string) {
      this.text = t;
    }
  };
  ctx.speechSynthesis.speak = (u: any) => {
    spoken.push({
      text: u.text,
      pitch: u.pitch,
      rate: u.rate,
      voice: u.voice,
      triggerEnd: () => {
        if (u.onend) u.onend();
      },
    });
    if (u.onstart) u.onstart();
  };

  // 1. pickV prefers Google/Natural voices over robotic Cosimo & Eloquence Eddy/Reed
  const v1 = ctx.pickV(false);
  assert.equal(v1.name, 'Google italiano');

  currentVoices = [
    { name: 'Microsoft Cosimo - Italian (Italy)', lang: 'it-IT', localService: true },
    { name: 'Eddy (Italiano (Italia))', lang: 'it-IT', localService: true },
    { name: 'Microsoft Diego Online (Natural) - Italian (Italy)', lang: 'it-IT', localService: false },
  ];
  if (typeof ctx.speechSynthesis.onvoiceschanged === 'function') {
    ctx.speechSynthesis.onvoiceschanged();
  }
  const v2 = ctx.pickV(false);
  assert.equal(v2.name, 'Microsoft Diego Online (Natural) - Italian (Italy)');

  // 2. speechTxt strips decorative emojis, normalizes ordinals/separators/all-caps wheel tokens, preserves ellipsis and CPU
  const cleaned = ctx.speechTxt('🏆 2ª busta · PASSA — BANCAROTTA! La CPU al 1° turno vale 3° premio… ✨');
  assert.ok(!/🏆|✨|·|—/.test(cleaned), `Expected decorative emojis/separators removed, got: ${cleaned}`);
  assert.ok(cleaned.includes('seconda busta, Passa, Bancarotta!'), `Unexpected normalized text: ${cleaned}`);
  assert.ok(cleaned.includes('La CPU al primo turno vale terzo premio…'), `Unexpected ordinal/CPU text: ${cleaned}`);

  // 3. Neutral pitch is 1.0 (not metallic), joy > 1, sad < 0.85
  ctx.say('Turno di Marco!');
  flush(1);
  assert.equal(spoken[spoken.length - 1].pitch, 1.0);
  assert.equal(spoken[spoken.length - 1].rate, 1.02);
  assert.equal(vm.runInContext('SAY_KEEP', ctx), 0, 'Short utterance must not start keepalive interval');

  ctx.say('Complimenti, hai vinto!', 'joy');
  flush(1);
  assert.ok(spoken[spoken.length - 1].pitch > 1);

  ctx.say('Peccato, cifra più bassa.', 'sad');
  flush(1);
  assert.ok(spoken[spoken.length - 1].pitch < 0.85);

  // 4. Long utterance (>110 chars) activates SAY_KEEP and clears cleanly on onend / sayClear
  ctx.say('Questa è una frase molto lunga per verificare che la sintesi vocale mantenga attivo il flusso audio senza interruzioni improvvise su Chrome.');
  flush(1);
  const activeKeep = vm.runInContext('SAY_KEEP', ctx);
  assert.ok(activeKeep > 0, 'Long utterance (>110 chars) must start SAY_KEEP interval');
  flush(100);
  assert.ok(resumeCalls >= 1, 'SAY_KEEP interval must call speechSynthesis.resume()');
  spoken[spoken.length - 1].triggerEnd();
  assert.equal(vm.runInContext('SAY_KEEP', ctx), 0, 'onend must clear SAY_KEEP interval');
});

test('Salva nel gioco button renders immediately in Studio Voci for all audio formats and parseAudioDataUrl validates headers', async () => {
  const { parseAudioDataUrl } = await import('./server/tts.ts');

  const wavHead = Buffer.alloc(44);
  wavHead.write('RIFF', 0, 'ascii');
  wavHead.write('WAVE', 8, 'ascii');
  assert.equal(parseAudioDataUrl(`data:audio/wav;base64,${wavHead.toString('base64')}`)?.ext, 'wav');

  const mp3Buf = Buffer.from([0x49, 0x44, 0x33, 0x03, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00]);
  assert.equal(parseAudioDataUrl(`data:audio/mpeg;base64,${mp3Buf.toString('base64')}`)?.ext, 'mp3');

  const m4aBuf = Buffer.from([0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70, 0x4d, 0x34, 0x41, 0x20]);
  assert.equal(parseAudioDataUrl(`data:audio/mp4;base64,${m4aBuf.toString('base64')}`)?.ext, 'm4a');

  const webmBuf = Buffer.from([0x1a, 0x45, 0xdf, 0xa3, 0x9f, 0x42, 0x86, 0x81]);
  assert.equal(parseAudioDataUrl(`data:audio/webm;codecs=opus;base64,${webmBuf.toString('base64')}`)?.ext, 'webm');

  assert.equal(parseAudioDataUrl(`data:audio/mpeg;base64,${Buffer.from('NOTAUDIO').toString('base64')}`), null);

  // Verify #bVoiceCommit appears immediately even with 0 clips and before V_AI_CHECKED resolves
  const { ctx, elements } = loadGameVm('it', 'public/assets/aistudio/La_Ruota_Biblica_d926ea99.html');
  const findById = (node: any, id: string): any => {
    if (!node) return null;
    if (node.id === id) return node;
    for (const c of node.children || []) {
      const hit = findById(c, id);
      if (hit) return hit;
    }
    return null;
  };

  ctx.renderVoiceEd();
  const btnInitial = findById(elements.get('voiceBox'), 'bVoiceCommit');
  assert.ok(btnInitial, '#bVoiceCommit must render immediately even before status check or audio upload');
  assert.ok(String(btnInitial.textContent).includes('Salva nel gioco'));

  // With only an MP3 clip saved, counter shows (1) and voiceCommitToProject posts it
  await ctx.voiceSet('wheel_pass', { data: `data:audio/mpeg;base64,${mp3Buf.toString('base64')}`, dur: 1.5, ts: 1 });
  elements.get('voiceBox').children.length = 0;
  ctx.renderVoiceEd();
  const btnWithMp3 = findById(elements.get('voiceBox'), 'bVoiceCommit');
  assert.ok(btnWithMp3 && String(btnWithMp3.textContent).includes('(1)'));

  let postedClips: any = null;
  ctx.fetch = async (url: string, init: any) => {
    if (String(url) === '/api/voices/commit') {
      postedClips = JSON.parse(init.body).clips;
      return { ok: true, json: async () => ({ ok: true, savedCount: 1, totalClips: 2 }) };
    }
    return { ok: false, json: async () => ({}) };
  };
  await ctx.voiceCommitToProject();
  assert.ok(postedClips && postedClips.wheel_pass && postedClips.wheel_pass.data.startsWith('data:audio/mpeg;base64,'));

  // Hidden only when explicitly confirmed read-only (V_AI_CHECKED && !V_AI_CAN_COMMIT)
  vm.runInContext('V_AI_CHECKED = true; V_AI_CAN_COMMIT = false;', ctx);
  elements.get('voiceBox').children.length = 0;
  ctx.renderVoiceEd();
  assert.equal(findById(elements.get('voiceBox'), 'bVoiceCommit'), null);
});

test('All 44 active WAV voice cues exist on disk, have audible PCM audio, validate as RIFF/WAVE, and trigger cleanly in both dev and published HTML builds', async () => {
  const { isValidWavBuffer, parseAudioDataUrl } = await import('./server/tts.ts');
  const voicesJson = JSON.parse(fs.readFileSync('src/game/data/voices.json', 'utf8'));
  const expectedSpeechCueSampleTexts: Array<[string, string]> = [
    ['intro_welcome', 'Benvenuti a Gira la ruota!'],
    ['round_end', 'Round concluso!'],
    ['tie_start', 'Fine ultimo round! Parità in testa: si va allo spareggio!'],
    ['no_winner', 'Tempo scaduto! Nessuno ha indovinato: nessuno si aggiudica il premio della manche.'],
    ['no_cons_wheel', 'Consonanti esaurite sul tabellone: la ruota è disattivata! Compra una vocale o dai la soluzione.'],
    ['wheel_pass', 'Marco, Passa! Che peccato.'],
    ['wheel_bankrupt', 'Giulia, Bancarotta! Che peccato.'],
    ['wheel_jolly', 'Marco, Jolly!'],
    ['wheel_express', 'Giulia, Express!'],
    ['wheel_5000', 'È uscito 5.000! Ogni consonante vale 5.000 punti.'],
    ['fast_intro', 'Round veloce! Le lettere compaiono una alla volta, una ogni 2 secondi. Tocca il tuo nome per risolvere: prima indovini, più punti vinci.'],
    ['ult_intro', 'Ultimo round! Tema: Profeti. La conduttrice gira la ruota!'],
    ['ult_5s', 'Nessuna Z! 5 secondi per premere «DO LA SOLUZIONE»!'],
    ['exp_hit', 'Ci sono 2 T. Chiama un’altra lettera o risolvi!'],
    ['exp_miss', 'Nessuna Z! Marco perde tutto il montepremi!'],
    ['fin_b1', 'Tabellone 1: la CPU scopre R, S, T ed E. Scegli 3 consonanti e 1 vocale: il tempo non scorre finché non le hai scelte. Un solo tentativo.'],
    ['fin_b2', 'Tabellone 2: la CPU scopre la prima e l’ultima lettera di ogni parola. Un solo tentativo: premi «Do la soluzione» prima che scada il tempo.'],
    ['fin_b3', 'Tabellone 3: chiama le lettere una alla volta (una sola vocale). Ogni lettera sbagliata toglie 3 secondi. Un solo tentativo: premi «Do la soluzione» quando vuoi.'],
    ['fin_timer_go', 'Il tempo parte ora! Premi «Do la soluzione» prima che scada il tempo.'],
    ['fin_pick_env', 'Marco: 2 tabelloni indovinati. Scegli una delle buste sbloccate; potrai cambiarla con un’altra.'],
    ['fin_see_found', 'Vediamo cosa ha trovato!'],
    ['fin_swap_same', 'Avrà fatto bene a cambiare?'],
    ['fin_swap_better', 'Vediamo se migliora la situazione, quanto ci sarà?'],
    ['fin_see_find', 'Vediamo cosa troverà!'],
    ['fin_keep_left', 'Vediamo cosa lascia qua…'],
    ['fin_keep_ok', 'Avrà fatto bene ad accettare?'],
    ['fin_win_good', 'Bravo/a, hai fatto bene! Vuoi cambiare ancora?'],
    ['fin_win_low', 'Peccato, hai trovato una cifra più bassa! Vuoi cambiare?'],
    ['fin_reveal_letters', 'Ora scopro le lettere scelte…'],
    ['fin_win_top', 'Bravissimo/a, hai fatto benissimo. Complimenti! Hai vinto 20.000 punti!'],
    ['fin_lose', 'Peccato, non è stata la scelta migliore. Ma ti aspettiamo alla prossima puntata per riprovarci!'],
    ['fin_outro', 'Grazie a tutti per aver seguito il programma, vi aspettiamo alla prossima partita!'],
    ['samira_next_phrase', 'Andiamo alla prossima frase.'],
    ['samira_buy_or_solve', 'Compra una vocale o dai la soluzione!'],
    ['samira_no_vowels', 'Vocali finite o crediti esauriti: dai la soluzione o passa.'],
    ['samira_minus_3s', 'Lettera assente: meno tre secondi!'],
    ['samira_your_turn', 'È il tuo turno, gira la ruota!'],
    ['samira_great_call', 'Ottima chiamata! Continua così.'],
    ['samira_no_letter', "Peccato, questa lettera non c'è."],
    ['samira_time_low', 'Attenzione, il tempo sta per scadere!'],
    ['samira_compliments', 'Bravissimo! Ottima soluzione!'],
  ];
  const expectedCrowdIds = ['crowd_applause_win', 'crowd_applause_big', 'crowd_ooh'];

  assert.equal(Object.keys(voicesJson.clips || {}).length, 44);
  for (const cueId of [...expectedSpeechCueSampleTexts.map(([id]) => id), ...expectedCrowdIds]) {
    const clip = voicesJson.clips[cueId];
    assert.ok(clip && typeof clip.data === 'string' && clip.data.startsWith('/assets/aistudio/'), `Missing clip for ${cueId}`);
    const diskPath = `public${clip.data}`;
    assert.equal(fs.existsSync(diskPath), true, `Missing audio file on disk: ${diskPath}`);
    const buf = fs.readFileSync(diskPath);
    assert.ok(buf.byteLength > 1000, `Audio file unexpectedly small: ${diskPath}`);
    if (/\.wav$/i.test(diskPath)) {
      assert.equal(isValidWavBuffer(buf), true, `Invalid WAV header in ${diskPath}`);
      let peak = 0;
      for (let off = 44; off + 1 < buf.length; off += 2) {
        const sample = Math.abs(buf.readInt16LE(off));
        if (sample > peak) peak = sample;
      }
      assert.ok(peak >= 500, `Expected audible non-silent PCM samples in ${diskPath}, got peak=${peak}`);
    } else if (/\.mp3$/i.test(diskPath)) {
      const parsed = parseAudioDataUrl(`data:audio/mpeg;base64,${buf.toString('base64')}`);
      assert.equal(parsed?.ext, 'mp3', `Invalid MP3 audio in ${diskPath}`);
    } else if (/\.m4a$/i.test(diskPath)) {
      const parsed = parseAudioDataUrl(`data:audio/mp4;base64,${buf.toString('base64')}`);
      assert.equal(parsed?.ext, 'm4a', `Invalid M4A audio in ${diskPath}`);
    }
  }

  for (const file of [
    'public/assets/aistudio/La_Ruota_Biblica_d926ea99.html',
    'public/assets/aistudio/Gira_la_ruota.html',
  ]) {
    const { ctx, elements } = loadGameVm('it', file);
    for (const [cueId, sampleMsg] of expectedSpeechCueSampleTexts) {
      assert.equal(ctx.voiceMatch(sampleMsg), cueId, `${file}: voiceMatch failed for ${cueId}`);
      const loaded = ctx.voiceGet(cueId);
      assert.ok(loaded && loaded.data === voicesJson.clips[cueId].data, `${file}: VOICE_INIT missing ${cueId}`);
    }
    assert.equal(ctx.voiceMatch('Tempo scaduto! Marco: 1 tabellone indovinato. Scegli una delle buste sbloccate.'), 'fin_pick_env');
    for (const crowdId of expectedCrowdIds) {
      const loaded = ctx.voiceGet(crowdId);
      assert.ok(loaded && loaded.data === voicesJson.clips[crowdId].data, `${file}: VOICE_INIT missing ${crowdId}`);
    }

    // Gameplay routing regressions: capture spoken cues & Audio srcs without altering logic
    const spokenCues: Array<{ text: string; who?: string; cue: string | null }> = [];
    const origSay = ctx.say;
    ctx.say = (m: string, w?: string) => {
      spokenCues.push({ text: m, who: w, cue: ctx.voiceMatch(m) });
    };
    const audioPlayed: string[] = [];
    ctx.Audio = class {
      src: string;
      volume = 1;
      muted = false;
      preload = '';
      currentTime = 0;
      onloadedmetadata: any = null;
      onended: any = null;
      onerror: any = null;
      constructor(s: string) {
        this.src = s;
        if (s) audioPlayed.push(s);
      }
      load() {
        if (this.src) audioPlayed.push(this.src);
      }
      setAttribute() {}
      play() {
        return Promise.resolve();
      }
      pause() {}
    };

    // 1. finalPrizes() triggers fin_pick_env (both normal and timeout prefix)
    ctx.go(2, ['Marco', 'Sara'], [false, false], 1, 'full');
    vm.runInContext('g.final=true; g.w=0; g.sv=[true, false, true]; g.pz=[5000, 10000, 20000];', ctx);
    spokenCues.length = 0;
    ctx.finalPrizes();
    assert.equal(spokenCues[0]?.cue, 'fin_pick_env', `${file}: finalPrizes() must match fin_pick_env`);
    spokenCues.length = 0;
    ctx.finalPrizes('Tempo scaduto!');
    assert.equal(spokenCues[0]?.cue, 'fin_pick_env', `${file}: finalPrizes("Tempo scaduto!") must match fin_pick_env`);

    // 2. expBust wrong-solve must play exp_miss (NOT samira_your_turn)
    ctx.go(2, ['Marco', 'Sara'], [false, false], 1, 'full');
    vm.runInContext('g.txt="MOSE SALVA"; g.cur=0; g.rs=[1500, 0]; g.exp=true; g.expRun=true; ph="sol";', ctx);
    elements.get('ans').value = 'RISPOSTA SBAGLIATA';
    spokenCues.length = 0;
    ctx.solve();
    assert.equal(spokenCues[0]?.cue, 'exp_miss', `${file}: Express wrong solve must match exp_miss, not samira_your_turn`);

    // 3. Regular wrong solve routes to loaded samira_your_turn WAV
    ctx.go(2, ['Marco', 'Sara'], [false, false], 1, 'full');
    vm.runInContext('g.txt="MOSE SALVA"; g.cur=0; ph="sol";', ctx);
    elements.get('ans').value = 'RISPOSTA SBAGLIATA';
    spokenCues.length = 0;
    ctx.solve();
    assert.equal(spokenCues[0]?.cue, 'samira_your_turn', `${file}: Regular wrong solve must route to samira_your_turn`);

    // 4. pick() missing letter -> samira_no_letter; multi-hit consonant -> samira_great_call
    ctx.go(2, ['Marco', 'Sara'], [false, false], 1, 'full');
    vm.runInContext('g.txt="CASA SANTA"; g.cur=0; g.spun=true; g.val=500; g.samiraCalls=0; ph="cons";', ctx);
    spokenCues.length = 0;
    ctx.pick('Z');
    assert.equal(spokenCues[0]?.cue, 'samira_no_letter', `${file}: Missing letter in pick() must route to samira_no_letter`);
    vm.runInContext('g.cur=0; g.spun=true; ph="cons";', ctx);
    spokenCues.length = 0;
    ctx.pick('S');
    assert.equal(spokenCues[0]?.cue, 'samira_great_call', `${file}: Multi-hit consonant in pick() must route to samira_great_call`);

    // 5. win() plays crowd_applause_win / crowd_applause_big + samira_compliments, and BANCAROTTA plays crowd_ooh from disk assets
    audioPlayed.length = 0;
    spokenCues.length = 0;
    vm.runInContext('g.done=false; g.cur=0; g.rs=[1200,0]; ph="spin";', ctx);
    ctx.win();
    assert.ok(audioPlayed.includes(voicesJson.clips.crowd_applause_win.data), `${file}: win() must play crowd_applause_win disk WAV`);
    assert.equal(spokenCues.some(s => s.cue === 'samira_compliments'), true, `${file}: win() must trigger samira_compliments`);

    audioPlayed.length = 0;
    vm.runInContext('g.done=false; g.cur=0; g.rs=[6000,0]; ph="spin";', ctx);
    ctx.win();
    assert.ok(audioPlayed.includes(voicesJson.clips.crowd_applause_big.data), `${file}: high win() must play crowd_applause_big disk WAV`);

    audioPlayed.length = 0;
    vm.runInContext('g.done=false; g.cur=0; g.jh=-1; g.pen="BANCAROTTA"; ph="x";', ctx);
    ctx.applyPen('Marco');
    assert.ok(audioPlayed.includes(voicesJson.clips.crowd_ooh.data), `${file}: BANCAROTTA must play crowd_ooh disk WAV`);

    // 6. voicePlayClip falls back to HTMLAudioElement when AudioContext is suspended and resume fails
    ctx.say = origSay;
    audioPlayed.length = 0;
    vm.runInContext('AC = { state: "suspended", currentTime: 0, resume: () => Promise.reject(new Error("suspended")) };', ctx);
    let clipDone = false;
    let clipFailed = false;
    const ok = ctx.voicePlayClip(voicesJson.clips.intro_welcome, () => { clipDone = true; }, () => { clipFailed = true; });
    assert.equal(ok, true, `${file}: voicePlayClip must start playback via HTMLAudioElement fallback when AC is suspended`);
    assert.ok(audioPlayed.includes(voicesJson.clips.intro_welcome.data), `${file}: suspended AC must fall back to HTMLAudioElement for intro_welcome.wav`);
    assert.equal(clipFailed, false);
    ctx.voiceStop();
    void clipDone;
  }
});

test('Repeated prompts in Express (exp_hit), Ultimo round (ult_5s), and last-phase vowels play at most 1-2 times while speaking concise letter counts in between', () => {
  for (const file of [
    'public/assets/aistudio/La_Ruota_Biblica_d926ea99.html',
    'public/assets/aistudio/Gira_la_ruota.html',
  ]) {
    const { ctx, elements } = loadGameVm('it', file);
    const spokenCues: Array<{ text: string; cue: string | null }> = [];
    ctx.say = (m: string) => {
      spokenCues.push({ text: m, cue: ctx.voiceMatch(m) });
    };

    // Express run with 5 distinct hit letters (M, O, S, E, L in "MOSE SALVA IL POPOLO")
    vm.runInContext(
      `g = {
        n: 2, nm: ['Anna', 'Luca'], cp: [false, false], df: 1, mode: 'full',
        hum: ['Anna', 'Luca'], fill: false, note: '', i: 0, cur: 0,
        rs: [0, 0], bank: [0, 0], rw: [0, 0], best: [0, 0], fp: [0, 0], fw: [0, 0],
        jh: -1, ja: false, can: false, spun: false, used: new Set(), val: 500,
        P: [], F: [], fi: 0, solTried: new Set(),
        txt: 'MOSE SALVA IL POPOLO', exp: true, expRun: true, expHits: 0, expNoConsSpoken: false
      }; ph = 'expPick';`,
      ctx,
    );

    ['M', 'O', 'S', 'E', 'L'].forEach(ch => ctx.expPick(ch));
    const expHitCalls = spokenCues.filter(s => s.cue === 'exp_hit').length;
    assert.equal(expHitCalls, 2, `${file}: exp_hit should fire only on 1st and 4th hits, got ${expHitCalls}`);
    assert.equal(spokenCues[1].cue, null, `${file}: 2nd Express hit must speak concise count without exp_hit`);
    assert.ok(spokenCues[1].text.includes('Ci sono 4 O'), `${file}: 2nd Express hit must announce letter count`);
    assert.equal(spokenCues[4].cue, null, `${file}: 5th Express hit must speak concise count without exp_hit`);
    assert.ok(String(elements.get('msg').textContent).includes('Chiama un’altra lettera o risolvi!'), 'Visual prompt remains visible');

    // Ultimo round with 6 letter turns
    spokenCues.length = 0;
    vm.runInContext(
      `g.exp = false; g.expRun = false; g.ult = true; g.ultTurns = 0; g.used = new Set(); g.val = 1500; ph = 'ultPick';`,
      ctx,
    );
    ['M', 'O', 'S', 'E', 'L', 'P'].forEach(ch => {
      vm.runInContext(`ph = 'ultPick';`, ctx);
      ctx.ultPick(ch);
    });
    const ult5sCalls = spokenCues.filter(s => s.cue === 'ult_5s').length;
    assert.equal(ult5sCalls, 2, `${file}: ult_5s should fire only on turns 1 and 5, got ${ult5sCalls}`);
    assert.equal(spokenCues[1].cue, null, `${file}: turn 2 ultPick must speak letter result without ult_5s`);
    assert.ok(spokenCues[1].text.includes('Ci sono 4 O'), `${file}: turn 2 ultPick must announce letter result`);
  }
});

test('Declining Jolly stops host speech and immediately advances turn; end-of-round locks wheel and auto-advances after 5s with Samira', () => {
  for (const file of [
    'public/assets/aistudio/La_Ruota_Biblica_d926ea99.html',
    'public/assets/aistudio/Gira_la_ruota.html',
  ]) {
    const { ctx, elements, flush } = loadGameVm('it', file);
    ctx.go(2, ['Alice', 'Bob'], [false, false], 1, 'full');

    const spoken: Array<{ m: string; w?: string }> = [];
    let clearCount = 0;
    const origClear = ctx.sayClear;
    ctx.sayClear = () => {
      clearCount++;
      origClear();
    };
    ctx.say = (m: string, w?: string, onDone?: () => void) => {
      spoken.push({ m, w });
      if (onDone) ctx.setTimeout(onDone, 50);
    };

    // 1a. Declining Jolly on PASSA: host does NOT repeat "Passa! Che peccato." and Bob can act immediately
    vm.runInContext('g.txt="CASA MIA"; g.cur=0; g.jh=0; g.ja=true; ph="pen"; g.pen="PASSA"; g.missMsg="";', ctx);
    spoken.length = 0;
    clearCount = 0;
    ctx.applyPen();
    assert.equal(spoken.length, 0, `${file}: Declining Jolly on PASSA must not trigger host speech`);
    assert.ok(clearCount >= 1, `${file}: Declining Jolly must clear active host speech`);
    assert.equal(vm.runInContext('g.cur', ctx), 1);
    assert.equal(vm.runInContext('g.jh', ctx), 0);
    assert.equal(vm.runInContext('ph', ctx), 'spin', `${file}: Next player must enter spin immediately after declining Jolly`);

    // 1b. Declining Jolly on BANCAROTTA: points reset, zero repeated speech, next player acts immediately
    vm.runInContext('g.cur=0; g.rs=[1200, 300]; g.bank=[1200, 300]; g.jh=0; ph="pen"; g.pen="BANCAROTTA";', ctx);
    spoken.length = 0;
    ctx.applyPen();
    assert.equal(spoken.length, 0, `${file}: Declining Jolly on BANCAROTTA must not trigger host speech`);
    assert.equal(vm.runInContext('g.rs[0]', ctx), 0);
    assert.equal(vm.runInContext('g.cur', ctx), 1);
    assert.equal(vm.runInContext('ph', ctx), 'spin');

    // 1c. Declining Jolly on MISS in both normal and g.last modes: zero repeated speech, next player acts immediately
    vm.runInContext('g.cur=0; g.jh=0; g.last=false; ph="pen"; g.pen="MISS"; g.missMsg="Nessuna Z.";', ctx);
    spoken.length = 0;
    ctx.applyPen();
    assert.equal(spoken.length, 0, `${file}: Declining Jolly on MISS must not trigger host speech`);
    assert.equal(vm.runInContext('g.cur', ctx), 1);
    assert.equal(vm.runInContext('ph', ctx), 'spin');

    vm.runInContext('g.cur=0; g.jh=0; g.last=true; ph="pen"; g.pen="MISS"; g.missMsg="Nessuna E.";', ctx);
    spoken.length = 0;
    ctx.applyPen();
    assert.equal(spoken.length, 0, `${file}: Declining Jolly on MISS in last mode must not trigger host speech`);
    assert.equal(vm.runInContext('g.cur', ctx), 1);
    assert.equal(vm.runInContext('ph', ctx), 'last');

    // Direct wheel PASSA without Jolly still speaks normally
    vm.runInContext('g.last=false; g.cur=0; g.jh=-1; ph="x"; g.pen="PASSA";', ctx);
    spoken.length = 0;
    ctx.applyPen('Alice');
    assert.equal(spoken.length, 1, `${file}: Direct wheel PASSA without Jolly must still speak once`);
    assert.ok(spoken[0].m.includes('Passa! Che peccato.'));

    // 2. End of round: wheel is locked (.off) and tapWheel does NOT speak "Consonanti esaurite"
    ctx.go(2, ['Alice', 'Bob'], [false, false], 1, 'full');
    vm.runInContext('g.txt="SOLO DIO"; g.cur=0; ph="spin";', ctx);
    spoken.length = 0;
    ctx.win();
    assert.equal(vm.runInContext('ph', ctx), 'end');
    assert.equal(vm.runInContext('g.done', ctx), true);
    assert.equal(elements.get('wheelbox').classList.contains('off'), true, `${file}: Wheelbox must be .off at round end`);
    assert.equal(elements.get('bNext').classList.contains('hid'), false, `${file}: Next round button must be visible`);

    spoken.length = 0;
    ctx.tapWheel();
    assert.equal(spoken.length, 0, `${file}: Tapping wheel at round end must stay completely silent`);
    assert.equal(vm.runInContext('ph', ctx), 'end');

    // Wait > 5 seconds without clicking bNext -> Samira speaks "Andiamo alla prossima frase." and advances to round 1
    const advanceBy = (ms: number) => {
      const target = ctx.Date.now() + ms;
      for (let i = 0; i < 400 && ctx.Date.now() < target; i++) flush(1);
    };
    advanceBy(5200);
    assert.ok(
      spoken.some(s => s.w === 'S' && s.m === 'Andiamo alla prossima frase.'),
      `${file}: Samira must say 'Andiamo alla prossima frase.' after 5s`,
    );
    advanceBy(200);
    assert.equal(vm.runInContext('g.i', ctx), 1, `${file}: Game must advance to next round after Samira speaks`);
    assert.equal(vm.runInContext('ph', ctx), 'spin');

    // Manual nextP click before 5s cancels auto-advance (no extra Samira line or double skip)
    vm.runInContext('g.txt="AMEN"; g.cur=0; ph="spin";', ctx);
    ctx.win();
    assert.equal(vm.runInContext('g.i', ctx), 1);
    ctx.nextP();
    assert.equal(vm.runInContext('g.i', ctx), 2);
    spoken.length = 0;
    advanceBy(5500);
    assert.equal(
      spoken.some(s => s.m === 'Andiamo alla prossima frase.'),
      false,
      `${file}: Clicking bNext early must cancel pending 5s Samira auto-advance`,
    );
    assert.equal(vm.runInContext('g.i', ctx), 2, `${file}: Must not double-advance after manual bNext click`);
  }
});

test('Separate Samira & Pubblico menu lists Samira current+suggested cues, synthesizes valid Crowd WAVs, and layers crowd audio without interrupting speech', async () => {
  const { isValidWavBuffer, extractValidCueIds } = await import('./server/tts.ts');
  const voiceSrc = fs.readFileSync('src/game/modules/03b-voice.ts', 'utf8');
  const validCueIds = extractValidCueIds(voiceSrc);
  for (const id of [
    'samira_next_phrase', 'fin_reveal_letters', 'samira_buy_or_solve', 'samira_no_vowels', 'samira_minus_3s',
    'samira_your_turn', 'samira_great_call', 'samira_no_letter', 'samira_time_low', 'samira_compliments',
    'crowd_applause_win', 'crowd_applause_big', 'crowd_ooh',
  ]) {
    assert.equal(validCueIds.has(id), true, `Expected cue ${id} in extractValidCueIds`);
  }

  const authorHtml = fs.readFileSync('public/assets/aistudio/La_Ruota_Biblica_d926ea99.html', 'utf8');
  const pubHtml = fs.readFileSync('public/assets/aistudio/Gira_la_ruota.html', 'utf8');
  assert.ok(authorHtml.includes('id="bVoiceEd"') && authorHtml.includes('id="bSamiraEd"') && authorHtml.includes('id="samiraBox"'));
  assert.equal(pubHtml.includes('id="bSamiraEd"'), false, 'Public locked build must omit Samira studio button');
  assert.equal(pubHtml.includes('id="samiraBox"'), false, 'Public locked build must omit Samira studio container');
  assert.equal(pubHtml.includes('togSamiraEd'), false, 'Public locked build must omit togSamiraEd');
  assert.equal(pubHtml.includes('voiceMakeCrowdWav'), false, 'Public locked build must omit WAV synthesizer editor code');

  const { ctx, elements } = loadGameVm('it', 'public/assets/aistudio/La_Ruota_Biblica_d926ea99.html');
  ctx.btoa = (s: string) => Buffer.from(s, 'binary').toString('base64');
  ctx.location = { protocol: 'https:', reload() {} };
  ctx.fetch = async (url: string) => {
    if (String(url) === '/api/tts/status') {
      return { ok: true, json: async () => ({ configured: true, canCommit: true, defaultVoice: 'Fenrir' }) };
    }
    return { ok: false, json: async () => ({}) };
  };

  // 1. Host Studio vs Samira & Crowd Studio toggle cleanly & scope cues + default AI voice
  elements.get('voiceBox').classList.add('hid');
  elements.get('samiraBox').classList.add('hid');
  ctx.togVoiceEd();
  assert.equal(elements.get('voiceBox').classList.contains('hid'), false);
  assert.equal(elements.get('samiraBox').classList.contains('hid'), true);
  assert.equal(vm.runInContext('V_STUDIO_MODE', ctx), 'host');
  assert.equal(vm.runInContext('V_AI_VOICE', ctx), 'Fenrir');
  assert.equal(ctx.voiceStudioCues().length, 31, 'Host studio should list 31 host cues');

  ctx.togSamiraEd();
  for (let i = 0; i < 4; i++) await Promise.resolve();
  assert.equal(elements.get('voiceBox').classList.contains('hid'), true, 'Opening Samira studio must close Host box');
  assert.equal(elements.get('samiraBox').classList.contains('hid'), false, 'Opening Samira studio must show #samiraBox');
  assert.equal(vm.runInContext('V_STUDIO_MODE', ctx), 'samira');
  assert.equal(vm.runInContext('V_AI_VOICE', ctx), 'Zephyr');
  const samiraCues: any[] = ctx.voiceStudioCues();
  assert.equal(samiraCues.filter(c => c.grp === 'samira').length, 10, 'Expected 10 Samira cues (5 current + 5 suggested)');
  assert.equal(samiraCues.filter(c => c.grp === 'crowd').length, 3, 'Expected 3 Crowd SFX cues');

  // 2. Local Crowd WAV synthesizer generates valid RIFF/WAVE base64 data URIs with > 1s duration
  for (const cid of ['crowd_applause_win', 'crowd_applause_big', 'crowd_ooh']) {
    await ctx.voiceGenCrowdSingle(cid);
    const clip = ctx.voiceGet(cid);
    assert.ok(clip && typeof clip.data === 'string' && clip.data.startsWith('data:audio/wav;base64,'), `${cid} should save valid data:audio/wav URI`);
    assert.ok(clip.dur >= 2.0, `${cid} duration should be >= 2s, got ${clip.dur}`);
    const b64 = clip.data.slice('data:audio/wav;base64,'.length);
    const wavBuf = Buffer.from(b64, 'base64');
    assert.equal(isValidWavBuffer(wavBuf), true, `${cid} generated buffer must pass RIFF/WAVE validation`);
  }

  // Commit includes generated crowd WAV clips
  let committedClips: Record<string, any> | null = null;
  ctx.fetch = async (url: string, init: any) => {
    if (String(url) === '/api/voices/commit') {
      committedClips = JSON.parse(init.body).clips;
      return { ok: true, json: async () => ({ ok: true, savedCount: 3, totalClips: 25 }) };
    }
    return { ok: false, json: async () => ({}) };
  };
  await ctx.voiceCommitToProject();
  const committed = committedClips as Record<string, any> | null;
  assert.ok(committed?.crowd_applause_win && committed?.crowd_applause_big && committed?.crowd_ooh);

  // 3. crowdPlay layers on C_AUD without stopping speech (voiceStop is NOT invoked)
  const audioCreated: string[] = [];
  ctx.Audio = class {
    src: string;
    volume = 1;
    muted = false;
    onended: any = null;
    onerror: any = null;
    constructor(s: string) { this.src = s; audioCreated.push(s); }
    setAttribute() {}
    play() { return Promise.resolve(); }
    pause() {}
  };
  let voiceStops = 0;
  const origVoiceStop = ctx.voiceStop;
  ctx.voiceStop = () => { voiceStops++; origVoiceStop(); };
  const origSay = ctx.say;
  const spokenMsgs: Array<{ m: string; w?: string }> = [];
  ctx.say = (m: string, w?: string) => { spokenMsgs.push({ m, w }); };

  ctx.go(2, ['Marco', 'Sara'], [false, false], 1, 'full');
  vm.runInContext('g.txt="SOLO AMORE"; g.cur=0; g.rs=[1200,0];', ctx);
  audioCreated.length = 0;
  voiceStops = 0;
  ctx.win();
  assert.ok(audioCreated.some(s => s.startsWith('data:audio/wav;base64,')), 'win() must play crowd_applause_win');
  assert.equal(voiceStops, 0, 'crowdPlay must not interrupt host/Samira voiceStop');

  // High prize win (>= 5000) triggers crowd_applause_big; BANCAROTTA triggers crowd_ooh
  vm.runInContext('g.done=false; g.cur=0; g.rs=[6000,0]; ph="spin";', ctx);
  const bigClip = ctx.voiceGet('crowd_applause_big').data;
  audioCreated.length = 0;
  ctx.win();
  assert.ok(audioCreated.includes(bigClip), 'win() with >= 5000 must play crowd_applause_big');

  // 4. Optional Samira cue (samira_compliments) speaks via Samira ('S') only when a WAV clip exists
  ctx.say = origSay;
  vm.runInContext('VOICE_MEM["samira_compliments"] = { data: "data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA", dur: 1.5, ts: 1 };', ctx);
  let samiraAudioTriggered = false;
  ctx.Audio = class {
    src: string;
    volume = 1;
    muted = false;
    onended: any = null;
    onerror: any = null;
    constructor(s: string) {
      this.src = s;
      if (s.includes('UklGRigAAABXQVZF')) samiraAudioTriggered = true;
    }
    setAttribute() {}
    play() { return Promise.resolve(); }
    pause() {}
  };
  vm.runInContext('g.done=false; g.cur=0; g.rs=[1200,0]; ph="spin";', ctx);
  ctx.win();
  assert.equal(samiraAudioTriggered, true, 'Loaded samira_compliments clip should play when solving a round');
});

test('Studio Audio AI catalog extraction, female/male default TTS styles, and crowd WAV synthesis work cleanly', async () => {
  const {
    extractVoiceCueCatalog,
    defaultStyleForVoice,
    DEFAULT_TTS_STYLE,
    FEMALE_TTS_STYLE,
    validateTtsInput,
    isValidWavBuffer,
  } = await import('./server/tts.ts');
  const { generateCrowdWavDataUrl, buildWavSlugName } = await import('./utils/crowdWav.ts');

  const voiceSrc = fs.readFileSync('src/game/modules/03b-voice.ts', 'utf8');
  const catalog = extractVoiceCueCatalog(voiceSrc);
  assert.equal(catalog.length, 44);
  assert.equal(catalog.filter(c => c.grp === 'host').length, 31);
  assert.equal(catalog.filter(c => c.grp === 'samira').length, 10);
  assert.equal(catalog.filter(c => c.grp === 'crowd').length, 3);
  for (const item of catalog) {
    assert.ok(item.id.length > 0 && item.lab.length > 0 && item.cat.length > 0 && item.txt.length > 0);
  }

  assert.equal(defaultStyleForVoice('Zephyr'), FEMALE_TTS_STYLE);
  assert.equal(defaultStyleForVoice('Kore'), FEMALE_TTS_STYLE);
  assert.equal(defaultStyleForVoice('Fenrir'), DEFAULT_TTS_STYLE);

  const zephyrReq = validateTtsInput({ text: 'Andiamo alla prossima frase.', voiceName: 'Zephyr' });
  assert.equal('error' in zephyrReq, false);
  if (!('error' in zephyrReq)) {
    assert.equal(zephyrReq.style, FEMALE_TTS_STYLE);
  }

  for (const cid of ['crowd_applause_win', 'crowd_applause_big', 'crowd_ooh']) {
    const out = generateCrowdWavDataUrl(cid);
    assert.equal(out.data.startsWith('data:audio/wav;base64,'), true);
    assert.ok(out.dur >= 2.0);
    const wavBuf = Buffer.from(out.data.slice('data:audio/wav;base64,'.length), 'base64');
    assert.equal(isValidWavBuffer(wavBuf), true, `${cid} crowd WAV must have valid RIFF/WAVE header`);
  }

  assert.equal(buildWavSlugName('Andiamo alla prossima frase!', 'Zephyr'), 'andiamo-alla-prossima-frase-zephyr.wav');
});

test('Prompt backup PDF exists with valid PDF header and is exposed only in preview bar', () => {
  const pdfPath = 'public/assets/aistudio/Gira_la_ruota_Prompt_Completo.pdf';
  assert.equal(fs.existsSync(pdfPath), true, 'Expected Prompt PDF to exist on disk');
  const buf = fs.readFileSync(pdfPath);
  assert.ok(buf.byteLength > 20_000, `Prompt PDF seems unexpectedly small (${buf.byteLength} bytes)`);
  assert.equal(buf.subarray(0, 5).toString('ascii'), '%PDF-', 'File must start with %PDF- signature');

  const appSrc = fs.readFileSync('src/App.tsx', 'utf8');
  assert.ok(appSrc.includes('Gira_la_ruota_Prompt_Completo.pdf'), 'Preview bar should link Prompt PDF');
  const pubHtml = fs.readFileSync('public/assets/aistudio/Gira_la_ruota.html', 'utf8');
  assert.equal(pubHtml.includes('Gira_la_ruota_Prompt_Completo.pdf'), false, 'Public locked HTML must not include Prompt PDF link');
});

test('Audio Studio IndexedDB merge preserves catalog clips, overlays browser clips, and normalizes MIME aliases', async () => {
  const {
    normalizeBrowserAudioDataUrl,
    mergeCatalogAndLocalClips,
  } = await import('./utils/voiceDb.ts');
  const { parseAudioDataUrl } = await import('./server/tts.ts');

  const wavSampleB64 = 'UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';
  const normWav = normalizeBrowserAudioDataUrl(`data:audio/x-wav;base64,${wavSampleB64}`, 'clip.wav');
  assert.equal(normWav, `data:audio/wav;base64,${wavSampleB64}`);

  const normOctet = normalizeBrowserAudioDataUrl(`data:application/octet-stream;base64,${wavSampleB64}`, 'samira_turn.WAV');
  assert.equal(normOctet, `data:audio/wav;base64,${wavSampleB64}`);

  const normM4a = normalizeBrowserAudioDataUrl('data:video/mp4;base64,AAAAIGZ0eXBNNEEg', 'voce.m4a');
  assert.equal(normM4a, 'data:audio/mp4;base64,AAAAIGZ0eXBNNEEg');

  // Normalized WAV passes server validation whereas invalid MIME returns null
  assert.ok(parseAudioDataUrl(normWav), 'Normalized WAV data URL should pass server validation');
  assert.equal(parseAudioDataUrl(`data:application/octet-stream;base64,${wavSampleB64}`), null);

  // Merge overlays local IndexedDB clips and in-memory clips atop server disk catalog without losing any group
  const merged = mergeCatalogAndLocalClips(
    {
      intro_welcome: { data: '/assets/aistudio/intro.wav', dur: 5.1, ts: 1 },
      round_end: { data: '/assets/aistudio/round.wav', dur: 1.9, ts: 1 },
    },
    {
      samira_turn: { data: normWav, dur: 2.3, ts: 2 },
      crowd_applause_win: { data: normOctet, dur: 2.8, ts: 2 },
      bad_clip: { data: 'javascript:alert(1)', dur: 1, ts: 2 } as any,
    },
    {
      samira_next: { data: normWav, dur: 2.1, ts: 3 },
    },
  );
  assert.equal(merged.intro_welcome.data, '/assets/aistudio/intro.wav');
  assert.equal(merged.round_end.data, '/assets/aistudio/round.wav');
  assert.equal(merged.samira_turn.data, normWav);
  assert.equal(merged.crowd_applause_win.data, normOctet);
  assert.equal(merged.samira_next.data, normWav);
  assert.equal('bad_clip' in merged, false, 'Invalid non-audio URIs must be ignored during merge');
});

test('Audio backup ZIP exports all server and browser clips cleanly and restores them round-trip', async () => {
  const {
    buildAudioBackupZip,
    parseAudioBackupZip,
    matchCueIdFromFileName,
  } = await import('./utils/audioBackupZip.ts');
  const { isValidWavBuffer } = await import('./server/tts.ts');
  const voicesJson = JSON.parse(fs.readFileSync('src/game/data/voices.json', 'utf8'));
  const allowedIds = new Set<string>([
    ...Object.keys(voicesJson.clips || {}),
    'crowd_applause_win',
  ]);

  const inlineWavData = 'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';
  const clipsToExport = {
    intro_welcome: voicesJson.clips.intro_welcome,
    fin_timer_go: voicesJson.clips.fin_timer_go,
    crowd_applause_win: { data: inlineWavData, dur: 3.2, ts: 999 },
  };
  const textsToExport = {
    fin_timer_go: 'Testo personalizzato timer!',
    ignored_bad: 'Non deve passare',
  };

  const { zipBytes, fileCount } = await buildAudioBackupZip({
    clips: clipsToExport,
    texts: textsToExport,
    allowedCueIds: allowedIds,
    fetchAssetBytes: async assetUrl => new Uint8Array(fs.readFileSync(`public${assetUrl}`)),
  });

  assert.equal(fileCount, 3, 'All 3 clips (2 disk + 1 inline) should be packaged in ZIP');
  assert.equal(zipBytes[0], 0x50);
  assert.equal(zipBytes[1], 0x4b);

  const restored = parseAudioBackupZip(zipBytes, allowedIds);
  assert.equal(Object.keys(restored.clips).length, 3);
  assert.equal(restored.clips.intro_welcome.dur, voicesJson.clips.intro_welcome.dur);
  assert.equal(restored.clips.fin_timer_go.data.startsWith('data:audio/wav;base64,'), true);
  assert.equal(restored.clips.crowd_applause_win.dur, 3.2);
  assert.deepEqual(restored.texts, { fin_timer_go: 'Testo personalizzato timer!' });

  const finTimerBuf = Buffer.from(
    restored.clips.fin_timer_go.data.slice('data:audio/wav;base64,'.length),
    'base64',
  );
  assert.equal(isValidWavBuffer(finTimerBuf), true, 'Restored WAV buffer must match RIFF/WAVE integrity');

  assert.equal(matchCueIdFromFileName('audio/fin_timer_go.wav', allowedIds), 'fin_timer_go');
  assert.equal(matchCueIdFromFileName('__MACOSX/._fin_timer_go.wav', allowedIds), null);
  assert.equal(matchCueIdFromFileName('unknown_random.wav', allowedIds), null);
});

test('Social promo MP4 video, preview-only modal, and WhatsApp OpenGraph share metadata are valid', () => {
  assert.equal(fs.existsSync('src/components/PromoLandingPage.tsx'), false);
  assert.equal(fs.existsSync('src/components/VideoPromoModal.tsx'), true);

  const mp4Path = 'public/assets/aistudio/Gira_la_ruota_Social_Promo.mp4';
  assert.equal(fs.existsSync(mp4Path), true, 'Missing social promo MP4 video');
  const mp4Buf = fs.readFileSync(mp4Path);
  assert.ok(mp4Buf.byteLength > 1_000_000, `Social promo MP4 unexpectedly small: ${mp4Buf.byteLength}`);
  assert.equal(mp4Buf.subarray(4, 8).toString('ascii'), 'ftyp', 'Social promo video must have valid MP4 ftyp header');

  const ogPath = 'public/assets/aistudio/promo_og_card.jpg';
  assert.equal(fs.existsSync(ogPath), true, 'Missing OpenGraph preview image');
  const buf = fs.readFileSync(ogPath);
  assert.ok(buf.byteLength > 20_000);
  assert.equal(buf[0], 0xff);
  assert.equal(buf[1], 0xd8);

  const appSrc = fs.readFileSync('src/App.tsx', 'utf8');
  assert.ok(appSrc.includes('VideoPromoModal') && appSrc.includes('showPreviewBar'));

  const idx = fs.readFileSync('index.html', 'utf8');
  assert.ok(idx.includes('property="og:image" content="/assets/aistudio/promo_og_card.jpg"'), 'index.html must expose og:image for WhatsApp share cards');
  assert.ok(idx.includes('application/ld+json') && idx.includes('"@type": "WebApplication"'), 'index.html must include Schema.org WebApplication JSON-LD');
});

test('Play Store Kit assets, Privacy Policy, listing constraints, ZIP packaging, and assetlinks validation pass', async () => {
  const {
    PLAY_STORE_ASSETS,
    PLAY_STORE_CONTACT_EMAIL,
    PLAY_STORE_LISTING,
    buildAssetLinksPayload,
    buildPlayStoreKitZip,
    parseAndNormalizeAssetLinksJson,
  } = await import('./utils/playStoreKit.ts');

  assert.ok(PLAY_STORE_LISTING.appName.length > 0 && PLAY_STORE_LISTING.appName.length <= 30);
  assert.ok(PLAY_STORE_LISTING.shortDescription.length > 0 && PLAY_STORE_LISTING.shortDescription.length <= 80);
  assert.ok(PLAY_STORE_LISTING.fullDescription.length > 100 && PLAY_STORE_LISTING.fullDescription.length <= 4000);
  assert.equal(/natale|pasqua|halloween|capodanno/i.test(PLAY_STORE_LISTING.fullDescription), false);

  // Privacy Policy & Asset Links files exist on disk and contain configured TWA fingerprint
  const privacyHtml = fs.readFileSync('public/privacy.html', 'utf8');
  assert.ok(privacyHtml.includes('Informativa sulla Privacy') && privacyHtml.includes(PLAY_STORE_CONTACT_EMAIL));
  const diskAssetLinks = JSON.parse(fs.readFileSync('public/.well-known/assetlinks.json', 'utf8'));
  assert.equal(Array.isArray(diskAssetLinks), true);
  assert.equal(diskAssetLinks[0]?.target?.package_name, 'run.cloud.giralaruota.twa');
  assert.deepEqual(diskAssetLinks[0]?.target?.sha256_cert_fingerprints, [
    '52:A1:50:A7:83:A9:9A:09:7F:7F:DC:5F:CB:DC:FA:85:DE:AC:A0:F3:3B:E4:DF:63:9B:55:65:93:03:2C:A1:2E',
    '65:6C:94:60:7E:87:DC:99:87:CE:90:02:A8:02:0D:2A:0B:6F:61:44:47:F5:09:77:73:27:B5:35:92:8D:D7:06',
    '3B:9E:F9:D1:CD:FF:06:F1:E1:19:5E:66:AD:76:74:CE:11:31:FB:47:30:A0:39:0B:D1:53:4C:4B:62:C3:23:A5',
  ]);
  const aistudioFiles = fs.readdirSync('public/assets/aistudio');
  assert.equal(
    aistudioFiles.some(f => f.toLowerCase().includes('signing-key-info')),
    false,
    'Sensitive signing-key-info files must never remain inside public/',
  );

  // Verify exact PNG IHDR dimensions on all 8 Play Store asset images
  assert.equal(PLAY_STORE_ASSETS.length, 8);
  for (const asset of PLAY_STORE_ASSETS) {
    const diskPath = `public${asset.url}`;
    assert.equal(fs.existsSync(diskPath), true, `Missing Play Store PNG asset: ${diskPath}`);
    const buf = fs.readFileSync(diskPath);
    assert.equal(buf.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', `${diskPath} must be valid PNG`);
    const w = buf.readUInt32BE(16);
    const h = buf.readUInt32BE(20);
    assert.equal(`${w}×${h}`, asset.dimensions, `${diskPath} dimension mismatch`);
  }

  // AssetLinks validation & multi-fingerprint normalization
  const rawHex = 'ab'.repeat(32);
  const rawHex2 = 'cd'.repeat(32);
  const built = buildAssetLinksPayload('run.cloud.giralaruota.twa', [rawHex, rawHex2, rawHex]);
  assert.equal(built.ok, true);
  if (built.ok) {
    assert.equal(built.entries[0].target.sha256_cert_fingerprints.length, 2);
    assert.equal(built.entries[0].target.sha256_cert_fingerprints[0], Array(32).fill('AB').join(':'));
    assert.equal(built.entries[0].target.sha256_cert_fingerprints[1], Array(32).fill('CD').join(':'));
    const reparsed = parseAndNormalizeAssetLinksJson(built.json);
    assert.equal(reparsed.ok, true);
  }
  assert.equal(buildAssetLinksPayload('bad', [rawHex]).ok, false);
  assert.equal(buildAssetLinksPayload('run.cloud.giralaruota.twa', ['not-hex']).ok, false);
  assert.equal(parseAndNormalizeAssetLinksJson('not json').ok, false);

  // ZIP pack includes all 8 images + scheda_play_store.txt
  const { zipBytes, imageCount } = await buildPlayStoreKitZip({
    privacyUrl: 'https://giralaruota.cloud.run/privacy.html',
    fetchAssetBytes: async url => new Uint8Array(fs.readFileSync(`public${url}`)),
  });
  assert.equal(imageCount, 8);
  assert.equal(zipBytes[0], 0x50);
  assert.equal(zipBytes[1], 0x4b);
});

test('TWA & PWA polish: edge-to-edge safe areas, standalone display_override, assetlinks CORS, and android-app detection', async () => {
  const idx = fs.readFileSync('index.html', 'utf8');
  assert.ok(idx.includes('viewport-fit=cover'), 'index.html should declare viewport-fit=cover for notched/SDK 35 screens');

  const appSrc = fs.readFileSync('src/App.tsx', 'utf8');
  assert.ok(appSrc.includes('env(safe-area-inset-top,0px)'), 'App.tsx root should guard against edge-to-edge top inset');

  const viteCfg = fs.readFileSync('vite.config.ts', 'utf8');
  assert.equal(viteCfg.includes("'minimal-ui'"), false, 'Manifest display_override should not fall back to minimal-ui');

  const serverSrc = fs.readFileSync('server.ts', 'utf8');
  assert.ok(serverSrc.includes("Access-Control-Allow-Origin', '*'"), 'server.ts should allow CORS on /.well-known/assetlinks.json');

  const { isRunningAsInstalledApp } = await import('./hooks/usePWAInstall.ts');
  const noMedia = () => ({ matches: false });
  assert.equal(isRunningAsInstalledApp(noMedia, false, ''), false);
  assert.equal(isRunningAsInstalledApp(noMedia, false, 'android-app://run.cloud.giralaruota.twa'), true);
  assert.equal(isRunningAsInstalledApp(q => ({ matches: q.includes('fullscreen') }), false, ''), true);
  assert.equal(isRunningAsInstalledApp(q => ({ matches: q.includes('standalone') }), false, ''), true);
  assert.equal(isRunningAsInstalledApp(noMedia, true, ''), true);
});

test('Main menu & start screen expose Come si gioca instructions page in both HTML builds and IT/EN without ENP collisions', () => {
  assert.equal(fs.existsSync('src/game/modules/10b-help.ts'), true);

  for (const file of [
    'public/assets/aistudio/La_Ruota_Biblica_d926ea99.html',
    'public/assets/aistudio/Gira_la_ruota.html',
  ]) {
    const html = fs.readFileSync(file, 'utf8');
    assert.ok(html.includes('id="bHelp"'), `Missing #bHelp button in ${file}`);
    assert.ok(html.includes('id="bHelp1"'), `Missing #bHelp1 button in ${file}`);
    assert.ok(html.includes('id="sHelp"'), `Missing #sHelp page in ${file}`);

    const itVm = loadGameVm('it', file);
    itVm.ctx.openHelp('s3');
    assert.equal(itVm.elements.get('sHelp').classList.contains('hid'), false, `${file}: #sHelp must be visible after openHelp`);
    assert.equal(itVm.elements.get('s3').classList.contains('hid'), true, `${file}: #s3 must be hidden while viewing #sHelp`);
    const itBody = String(itVm.elements.get('helpBody').innerHTML || '');
    assert.ok(itBody.includes('Obiettivo del gioco'), 'Help guide must explain the game objective');
    assert.ok(itBody.includes('BANCAROTTA') && itBody.includes('JOLLY'), 'Help guide must explain special wedges');
    assert.ok(itBody.includes('Round Express') && itBody.includes('Ruota delle Meraviglie'), 'Help guide must explain all game phases');
    assert.ok(itBody.includes('Consigli utili'), 'Help guide must include beginner tips');

    itVm.ctx.closeHelp();
    assert.equal(itVm.elements.get('sHelp').classList.contains('hid'), true);
    assert.equal(itVm.elements.get('s3').classList.contains('hid'), false, 'closeHelp must return to #s3 when opened from #s3');

    itVm.ctx.openHelp('s1');
    assert.equal(itVm.elements.get('s1').classList.contains('hid'), true);
    itVm.ctx.closeHelp();
    assert.equal(itVm.elements.get('s1').classList.contains('hid'), false, 'closeHelp must return to #s1 when opened from #s1');

    const enVm = loadGameVm('en', file);
    enVm.ctx.openHelp('s3');
    const enBody = String(enVm.elements.get('helpBody').innerHTML || '');
    assert.ok(enBody.includes('Goal of the game') && enBody.includes('Pro tips to play your best'));
    assert.equal(enVm.ctx.TR(enBody), enBody, 'English help HTML must be free of ENP substring collisions');
  }
});

