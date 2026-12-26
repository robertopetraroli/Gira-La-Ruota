/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import { useEffect, useRef, useState } from 'react';
import { AudioStudioModal } from './components/AudioStudioModal';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PlayStoreFeedbackPrompt } from './components/PlayStoreFeedbackPrompt';
import { PlayStoreKitModal } from './components/PlayStoreKitModal';
import { PrivacyPolicyPage } from './components/PrivacyPolicyPage';
import { PWAInstallButton } from './components/PWAInstallButton';
import { SalottoControllerView } from './components/SalottoControllerView';
import { SalottoLobbyModal } from './components/SalottoLobbyModal';
import { VideoPromoModal } from './components/VideoPromoModal';
import { useSalottoHost } from './hooks/useSalottoHost';
import { shouldShowPreviewTools } from './preview_mode';
import {
  extractRejoinTokenFromLocation,
  extractRoomCodeFromLocation,
  isJoinPathname,
} from './shared/salotto';
import { downloadStandaloneGameHtml, injectSavedCustomizations } from './utils/standaloneDownload';

function isPrivacyPathname(): boolean {
  if (typeof window === 'undefined') return false;
  return /^\/privacy\/?$/i.test(window.location.pathname);
}

function getInitialJoinState(): { show: boolean; code: string | null; rejoinToken: string | null } {
  if (typeof window === 'undefined') return { show: false, code: null, rejoinToken: null };
  const code = extractRoomCodeFromLocation(window.location.pathname, window.location.search);
  const rejoinToken = extractRejoinTokenFromLocation(window.location.search);
  if (isJoinPathname(window.location.pathname) || code) {
    return { show: true, code, rejoinToken };
  }
  return { show: false, code: null, rejoinToken: null };
}

export default function App() {
  const [status, setStatus] = useState<string>('');
  const [studioOpen, setStudioOpen] = useState(false);
  const [videoOpen, setVideoOpen] = useState(false);
  const [playStoreOpen, setPlayStoreOpen] = useState(false);
  const [showPrivacy, setShowPrivacy] = useState<boolean>(isPrivacyPathname);
  const [joinState, setJoinState] = useState<{
    show: boolean;
    code: string | null;
    rejoinToken: string | null;
  }>(getInitialJoinState);
  const [gameVersion, setGameVersion] = useState(0);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const salotto = useSalottoHost({ iframeRef });
  const showPreviewBar = shouldShowPreviewTools(
    import.meta.env.DEV,
    typeof window !== 'undefined' ? window.location.hostname : '',
    typeof window !== 'undefined' ? window.location.search : '',
  );

  useEffect(() => {
    const onPopState = () => {
      setShowPrivacy(isPrivacyPathname());
      setJoinState(getInitialJoinState());
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const openPrivacyView = () => {
    setPlayStoreOpen(false);
    if (typeof window !== 'undefined' && !isPrivacyPathname()) {
      window.history.pushState({}, '', '/privacy');
    }
    setShowPrivacy(true);
  };

  const backToGameView = () => {
    if (typeof window !== 'undefined' && window.location.pathname !== '/') {
      window.history.pushState({}, '', '/');
    }
    setShowPrivacy(false);
    setJoinState({ show: false, code: null, rejoinToken: null });
  };

  if (showPrivacy) {
    return <PrivacyPolicyPage onBackToGame={backToGameView} />;
  }

  if (joinState.show) {
    return (
      <SalottoControllerView
        initialCode={joinState.code}
        initialRejoinToken={joinState.rejoinToken}
        onExit={backToGameView}
      />
    );
  }

  const handleBlobDownload = async (
    path = '/assets/aistudio/Gira_la_ruota.html',
    filename = 'Gira_la_ruota.html',
  ) => {
    try {
      setStatus('Preparazione download...');
      await downloadStandaloneGameHtml(path, filename);
      setStatus(`Download avviato (${filename})!`);
    } catch {
      setStatus('Download bloccato dal browser: usa «Copia Pubblico» qui accanto.');
    }
  };

  const handleCopyHtml = async (
    path = '/assets/aistudio/Gira_la_ruota.html',
    filename = 'Gira_la_ruota.html',
  ) => {
    try {
      setStatus('Copia in corso...');
      const res = await fetch(path);
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const text = await injectSavedCustomizations(await res.text());
      await navigator.clipboard.writeText(text);
      setStatus(`HTML copiato! Incolla in Blocco Note e salva come ${filename}`);
    } catch {
      setStatus('Impossibile copiare automaticamente.');
    }
  };

  const handlePdfDownload = async () => {
    try {
      setStatus('Preparazione PDF...');
      const res = await fetch('/assets/aistudio/Gira_la_ruota_Prompt_Completo.pdf', { cache: 'no-store' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const buf = await res.arrayBuffer();
      const head = new Uint8Array(buf.slice(0, 5));
      const isPdf =
        head.length === 5 &&
        head[0] === 0x25 &&
        head[1] === 0x50 &&
        head[2] === 0x44 &&
        head[3] === 0x46 &&
        head[4] === 0x2d;
      if (!isPdf) throw new Error('Risposta non valida (non è un PDF)');
      const blob = new Blob([buf], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'Gira_la_ruota_Prompt_Completo.pdf';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      setStatus('Download PDF avviato (Gira_la_ruota_Prompt_Completo.pdf)!');
    } catch {
      setStatus('Impossibile scaricare automaticamente il PDF.');
    }
  };

  const gameIframeSrc = showPreviewBar
    ? '/assets/aistudio/La_Ruota_Biblica_d926ea99.html'
    : '/assets/aistudio/Gira_la_ruota.html';

  return (
    <div className="flex h-[100dvh] w-screen flex-col overflow-hidden bg-[#09061a] pt-[env(safe-area-inset-top,0px)] pr-[env(safe-area-inset-right,0px)] pb-[env(safe-area-inset-bottom,0px)] pl-[env(safe-area-inset-left,0px)] text-white">
      {showPreviewBar && (
        <header className="flex flex-nowrap items-center justify-between gap-1.5 overflow-x-auto border-b border-white/10 bg-[#120d2e] px-2 py-1 sm:px-4 sm:py-2">
          <div className="flex shrink-0 items-center gap-2">
            <span className="text-sm leading-tight font-bold tracking-tight whitespace-nowrap text-amber-300 sm:text-xl">
              ✦ Gira la ruota
            </span>
            {status && (
              <span className="text-xs whitespace-nowrap text-emerald-300">{status}</span>
            )}
          </div>
          <div className="flex shrink-0 flex-nowrap items-center gap-1 sm:gap-1.5">
            <button
              type="button"
              onClick={() => setStudioOpen(true)}
              title="Genera file audio WAV con Gemini AI, crea applausi e salva le voci nel gioco"
              className="inline-flex h-6 shrink-0 cursor-pointer items-center gap-1 rounded-md border border-amber-300/80 bg-gradient-to-b from-amber-400 to-amber-500 px-2 text-[11px] leading-none font-extrabold whitespace-nowrap text-[#120d2e] shadow-md transition hover:from-amber-300 hover:to-amber-400 active:scale-95 sm:px-2.5 sm:text-xs"
            >
              🎙️ Studio Audio AI
            </button>
            <button
              type="button"
              onClick={() => handleBlobDownload('/assets/aistudio/Gira_la_ruota.html', 'Gira_la_ruota.html')}
              title="Scarica la versione pubblica (senza editor argomenti, test round o modifica donazioni)"
              className="inline-flex h-6 shrink-0 cursor-pointer items-center gap-1 rounded-md border border-amber-400/60 bg-gradient-to-b from-[#1e4ed8] to-[#0f2b82] px-2 text-[11px] leading-none font-bold whitespace-nowrap text-[#ffd400] shadow-md transition hover:from-[#255ef0] hover:to-[#1538a0] active:scale-95 sm:px-2.5 sm:text-xs"
            >
              ⬇ Pubblico
            </button>
            <button
              type="button"
              onClick={() => handleCopyHtml('/assets/aistudio/Gira_la_ruota.html', 'Gira_la_ruota.html')}
              title="Copia il codice HTML della versione pubblica"
              className="inline-flex h-6 shrink-0 cursor-pointer items-center gap-1 rounded-md border border-amber-400/60 bg-gradient-to-b from-[#1e4ed8] to-[#0f2b82] px-2 text-[11px] leading-none font-bold whitespace-nowrap text-[#ffd400] shadow-md transition hover:from-[#255ef0] hover:to-[#1538a0] active:scale-95 sm:px-2.5 sm:text-xs"
            >
              📋 Copia Pubblico
            </button>
            <button
              type="button"
              onClick={() =>
                handleBlobDownload('/assets/aistudio/La_Ruota_Biblica_d926ea99.html', 'Gira_la_ruota_Completo.html')
              }
              title="Scarica la tua copia completa con editor, test round e configurazione donazioni"
              className="inline-flex h-6 shrink-0 cursor-pointer items-center gap-1 rounded-md border border-white/25 bg-[#1b1540] px-2 text-[11px] leading-none font-bold whitespace-nowrap text-slate-100 shadow-md transition hover:bg-[#261e59] active:scale-95 sm:px-2.5 sm:text-xs"
            >
              ⬇ Completo
            </button>
            <button
              type="button"
              onClick={handlePdfDownload}
              title="Scarica il file PDF con la cronologia dei lavori e il prompt completo del gioco"
              className="inline-flex h-6 shrink-0 cursor-pointer items-center gap-1 rounded-md border border-white/25 bg-[#1b1540] px-2 text-[11px] leading-none font-bold whitespace-nowrap text-amber-200 shadow-md transition hover:bg-[#261e59] active:scale-95 sm:px-2.5 sm:text-xs"
            >
              📄 Prompt PDF
            </button>
            <button
              type="button"
              onClick={() => setVideoOpen(true)}
              title="Guarda e scarica il video promozionale per i social (MP4 HD)"
              className="inline-flex h-6 shrink-0 cursor-pointer items-center gap-1 rounded-md border border-emerald-400/70 bg-gradient-to-b from-emerald-600 to-emerald-700 px-2 text-[11px] leading-none font-bold whitespace-nowrap text-white shadow-md transition hover:from-emerald-500 hover:to-emerald-600 active:scale-95 sm:px-2.5 sm:text-xs"
            >
              🎬 Video Social
            </button>
            <button
              type="button"
              onClick={() => setPlayStoreOpen(true)}
              title="Scarica il kit Play Store (immagini, testi, Privacy Policy e assetlinks)"
              className="inline-flex h-6 shrink-0 cursor-pointer items-center gap-1 rounded-md border border-sky-300/70 bg-gradient-to-b from-sky-600 to-indigo-700 px-2 text-[11px] leading-none font-bold whitespace-nowrap text-white shadow-md transition hover:from-sky-500 hover:to-indigo-600 active:scale-95 sm:px-2.5 sm:text-xs"
            >
              🏪 Play Store
            </button>
            <PWAInstallButton variant="header" />
          </div>
        </header>
      )}
      {!showPreviewBar && <PWAInstallButton variant="floating" />}
      <OfflineIndicator />
      <main className="relative flex-1 overflow-hidden">
        <iframe
          ref={iframeRef}
          key={`${gameIframeSrc}-${gameVersion}`}
          src={gameIframeSrc}
          title="Gira la ruota"
          className="h-full w-full border-0"
          allow="autoplay; fullscreen; microphone"
          allowFullScreen
        />
        <PlayStoreFeedbackPrompt iframeRef={iframeRef} />
        {salotto.room && !salotto.modalOpen && (() => {
          const online = salotto.room.players.filter(p => p.connected).length;
          const offline = salotto.room.players.length - online;
          return (
            <button
              type="button"
              onClick={() => salotto.setModalOpen(true)}
              className={`fixed bottom-3 right-3 z-50 inline-flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-xs font-extrabold shadow-lg backdrop-blur transition ${
                offline > 0
                  ? 'border-amber-300 bg-amber-950/95 text-amber-200 hover:bg-amber-900'
                  : 'border-amber-300/70 bg-[#150f36]/95 text-amber-300 hover:bg-[#231954]'
              }`}
              aria-label="Gestisci sala amici"
            >
              <span>📱 Sala {salotto.room.code}</span>
              <span className="rounded-md bg-amber-400/20 px-1.5 py-0.5 text-[11px] text-white">
                {online}
              </span>
              {offline > 0 && (
                <span className="rounded-md bg-rose-500/80 px-1.5 py-0.5 text-[11px] text-white">
                  ⚠ {offline}
                </span>
              )}
            </button>
          );
        })()}
      </main>
      <SalottoLobbyModal
        open={salotto.modalOpen}
        connected={salotto.connected}
        room={salotto.room}
        rejoinInfo={salotto.rejoinInfo}
        error={salotto.error}
        onClose={() => salotto.setModalOpen(false)}
        onCloseRoom={salotto.closeRoom}
        onCreateRoom={salotto.createRoom}
        onKick={salotto.kickPlayer}
        onAllowRejoin={salotto.allowRejoin}
        onClearRejoinInfo={salotto.clearRejoinInfo}
        onSettings={salotto.updateSettings}
        onStart={salotto.startMatch}
      />
      {showPreviewBar && (
        <>
          <AudioStudioModal
            open={studioOpen}
            onClose={() => setStudioOpen(false)}
            onCommitted={() => setGameVersion(v => v + 1)}
          />
          <VideoPromoModal
            open={videoOpen}
            onClose={() => setVideoOpen(false)}
          />
          <PlayStoreKitModal
            open={playStoreOpen}
            onClose={() => setPlayStoreOpen(false)}
            onOpenPrivacy={openPrivacyView}
          />
        </>
      )}
    </div>
  );
}
