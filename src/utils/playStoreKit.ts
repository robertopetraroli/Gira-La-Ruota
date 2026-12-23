import { strToU8, zipSync } from 'fflate';

export interface PlayStoreAssetItem {
  id: string;
  label: string;
  slot: string;
  dimensions: string;
  url: string;
  filename: string;
}

export interface PlayStoreQuestionnaireItem {
  question: string;
  answer: string;
}

export interface AssetLinksEntry {
  relation: string[];
  target: {
    namespace: string;
    package_name: string;
    sha256_cert_fingerprints: string[];
  };
}

export const PLAY_STORE_CONTACT_EMAIL = 'robertopetraroli@gmail.com';
export const PRIVACY_UPDATED_DATE = '2026-12-07';

export const PLAY_STORE_LISTING = {
  appName: 'Gira la ruota',
  shortDescription: 'Gira la ruota, indovina i tabelloni e sfida amici e famiglia anche offline.',
  fullDescription: `Porta in salotto tutta l'energia di un grande quiz televisivo con Gira la ruota!

Riunisci amici e famiglia attorno allo schermo oppure gioca da solo sfidando i giocatori CPU con 3 livelli di difficoltà. Gira la ruota colorata, accumula punti, compra le vocali e prova a indovinare la frase misteriosa prima degli altri!

COSA TROVI NEL GIOCO:
• 220 tabelloni su 11 argomenti diversi (Cultura generale, Sport, Attualità, Cinema e Spettacolo, Regno Animale, Cucina e Gastronomia, Lingua Italiana e Proverbi, Geografia, Mobilità, Usanze e Origini, Storie e Domande bibliche).
• Partite complete con tutte le manche: Manche classiche, Round Express, Round Veloce, Ultimo Round con lo spicchio speciale da 5.000 punti e la gran finale alla Ruota delle Meraviglie con le 3 buste!
• 44 voci narranti in italiano e veri applausi ed esultanze da studio TV per rendere ogni partita coinvolgente.
• Fino a 10 giocatori reali sulla stessa partita, più giocatori CPU opzionali.
• Funziona anche offline: perfetto per viaggi, gite, serate in casa o momenti in famiglia senza connessione.
• Disponibile in Italiano e Inglese con un solo tocco.

Nessuna registrazione richiesta e nessuna pubblicità invasiva: apri il gioco, scegli i giocatori e inizia subito a girare la ruota!`,
  category: 'Giochi → Quiz / Giochi di parole',
  contentRating: 'PEGI 3 (adatto a tutte le età)',
  questionnaireAnswers: [
    {
      question: 'Raccolta o condivisione dati utente (Data Safety)',
      answer: 'No: l’app non raccoglie, non trasmette e non condivide dati personali con terze parti.',
    },
    {
      question: 'Accesso all’app / Login obbligatorio',
      answer: 'No: tutte le funzioni del gioco sono utilizzabili subito senza account né password.',
    },
    {
      question: 'Annunci pubblicitari (Ads)',
      answer: 'No: al momento l’app non contiene annunci pubblicitari di terze parti.',
    },
    {
      question: 'Acquisti in-app',
      answer: 'No: nessun acquisto in-app tramite Google Play Billing.',
    },
    {
      question: 'Pubblico di destinazione',
      answer: 'Famiglie, ragazzi e adulti (contenuti educativi e di intrattenimento, PEGI 3).',
    },
  ] satisfies PlayStoreQuestionnaireItem[],
};

export const PLAY_STORE_ASSETS: PlayStoreAssetItem[] = [
  {
    id: 'icon-512',
    label: 'Icona App Store (obbligatoria)',
    slot: 'Icona app · 512×512 PNG',
    dimensions: '512×512',
    url: '/pwa-512x512.png',
    filename: '01_icona_app_512x512.png',
  },
  {
    id: 'feature-graphic',
    label: 'Immagine in primo piano (obbligatoria)',
    slot: 'Feature Graphic · 1024×500 PNG',
    dimensions: '1024×500',
    url: '/assets/aistudio/playstore/feature_graphic_1024x500.png',
    filename: '02_feature_graphic_1024x500.png',
  },
  {
    id: 'phone-1',
    label: 'Screenshot Telefono 1 · Schermata Iniziale',
    slot: 'Telefono 9:16 · 1080×1920 PNG',
    dimensions: '1080×1920',
    url: '/assets/aistudio/playstore/phone_01_intro.png',
    filename: '03_telefono_intro_1080x1920.png',
  },
  {
    id: 'phone-2',
    label: 'Screenshot Telefono 2 · 11 Argomenti',
    slot: 'Telefono 9:16 · 1080×1920 PNG',
    dimensions: '1080×1920',
    url: '/assets/aistudio/playstore/phone_02_topics.png',
    filename: '04_telefono_argomenti_1080x1920.png',
  },
  {
    id: 'phone-3',
    label: 'Screenshot Telefono 3 · Ruota e Tabellone',
    slot: 'Telefono 9:16 · 1080×1920 PNG',
    dimensions: '1080×1920',
    url: '/assets/aistudio/playstore/phone_03_game.png',
    filename: '05_telefono_partita_1080x1920.png',
  },
  {
    id: 'phone-4',
    label: 'Screenshot Telefono 4 · Lettere Svelate',
    slot: 'Telefono 9:16 · 1080×1920 PNG',
    dimensions: '1080×1920',
    url: '/assets/aistudio/playstore/phone_04_board_active.png',
    filename: '06_telefono_tabellone_1080x1920.png',
  },
  {
    id: 'tablet-1',
    label: 'Screenshot Tablet 1 · Menu Orizzontale',
    slot: 'Tablet 16:9 · 1920×1080 PNG',
    dimensions: '1920×1080',
    url: '/assets/aistudio/playstore/tablet_01_topics.png',
    filename: '07_tablet_menu_1920x1080.png',
  },
  {
    id: 'tablet-2',
    label: 'Screenshot Tablet 2 · Partita in Casa',
    slot: 'Tablet 16:9 · 1920×1080 PNG',
    dimensions: '1920×1080',
    url: '/assets/aistudio/playstore/tablet_02_game.png',
    filename: '08_tablet_partita_1920x1080.png',
  },
];

const PACKAGE_NAME_RE = /^[a-zA-Z][a-zA-Z0-9_]*(\.[a-zA-Z0-9_]+)+$/;
const SHA256_RE = /^([0-9A-Fa-f]{2}:){31}[0-9A-Fa-f]{2}$/;

export function normalizeSha256Fingerprint(raw: string): string | null {
  const cleaned = raw.trim().replace(/\s+/g, '');
  if (SHA256_RE.test(cleaned)) {
    return cleaned.toUpperCase();
  }
  const compact = cleaned.replace(/:/g, '');
  if (/^[0-9A-Fa-f]{64}$/.test(compact)) {
    const pairs: string[] = [];
    for (let i = 0; i < 64; i += 2) {
      pairs.push(compact.slice(i, i + 2).toUpperCase());
    }
    return pairs.join(':');
  }
  return null;
}

export function isValidAndroidPackageName(name: string): boolean {
  const clean = name.trim();
  return clean.length >= 3 && clean.length <= 150 && PACKAGE_NAME_RE.test(clean);
}

export function buildAssetLinksPayload(
  packageName: string,
  sha256Fingerprints: string[],
): { ok: true; entries: AssetLinksEntry[]; json: string } | { ok: false; error: string } {
  const pkg = packageName.trim();
  if (!isValidAndroidPackageName(pkg)) {
    return {
      ok: false,
      error: 'Nome pacchetto Android non valido (esempio corretto: run.cloud.giralaruota.twa).',
    };
  }
  const normalizedFps: string[] = [];
  for (const fp of sha256Fingerprints) {
    const norm = normalizeSha256Fingerprint(fp);
    if (!norm) {
      return {
        ok: false,
        error: 'Impronta SHA-256 non valida: incolla i 64 caratteri esadecimali separati da due punti (:).',
      };
    }
    if (!normalizedFps.includes(norm)) {
      normalizedFps.push(norm);
    }
  }
  if (normalizedFps.length === 0) {
    return { ok: false, error: 'Inserisci almeno una impronta SHA-256.' };
  }
  const entries: AssetLinksEntry[] = [
    {
      relation: ['delegate_permission/common.handle_all_urls'],
      target: {
        namespace: 'android_app',
        package_name: pkg,
        sha256_cert_fingerprints: normalizedFps,
      },
    },
  ];
  return {
    ok: true,
    entries,
    json: JSON.stringify(entries, null, 2) + '\n',
  };
}

export function parseAndNormalizeAssetLinksJson(
  rawJson: string,
): { ok: true; entries: AssetLinksEntry[]; json: string } | { ok: false; error: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson.trim());
  } catch {
    return { ok: false, error: 'Il testo incollato non è un file JSON valido.' };
  }
  if (!Array.isArray(parsed) || parsed.length === 0) {
    return {
      ok: false,
      error: 'Il file assetlinks.json deve contenere una lista non vuota [ { ... } ].',
    };
  }
  const normalizedEntries: AssetLinksEntry[] = [];
  for (const item of parsed) {
    if (!item || typeof item !== 'object') {
      return { ok: false, error: 'Ogni voce di assetlinks.json deve essere un oggetto JSON valido.' };
    }
    const obj = item as {
      relation?: unknown;
      target?: { namespace?: unknown; package_name?: unknown; sha256_cert_fingerprints?: unknown };
    };
    const pkg = typeof obj.target?.package_name === 'string' ? obj.target.package_name.trim() : '';
    const fps = Array.isArray(obj.target?.sha256_cert_fingerprints)
      ? obj.target.sha256_cert_fingerprints.filter((x): x is string => typeof x === 'string')
      : [];
    const built = buildAssetLinksPayload(pkg, fps);
    if (!built.ok) {
      return built;
    }
    const relations = Array.isArray(obj.relation)
      ? obj.relation.filter((r): r is string => typeof r === 'string' && r.trim().length > 0)
      : [];
    normalizedEntries.push({
      relation: relations.length ? relations : ['delegate_permission/common.handle_all_urls'],
      target: built.entries[0].target,
    });
  }
  return {
    ok: true,
    entries: normalizedEntries,
    json: JSON.stringify(normalizedEntries, null, 2) + '\n',
  };
}

export function formatPlayStoreCopyText(privacyUrl: string): string {
  const answers = PLAY_STORE_LISTING.questionnaireAnswers
    .map(item => `- ${item.question}: ${item.answer}`)
    .join('\n');

  return `=== SCHEDA GOOGLE PLAY STORE — GIRA LA RUOTA ===

1. NOME APP (max 30 caratteri):
${PLAY_STORE_LISTING.appName}

2. BREVE DESCRIZIONE (max 80 caratteri):
${PLAY_STORE_LISTING.shortDescription}

3. DESCRIZIONE COMPLETA:
${PLAY_STORE_LISTING.fullDescription}

4. CATEGORIA & CLASSIFICAZIONE:
- Categoria: ${PLAY_STORE_LISTING.category}
- Classificazione età attesa: ${PLAY_STORE_LISTING.contentRating}
- Email di contatto sviluppatore: ${PLAY_STORE_CONTACT_EMAIL}
- URL Privacy Policy: ${privacyUrl}

5. RISPOSTE QUESTIONARI GOOGLE PLAY CONSOLE:
${answers}
`;
}

export async function buildPlayStoreKitZip(opts: {
  privacyUrl: string;
  fetchAssetBytes: (url: string) => Promise<Uint8Array | null>;
}): Promise<{ zipBytes: Uint8Array; imageCount: number }> {
  const files: Record<string, Uint8Array> = {};
  let imageCount = 0;

  for (const asset of PLAY_STORE_ASSETS) {
    const bytes = await opts.fetchAssetBytes(asset.url);
    if (bytes && bytes.length > 0) {
      files[`immagini/${asset.filename}`] = bytes;
      imageCount++;
    }
  }

  files['scheda_play_store.txt'] = strToU8(formatPlayStoreCopyText(opts.privacyUrl));
  const zipBytes = zipSync(files, { level: 0 });
  return { zipBytes, imageCount };
}
