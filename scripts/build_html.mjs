import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import esbuild from 'esbuild';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const GAME_DIR = path.join(ROOT, 'src', 'game');
const OUT_DIR = path.join(ROOT, 'public', 'assets', 'aistudio');

export const OUTPUT_TARGETS = [
  {
    name: 'withImages',
    filename: 'La_Ruota_Biblica_d926ea99.html',
    withImages: true,
    locked: false,
    maxBytes: 600_000,
  },
  {
    name: 'publicLocked',
    filename: 'Gira_la_ruota.html',
    withImages: true,
    locked: true,
    maxBytes: 600_000,
  },
];

const LOCKED_EXCLUDED_MODULES = new Set([
  '07b-topics-editor.ts',
  '11c-donate-editor.ts',
  '11d-voice-editor.ts',
]);

function compactCss(src) {
  return esbuild
    .transformSync(src, { loader: 'css', minify: true, charset: 'utf8' })
    .code.trim()
    .replace(/@media\s*\(/g, '@media (')
    .replace(/\)\s*and\s*\(/g, ') and (');
}

function loadJson(relPath) {
  const full = path.join(GAME_DIR, relPath);
  return JSON.parse(fs.readFileSync(full, 'utf8'));
}

function loadText(relPath) {
  return fs.readFileSync(path.join(GAME_DIR, relPath), 'utf8');
}

export function buildVariantHtml(withImages, locked = false) {
  const template = loadText('template.html');
  const baseCss = loadText('styles/base.css');
  const layoutCss = loadText('styles/layout.css');
  const hostImages = loadJson('assets/hostImages.json');
  const topicsData = loadJson('data/topics.json');
  const i18nData = loadJson('data/i18n.json');

  const modulesDir = path.join(GAME_DIR, 'modules');
  const moduleFiles = fs
    .readdirSync(modulesDir)
    .filter(f => (f.endsWith('.ts') || f.endsWith('.js')) && (!locked || !LOCKED_EXCLUDED_MODULES.has(f)))
    .sort();

  const cssRaw = `${baseCss}\n${layoutCss}`;
  const HOST_CSS = withImages
    ? `#host .pose{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;object-position:center bottom;pointer-events:none;filter:drop-shadow(0 6px 12px rgba(0,0,0,.55));transform-origin:center bottom;opacity:0;transition:opacity .18s ease}#host .p-idle{opacity:1;animation:desirePosture 5.2s ease-in-out infinite}@keyframes desirePosture{0%,100%{transform:translateY(0) scale(1) rotate(0deg)}25%{transform:translateY(-1px) scale(1.012,.996) rotate(.7deg)}55%{transform:translateY(0) scale(1,.998) rotate(-.4deg)}80%{transform:translateY(-1.2px) scale(1.01,1.004) rotate(.4deg)}}#host.talk .p-idle{animation:bodyTalk 1.1s ease-in-out infinite}@keyframes bodyTalk{0%,100%{transform:translateY(0) scale(1) rotate(0deg)}50%{transform:translateY(-1.5px) scale(1.015) rotate(-.8deg)}}#host.tap .p-idle,#host.win .p-idle,#host.sad .p-idle{opacity:0}#host.tap .p-win,#host.win .p-win{opacity:1}#host.tap .p-win{animation:poseTap 1.6s cubic-bezier(.32,.05,.24,1)}@keyframes poseTap{0%{transform:translateY(2px) scale(.98)}25%{transform:translateY(-5px) scale(1.03) rotate(-1.5deg)}65%{transform:translateY(-4px) scale(1.03) rotate(1deg)}100%{transform:translateY(0) scale(1)}}#host.win .p-win{animation:hostWin .75s ease-in-out 3}@keyframes hostWin{0%,100%{transform:translateY(0) scale(1)}45%{transform:translateY(-8px) scale(1.05)}}#host.sad .p-sad{opacity:1;animation:poseSad 1.9s ease-in-out}@keyframes poseSad{0%{transform:translateY(0) scale(1)}22%{transform:translateY(3px) scale(.98) rotate(-2deg)}50%{transform:translateY(4px) scale(.975) rotate(1.5deg)}78%{transform:translateY(3px) scale(.98) rotate(-1deg)}100%{transform:translateY(0) scale(1)}}`
    : '';
  const cssVars = {
    INTRO_BG_IMAGE: withImages ? `,url("${hostImages.introBg}") center 50%/cover no-repeat` : '',
    HOST_CSS,
    HOST_EMPTY_RULE: withImages ? '' : '#host:empty{display:none}',
    MSG_MIN_H_BASE: withImages ? '100%' : '56px',
    MSG_MIN_H_MOBILE: withImages ? '100%' : '48px',
    MSG_MIN_H_CLAMP: withImages ? '' : '#lcol #msg{min-height:clamp(44px,6dvh,59px)}\n',
    MSG_MIN_H_DESKTOP: withImages ? '100%' : 'clamp(58px,8dvh,94px)',
    MSG_MIN_H_LANDSCAPE: withImages ? '100%' : '31px',
  };

  let css = cssRaw;
  for (const [k, v] of Object.entries(cssVars)) {
    css = css.replaceAll(`{{${k}}}`, v);
  }
  css = compactCss(css);

  const packedTopics = topicsData.TOPICS.map(t => [
    t.k,
    t.em,
    [t.nm.it, t.nm.en],
    t.srcs,
    t.ph.map(p => {
      const row = [p.id, p.t.it, p.t.en, p.n.it, p.n.en, p.w];
      const s = p.s && (!t.srcs || p.s !== t.srcs[0]) ? p.s : '';
      const em = p.em && p.em !== t.em ? p.em : '';
      if (em) row.push(s, em);
      else if (s) row.push(s);
      return row;
    }),
  ]);

  const voicesPath = path.join(GAME_DIR, 'data', 'voices.json');
  const voicesData = fs.existsSync(voicesPath) ? JSON.parse(fs.readFileSync(voicesPath, 'utf8')) : {};
  const voiceClips = voicesData && voicesData.clips ? voicesData.clips : voicesData;
  const voiceTexts = voicesData && voicesData.texts ? voicesData.texts : {};

  const dataHeader = [
    `const APP_LOCKED=${locked ? 'true' : 'false'};`,
    `const VOICE_INIT=${JSON.stringify(voiceClips || {})};`,
    `const VOICE_TXT_INIT=${JSON.stringify(voiceTexts || {})};`,
    `const TOPICS=${JSON.stringify(packedTopics)}.map(([k,em,nm,srcs,ph])=>({k,em,nm:{it:nm[0],en:nm[1]},srcs,ph:ph.map(([id,ti,te,ni,ne,w,s,pe])=>({id,t:{it:ti,en:te},n:{it:ni,en:ne},w,...(s?{s}:{}),...(pe?{em:pe}:{})}))}));`,
    `const THM=${JSON.stringify(topicsData.THM)};`,
    `const THEME=${JSON.stringify(i18nData.THEME)};`,
    `const ENP=${JSON.stringify(i18nData.ENP)};`,
    `const LET_IT=${JSON.stringify(i18nData.LET_IT)};`,
    `const CPU=${JSON.stringify(i18nData.CPU)};`,
    `const DON_INIT=[];`,
  ].join('');

  const modulesJs = moduleFiles
    .map(f => {
      const raw = fs.readFileSync(path.join(modulesDir, f), 'utf8');
      return f.endsWith('.ts')
        ? esbuild.transformSync(raw, { loader: 'ts' }).code
        : raw;
    })
    .join('\n');

  const modulesCode = esbuild.transformSync(modulesJs, {
    loader: 'js',
    minifyWhitespace: true,
    minifySyntax: true,
    minifyIdentifiers: true,
    charset: 'utf8',
  }).code;

  const script = `${dataHeader}${modulesCode}`;

  const hostHtml = withImages
    ? `<img class="pose p-idle" src="${hostImages.poseIdle}" alt="Presentatrice" referrerPolicy="no-referrer"><img class="pose p-win" src="${hostImages.poseWin}" alt="" aria-hidden="true" referrerPolicy="no-referrer"><img class="pose p-sad" src="${hostImages.poseSad}" alt="" aria-hidden="true" referrerPolicy="no-referrer">`
    : '';

  const menuSubtitle = locked
    ? 'Scegli gli argomenti e avvia una partita completa o rapida.'
    : 'Gioca la partita completa o collauda un solo round: a fine round si torna qui.';
  const roundTestHtml = locked
    ? '<p class="mh">⚡ Partita rapida (1 round):</p><div id="qpl" class="grid2"></div><p class="ref" id="seenInfo" style="margin:6px 0"></p><button id="bLb" class="alt wide" onclick="showLB()" style="margin-top:6px">🏆 Classifica generale</button><div id="lbv" class="hid"></div>'
    : '<p class="mh">Collauda un solo round:</p><div id="rl" class="grid2"></div><p class="ref" id="seenInfo" style="margin:6px 0"></p><div id="lbv" class="hid"></div>';
  const topicsEditorHtml = locked
    ? ''
    : '<button class="alt wide" onclick="togEd()">⚙ Fonti &amp; Quesiti (Live / JSON)</button><div id="edBox" class="hid"></div>';
  const topicEditBtnHtml = locked
    ? ''
    : '<button id="bTpEd" type="button" class="alt tp-ebtn" onclick="togTpEdit()">✏️ Modifica</button>';
  const voiceEditorHtml = locked
    ? ''
    : '<button id="bVoiceEd" class="alt wide" onclick="togVoiceEd()">🎙️ Voci &amp; Doppiaggio · Conduttore</button><div id="voiceBox" class="hid"></div>';
  const samiraEditorHtml = locked
    ? ''
    : '<button id="bSamiraEd" class="alt wide" onclick="togSamiraEd()">🎭 Voci Samira &amp; Pubblico (WAV &amp; Applausi)</button><div id="samiraBox" class="hid"></div>';

  let html = template
    .replace(/\n\s*/g, '')
    .replace('{{CSS}}', () => css)
    .replace('{{MENU_SUBTITLE}}', () => menuSubtitle)
    .replace('{{ROUND_TEST_HTML}}', () => roundTestHtml)
    .replace('{{TOPICS_EDITOR_HTML}}', () => topicsEditorHtml)
    .replace('{{TOPIC_EDIT_BTN_HTML}}', () => topicEditBtnHtml)
    .replace('{{VOICE_EDITOR_HTML}}', () => voiceEditorHtml)
    .replace('{{SAMIRA_EDITOR_HTML}}', () => samiraEditorHtml)
    .replace('{{HOST_IMAGES}}', () => hostHtml)
    .replace('{{SCRIPT}}', () => script);

  const leftover = html.match(/\{\{[A-Z0-9_]+\}\}/g);
  if (leftover) {
    throw new Error(`Unreplaced template tokens in HTML build: ${leftover.join(', ')}`);
  }

  return html;
}

export function buildAllGameHtml({ writeFiles = true } = {}) {
  const results = [];
  for (const target of OUTPUT_TARGETS) {
    const html = buildVariantHtml(target.withImages, !!target.locked);
    const bytes = Buffer.byteLength(html, 'utf8');
    if (bytes > target.maxBytes) {
      throw new Error(`${target.filename} exceeds maxBytes (${bytes} > ${target.maxBytes})`);
    }
    if (!target.withImages && html.includes('data:image')) {
      throw new Error(`${target.filename} must not contain embedded data:image URIs`);
    }
    if (writeFiles) {
      fs.mkdirSync(OUT_DIR, { recursive: true });
      fs.writeFileSync(path.join(OUT_DIR, target.filename), html, 'utf8');
    }
    results.push({ ...target, bytes, html });
  }
  return results;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const results = buildAllGameHtml({ writeFiles: true });
  for (const r of results) {
    console.log(`Built ${r.filename} (${r.bytes.toLocaleString('en-US')} bytes)`);
  }
}
