import { useEffect, useState } from 'react';
import { MessageSquareHeart, X } from 'lucide-react';

export const PLAY_STORE_PACKAGE_ID = 'run.cloud.giralaruota.twa';
export const PLAY_STORE_DETAILS_URL = `https://play.google.com/store/apps/details?id=${PLAY_STORE_PACKAGE_ID}`;

const SESSION_TWA_KEY = 'rb_twa';
const SESSION_DISMISSED_KEY = 'rb_play_fb_dismissed';

export function isAndroidPlayStoreContext(params: {
  referrer: string;
  userAgent: string;
  standalone: boolean;
  search: string;
  cachedTwa?: boolean;
}): boolean {
  try {
    const sp = new URLSearchParams(params.search || '');
    if (sp.get('feedback') === '1') return true;
  } catch {}
  if (params.referrer.startsWith('android-app://') || params.cachedTwa) return true;
  return params.standalone && /android/i.test(params.userAgent || '');
}

interface PlayStoreFeedbackPromptProps {
  iframeRef: React.RefObject<HTMLIFrameElement | null>;
}

export function PlayStoreFeedbackPrompt({ iframeRef }: PlayStoreFeedbackPromptProps) {
  const [eligible, setEligible] = useState(false);
  const [lang, setLang] = useState<'it' | 'en'>('it');
  const [inGame, setInGame] = useState(false);
  const [cardOpen, setCardOpen] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const ref = document.referrer || '';
    let cachedTwa = false;
    try {
      if (ref.startsWith('android-app://')) {
        sessionStorage.setItem(SESSION_TWA_KEY, '1');
      }
      cachedTwa = sessionStorage.getItem(SESSION_TWA_KEY) === '1';
      setDismissed(sessionStorage.getItem(SESSION_DISMISSED_KEY) === '1');
    } catch {}

    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      window.matchMedia('(display-mode: fullscreen)').matches;

    const ok = isAndroidPlayStoreContext({
      referrer: ref,
      userAgent: window.navigator.userAgent || '',
      standalone,
      search: window.location.search || '',
      cachedTwa,
    });
    setEligible(ok);
  }, []);

  useEffect(() => {
    if (!eligible) return;
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== window.location.origin) return;
      if (e.source !== iframeRef.current?.contentWindow) return;
      const d = e.data;
      if (!d || typeof d !== 'object' || d.type !== 'giralaruota:salotto:state') return;
      const st = d.state as { inGame?: boolean; phase?: string; lang?: string } | undefined;
      if (!st) return;

      if (st.lang === 'en' || st.lang === 'it') {
        setLang(st.lang);
      }

      const active = Boolean(st.inGame);
      setInGame(active);

      if (active && st.phase === 'end2') {
        if (!dismissed) setCardOpen(true);
      } else if (active && st.phase !== 'end2') {
        // Hide card while a new game is actively being played
        setCardOpen(false);
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [eligible, iframeRef, dismissed]);

  if (!eligible) return null;

  const isEn = lang === 'en';

  const handleDismiss = () => {
    setCardOpen(false);
    setDismissed(true);
    try {
      sessionStorage.setItem(SESSION_DISMISSED_KEY, '1');
    } catch {}
  };

  if (cardOpen) {
    return (
      <div
        role="dialog"
        aria-label={isEn ? 'Google Play feedback' : 'Feedback su Google Play'}
        className="fixed bottom-3 left-1/2 z-[60] w-[calc(100vw-24px)] max-w-md -translate-x-1/2 rounded-2xl border border-amber-300/60 bg-[#150f36]/95 p-4 text-white shadow-2xl backdrop-blur-md"
      >
        <button
          type="button"
          onClick={handleDismiss}
          aria-label={isEn ? 'Close' : 'Chiudi'}
          className="absolute top-2.5 right-2.5 flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-slate-300 transition hover:bg-white/10 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex items-start gap-3 pr-6">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-amber-300/40 bg-amber-400/15 text-amber-300">
            <MessageSquareHeart className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-extrabold text-amber-300">
              {isEn ? 'Enjoyed the match?' : 'Ti è piaciuta la partita?'}
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-200">
              {isEn
                ? 'Leave brief honest feedback on Google Play to help us improve the game.'
                : 'Lascia un breve feedback onesto su Google Play per aiutarci a migliorare il gioco.'}
            </p>
          </div>
        </div>

        <div className="mt-3 flex items-center gap-2">
          <a
            href={PLAY_STORE_DETAILS_URL}
            target="_blank"
            rel="noopener noreferrer"
            onClick={handleDismiss}
            className="inline-flex min-h-[40px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-gradient-to-b from-amber-400 to-amber-500 px-3 py-2 text-xs font-extrabold text-[#150f36] shadow transition hover:from-amber-300 hover:to-amber-400 active:scale-[0.98]"
          >
            <MessageSquareHeart className="h-3.5 w-3.5" />
            {isEn ? 'Leave feedback' : 'Lascia un feedback'}
          </a>
          <button
            type="button"
            onClick={handleDismiss}
            className="min-h-[40px] cursor-pointer rounded-xl border border-white/15 bg-white/10 px-3.5 py-2 text-xs font-bold text-slate-100 transition hover:bg-white/20"
          >
            {isEn ? 'Later' : 'Dopo'}
          </button>
        </div>
      </div>
    );
  }

  // Subtle menu pill only when outside an active match
  if (inGame) return null;

  return (
    <a
      href={PLAY_STORE_DETAILS_URL}
      target="_blank"
      rel="noopener noreferrer"
      className="fixed bottom-3 left-3 z-40 inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-amber-300/45 bg-[#150f36]/90 px-3 py-2 text-[11px] font-bold text-amber-200 shadow-lg backdrop-blur transition hover:border-amber-300 hover:bg-[#231954] active:scale-95"
      aria-label={isEn ? 'Leave feedback on Google Play' : 'Lascia un feedback su Google Play'}
    >
      <MessageSquareHeart className="h-3.5 w-3.5 text-amber-300" />
      <span>{isEn ? 'Feedback on Google Play' : 'Feedback Google Play'}</span>
    </a>
  );
}
