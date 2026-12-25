type Lang = "it" | "en";

type Phase =
  | ""
  | "spin"
  | "cons"
  | "vow"
  | "sol"
  | "pen"
  | "turn"
  | "x"
  | "fast"
  | "fastrun"
  | "last"
  | "finalPick"
  | "finalReveal"
  | "finalWait"
  | "ultPick"
  | "ultSolve"
  | "expPick"
  | "reveal"
  | "review"
  | "prize"
  | "end"
  | "end2";

type SegmentValue = number | "PASSA" | "BANCAROTTA" | "JOLLY" | "EXPRESS";

type LeaderboardSortKey = "pts" | "wins" | "best" | "fp";

type MusicMode = "calm" | "susp";

interface PhraseText {
  it: string;
  en: string;
}

interface Phrase {
  id: string;
  tk?: string;
  k?: number | "f" | "a" | "e" | "u";
  em?: string;
  s?: string;
  w?: string;
  img?: string;
  t: PhraseText | string;
  n?: PhraseText | string;
  h?: PhraseText;
}

interface PoolPhrase extends Phrase {
  tk: string;
  tn: string;
  tx: string;
  nt: string;
  th: string;
  j?: number;
  lab?: string;
  tie?: boolean;
}

interface Topic {
  k: string;
  em: string;
  nm: PhraseText;
  srcs?: string[];
  ph: Phrase[];
  rep?: boolean;
  builtin?: boolean;
}

interface TopicOverride {
  em?: string;
  nm?: PhraseText | string;
  rep?: boolean;
}

interface PhraseOverride {
  t?: PhraseText | string;
  n?: PhraseText | string;
  th?: PhraseText | string;
  s?: string;
  w?: string;
  em?: string;
  del?: boolean;
}

interface CustomTopicDef {
  k: string;
  em: string;
  nm: PhraseText | string;
  ph?: Phrase[];
}

interface TileElement extends HTMLDivElement {
  rv?: boolean;
  wf?: boolean;
  wl?: boolean;
}

interface WheelSliceTransform {
  d: number;
  ro: number;
  sc: number;
  al: number;
}

interface WheelOptions {
  rot?: number;
  rim?: number;
  hub?: number;
  led?: number;
  w?: (i: number) => WheelSliceTransform;
}

interface SavedSetup {
  n: number;
  ns: string[];
  cp: boolean[];
  df: number;
}

interface GameState {
  n: number;
  nm: string[];
  cp: boolean[];
  df: number;
  mode: string;
  hum: string[];
  fill: boolean;
  note: string;
  i: number;
  cur: number;
  rs: number[];
  bank: number[];
  rw: number[];
  best: number[];
  fp: number[];
  fw: number[];
  jh: number;
  ja: boolean;
  can: boolean;
  spun: boolean;
  used: Set<string>;
  val: number;
  P: PoolPhrase[];
  F: PoolPhrase[];
  fi: number;
  txt?: string;
  ref?: PhraseText | string;
  lab?: string;
  fast?: boolean;
  ult?: boolean;
  done?: boolean;
  pen?: string;
  missMsg?: string;
  last?: boolean;
  tried?: Set<string>;
  solTried: Set<number>;
  passCount?: number;
  tiles?: TileElement[];
  prev?: Phase;
  pend?: string[];
  fq?: { c: number; v: number };
  fpos?: boolean;
  showAll?: boolean;
  ending?: boolean;
  out?: Set<number>;
  rv?: number;
  order?: number[];
  hid?: number;
  final?: boolean;
  w?: number;
  pz?: number[];
  sv?: boolean[];
  fails?: number;
  cho?: number | null;
  pzN?: number;
  rev?: Set<number>;
  tl?: number;
  tOn?: boolean;
  saved?: boolean;
  exp?: boolean;
  expRun?: boolean;
  expHits?: number;
  expNoConsSpoken?: boolean;
  ultTurns?: number;
  lastHits?: number;
  samiraCalls?: number;
  minus3Spoken?: boolean;
  lowTimeSpoken?: boolean;
  tie?: number[];
  tieRetry?: boolean;
  sp?: PoolPhrase;
  nextStarter?: number;
  roundStart?: number;
}

interface LeaderboardEntry {
  name: string;
  pts: number;
  games: number;
  wins: number;
  rw: number;
  best: number;
  fp: number;
  last: number;
}

type HistoryMap = Record<string, Record<string, number>>;

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  lang: string;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onstart: (() => void) | null;
  start: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

interface Window {
  webkitAudioContext?: typeof AudioContext;
  SpeechRecognition?: SpeechRecognitionCtor;
  webkitSpeechRecognition?: SpeechRecognitionCtor;
  _TPT?: number;
  _WNT?: number;
  _SDT?: number;
}

interface Document {
  webkitExitFullscreen?: () => Promise<void> | void;
}

interface HTMLElement {
  webkitRequestFullscreen?: () => Promise<void> | void;
}

declare const TOPICS: Topic[];
declare const THM: Record<string, [string, string]>;
declare const THEME: Record<string, string>;
declare const ENP: [string, string][];
declare const LET_IT: Record<string, number | string>;
declare const CPU: string[];

interface DonationMethod {
  id: string;
  kind: string;
  label: string;
  value: string;
  note?: string;
}

declare const DON_INIT: DonationMethod[];
declare const APP_LOCKED: boolean;

interface VoiceClip {
  data: string;
  dur?: number;
  ts?: number;
}

interface VoiceCue {
  id: string;
  cat: string;
  lab: string;
  txt: string;
  rx: RegExp;
  grp?: "host" | "samira" | "crowd";
  note?: string;
}

declare const VOICE_INIT: Record<string, VoiceClip>;
declare const VOICE_TXT_INIT: Record<string, string>;


