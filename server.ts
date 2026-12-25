import 'dotenv/config';
import fs from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { buildAllGameHtml } from './scripts/build_html.mjs';
import {
  ALLOWED_TTS_VOICES,
  calcWavDurationSec,
  DEFAULT_TTS_VOICE,
  extractValidCueIds,
  extractVoiceCueCatalog,
  isValidWavBuffer,
  parseAudioDataUrl,
  synthesizeTtsWav,
  validateTtsInput,
} from './src/server/tts.ts';
import {
  buildAssetLinksPayload,
  parseAndNormalizeAssetLinksJson,
} from './src/utils/playStoreKit.ts';
import { attachSalottoWs } from './src/server/salotto.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = __dirname;
const VOICES_JSON_PATH = path.resolve(ROOT, 'src', 'game', 'data', 'voices.json');
const VOICES_ASSET_DIR = path.resolve(ROOT, 'public', 'assets', 'aistudio', 'voices');
const ASSETLINKS_PATH = path.resolve(ROOT, 'public', '.well-known', 'assetlinks.json');
const VOICE_MODULE_PATH = path.resolve(ROOT, 'src', 'game', 'modules', '03b-voice.ts');
const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

function getAllowedCueIds(): Set<string> {
  try {
    const src = fs.readFileSync(VOICE_MODULE_PATH, 'utf8');
    return extractValidCueIds(src);
  } catch {
    return new Set();
  }
}

function reconcileDiskVoiceClips(
  clips: Record<string, { data: string; dur: number; ts: number }>,
  allowedIds: Set<string>,
): Record<string, { data: string; dur: number; ts: number }> {
  const merged: Record<string, { data: string; dur: number; ts: number }> = {};
  for (const [cueId, clip] of Object.entries(clips || {})) {
    if (!allowedIds.has(cueId) || !clip || typeof clip.data !== 'string') continue;
    if (clip.data.startsWith('/assets/')) {
      const rel = clip.data.replace(/^\/+/, '');
      const fullPath = path.resolve(ROOT, 'public', rel);
      const publicRoot = path.resolve(ROOT, 'public') + path.sep;
      if (!fullPath.startsWith(publicRoot) || !fs.existsSync(fullPath)) continue;
      try {
        const buf = fs.readFileSync(fullPath);
        if (!buf.length) continue;
        if (/\.wav$/i.test(fullPath) && !isValidWavBuffer(buf)) continue;
      } catch {
        continue;
      }
    }
    merged[cueId] = clip;
  }
  if (!fs.existsSync(VOICES_ASSET_DIR)) return merged;
  try {
    const diskEntries = fs
      .readdirSync(VOICES_ASSET_DIR)
      .map(file => {
        const fullPath = path.resolve(VOICES_ASSET_DIR, file);
        let mtimeMs = 0;
        try {
          mtimeMs = fs.statSync(fullPath).mtimeMs || 0;
        } catch {}
        return { file, fullPath, mtimeMs };
      })
      .sort((a, b) => b.mtimeMs - a.mtimeMs || a.file.localeCompare(b.file));
    for (const { file, fullPath, mtimeMs } of diskEntries) {
      const m = file.match(/^([a-z0-9_]{2,32})\.(wav|mp3|m4a|ogg|webm)$/i);
      if (!m) continue;
      const cueId = m[1];
      const ext = m[2].toLowerCase();
      if (!allowedIds.has(cueId) || merged[cueId]) continue;
      const buf = fs.readFileSync(fullPath);
      if (!buf.length) continue;
      if (ext === 'wav' && !isValidWavBuffer(buf)) continue;
      merged[cueId] = {
        data: `/assets/aistudio/voices/${file}`,
        dur: ext === 'wav' ? calcWavDurationSec(buf, 3.2) : 3.2,
        ts: Math.round(mtimeMs) || Date.now(),
      };
    }
  } catch {}
  return merged;
}

function getActiveApiKey(): string {
  const k = String(process.env.GEMINI_API_KEY || '').trim();
  return k && k !== 'MY_GEMINI_API_KEY' ? k : '';
}

async function startServer(): Promise<void> {
  const app = express();
  const httpServer = createServer(app);
  attachSalottoWs(httpServer);
  app.disable('x-powered-by');

  app.get('/api/tts/status', (_req, res) => {
    res.json({
      configured: Boolean(getActiveApiKey()),
      canCommit: !IS_PROD,
      defaultVoice: DEFAULT_TTS_VOICE,
      voices: ALLOWED_TTS_VOICES,
    });
  });

  app.get('/assets/aistudio/Gira_la_ruota_Prompt_Completo.pdf', (_req, res) => {
    const pdfPath = path.resolve(ROOT, 'public', 'assets', 'aistudio', 'Gira_la_ruota_Prompt_Completo.pdf');
    if (!fs.existsSync(pdfPath)) {
      res.status(404).end();
      return;
    }
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'attachment; filename="Gira_la_ruota_Prompt_Completo.pdf"');
    res.setHeader('Cache-Control', 'no-store');
    res.sendFile(pdfPath);
  });

  app.get('/.well-known/assetlinks.json', (_req, res) => {
    const prodPath = path.resolve(ROOT, 'dist', '.well-known', 'assetlinks.json');
    const target = IS_PROD && fs.existsSync(prodPath) ? prodPath : ASSETLINKS_PATH;
    if (!fs.existsSync(target)) {
      res.type('application/json').send('[]\n');
      return;
    }
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(target);
  });

  app.get('/api/playstore/assetlinks', (_req, res) => {
    if (IS_PROD) {
      res.status(403).json({ error: 'Disponibile solo in anteprima.' });
      return;
    }
    try {
      const raw = fs.existsSync(ASSETLINKS_PATH) ? fs.readFileSync(ASSETLINKS_PATH, 'utf8') : '[]\n';
      res.json({ ok: true, raw });
    } catch {
      res.status(500).json({ error: 'Impossibile leggere assetlinks.json.' });
    }
  });

  app.post('/api/playstore/assetlinks', express.json({ limit: '64kb' }), (req, res) => {
    if (IS_PROD) {
      res.status(403).json({ error: 'Salvataggio su disco disponibile solo in modalità anteprima/sviluppo.' });
      return;
    }
    const body = req.body as {
      rawJson?: unknown;
      packageName?: unknown;
      sha256?: unknown;
    } | null;
    if (!body || typeof body !== 'object') {
      res.status(400).json({ error: 'Richiesta non valida.' });
      return;
    }
    const shaList = Array.isArray(body.sha256)
      ? body.sha256.filter((s): s is string => typeof s === 'string').map(s => s.trim()).filter(Boolean)
      : typeof body.sha256 === 'string'
        ? body.sha256
            .split(/[\s,;]+/)
            .map(s => s.trim())
            .filter(Boolean)
        : [];
    const result =
      typeof body.rawJson === 'string' && body.rawJson.trim().length > 0
        ? parseAndNormalizeAssetLinksJson(body.rawJson)
        : buildAssetLinksPayload(
            typeof body.packageName === 'string' ? body.packageName : '',
            shaList,
          );
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    fs.mkdirSync(path.dirname(ASSETLINKS_PATH), { recursive: true });
    fs.writeFileSync(ASSETLINKS_PATH, result.json, 'utf8');
    res.json({ ok: true, raw: result.json, entries: result.entries });
  });

  app.get('/api/voices/catalog', (_req, res) => {
    if (IS_PROD) {
      res.status(403).json({ error: 'Disponibile solo in anteprima.' });
      return;
    }
    try {
      const voiceSrc = fs.readFileSync(VOICE_MODULE_PATH, 'utf8');
      const cues = extractVoiceCueCatalog(voiceSrc);
      const allowedIds = extractValidCueIds(voiceSrc);
      const saved = fs.existsSync(VOICES_JSON_PATH)
        ? (JSON.parse(fs.readFileSync(VOICES_JSON_PATH, 'utf8')) as {
            clips?: Record<string, { data: string; dur: number; ts: number }>;
            texts?: Record<string, string>;
          })
        : { clips: {}, texts: {} };
      const clips = reconcileDiskVoiceClips(saved.clips || {}, allowedIds);
      res.json({
        configured: Boolean(getActiveApiKey()),
        canCommit: !IS_PROD,
        voices: ALLOWED_TTS_VOICES,
        cues,
        clips,
        texts: saved.texts || {},
      });
    } catch {
      res.status(500).json({ error: 'Impossibile caricare il catalogo frasi.' });
    }
  });

  app.post('/api/tts', express.json({ limit: '32kb' }), async (req, res) => {
    const apiKey = getActiveApiKey();
    if (!apiKey) {
      res.status(503).json({
        error: 'Chiave GEMINI_API_KEY non configurata. Impostala in Settings > Secrets di AI Studio.',
      });
      return;
    }
    const parsed = validateTtsInput(req.body);
    if (!parsed.ok) {
      res.status(400).json({ error: parsed.error });
      return;
    }
    const abortCtrl = new AbortController();
    const onClose = () => {
      if (!res.writableEnded) abortCtrl.abort();
    };
    res.on('close', onClose);
    try {
      const result = await synthesizeTtsWav({
        apiKey,
        text: parsed.text,
        voiceName: parsed.voiceName,
        style: parsed.style,
        externalSignal: abortCtrl.signal,
      });
      res.off('close', onClose);
      if (res.writableEnded) return;
      res.json({
        ok: true,
        data: `data:${result.mimeType};base64,${result.base64Audio}`,
        mimeType: result.mimeType,
        dur: result.dur,
      });
    } catch (err) {
      res.off('close', onClose);
      if (res.writableEnded) return;
      const e = err as { status?: unknown; retryAfter?: unknown; quotaKind?: unknown; message?: unknown };
      const status = typeof e?.status === 'number' ? e.status : 502;
      const retryAfter = typeof e?.retryAfter === 'number' && e.retryAfter > 0 ? e.retryAfter : 15;
      const quotaKind = typeof e?.quotaKind === 'string' ? e.quotaKind : 'rpm';
      const rawMsg = String(e?.message || 'Errore nella generazione vocale.');
      console.warn(`[TTS] status=${status} quota=${quotaKind} msg=${rawMsg.slice(0, 500)}`);
      const friendly =
        status === 403 || status === 400
          ? 'Chiave GEMINI_API_KEY non valida o priva di permessi. Verifica Settings > Secrets.'
          : status === 429
            ? quotaKind === 'daily'
              ? 'Quota giornaliera Gemini TTS esaurita per oggi: riprova domani oppure usa una chiave con fatturazione in Settings > Secrets.'
              : quotaKind === 'zero'
                ? 'Il servizio Gemini TTS richiede una chiave API con quota attiva in Settings > Secrets.'
                : `Limite richieste al minuto Gemini TTS raggiunto: attesa automatica di ${retryAfter}s…`
            : rawMsg;
      res.status(status).json({
        error: friendly,
        ...(status === 429 ? { retryAfter, quotaKind } : {}),
      });
    }
  });

  app.post('/api/voices/commit', express.json({ limit: '32mb' }), (req, res) => {
    if (IS_PROD) {
      res.status(403).json({ error: 'Salvataggio su disco disponibile solo in modalità anteprima/sviluppo.' });
      return;
    }
    const body = req.body as {
      clips?: Record<string, { data?: unknown; dur?: unknown; ts?: unknown }>;
      texts?: Record<string, unknown>;
    } | null;
    if (!body || typeof body !== 'object') {
      res.status(400).json({ error: 'Payload non valido.' });
      return;
    }

    const allowedIds = getAllowedCueIds();
    const existing = fs.existsSync(VOICES_JSON_PATH)
      ? (JSON.parse(fs.readFileSync(VOICES_JSON_PATH, 'utf8')) as {
          clips?: Record<string, { data: string; dur: number; ts: number }>;
          texts?: Record<string, string>;
        })
      : { clips: {}, texts: {} };

    const nextClips = reconcileDiskVoiceClips(existing.clips || {}, allowedIds);
    const nextTexts: Record<string, string> = { ...(existing.texts || {}) };

    fs.mkdirSync(VOICES_ASSET_DIR, { recursive: true });
    let savedCount = 0;
    const savedIds: string[] = [];
    const rejectedIds: string[] = [];
    const requestedClipKeys = body.clips && typeof body.clips === 'object' ? Object.keys(body.clips) : [];

    if (body.clips && typeof body.clips === 'object') {
      for (const [cueId, clip] of Object.entries(body.clips)) {
        if (!/^[a-z0-9_]{2,32}$/.test(cueId) || !allowedIds.has(cueId)) {
          rejectedIds.push(cueId);
          continue;
        }
        if (!clip || typeof clip.data !== 'string') {
          rejectedIds.push(cueId);
          continue;
        }
        const parsedAudio = parseAudioDataUrl(clip.data);
        if (!parsedAudio) {
          rejectedIds.push(cueId);
          continue;
        }
        for (const oldExt of ['wav', 'mp3', 'm4a', 'ogg', 'webm']) {
          if (oldExt !== parsedAudio.ext) {
            const oldPath = path.resolve(VOICES_ASSET_DIR, `${cueId}.${oldExt}`);
            if (oldPath.startsWith(VOICES_ASSET_DIR + path.sep) && fs.existsSync(oldPath)) {
              try {
                fs.unlinkSync(oldPath);
              } catch {}
            }
          }
        }
        const targetPath = path.resolve(VOICES_ASSET_DIR, `${cueId}.${parsedAudio.ext}`);
        if (!targetPath.startsWith(VOICES_ASSET_DIR + path.sep)) {
          rejectedIds.push(cueId);
          continue;
        }
        fs.writeFileSync(targetPath, parsedAudio.buf);
        nextClips[cueId] = {
          data: `/assets/aistudio/voices/${cueId}.${parsedAudio.ext}`,
          dur: Number(clip.dur) > 0 ? Number(Number(clip.dur).toFixed(1)) : 3.2,
          ts: Number(clip.ts) || Date.now(),
        };
        savedCount++;
        savedIds.push(cueId);
      }
    }

    if (requestedClipKeys.length > 0 && savedCount === 0) {
      res.status(400).json({
        ok: false,
        error: 'Nessun file audio valido da salvare (formati supportati: WAV, MP3, M4A, OGG, WEBM).',
        rejectedIds,
      });
      return;
    }

    if (body.texts && typeof body.texts === 'object') {
      for (const [cueId, txt] of Object.entries(body.texts)) {
        if (!allowedIds.has(cueId)) continue;
        if (typeof txt === 'string') {
          const clean = txt.replace(/\s+/g, ' ').trim().slice(0, 260);
          if (clean) nextTexts[cueId] = clean;
          else delete nextTexts[cueId];
        }
      }
    }

    fs.writeFileSync(
      VOICES_JSON_PATH,
      JSON.stringify({ clips: nextClips, texts: nextTexts }, null, 2) + '\n',
      'utf8',
    );
    const built = buildAllGameHtml({ writeFiles: true });
    const committedClips: Record<string, { data: string; dur: number; ts: number }> = {};
    for (const id of savedIds) {
      if (nextClips[id]) committedClips[id] = nextClips[id];
    }
    res.json({
      ok: true,
      savedCount,
      savedIds,
      rejectedIds,
      committedClips,
      totalClips: Object.keys(nextClips).length,
      builds: built.map(b => ({ name: b.filename, bytes: b.bytes })),
    });
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const hmrDisabled = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: { server: httpServer },
        hmr: !hmrDisabled,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(ROOT, 'dist');
    app.use(express.static(distDir, { dotfiles: 'allow' }));
    app.get('*', (req, res) => {
      if (req.path.startsWith('/api/') || req.path.startsWith('/assets/')) {
        res.status(404).end();
        return;
      }
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
