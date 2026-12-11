export type SceneKind =
  | 'kinetic_hook'
  | 'stat_reveal'
  | 'bullet_list'
  | 'split_compare'
  | 'process_flow'
  | 'quote_card'
  | 'cta_follow';

export type TransitionKind = 'fade' | 'slide' | 'whip' | 'zoom';

export type ThemeId =
  | 'brand_lime'
  | 'midnight_lime'
  | 'candy_pop'
  | 'mono_editorial'
  | 'buku_sketcha';

/** Mood stick figure untuk tema buku_sketcha (notebook doodle). */
export type NotebookMood = 'neutral' | 'worried' | 'thinking' | 'surprised' | 'stressed';

export type NotebookElement =
  | 'alarm_clock'
  | 'laptop'
  | 'magnifier'
  | 'notification'
  | 'loading_ring'
  | 'filmstrip';

/** Ilustrasi notebook per-scene: data, bukan kode. Elemen di-gambar engine deterministik dari frame. */
export type NotebookIllustration = {
  mood?: NotebookMood;
  activeMood?: NotebookMood;
  elements?: NotebookElement[];
  page?: number;
  reveal?: Partial<Record<NotebookElement | 'bubble' | 'box', string>>;
  /** Teks kecil di bawah ikon, per elemen. Bila absent, ikon digambar tanpa label. */
  labels?: Partial<Record<NotebookElement, string>>;
  bubble?: {type: 'speech' | 'thought'; lines: string[]; icon?: NotebookElement};
  box?: {title: string; desc?: string; circledWord?: string};
};

export type SceneBase = {
  id: string;
  kind: SceneKind;
  narration: string;
  title?: string;
  kicker?: string;
  transition?: TransitionKind;
  accentWord?: string;
  /** Hanya tema buku_sketcha; scene generik mengabaikannya. */
  illustration?: NotebookIllustration;
  /** Diisi generator audio-first. */
  startMs?: number;
  endMs?: number;
};

export type KineticHookScene = SceneBase & {
  kind: 'kinetic_hook';
  words: string[];
  sub?: string;
};

export type StatRevealScene = SceneBase & {
  kind: 'stat_reveal';
  value: string;
  unit?: string;
  label: string;
  note?: string;
};

export type BulletListScene = SceneBase & {
  kind: 'bullet_list';
  items: {title: string; desc?: string}[];
  title: string;
};

export type SplitCompareScene = SceneBase & {
  kind: 'split_compare';
  left: {label: string; items: string[]};
  right: {label: string; items: string[]};
  winner?: 'left' | 'right';
};

export type ProcessFlowScene = SceneBase & {
  kind: 'process_flow';
  steps: {title: string; desc?: string}[];
  title: string;
};

export type QuoteCardScene = SceneBase & {
  kind: 'quote_card';
  quote: string;
  source: string;
  context?: string;
};

export type CtaFollowScene = SceneBase & {
  kind: 'cta_follow';
  name: string;
  handle: string;
  role?: string;
  url?: string;
  button?: string;
};

export type DirectorScene =
  | KineticHookScene
  | StatRevealScene
  | BulletListScene
  | SplitCompareScene
  | ProcessFlowScene
  | QuoteCardScene
  | CtaFollowScene;

export type WordTimestamp = {
  text: string;
  start_ms: number;
  end_ms: number;
  scene_index: number;
  scene_start_ms: number;
  scene_end_ms: number;
};

export type MotionJobProps = {
  title: string;
  fps: number;
  width: number;
  height: number;
  audioDuration: number;
  themeId: ThemeId;
  scenes: DirectorScene[];
  wordTimestamps: WordTimestamp[];
  voice?: string;
  /** Nama variation dari director plan; hanya metadata audit. */
  variation?: string;
  sources?: string[];
};

export type DirectorPlan = {
  version: 1;
  title: string;
  theme_id: ThemeId;
  variation?: string;
  voice?: string;
  gap_seconds?: number;
  sources?: string[];
  scenes: DirectorScene[];
};
