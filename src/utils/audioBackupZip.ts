import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import { normalizeBrowserAudioDataUrl, type LocalVoiceClip } from './voiceDb';

export interface BackupManifest {
  version: 1;
  exportedAt: string;
  clips: Record<string, { file: string; dur: number; ts: number }>;
  texts: Record<string, string>;
}

const EXT_TO_MIME: Record<string, string> = {
  wav: 'audio/wav',
  wave: 'audio/wav',
  mp3: 'audio/mpeg',
  m4a: 'audio/mp4',
  mp4: 'audio/mp4',
  aac: 'audio/aac',
  ogg: 'audio/ogg',
  oga: 'audio/ogg',
  opus: 'audio/ogg',
  webm: 'audio/webm',
  flac: 'audio/flac',
};

const MIME_TO_EXT: Record<string, string> = {
  'audio/wav': 'wav',
  'audio/wave': 'wav',
  'audio/x-wav': 'wav',
  'audio/vnd.wave': 'wav',
  'audio/mpeg': 'mp3',
  'audio/mp3': 'mp3',
  'audio/mp4': 'm4a',
  'audio/x-m4a': 'm4a',
  'audio/m4a': 'm4a',
  'audio/aac': 'aac',
  'audio/ogg': 'ogg',
  'audio/webm': 'webm',
  'audio/flac': 'flac',
};

export function uint8ToBase64(bytes: Uint8Array): string {
  const CHUNK = 0x8000;
  const parts: string[] = [];
  for (let i = 0; i < bytes.length; i += CHUNK) {
    const slice = bytes.subarray(i, Math.min(i + CHUNK, bytes.length));
    parts.push(String.fromCharCode(...slice));
  }
  return btoa(parts.join(''));
}

export function base64ToUint8(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}

export function bytesToAudioDataUrl(bytes: Uint8Array, ext = 'wav'): string {
  const mime = EXT_TO_MIME[ext.toLowerCase()] || 'audio/wav';
  return `data:${mime};base64,${uint8ToBase64(bytes)}`;
}

export function parseDataUrlBytes(dataUrl: string): { bytes: Uint8Array; ext: string } | null {
  const normalized = normalizeBrowserAudioDataUrl(dataUrl);
  const m = normalized.match(/^data:(audio\/[a-z0-9.+-]+)(?:;[^,]*)?;base64,([\s\S]+)$/i);
  if (!m) return null;
  const ext = MIME_TO_EXT[m[1].toLowerCase()] || 'wav';
  try {
    const bytes = base64ToUint8(m[2].replace(/\s+/g, ''));
    return bytes.length ? { bytes, ext } : null;
  } catch {
    return null;
  }
}

export function extFromAudioUrl(url: string): string {
  const clean = url.split('?')[0].split('#')[0];
  const ext = (clean.split('.').pop() || '').toLowerCase();
  return EXT_TO_MIME[ext] ? ext : 'wav';
}

export function matchCueIdFromFileName(fileName: string, allowedCueIds: Set<string>): string | null {
  const base = fileName.replace(/\\/g, '/').split('/').pop() || '';
  if (!base || base.startsWith('._')) return null;
  const stem = base.replace(/\.[a-z0-9]+$/i, '').trim().toLowerCase();
  if (allowedCueIds.has(stem)) return stem;
  return null;
}

export async function buildAudioBackupZip(opts: {
  clips: Record<string, LocalVoiceClip>;
  texts: Record<string, string>;
  allowedCueIds?: Set<string>;
  fetchAssetBytes: (assetUrl: string) => Promise<Uint8Array | null>;
}): Promise<{ zipBytes: Uint8Array; fileCount: number }> {
  const files: Record<string, Uint8Array> = {};
  const manifestClips: BackupManifest['clips'] = {};
  let fileCount = 0;

  for (const [cueId, clip] of Object.entries(opts.clips)) {
    if (!clip || typeof clip.data !== 'string') continue;
    if (opts.allowedCueIds && !opts.allowedCueIds.has(cueId)) continue;

    let entry: { bytes: Uint8Array; ext: string } | null = null;
    if (clip.data.startsWith('data:')) {
      entry = parseDataUrlBytes(clip.data);
    } else if (clip.data.startsWith('/assets/') || clip.data.startsWith('http')) {
      const fetched = await opts.fetchAssetBytes(clip.data);
      if (fetched && fetched.length > 0) {
        entry = { bytes: fetched, ext: extFromAudioUrl(clip.data) };
      }
    }
    if (!entry || !entry.bytes.length) continue;

    const filename = `${cueId}.${entry.ext}`;
    files[filename] = entry.bytes;
    manifestClips[cueId] = {
      file: filename,
      dur: Number(clip.dur) || 0,
      ts: Number(clip.ts) || Date.now(),
    };
    fileCount++;
  }

  const cleanTexts: Record<string, string> = {};
  for (const [k, v] of Object.entries(opts.texts || {})) {
    if (typeof v === 'string' && v.trim() && (!opts.allowedCueIds || opts.allowedCueIds.has(k))) {
      cleanTexts[k] = v.replace(/\s+/g, ' ').trim().slice(0, 260);
    }
  }

  const manifest: BackupManifest = {
    version: 1,
    exportedAt: new Date().toISOString(),
    clips: manifestClips,
    texts: cleanTexts,
  };
  files['manifest.json'] = strToU8(JSON.stringify(manifest, null, 2));

  // Level 0 (STORE) keeps WAV files fast and zero-overhead while remaining 100% standard ZIP
  const zipBytes = zipSync(files, { level: 0 });
  return { zipBytes, fileCount };
}

export function parseAudioBackupZip(
  zipBytes: Uint8Array,
  allowedCueIds: Set<string>,
): { clips: Record<string, LocalVoiceClip>; texts: Record<string, string>; skipped: string[] } {
  const extracted = unzipSync(zipBytes);
  let manifest: Partial<BackupManifest> | null = null;

  for (const [entryPath, data] of Object.entries(extracted)) {
    if (entryPath.startsWith('__MACOSX/')) continue;
    const base = entryPath.replace(/\\/g, '/').split('/').pop()?.toLowerCase();
    if (base === 'manifest.json') {
      try {
        manifest = JSON.parse(strFromU8(data)) as Partial<BackupManifest>;
      } catch {}
      break;
    }
  }

  const clips: Record<string, LocalVoiceClip> = {};
  const skipped: string[] = [];

  for (const [entryPath, bytes] of Object.entries(extracted)) {
    if (!bytes || bytes.length === 0) continue;
    if (entryPath.startsWith('__MACOSX/') || entryPath.endsWith('/')) continue;
    const base = entryPath.replace(/\\/g, '/').split('/').pop() || '';
    if (!base || base.toLowerCase() === 'manifest.json' || base.startsWith('._')) continue;

    const ext = (base.split('.').pop() || '').toLowerCase();
    if (!EXT_TO_MIME[ext]) {
      skipped.push(base);
      continue;
    }

    const cueId = matchCueIdFromFileName(base, allowedCueIds);
    if (!cueId) {
      skipped.push(base);
      continue;
    }

    const meta = manifest?.clips?.[cueId];
    clips[cueId] = {
      data: bytesToAudioDataUrl(bytes, ext),
      dur: Number(meta?.dur) > 0 ? Number(meta?.dur) : 2.5,
      ts: Number(meta?.ts) || Date.now(),
    };
  }

  const texts: Record<string, string> = {};
  if (manifest?.texts && typeof manifest.texts === 'object') {
    for (const [k, v] of Object.entries(manifest.texts)) {
      if (allowedCueIds.has(k) && typeof v === 'string' && v.trim()) {
        texts[k] = v.replace(/\s+/g, ' ').trim().slice(0, 260);
      }
    }
  }

  return { clips, texts, skipped };
}
