import React, { useState } from 'react';
import { Download, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'header' | 'floating';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ variant = 'header' }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  if (isInstalled || (variant === 'floating' && dismissed)) {
    return null;
  }

  const buttonClass =
    variant === 'header'
      ? 'inline-flex h-6 cursor-pointer items-center gap-1 rounded-md border border-emerald-400/60 bg-gradient-to-b from-[#178a5b] to-[#0d5c3b] px-2.5 text-xs leading-none font-bold text-white shadow-md transition hover:from-[#1da36c] hover:to-[#117049] active:scale-95'
      : 'inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-amber-400/60 bg-[#120d2e]/95 px-3 py-1.5 text-xs font-bold text-amber-300 shadow-lg backdrop-blur-sm transition hover:bg-[#1e164a] active:scale-95';

  if (isInstallable) {
    return (
      <div className={variant === 'floating' ? 'fixed right-3 bottom-3 z-50 flex items-center gap-1' : 'inline-flex'}>
        <button type="button" onClick={install} className={buttonClass} aria-label="Installa App">
          <Download className="h-3.5 w-3.5" />
          Installa App
        </button>
        {variant === 'floating' && (
          <button
            type="button"
            onClick={() => setDismissed(true)}
            aria-label="Nascondi avviso installazione"
            className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-white/15 bg-[#120d2e]/90 text-white/70 shadow-md transition hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
    );
  }

  if (isIOS) {
    return (
      <>
        <div className={variant === 'floating' ? 'fixed right-3 bottom-3 z-50 flex items-center gap-1' : 'inline-flex'}>
          <button
            type="button"
            onClick={() => setShowIOSGuide(true)}
            className={buttonClass}
            aria-label="Installa su iOS"
          >
            <Smartphone className="h-3.5 w-3.5" />
            Installa su iOS
          </button>
          {variant === 'floating' && (
            <button
              type="button"
              onClick={() => setDismissed(true)}
              aria-label="Nascondi avviso installazione"
              className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-white/15 bg-[#120d2e]/90 text-white/70 shadow-md transition hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {showIOSGuide && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="ios-install-title"
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs"
          >
            <div className="w-full max-w-sm rounded-xl border border-amber-400/40 bg-[#120d2e] p-5 text-white shadow-2xl">
              <div className="flex items-start justify-between gap-2">
                <h3 id="ios-install-title" className="text-base font-bold text-amber-300">
                  Installa su iPhone / iPad
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Chiudi guida installazione"
                  className="rounded-md p-1 text-white/70 hover:bg-white/10 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <ol className="mt-3 space-y-2 text-sm text-white/90">
                <li className="flex items-center gap-2">
                  <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-amber-400/20 text-xs font-bold text-amber-300">
                    1
                  </span>
                  <span>
                    Tocca il pulsante <strong className="inline-flex items-center gap-1 text-amber-200"><Share className="inline h-3.5 w-3.5" /> Condividi</strong> nella barra di Safari.
                  </span>
                </li>
                <li className="flex items-center gap-2">
                  <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-amber-400/20 text-xs font-bold text-amber-300">
                    2
                  </span>
                  <span>
                    Scorri e seleziona <strong className="text-amber-200">Aggiungi alla schermata Home</strong>.
                  </span>
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-4 w-full cursor-pointer rounded-lg border border-amber-400/50 bg-[#1e4ed8] py-2 text-sm font-bold text-[#ffd400] transition hover:bg-[#255ef0]"
              >
                Ho capito
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
