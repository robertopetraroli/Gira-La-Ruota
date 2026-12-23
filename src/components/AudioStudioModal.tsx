import { useEffect, useRef, useState } from 'react';
import { buildWavSlugName, generateCrowdWavDataUrl } from '../utils/crowdWav';
import {
  buildAudioBackupZip,
  matchCueIdFromFileName,
  parseAudioBackupZip,
} from '../utils/audioBackupZip';
import {
  mergeCatalogAndLocalClips,
  normalizeBrowserAudioDataUrl,
  readVoiceClipsFromIdb,
  readVoiceTextsFromStorage,
  removeVoiceClipsFromIdb,
  writeVoiceClipToIdb,
  writeVoiceTextToStorage,
} from '../utils/voiceDb';

export interface StudioCueItem {
  id: string;
  grp: 'host' | 'samira' | 'crowd';
  cat: string;
  lab: string;
  txt: string;
  note?: string;
}

export interface StudioClip {
  data: string;
  dur: number;
  ts: number;
}

interface AudioStudioModalProps {
  open: boolean;
  onClose: () => void;
  onCommitted: () => void;
}

const VOICES = ['Fenrir', 'Zephyr', 'Kore', 'Puck', 'Charon'] as const;

const TONE_PRESETS: Array<{ id: string; label: string; style: string }> = [
  { id: 'auto', label: 'Automatico (in base alla voce)', style: '' },
  {
    id: 'host',
    label: 'Conduttore TV brillante',
    style: 'Conduttore televisivo italiano brillante, caldo, chiaro ed espressivo, tono da game show serale.',
  },
  {
    id: 'samira',
    label: 'Samira calda e sorridente',
    style: 'Co-conduttrice televisiva italiana calda, sorridente, chiara ed espressiva, tono brillante da game show serale.',
  },
  {
    id: 'suspense',
    label: 'Suspense e attesa',
    style: 'Conduttore televisivo italiano con tono carico di suspense, ritmo teatrale e attesa.',
  },
  {
    id: 'joy',
    label: 'Gioia ed esultanza',
    style: 'Voce televisiva italiana entusiasta, gioiosa ed energica, come per una grande vittoria.',
  },
  {
    id: 'sad',
    label: 'Dispiacere / rammarico',
    style: 'Voce televisiva italiana dispiaciuta ed empatica, tono caldo ma comprensivo.',
  },
];

function styleForTone(toneId: string, voiceName: string): string {
  const found = TONE_PRESETS.find(t => t.id === toneId);
  if (found && found.style) return found.style;
  return voiceName === 'Zephyr' || voiceName === 'Kore'
    ? TONE_PRESETS[2].style
    : TONE_PRESETS[1].style;
}

function extFromClipSrc(src: string): string {
  const clean = src.split('?')[0].split('#')[0];
  if (clean.startsWith('data:audio/')) {
    const mime = clean.slice(5, clean.indexOf(';')).toLowerCase();
    if (mime === 'audio/mpeg' || mime === 'audio/mp3') return 'mp3';
    if (mime === 'audio/mp4' || mime === 'audio/m4a' || mime === 'audio/x-m4a' || mime === 'audio/aac') return 'm4a';
    if (mime === 'audio/ogg') return 'ogg';
    if (mime === 'audio/webm') return 'webm';
    return 'wav';
  }
  const ext = (clean.split('.').pop() || '').toLowerCase();
  return /^(wav|mp3|m4a|ogg|webm)$/.test(ext) ? ext : 'wav';
}

function triggerDownload(href: string, filename: string): void {
  const a = document.createElement('a');
  a.href = href;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

export function AudioStudioModal({ open, onClose, onCommitted }: AudioStudioModalProps) {
  const [loading, setLoading] = useState(false);
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [canCommit, setCanCommit] = useState(true);
  const [cues, setCues] = useState<StudioCueItem[]>([]);
  const [clips, setClips] = useState<Record<string, StudioClip>>({});
  const [texts, setTexts] = useState<Record<string, string>>({});

  const [tab, setTab] = useState<'all' | 'host' | 'samira' | 'crowd'>('all');
  const [onlyMissing, setOnlyMissing] = useState(false);
  const [voiceName, setVoiceName] = useState<string>('Fenrir');
  const [toneId, setToneId] = useState<string>('auto');

  const [freeText, setFreeText] = useState('Andiamo alla prossima frase!');
  const [freeVoice, setFreeVoice] = useState<string>('Zephyr');
  const [freeTone, setFreeTone] = useState<string>('auto');
  const [freeClip, setFreeClip] = useState<{ data: string; dur: number; name: string } | null>(null);
  const [freeBusy, setFreeBusy] = useState(false);

  const [busyId, setBusyId] = useState<string>('');
  const [batchBusy, setBatchBusy] = useState(false);
  const [batchProgress, setBatchProgress] = useState<{ cur: number; tot: number; label: string } | null>(null);
  const [commitBusy, setCommitBusy] = useState(false);
  const [backupBusy, setBackupBusy] = useState(false);
  const [playingId, setPlayingId] = useState<string>('');
  const [statusMsg, setStatusMsg] = useState<{ text: string; err?: boolean } | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const cancelBatchRef = useRef(false);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const bufferSrcRef = useRef<AudioBufferSourceNode | null>(null);

  const stopPreview = () => {
    if (bufferSrcRef.current) {
      try {
        bufferSrcRef.current.onended = null;
        bufferSrcRef.current.stop();
        bufferSrcRef.current.disconnect();
      } catch {}
      bufferSrcRef.current = null;
    }
    if (audioRef.current) {
      try {
        audioRef.current.pause();
        audioRef.current.currentTime = 0;
      } catch {}
      audioRef.current = null;
    }
    setPlayingId('');
  };

  const loadCatalog = async (overrideInMemory?: Record<string, StudioClip>) => {
    setLoading(true);
    try {
      const [res, idbClips] = await Promise.all([fetch('/api/voices/catalog'), readVoiceClipsFromIdb()]);
      if (!res.ok) throw new Error('Impossibile caricare il catalogo voci.');
      const data = (await res.json()) as {
        configured?: boolean;
        canCommit?: boolean;
        cues?: StudioCueItem[];
        clips?: Record<string, StudioClip>;
        texts?: Record<string, string>;
      };
      setConfigured(Boolean(data.configured));
      setCanCommit(data.canCommit !== false);
      setCues(Array.isArray(data.cues) ? data.cues : []);
      const baseMem = overrideInMemory ?? clips;
      const mergedClips = mergeCatalogAndLocalClips(data.clips || {}, idbClips, baseMem);
      setClips(mergedClips);
      const localStoredTexts = readVoiceTextsFromStorage();
      setTexts(prev => ({ ...(data.texts || {}), ...localStoredTexts, ...prev }));
      const recoveredPending = Object.values(idbClips).filter(v => v.data.startsWith('data:audio/')).length;
      if (recoveredPending > 0 && !overrideInMemory) {
        setStatusMsg({
          text: `Recuperati ${recoveredPending} audio salvati nel browser: premi «Salva nel gioco · per Publish» per fissarli nei file del gioco.`,
        });
      }
    } catch (e) {
      setStatusMsg({ text: (e as Error)?.message || 'Errore nel caricamento catalogo.', err: true });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!open) {
      stopPreview();
      return;
    }
    void loadCatalog();
    return () => {
      cancelBatchRef.current = true;
      abortRef.current?.abort();
      stopPreview();
    };
  }, [open]);

  if (!open) return null;

  const requestTtsWithRetry = async (text: string, vName: string, style: string): Promise<{ data: string; dur: number }> => {
    for (let cycle = 0; cycle <= 4; cycle++) {
      if (cancelBatchRef.current) throw new Error('Operazione annullata.');
      const ctrl = new AbortController();
      abortRef.current = ctrl;
      const tid = window.setTimeout(() => ctrl.abort(), 45_000);
      try {
        const res = await fetch('/api/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text, voiceName: vName, style }),
          signal: ctrl.signal,
        });
        window.clearTimeout(tid);
        const body = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          data?: string;
          dur?: number;
          error?: string;
          retryAfter?: number;
          quotaKind?: string;
        };
        if (res.ok && body.data?.startsWith('data:audio/')) {
          return { data: body.data, dur: Number(body.dur) || 2.5 };
        }
        if (res.status === 429 && body.quotaKind !== 'daily' && body.quotaKind !== 'zero' && cycle < 4) {
          const waitSec = Math.min(75, Math.max(5, Math.ceil(Number(body.retryAfter) || 15)));
          for (let rem = waitSec; rem > 0; rem--) {
            if (cancelBatchRef.current) throw new Error('Operazione annullata.');
            setStatusMsg({ text: `Limite richieste al minuto Gemini: attesa automatica ${rem}s…` });
            await new Promise(r => setTimeout(r, 1000));
          }
          continue;
        }
        throw new Error(body.error || `Errore generazione AI (${res.status}).`);
      } catch (err) {
        window.clearTimeout(tid);
        if ((err as Error)?.name === 'AbortError') {
          throw new Error(cancelBatchRef.current ? 'Operazione annullata.' : 'Timeout richiesta AI (45s).');
        }
        throw err;
      } finally {
        if (abortRef.current === ctrl) abortRef.current = null;
      }
    }
    throw new Error('Limite richieste Gemini raggiunto.');
  };

  const handleGenerateFree = async () => {
    const clean = freeText.replace(/\s+/g, ' ').trim();
    if (!clean) {
      setStatusMsg({ text: 'Scrivi prima una frase nel generatore rapido.', err: true });
      return;
    }
    cancelBatchRef.current = false;
    setFreeBusy(true);
    setStatusMsg({ text: `Generazione audio WAV (${freeVoice}) in corso…` });
    try {
      const out = await requestTtsWithRetry(clean, freeVoice, styleForTone(freeTone, freeVoice));
      setFreeClip({ data: out.data, dur: out.dur, name: buildWavSlugName(clean, freeVoice) });
      setStatusMsg({ text: `Audio WAV pronto (${out.dur}s)! Puoi ascoltarlo o scaricarlo.` });
    } catch (e) {
      setStatusMsg({ text: (e as Error).message, err: true });
    } finally {
      setFreeBusy(false);
    }
  };

  const saveClipLocally = (cueId: string, clip: StudioClip) => {
    setClips(prev => ({ ...prev, [cueId]: clip }));
    void writeVoiceClipToIdb(cueId, clip);
  };

  const handleGenerateCue = async (cue: StudioCueItem) => {
    if (cue.grp === 'crowd') {
      const out = generateCrowdWavDataUrl(cue.id);
      saveClipLocally(cue.id, { data: out.data, dur: out.dur, ts: Date.now() });
      setStatusMsg({ text: `WAV pubblico creato per «${cue.lab}» (${out.dur}s). Premi Salva nel gioco per Publish.` });
      return;
    }
    const phrase = (texts[cue.id] ?? cue.txt).replace(/\s+/g, ' ').trim();
    if (!phrase) {
      setStatusMsg({ text: 'Inserisci il testo della frase prima di generare.', err: true });
      return;
    }
    const targetVoice = cue.grp === 'samira' && voiceName === 'Fenrir' ? 'Zephyr' : voiceName;
    cancelBatchRef.current = false;
    setBusyId(cue.id);
    setStatusMsg({ text: `Generazione AI (${targetVoice}) per «${cue.lab}»…` });
    try {
      const out = await requestTtsWithRetry(phrase, targetVoice, styleForTone(toneId, targetVoice));
      saveClipLocally(cue.id, { data: out.data, dur: out.dur, ts: Date.now() });
      setStatusMsg({ text: `Audio generato per «${cue.lab}» (${out.dur}s)! Premi «Salva nel gioco» per applicarlo.` });
    } catch (e) {
      setStatusMsg({ text: (e as Error).message, err: true });
    } finally {
      setBusyId('');
    }
  };

  const handleGenerateCrowdAll = () => {
    const crowdCues = cues.filter(c => c.grp === 'crowd');
    for (const c of crowdCues) {
      const out = generateCrowdWavDataUrl(c.id);
      saveClipLocally(c.id, { data: out.data, dur: out.dur, ts: Date.now() });
    }
    setStatusMsg({ text: `Creati ${crowdCues.length} WAV del pubblico! Premi «Salva nel gioco» per includerli in Publish.` });
  };

  const filteredCues = cues.filter(c => {
    if (tab !== 'all' && c.grp !== tab) return false;
    if (onlyMissing && clips[c.id]) return false;
    return true;
  });

  const missingInScope = filteredCues.filter(c => !clips[c.id]);

  const handleBatchMissing = async () => {
    if (!missingInScope.length || batchBusy) return;
    cancelBatchRef.current = false;
    setBatchBusy(true);
    let done = 0;
    try {
      for (let i = 0; i < missingInScope.length; i++) {
        if (cancelBatchRef.current) break;
        const cue = missingInScope[i];
        setBatchProgress({ cur: i + 1, tot: missingInScope.length, label: cue.lab });
        if (cue.grp === 'crowd') {
          const out = generateCrowdWavDataUrl(cue.id);
          saveClipLocally(cue.id, { data: out.data, dur: out.dur, ts: Date.now() });
          done++;
          continue;
        }
        const phrase = (texts[cue.id] ?? cue.txt).replace(/\s+/g, ' ').trim();
        if (!phrase) continue;
        const targetVoice = cue.grp === 'samira' && voiceName === 'Fenrir' ? 'Zephyr' : voiceName;
        const out = await requestTtsWithRetry(phrase, targetVoice, styleForTone(toneId, targetVoice));
        saveClipLocally(cue.id, { data: out.data, dur: out.dur, ts: Date.now() });
        done++;
        if (i + 1 < missingInScope.length && !cancelBatchRef.current) {
          await new Promise(r => setTimeout(r, 2200));
        }
      }
      setStatusMsg({
        text: cancelBatchRef.current
          ? `Generazione interrotta (${done}/${missingInScope.length} salvati in memoria).`
          : `Generati ${done} audio! Premi «Salva nel gioco» per salvarli su disco e Publish.`,
      });
    } catch (e) {
      setStatusMsg({ text: `Fermato (${done} generati): ${(e as Error).message}`, err: true });
    } finally {
      setBatchBusy(false);
      setBatchProgress(null);
    }
  };

  const playViaWebAudio = async (id: string, src: string) => {
    try {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) throw new Error('no AC');
      if (!audioCtxRef.current) audioCtxRef.current = new Ctx();
      const ac = audioCtxRef.current;
      if (ac.state !== 'running') await ac.resume();
      const resp = await fetch(src);
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const buf = await ac.decodeAudioData(await resp.arrayBuffer());
      const node = ac.createBufferSource();
      node.buffer = buf;
      node.connect(ac.destination);
      node.onended = () => {
        if (bufferSrcRef.current === node) {
          bufferSrcRef.current = null;
          setPlayingId('');
        }
      };
      bufferSrcRef.current = node;
      node.start(0);
    } catch {
      setPlayingId('');
      setStatusMsg({ text: 'Impossibile riprodurre questo audio nel browser.', err: true });
    }
  };

  const handlePlay = (id: string, src: string) => {
    if (playingId === id) {
      stopPreview();
      return;
    }
    stopPreview();
    let switchedFallback = false;
    const fallback = () => {
      if (switchedFallback) return;
      switchedFallback = true;
      void playViaWebAudio(id, src);
    };
    const a = new Audio(src);
    a.setAttribute('playsinline', '');
    a.preload = 'auto';
    a.volume = 1;
    a.muted = false;
    a.onended = () => {
      if (audioRef.current === a) setPlayingId('');
    };
    a.onerror = () => {
      if (audioRef.current === a) fallback();
    };
    audioRef.current = a;
    setPlayingId(id);
    void a.play().catch(() => {
      if (audioRef.current === a) fallback();
    });
  };

  const commitEntriesToDisk = async (
    entries: Array<[string, StudioClip]>,
    textsPayload: Record<string, string>,
    currentMap: Record<string, StudioClip>,
  ) => {
    setCommitBusy(true);
    const BATCH_SIZE = 4;
    const allCommittedIds: string[] = [];
    const allRejectedIds: string[] = [];
    let totalSaved = 0;
    let latestTotalClips = 0;

    try {
      const chunks: Array<Array<[string, StudioClip]>> = [];
      for (let i = 0; i < entries.length; i += BATCH_SIZE) {
        chunks.push(entries.slice(i, i + BATCH_SIZE));
      }
      if (!chunks.length) chunks.push([]);

      for (let idx = 0; idx < chunks.length; idx++) {
        const chunkEntries = chunks[idx];
        const isLast = idx === chunks.length - 1;
        setStatusMsg({
          text:
            chunks.length > 1
              ? `Salvataggio dei file audio nel gioco (${Math.min((idx + 1) * BATCH_SIZE, entries.length)}/${entries.length})…`
              : 'Salvataggio dei file audio nel gioco e aggiornamento HTML in corso…',
        });
        const res = await fetch('/api/voices/commit', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            clips: Object.fromEntries(chunkEntries),
            texts: isLast ? textsPayload : {},
          }),
        });
        const body = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          savedCount?: number;
          savedIds?: string[];
          rejectedIds?: string[];
          totalClips?: number;
          error?: string;
        };
        if (!res.ok || !body.ok) {
          throw new Error(body.error || `Impossibile salvare nel gioco (HTTP ${res.status}).`);
        }
        const batchSavedIds = Array.isArray(body.savedIds) ? body.savedIds : chunkEntries.map(([k]) => k);
        if (batchSavedIds.length) {
          await removeVoiceClipsFromIdb(batchSavedIds);
          allCommittedIds.push(...batchSavedIds);
        }
        if (Array.isArray(body.rejectedIds)) {
          allRejectedIds.push(...body.rejectedIds);
        }
        totalSaved += body.savedCount || 0;
        if (typeof body.totalClips === 'number') latestTotalClips = body.totalClips;
      }

      const remainingLocal: Record<string, StudioClip> = {};
      for (const [k, v] of Object.entries(currentMap)) {
        if (!allCommittedIds.includes(k) && v?.data?.startsWith('data:audio/')) {
          remainingLocal[k] = v;
        }
      }
      await loadCatalog(remainingLocal);
      onCommitted();
      const rejMsg = allRejectedIds.length ? ` (${allRejectedIds.length} non validi ignorati)` : '';
      setStatusMsg({
        text: `Salvate ${totalSaved} voci nel gioco (totale ${latestTotalClips} attive in Preview e Publish)${rejMsg}!`,
      });
    } catch (e) {
      if (allCommittedIds.length) {
        const remainingLocal: Record<string, StudioClip> = {};
        for (const [k, v] of Object.entries(currentMap)) {
          if (!allCommittedIds.includes(k) && v?.data?.startsWith('data:audio/')) {
            remainingLocal[k] = v;
          }
        }
        await loadCatalog(remainingLocal);
        onCommitted();
      }
      throw e;
    } finally {
      setCommitBusy(false);
    }
  };

  const handleUploadFile = async (cueId: string, file: File) => {
    if (file.size > 5_000_000) {
      setStatusMsg({ text: 'File troppo grande (massimo 5 MB).', err: true });
      return;
    }
    const rawDataUrl = await new Promise<string>((resolve, reject) => {
      const fr = new FileReader();
      fr.onload = () => resolve(String(fr.result || ''));
      fr.onerror = () => reject(new Error('Errore lettura file.'));
      fr.readAsDataURL(file);
    });
    const dataUrl = normalizeBrowserAudioDataUrl(rawDataUrl, file.name);
    if (!dataUrl.startsWith('data:audio/')) {
      setStatusMsg({ text: 'Seleziona un file audio valido (WAV, MP3, M4A, OGG, WEBM).', err: true });
      return;
    }
    const dur = await new Promise<number>(resolve => {
      const a = new Audio(dataUrl);
      const t = window.setTimeout(() => resolve(3.0), 1500);
      a.onloadedmetadata = () => {
        window.clearTimeout(t);
        resolve(Number.isFinite(a.duration) && a.duration > 0 ? Number(a.duration.toFixed(1)) : 3.0);
      };
      a.onerror = () => {
        window.clearTimeout(t);
        resolve(3.0);
      };
    });
    const uploadedClip: StudioClip = { data: dataUrl, dur, ts: Date.now() };
    const nextMap = { ...clips, [cueId]: uploadedClip };
    saveClipLocally(cueId, uploadedClip);
    if (canCommit && !batchBusy && !commitBusy) {
      try {
        await commitEntriesToDisk([[cueId, uploadedClip]], texts, nextMap);
        return;
      } catch (err) {
        setStatusMsg({
          text: `File «${file.name}» salvato solo nel browser (${(err as Error).message}). Premi «Salva nel gioco» per riprovare.`,
          err: true,
        });
        return;
      }
    }
    setStatusMsg({ text: `File «${file.name}» caricato (${dur}s)! Premi «Salva nel gioco» per applicarlo.` });
  };

  const pendingLocalClips = Object.fromEntries(
    Object.entries(clips).filter(([, c]) => c && typeof c.data === 'string' && c.data.startsWith('data:audio/')),
  );
  const pendingCount = Object.keys(pendingLocalClips).length;

  const handleCommitToGame = async () => {
    const entries = Object.entries(pendingLocalClips);
    if (!entries.length && !Object.keys(texts).length) {
      setStatusMsg({ text: 'Genera o carica almeno un nuovo audio prima di salvare.', err: true });
      return;
    }
    try {
      await commitEntriesToDisk(entries, texts, clips);
    } catch (e) {
      setStatusMsg({ text: (e as Error).message, err: true });
    }
  };

  const readyCount = cues.filter(c => Boolean(clips[c.id])).length;

  const handleExportBackupZip = async () => {
    if (!readyCount || backupBusy) {
      if (!readyCount) setStatusMsg({ text: 'Nessun audio pronto da esportare.', err: true });
      return;
    }
    setBackupBusy(true);
    setStatusMsg({ text: `Preparazione archivio ZIP con ${readyCount} file audio…` });
    try {
      const allowedCueIds = new Set(cues.map(c => c.id));
      const { zipBytes, fileCount } = await buildAudioBackupZip({
        clips,
        texts,
        allowedCueIds,
        fetchAssetBytes: async assetUrl => {
          const res = await fetch(assetUrl);
          if (!res.ok) return null;
          return new Uint8Array(await res.arrayBuffer());
        },
      });
      if (!fileCount) {
        setStatusMsg({ text: 'Impossibile leggere i file audio da esportare.', err: true });
        return;
      }
      const dateStr = new Date().toISOString().slice(0, 10);
      const blob = new Blob([zipBytes.slice().buffer], { type: 'application/zip' });
      const blobUrl = URL.createObjectURL(blob);
      triggerDownload(blobUrl, `gira-la-ruota-audio-backup-${dateStr}.zip`);
      window.setTimeout(() => URL.revokeObjectURL(blobUrl), 10_000);
      setStatusMsg({
        text: `Backup scaricato: ${fileCount} file audio + manifest.json salvati nel file ZIP sul tuo dispositivo!`,
      });
    } catch (e) {
      setStatusMsg({ text: (e as Error)?.message || 'Errore nella creazione dello ZIP di backup.', err: true });
    } finally {
      setBackupBusy(false);
    }
  };

  const handleRestoreBackupFiles = async (fileList: FileList | null) => {
    if (!fileList || !fileList.length || backupBusy) return;
    setBackupBusy(true);
    setStatusMsg({ text: 'Lettura del backup in corso…' });
    try {
      const allowedCueIds = new Set(cues.map(c => c.id));
      const restoredClips: Record<string, StudioClip> = {};
      const restoredTexts: Record<string, string> = {};
      let skippedCount = 0;

      for (const file of Array.from(fileList)) {
        const lower = file.name.toLowerCase();
        if (lower.endsWith('.zip') || file.type === 'application/zip' || file.type === 'application/x-zip-compressed') {
          const buf = new Uint8Array(await file.arrayBuffer());
          const parsed = parseAudioBackupZip(buf, allowedCueIds);
          Object.assign(restoredClips, parsed.clips);
          Object.assign(restoredTexts, parsed.texts);
          skippedCount += parsed.skipped.length;
        } else {
          const cueId = matchCueIdFromFileName(file.name, allowedCueIds);
          if (!cueId || file.size > 5_000_000) {
            skippedCount++;
            continue;
          }
          const rawDataUrl = await new Promise<string>((resolve, reject) => {
            const fr = new FileReader();
            fr.onload = () => resolve(String(fr.result || ''));
            fr.onerror = () => reject(new Error('Errore lettura file audio.'));
            fr.readAsDataURL(file);
          });
          const dataUrl = normalizeBrowserAudioDataUrl(rawDataUrl, file.name);
          if (!dataUrl.startsWith('data:audio/')) {
            skippedCount++;
            continue;
          }
          restoredClips[cueId] = { data: dataUrl, dur: 2.5, ts: Date.now() };
        }
      }

      const restoredIds = Object.keys(restoredClips);
      if (!restoredIds.length) {
        setStatusMsg({
          text: 'Nessun audio riconosciuto: carica il file .zip di backup oppure file audio chiamati come l’ID (es. intro_welcome.wav).',
          err: true,
        });
        return;
      }

      for (const [id, clip] of Object.entries(restoredClips)) {
        saveClipLocally(id, clip);
      }
      if (Object.keys(restoredTexts).length) {
        setTexts(prev => ({ ...prev, ...restoredTexts }));
        for (const [id, txt] of Object.entries(restoredTexts)) {
          writeVoiceTextToStorage(id, txt);
        }
      }
      const skipNote = skippedCount ? ` (${skippedCount} file ignorati)` : '';
      setStatusMsg({
        text: `Ripristinati ${restoredIds.length} audio dal backup${skipNote}! Premi «Salva nel gioco · per Publish» per fissarli nei file del gioco.`,
      });
    } catch (e) {
      setStatusMsg({ text: (e as Error)?.message || 'Errore durante il ripristino del backup.', err: true });
    } finally {
      setBackupBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-2 backdrop-blur-sm sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Studio Audio AI"
    >
      <div className="flex max-h-[94dvh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-amber-400/35 bg-[#110c2b] text-slate-100 shadow-2xl">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#18113d] px-4 py-3">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-bold text-[#ffd400] sm:text-lg">🎙️ Studio Audio AI (WAV)</h2>
            <span className="rounded-md bg-white/10 px-2 py-0.5 text-xs font-semibold text-amber-200">
              {readyCount} / {cues.length} pronte
            </span>
            {configured !== null && (
              <span
                className={`rounded-md px-2 py-0.5 text-xs font-semibold ${
                  configured ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-300'
                }`}
              >
                {configured ? 'Gemini AI pronto' : 'API Key mancante in Settings > Secrets'}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Chiudi Studio Audio AI"
            className="cursor-pointer rounded-lg border border-white/20 bg-white/10 px-3 py-1 text-xs font-bold text-white hover:bg-white/20"
          >
            ✕ Chiudi
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-3 sm:p-4">
          {statusMsg && (
            <div
              role="status"
              className={`rounded-xl border px-3 py-2 text-xs font-medium sm:text-sm ${
                statusMsg.err
                  ? 'border-rose-400/40 bg-rose-950/60 text-rose-200'
                  : 'border-emerald-400/40 bg-emerald-950/60 text-emerald-200'
              }`}
            >
              {statusMsg.text}
            </div>
          )}

          <section className="rounded-xl border border-amber-400/25 bg-[#191240] p-3">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-amber-300">✨ Generatore Rapido (qualsiasi frase / future modifiche)</h3>
              <span className="text-[11px] text-slate-300">Crea e scarica subito un file .wav pronto all’uso</span>
            </div>
            <div className="grid gap-2 sm:grid-cols-[1fr_auto_auto]">
              <textarea
                aria-label="Frase personalizzata da trasformare in audio"
                rows={2}
                maxLength={350}
                value={freeText}
                onChange={e => setFreeText(e.target.value)}
                placeholder="Scrivi qui qualsiasi frase da generare in WAV..."
                className="w-full rounded-lg border border-white/20 bg-[#0b0720] px-3 py-2 text-sm text-white outline-none focus:border-amber-400"
              />
              <div className="flex flex-col gap-1.5">
                <select
                  aria-label="Voce generatore rapido"
                  value={freeVoice}
                  onChange={e => setFreeVoice(e.target.value)}
                  className="rounded-lg border border-white/20 bg-[#0b0720] px-2.5 py-1.5 text-xs font-semibold text-white"
                >
                  {VOICES.map(v => (
                    <option key={v} value={v}>
                      {v === 'Fenrir' ? 'Fenrir (Conduttore)' : v === 'Zephyr' ? 'Zephyr (Samira)' : v}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Tono generatore rapido"
                  value={freeTone}
                  onChange={e => setFreeTone(e.target.value)}
                  className="rounded-lg border border-white/20 bg-[#0b0720] px-2.5 py-1.5 text-xs text-slate-200"
                >
                  {TONE_PRESETS.map(t => (
                    <option key={t.id} value={t.id}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="button"
                disabled={freeBusy || batchBusy}
                onClick={handleGenerateFree}
                className="cursor-pointer rounded-lg bg-gradient-to-b from-amber-400 to-amber-500 px-4 py-2 text-xs font-extrabold text-[#120d2e] shadow hover:from-amber-300 hover:to-amber-400 disabled:opacity-50"
              >
                {freeBusy ? '⏳ Generazione…' : '✨ Genera WAV'}
              </button>
            </div>
            {freeClip && (
              <div className="mt-2.5 flex flex-wrap items-center gap-2 rounded-lg border border-white/15 bg-[#0e0926] p-2">
                <audio controls src={freeClip.data} className="h-8 max-w-full flex-1" />
                <button
                  type="button"
                  onClick={() => triggerDownload(freeClip.data, freeClip.name)}
                  className="cursor-pointer rounded-md border border-amber-400/50 bg-[#1e4ed8] px-3 py-1.5 text-xs font-bold text-[#ffd400] hover:bg-[#255ef0]"
                >
                  ⬇ Scarica .wav ({freeClip.dur}s)
                </button>
              </div>
            )}
          </section>

          <section className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-sky-400/25 bg-[#12193d] px-3 py-2.5">
            <div className="space-y-0.5">
              <div className="text-xs font-bold text-sky-200">💾 Backup separato su disco / PC</div>
              <div className="text-[11px] text-slate-300">
                Scarica tutti gli audio in un unico archivio <code className="text-sky-300">.zip</code> o ricaricali in un clic in caso di necessità.
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={!readyCount || backupBusy || batchBusy}
                onClick={handleExportBackupZip}
                className="cursor-pointer rounded-lg border border-sky-400/45 bg-sky-600/80 px-3 py-1.5 text-xs font-bold text-white shadow hover:bg-sky-500 disabled:opacity-45"
              >
                {backupBusy ? '⏳ Preparazione…' : `📦 Scarica tutti (${readyCount}) .zip`}
              </button>
              <label className="cursor-pointer rounded-lg border border-white/25 bg-white/10 px-3 py-1.5 text-xs font-bold text-slate-100 hover:bg-white/20">
                📂 Ripristina (.zip / .wav)
                <input
                  type="file"
                  multiple
                  accept=".zip,application/zip,audio/*,.wav,.mp3,.m4a,.ogg,.webm"
                  className="hidden"
                  onChange={e => {
                    const files = e.target.files;
                    void handleRestoreBackupFiles(files).finally(() => {
                      e.target.value = '';
                    });
                  }}
                />
              </label>
            </div>
          </section>

          <section className="space-y-3 rounded-xl border border-white/15 bg-[#150f36] p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    ['all', 'Tutte'],
                    ['host', 'Conduttore'],
                    ['samira', 'Samira'],
                    ['crowd', 'Pubblico & Applausi'],
                  ] as const
                ).map(([k, lbl]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => {
                      setTab(k);
                      if (k === 'samira') setVoiceName('Zephyr');
                      else if (k === 'host') setVoiceName('Fenrir');
                    }}
                    className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                      tab === k
                        ? 'bg-[#ffd400] text-[#110c2b]'
                        : 'border border-white/20 bg-white/5 text-slate-200 hover:bg-white/10'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
              <label className="flex cursor-pointer items-center gap-1.5 text-xs text-slate-300">
                <input
                  type="checkbox"
                  checked={onlyMissing}
                  onChange={e => setOnlyMissing(e.target.checked)}
                  className="accent-amber-400"
                />
                Solo mancanti ({cues.filter(c => !clips[c.id]).length})
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-2 rounded-lg border border-white/10 bg-[#0d0824] p-2.5">
              <label className="text-xs font-semibold text-slate-300" htmlFor="studioVoiceSel">
                Voce AI:
              </label>
              <select
                id="studioVoiceSel"
                value={voiceName}
                onChange={e => setVoiceName(e.target.value)}
                disabled={batchBusy}
                className="rounded-md border border-white/20 bg-[#16103b] px-2 py-1 text-xs font-semibold text-white"
              >
                {VOICES.map(v => (
                  <option key={v} value={v}>
                    {v === 'Fenrir' ? 'Fenrir (Conduttore)' : v === 'Zephyr' ? 'Zephyr (Samira)' : v}
                  </option>
                ))}
              </select>
              <select
                aria-label="Stile voce frasi del gioco"
                value={toneId}
                onChange={e => setToneId(e.target.value)}
                disabled={batchBusy}
                className="rounded-md border border-white/20 bg-[#16103b] px-2 py-1 text-xs text-slate-200"
              >
                {TONE_PRESETS.map(t => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>

              {batchBusy ? (
                <button
                  type="button"
                  onClick={() => {
                    cancelBatchRef.current = true;
                    abortRef.current?.abort();
                  }}
                  className="cursor-pointer rounded-md bg-rose-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-rose-500"
                >
                  ⏹ Ferma ({batchProgress ? `${batchProgress.cur}/${batchProgress.tot}` : '…'})
                </button>
              ) : (
                <button
                  type="button"
                  disabled={!missingInScope.length || Boolean(busyId)}
                  onClick={handleBatchMissing}
                  className="cursor-pointer rounded-md bg-gradient-to-b from-amber-400 to-amber-500 px-3 py-1.5 text-xs font-extrabold text-[#120d2e] disabled:opacity-45"
                >
                  ✨ Genera mancanti ({missingInScope.length})
                </button>
              )}

              <button
                type="button"
                disabled={batchBusy || Boolean(busyId)}
                onClick={handleGenerateCrowdAll}
                className="cursor-pointer rounded-md border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-bold text-slate-100 hover:bg-white/20 disabled:opacity-45"
              >
                👏 Crea WAV Pubblico
              </button>

              {canCommit && (
                <button
                  type="button"
                  disabled={commitBusy || batchBusy}
                  onClick={handleCommitToGame}
                  className="ml-auto cursor-pointer rounded-md bg-emerald-500 px-3.5 py-1.5 text-xs font-extrabold text-slate-950 shadow hover:bg-emerald-400 disabled:opacity-50"
                >
                  {commitBusy
                    ? '⏳ Salvataggio…'
                    : `💾 Salva nel gioco${pendingCount ? ` (${pendingCount})` : ''} · per Publish`}
                </button>
              )}
            </div>

            {batchBusy && batchProgress && (
              <div className="rounded-lg border border-amber-400/30 bg-[#1c144a] p-2.5 text-xs">
                <div className="mb-1 flex justify-between font-bold text-amber-200">
                  <span>
                    Generazione {batchProgress.cur}/{batchProgress.tot}: {batchProgress.label}
                  </span>
                  <span>{Math.round((batchProgress.cur / batchProgress.tot) * 100)}%</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-black/40">
                  <div
                    className="h-full bg-amber-400 transition-all"
                    style={{ width: `${Math.max(4, Math.round((batchProgress.cur / batchProgress.tot) * 100))}%` }}
                  />
                </div>
              </div>
            )}

            {loading ? (
              <p className="py-6 text-center text-xs text-slate-300">Caricamento frasi…</p>
            ) : (
              <div className="grid gap-2.5 sm:grid-cols-2">
                {filteredCues.map(cue => {
                  const clip = clips[cue.id];
                  const isWorking = busyId === cue.id;
                  const isCrowd = cue.grp === 'crowd';
                  const currentTxt = texts[cue.id] ?? cue.txt;
                  return (
                    <div
                      key={cue.id}
                      className={`flex flex-col gap-2 rounded-xl border p-2.5 ${
                        clip ? 'border-emerald-400/35 bg-[#122035]/60' : 'border-white/15 bg-[#0e0a26]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-xs font-bold text-white">{cue.lab}</div>
                          <div className="text-[11px] text-slate-400">{cue.cat}</div>
                        </div>
                        <span
                          className={`shrink-0 rounded px-1.5 py-0.5 text-[11px] font-bold ${
                            clip ? 'bg-emerald-500/20 text-emerald-300' : 'bg-white/10 text-slate-300'
                          }`}
                        >
                          {clip ? `✅ ${clip.dur ? `${clip.dur}s` : 'Pronta'}` : 'Mancante'}
                        </span>
                      </div>

                      {isCrowd ? (
                        <p className="text-[11px] text-slate-300">{cue.txt}</p>
                      ) : (
                        <textarea
                          aria-label={`Testo per ${cue.lab}`}
                          rows={2}
                          maxLength={260}
                          value={currentTxt}
                          onChange={e => {
                            const nextVal = e.target.value;
                            setTexts(prev => ({ ...prev, [cue.id]: nextVal }));
                            writeVoiceTextToStorage(cue.id, nextVal);
                          }}
                          className="w-full rounded-lg border border-white/15 bg-[#09061a] px-2.5 py-1.5 text-xs text-slate-100 outline-none focus:border-amber-400"
                        />
                      )}

                      {cue.note && <div className="text-[10px] text-slate-400">{cue.note}</div>}

                      <div className="mt-auto flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          disabled={isWorking || batchBusy}
                          onClick={() => handleGenerateCue(cue)}
                          className="cursor-pointer rounded-md bg-amber-400 px-2.5 py-1 text-[11px] font-extrabold text-[#120d2e] hover:bg-amber-300 disabled:opacity-50"
                        >
                          {isWorking ? '⏳…' : isCrowd ? '✨ Crea WAV' : '✨ Genera AI'}
                        </button>

                        <label className="cursor-pointer rounded-md border border-white/20 bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-slate-100 hover:bg-white/20">
                          📁 Carica
                          <input
                            type="file"
                            accept="audio/*"
                            className="hidden"
                            onChange={e => {
                              const fl = e.target.files?.[0];
                              e.target.value = '';
                              if (fl) void handleUploadFile(cue.id, fl);
                            }}
                          />
                        </label>

                        {clip && (
                          <>
                            <button
                              type="button"
                              onClick={() => handlePlay(cue.id, clip.data)}
                              className="cursor-pointer rounded-md bg-blue-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-blue-500"
                            >
                              {playingId === cue.id ? '⏹ Ferma' : '▶ Ascolta'}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const ext = extFromClipSrc(clip.data);
                                triggerDownload(clip.data, `${cue.id}.${ext}`);
                              }}
                              className="cursor-pointer rounded-md border border-white/20 bg-white/10 px-2 py-1 text-[11px] font-semibold text-slate-200 hover:bg-white/20"
                              title={`Scarica file .${extFromClipSrc(clip.data)}`}
                            >
                              {`⬇ .${extFromClipSrc(clip.data)}`}
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
