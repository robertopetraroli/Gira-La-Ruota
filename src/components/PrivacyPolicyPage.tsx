import { ArrowLeft, Mail, ShieldCheck } from 'lucide-react';
import { PLAY_STORE_CONTACT_EMAIL, PRIVACY_UPDATED_DATE } from '../utils/playStoreKit';

interface PrivacyPolicyPageProps {
  onBackToGame: () => void;
}

export function PrivacyPolicyPage({ onBackToGame }: PrivacyPolicyPageProps) {
  return (
    <div className="min-h-[100dvh] w-full overflow-y-auto bg-[#FBF9F5] text-[#1C1917]">
      <main className="mx-auto max-w-2xl px-5 py-10 sm:px-8 sm:py-14">
        <div className="mb-3 flex items-center gap-2 text-xs font-medium tracking-widest text-stone-500 uppercase">
          <ShieldCheck className="h-4 w-4 text-emerald-800" />
          <span>Gira la ruota · Documentazione legale</span>
        </div>

        <h1 className="font-serif text-3xl leading-tight font-bold text-stone-950 sm:text-4xl">
          Informativa sulla Privacy
        </h1>

        <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 border-b border-stone-200 pb-5 text-sm text-stone-600">
          <span>Applicazione: Gira la ruota</span>
          <span aria-hidden="true">·</span>
          <span>Aggiornata il {PRIVACY_UPDATED_DATE}</span>
          <span aria-hidden="true">·</span>
          <a
            href={`mailto:${PLAY_STORE_CONTACT_EMAIL}`}
            className="inline-flex items-center gap-1 font-medium text-blue-900 underline decoration-blue-900/40 underline-offset-2 hover:text-blue-700"
          >
            <Mail className="h-3.5 w-3.5" />
            {PLAY_STORE_CONTACT_EMAIL}
          </a>
        </div>

        <p className="mt-6 text-base leading-relaxed text-stone-800">
          L’applicazione e sito web <strong>Gira la ruota</strong> è un gioco a quiz pensato per amici e
          famiglia, progettato per funzionare nel pieno rispetto della privacy: non richiede alcuna
          registrazione e non raccoglie né condivide dati personali degli utenti.
        </p>

        <section className="mt-6 overflow-hidden border-y border-stone-200">
          <dl className="divide-y divide-stone-200 text-sm">
            <div className="grid grid-cols-1 gap-1 py-3 sm:grid-cols-3 sm:gap-4">
              <dt className="font-semibold text-stone-600">Dati raccolti</dt>
              <dd className="text-stone-900 sm:col-span-2">
                Nessuno (nessun account, email, posizione o tracciamento pubblicitario)
              </dd>
            </div>
            <div className="grid grid-cols-1 gap-1 py-3 sm:grid-cols-3 sm:gap-4">
              <dt className="font-semibold text-stone-600">Condivisione terze parti</dt>
              <dd className="text-stone-900 sm:col-span-2">
                Nessuna condivisione né vendita di dati
              </dd>
            </div>
            <div className="grid grid-cols-1 gap-1 py-3 sm:grid-cols-3 sm:gap-4">
              <dt className="font-semibold text-stone-600">Memoria locale</dt>
              <dd className="text-stone-900 sm:col-span-2">
                Solo preferenze (lingua, audio, nomi partita) salvate sul dispositivo
              </dd>
            </div>
            <div className="grid grid-cols-1 gap-1 py-3 sm:grid-cols-3 sm:gap-4">
              <dt className="font-semibold text-stone-600">Idoneità</dt>
              <dd className="text-stone-900 sm:col-span-2">
                Adatto a tutte le età (PEGI 3)
              </dd>
            </div>
          </dl>
        </section>

        <section className="mt-7 space-y-5 text-[15px] leading-relaxed text-stone-800">
          <div>
            <h2 className="font-serif text-xl font-semibold text-stone-950">
              1. Nessuna raccolta o profilazione
            </h2>
            <p className="mt-1.5">
              Il gioco non utilizza moduli di iscrizione, cookie di profilazione, reti pubblicitarie o
              sistemi di analisi comportamentale. Puoi avviare subito la partita senza fornire alcuna
              informazione personale.
            </p>
          </div>

          <div>
            <h2 className="font-serif text-xl font-semibold text-stone-950">
              2. Preferenze salvate solo sul dispositivo
            </h2>
            <p className="mt-1.5">
              Le impostazioni di partita (lingua scelta, voci e musica attive, nomi dei giocatori
              temporanei e cache offline del gioco) vengono conservate esclusivamente nella memoria
              locale del tuo browser o smartphone e non lasciano mai il dispositivo. Puoi rimuoverle
              in qualunque momento dalle impostazioni dell’app o del browser.
            </p>
          </div>

          <div>
            <h2 className="font-serif text-xl font-semibold text-stone-950">
              3. Contatto sviluppatore
            </h2>
            <p className="mt-1.5">
              Per qualsiasi domanda relativa a questa informativa o all’app su Google Play, scrivi a{' '}
              <a
                href={`mailto:${PLAY_STORE_CONTACT_EMAIL}`}
                className="font-medium text-blue-900 underline underline-offset-2"
              >
                {PLAY_STORE_CONTACT_EMAIL}
              </a>
              .
            </p>
          </div>
        </section>

        <div className="mt-9 border-t border-stone-200 pt-6">
          <button
            type="button"
            onClick={onBackToGame}
            className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg bg-[#120d2e] px-5 text-sm font-semibold text-amber-300 transition hover:bg-[#1d1647]"
          >
            <ArrowLeft className="h-4 w-4" />
            Torna a Gira la ruota
          </button>
        </div>
      </main>
    </div>
  );
}
