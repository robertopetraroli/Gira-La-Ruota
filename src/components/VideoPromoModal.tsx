import { useState } from 'react';
import { Download, Film, X } from 'lucide-react';

interface VideoPromoModalProps {
  open: boolean;
  onClose: () => void;
}

const VIDEO_URL = '/assets/aistudio/Gira_la_ruota_Social_Promo.mp4';
const VIDEO_FILENAME = 'Gira_la_ruota_Social_Promo.mp4';

export function VideoPromoModal({ open, onClose }: VideoPromoModalProps) {
  const [downloadMsg, setDownloadMsg] = useState('');
  const [downloading, setDownloading] = useState(false);

  if (!open) return null;

  const handleDownload = async () => {
    if (downloading) return;
    setDownloading(true);
    setDownloadMsg('Preparazione file video MP4…');
    try {
      const res = await fetch(VIDEO_URL, { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = VIDEO_FILENAME;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 4000);
      setDownloadMsg(`Download avviato (${VIDEO_FILENAME})!`);
    } catch {
      setDownloadMsg('Impossibile scaricare automaticamente: prova dal menu del lettore video.');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="video-promo-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 backdrop-blur-xs sm:p-6"
      onClick={e => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-3xl overflow-hidden rounded-2xl border border-amber-400/30 bg-[#120d2e] text-slate-100 shadow-2xl">
        <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2">
            <Film className="h-5 w-5 text-amber-300" />
            <h2 id="video-promo-modal-title" className="text-base font-bold text-amber-300 sm:text-lg">
              Video Social — Gira la ruota
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Chiudi anteprima video"
            className="cursor-pointer rounded-lg p-1.5 text-slate-300 transition hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 p-4 sm:p-6">
          <div className="overflow-hidden rounded-xl border border-white/10 bg-black">
            <video
              controls
              playsInline
              preload="metadata"
              poster="/assets/aistudio/promo_og_card.jpg"
              className="aspect-video w-full bg-black object-contain"
            >
              <source src={VIDEO_URL} type="video/mp4" />
              Il tuo browser non supporta la riproduzione video HTML5.
            </video>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-slate-300 sm:text-sm">
              Video HD 1280×720 (27s) con amici in casa, tutte le modalità di gioco, zoom sui visi felici e i nuovi audio aggiornati.
            </p>
            <button
              type="button"
              onClick={handleDownload}
              disabled={downloading}
              className="inline-flex h-10 shrink-0 cursor-pointer items-center gap-2 rounded-lg bg-amber-400 px-4 text-sm font-bold text-[#120d2e] shadow-md transition hover:bg-amber-300 active:scale-95 disabled:opacity-60"
            >
              <Download className="h-4 w-4" />
              {downloading ? 'Scaricamento…' : 'Scarica Video (.mp4)'}
            </button>
          </div>

          {downloadMsg && (
            <p role="status" className="rounded-lg border border-emerald-400/30 bg-emerald-950/60 px-3 py-2 text-xs text-emerald-200">
              {downloadMsg}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
