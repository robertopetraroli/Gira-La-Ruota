import { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  FolderArchive,
  KeyRound,
  ShieldCheck,
  Store,
  X,
} from 'lucide-react';
import {
  buildPlayStoreKitZip,
  formatPlayStoreCopyText,
  PLAY_STORE_ASSETS,
  PLAY_STORE_CONTACT_EMAIL,
  PLAY_STORE_LISTING,
  type PlayStoreAssetItem,
} from '../utils/playStoreKit';

interface PlayStoreKitModalProps {
  open: boolean;
  onClose: () => void;
  onOpenPrivacy: () => void;
}

type CopyFieldId = 'privacy' | 'title' | 'short' | 'full' | 'all' | null;

export function PlayStoreKitModal({ open, onClose, onOpenPrivacy }: PlayStoreKitModalProps) {
  const [copiedId, setCopiedId] = useState<CopyFieldId>(null);
  const [zipLoading, setZipLoading] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [pkgName, setPkgName] = useState('run.cloud.giralaruota.twa');
  const [sha256, setSha256] = useState('');
  const [rawAssetLinks, setRawAssetLinks] = useState('[]\n');
  const [savingAssetLinks, setSavingAssetLinks] = useState(false);

  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const privacyUrl = `${origin}/privacy.html`;
  const assetLinksUrl = `${origin}/.well-known/assetlinks.json`;

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    fetch('/api/playstore/assetlinks', { cache: 'no-store' })
      .then(r => (r.ok ? r.json() : null))
      .then((data: { ok?: boolean; raw?: string } | null) => {
        if (cancelled || !data?.raw) return;
        setRawAssetLinks(data.raw);
        try {
          const parsed = JSON.parse(data.raw) as Array<{
            target?: { package_name?: string; sha256_cert_fingerprints?: string[] };
          }>;
          if (Array.isArray(parsed) && parsed[0]?.target) {
            if (parsed[0].target.package_name) setPkgName(parsed[0].target.package_name);
            const fps = parsed[0].target.sha256_cert_fingerprints;
            if (Array.isArray(fps) && fps.length > 0) {
              setSha256(fps.join(', '));
            }
          }
        } catch {}
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [open]);

  if (!open) return null;

  const copyText = async (text: string, id: CopyFieldId) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(prev => (prev === id ? null : prev)), 2200);
    } catch {
      setStatusMsg('Impossibile copiare negli appunti automaticamente.');
    }
  };

  const downloadSingleAsset = async (asset: PlayStoreAssetItem) => {
    try {
      setStatusMsg(`Preparazione ${asset.filename}…`);
      const res = await fetch(asset.url, { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = asset.filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 4000);
      setStatusMsg(`Download avviato: ${asset.filename}`);
    } catch {
      setStatusMsg(`Errore nello scaricamento di ${asset.filename}.`);
    }
  };

  const downloadAllZip = async () => {
    if (zipLoading) return;
    setZipLoading(true);
    setStatusMsg('Creazione archivio ZIP con tutte le immagini e i testi Play Store…');
    try {
      const { zipBytes, imageCount } = await buildPlayStoreKitZip({
        privacyUrl,
        fetchAssetBytes: async url => {
          const res = await fetch(url, { cache: 'no-store' });
          if (!res.ok) return null;
          return new Uint8Array(await res.arrayBuffer());
        },
      });
      const blob = new Blob([zipBytes as BlobPart], { type: 'application/zip' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'Gira_la_ruota_Kit_PlayStore.zip';
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 4000);
      setStatusMsg(`Kit scaricato! (${imageCount} immagini PNG + scheda testi Play Store)`);
    } catch {
      setStatusMsg('Impossibile generare il file ZIP.');
    } finally {
      setZipLoading(false);
    }
  };

  const handleSaveAssetLinks = async (mode: 'fields' | 'raw') => {
    if (savingAssetLinks) return;
    setSavingAssetLinks(true);
    setStatusMsg('Salvataggio di assetlinks.json in corso…');
    try {
      const payload = mode === 'raw' ? { rawJson: rawAssetLinks } : { packageName: pkgName, sha256 };
      const res = await fetch('/api/playstore/assetlinks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { ok?: boolean; raw?: string; error?: string };
      if (!res.ok || !data.ok) {
        setStatusMsg(data.error || 'Impossibile salvare assetlinks.json.');
        return;
      }
      if (data.raw) setRawAssetLinks(data.raw);
      setStatusMsg('File /.well-known/assetlinks.json salvato nel progetto! Ricorda poi di fare Deploy.');
    } catch {
      setStatusMsg('Errore di rete durante il salvataggio.');
    } finally {
      setSavingAssetLinks(false);
    }
  };

  const isAssetLinksConfigured = rawAssetLinks.includes('sha256_cert_fingerprints');

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="playstore-kit-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 backdrop-blur-xs sm:p-6"
      onClick={e => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[92dvh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-amber-400/30 bg-[#120d2e] text-slate-100 shadow-2xl">
        <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2.5">
            <Store className="h-5 w-5 shrink-0 text-amber-300" />
            <div>
              <h2 id="playstore-kit-title" className="text-base font-bold text-amber-300 sm:text-lg">
                Kit Pubblicazione Google Play Store
              </h2>
              <p className="text-xs text-slate-300">
                Privacy Policy, testi pronti da copiare, immagini esatte e verifica app Android
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Chiudi Kit Play Store"
            className="cursor-pointer rounded-lg p-1.5 text-slate-300 transition hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-6 overflow-y-auto p-4 sm:p-6">
          {statusMsg && (
            <p
              role="status"
              className="rounded-lg border border-emerald-400/35 bg-emerald-950/60 px-3.5 py-2 text-xs font-medium text-emerald-200 sm:text-sm"
            >
              {statusMsg}
            </p>
          )}

          {/* 1. Privacy Policy & Download Kit Completo */}
          <section className="flex flex-col justify-between gap-4 border-b border-white/10 pb-5 sm:flex-row sm:items-center">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-sm font-bold text-emerald-300">
                <ShieldCheck className="h-4 w-4 shrink-0" />
                <span>1. Link Privacy Policy pronto (obbligatorio su Google Play)</span>
              </div>
              <p className="text-xs text-slate-300">
                Usa <code className="text-amber-200">/privacy.html</code> oppure{' '}
                <code className="text-amber-200">/privacy</code> sul tuo dominio pubblico definitivo.
              </p>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={onOpenPrivacy}
                  className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md border border-white/20 bg-white/5 px-3 text-xs font-semibold text-white transition hover:bg-white/15"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Apri Privacy Policy
                </button>
                <button
                  type="button"
                  onClick={() => copyText(privacyUrl, 'privacy')}
                  className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md border border-white/20 bg-white/5 px-3 text-xs font-semibold text-amber-200 transition hover:bg-white/15"
                >
                  {copiedId === 'privacy' ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                  {copiedId === 'privacy' ? 'Link copiato!' : 'Copia URL Privacy'}
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={downloadAllZip}
              disabled={zipLoading}
              className="inline-flex h-11 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-lg bg-amber-400 px-5 text-sm font-extrabold text-[#120d2e] shadow-md transition hover:bg-amber-300 active:scale-95 disabled:opacity-60"
            >
              <FolderArchive className="h-4 w-4" />
              {zipLoading ? 'Creazione ZIP…' : 'Scarica Kit Completo (.zip)'}
            </button>
          </section>

          {/* 2. Immagini Play Store */}
          <section className="space-y-3 border-b border-white/10 pb-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-sm font-bold text-white sm:text-base">
                2. Immagini già alle dimensioni ufficiali ({PLAY_STORE_ASSETS.length} file PNG)
              </h3>
              <span className="text-xs text-slate-400">
                Icona 512×512 · Banner 1024×500 · 4 Telefono 1080×1920 · 2 Tablet 1920×1080
              </span>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {PLAY_STORE_ASSETS.map(asset => (
                <div
                  key={asset.id}
                  className="flex flex-col justify-between gap-3 rounded-xl border border-white/10 bg-[#18123b] p-3"
                >
                  <div className="aspect-video w-full overflow-hidden rounded-lg bg-[#09061a]">
                    <img
                      src={asset.url}
                      alt={asset.label}
                      loading="lazy"
                      className="h-full w-full object-contain"
                    />
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="truncate text-xs font-bold text-white">{asset.label}</div>
                      <div className="truncate text-[11px] text-slate-300">{asset.slot}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => downloadSingleAsset(asset)}
                      className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1 rounded-md border border-amber-300/40 bg-amber-400/15 px-2.5 text-xs font-bold text-amber-200 transition hover:bg-amber-400/25"
                    >
                      <Download className="h-3.5 w-3.5" />
                      PNG
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* 3. Testi Scheda Store + Questionari */}
          <section className="space-y-4 border-b border-white/10 pb-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-white sm:text-base">
                3. Testi pronti per la scheda Google Play
              </h3>
              <button
                type="button"
                onClick={() => copyText(formatPlayStoreCopyText(privacyUrl), 'all')}
                className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md border border-white/20 bg-white/5 px-3 text-xs font-semibold text-amber-200 transition hover:bg-white/15"
              >
                {copiedId === 'all' ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedId === 'all' ? 'Scheda copiata!' : 'Copia tutta la scheda'}
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-white/10 bg-[#18123b] p-3">
                <div className="flex items-center justify-between gap-2 text-xs text-slate-300">
                  <span>Nome app (max 30 caratteri)</span>
                  <button
                    type="button"
                    onClick={() => copyText(PLAY_STORE_LISTING.appName, 'title')}
                    className="inline-flex cursor-pointer items-center gap-1 font-semibold text-amber-300 hover:text-amber-200"
                  >
                    {copiedId === 'title' ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                    {copiedId === 'title' ? 'Copiato' : 'Copia'}
                  </button>
                </div>
                <p className="mt-1 text-sm font-bold text-white">{PLAY_STORE_LISTING.appName}</p>
              </div>

              <div className="rounded-xl border border-white/10 bg-[#18123b] p-3">
                <div className="flex items-center justify-between gap-2 text-xs text-slate-300">
                  <span>Categoria · Classificazione · Contatto</span>
                </div>
                <p className="mt-1 text-xs text-slate-100">
                  {PLAY_STORE_LISTING.category} · {PLAY_STORE_LISTING.contentRating} · {PLAY_STORE_CONTACT_EMAIL}
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-white/10 bg-[#18123b] p-3">
              <div className="flex items-center justify-between gap-2 text-xs text-slate-300">
                <span>Breve descrizione ({PLAY_STORE_LISTING.shortDescription.length} / 80 caratteri)</span>
                <button
                  type="button"
                  onClick={() => copyText(PLAY_STORE_LISTING.shortDescription, 'short')}
                  className="inline-flex cursor-pointer items-center gap-1 font-semibold text-amber-300 hover:text-amber-200"
                >
                  {copiedId === 'short' ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                  {copiedId === 'short' ? 'Copiato' : 'Copia'}
                </button>
              </div>
              <p className="mt-1 text-sm text-white">{PLAY_STORE_LISTING.shortDescription}</p>
            </div>

            <div className="rounded-xl border border-white/10 bg-[#18123b] p-3">
              <div className="flex items-center justify-between gap-2 text-xs text-slate-300">
                <span>Descrizione completa</span>
                <button
                  type="button"
                  onClick={() => copyText(PLAY_STORE_LISTING.fullDescription, 'full')}
                  className="inline-flex cursor-pointer items-center gap-1 font-semibold text-amber-300 hover:text-amber-200"
                >
                  {copiedId === 'full' ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                  {copiedId === 'full' ? 'Copiato' : 'Copia'}
                </button>
              </div>
              <pre className="mt-2 max-h-44 overflow-y-auto font-sans text-xs leading-relaxed whitespace-pre-wrap text-slate-200">
                {PLAY_STORE_LISTING.fullDescription}
              </pre>
            </div>

            <div className="rounded-xl border border-white/10 bg-[#18123b] p-3">
              <div className="text-xs font-bold text-amber-200">
                Come rispondere ai questionari su Google Play Console
              </div>
              <dl className="mt-2 divide-y divide-white/10 text-xs">
                {PLAY_STORE_LISTING.questionnaireAnswers.map(item => (
                  <div key={item.question} className="grid grid-cols-1 gap-1 py-2 sm:grid-cols-3 sm:gap-3">
                    <dt className="font-semibold text-slate-300">{item.question}</dt>
                    <dd className="text-slate-100 sm:col-span-2">{item.answer}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </section>

          {/* 4. Verifica Schermo Intero Android (assetlinks.json) */}
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-bold text-white sm:text-base">
                <KeyRound className="h-4 w-4 text-amber-300" />
                <span>4. Verifica Android senza barra Chrome (assetlinks.json)</span>
              </div>
              <span className="text-xs font-semibold text-slate-300">
                {isAssetLinksConfigured ? '✅ Chiave configurata' : 'Da completare nel Passo 3 con PWABuilder'}
              </span>
            </div>
            <p className="text-xs leading-relaxed text-slate-300">
              Quando userai <strong>PWABuilder</strong> nel Passo 3, ti darà un codice <strong>SHA-256</strong> oppure
              il file <code className="text-amber-200">assetlinks.json</code>. Incollalo qui sotto e premi Salva così l’app
              su Play Store si aprirà a schermo intero senza barra del browser ({assetLinksUrl}).
            </p>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <label className="block text-xs">
                <span className="font-semibold text-slate-300">Nome pacchetto Android</span>
                <input
                  type="text"
                  value={pkgName}
                  onChange={e => setPkgName(e.target.value)}
                  placeholder="run.cloud.giralaruota.twa"
                  className="mt-1 w-full rounded-lg border border-white/15 bg-[#09061a] px-3 py-2 text-xs text-white outline-none focus:border-amber-400"
                />
              </label>
              <label className="block text-xs">
                <span className="font-semibold text-slate-300">
                  Impronte SHA-256 (PWABuilder + Play Console, separate da virgola)
                </span>
                <input
                  type="text"
                  value={sha256}
                  onChange={e => setSha256(e.target.value)}
                  placeholder="AA:BB:..., CC:DD:..."
                  className="mt-1 w-full rounded-lg border border-white/15 bg-[#09061a] px-3 py-2 font-mono text-xs text-white outline-none focus:border-amber-400"
                />
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={savingAssetLinks || !sha256.trim()}
                onClick={() => handleSaveAssetLinks('fields')}
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg bg-emerald-600 px-4 text-xs font-bold text-white transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Salva pacchetto + SHA-256
              </button>
              <a
                href="/.well-known/assetlinks.json"
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 text-xs font-semibold text-slate-200 transition hover:bg-white/15"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Controlla /.well-known/assetlinks.json
              </a>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
