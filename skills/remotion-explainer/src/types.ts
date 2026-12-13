export type SceneType =
  | 'checklist_card'
  | 'phone_mockup'
  | 'code_card'
  | 'cta_profile'
  | 'dark_impact'
  | 'visual_diagram'
  | 'chat_bubble'
  | 'profile_card';

export type ThemeName = 'light' | 'dark';
export type Expression = 'idle' | 'thinking' | 'happy' | 'alert';

export type ChecklistItem = {
  label: string;
  checked: boolean;
  tag?: string;
};

export interface RemotionDiagramNode {
  id: string;
  label: string;
  icon?: string;
  color?: string;
}

export interface RemotionDiagram {
  title?: string;
  nodes: RemotionDiagramNode[];
  flowLabel?: string;
}

export interface RemotionChatMessage {
  sender: string;
  handle?: string;
  time?: string;
  text: string;
  badgeColor?: string;
  reaction?: string;
}

export interface RemotionChatThread {
  channel?: string;
  messages: RemotionChatMessage[];
}

export interface RemotionProfile {
  name: string;
  title?: string;
  handle?: string;
  url?: string;
  bio?: string;
  /** Path relatif di public/ engine, mis. profile-mhfajri.jpg */
  photo?: string;
  ctaButton?: string;
  ctaSubtext?: string;
}

export interface RemotionCursorAnimation {
  startPoint: {x: number; y: number};
  endPoint: {x: number; y: number};
  clickFrame?: number;
}

export interface RemotionCTA {
  action?: string;
  target?: string;
  cursorAnimation?: RemotionCursorAnimation;
}

export type RemotionChecklistItems = Array<string | ChecklistItem>;

export type RemotionScene = {
  type: SceneType;
  theme: ThemeName;

  // legacy fields (remotion_job.json lama)
  title?: string;
  narration: string;
  expression?: Expression;
  badge?: string;
  items?: RemotionChecklistItems;
  lines?: string[];
  status?: 'success' | 'fail';
  highlightSafeZone?: boolean;
  profile?: RemotionProfile;
  cta?: string;

  // neobrutalism (DESIGN_BRIEF) fields
  context?: string;
  keyword?: string;
  cardTitle?: string;
  avatarMode?:
    | 'center_big'
    | 'corner_bottom_right'
    | 'corner_bottom_left'
    | 'reaction';
  heroWords?: string[];
  accentWordIndex?: number;
  microMotion?: Record<string, unknown>;

  diagram?: RemotionDiagram;
  chat?: RemotionChatThread;
  // profile_card
  profileCard?: RemotionProfile;
  ctaCard?: RemotionCTA;

  // injected by generator
  startMs: number;
  endMs: number;
};

export interface WordTimestamp {
  text: string;
  start_ms: number;
  end_ms: number;
  scene_index: number;
  scene_start_ms: number;
  scene_end_ms: number;
}

// ---- Mode notebook (doodle render-themed, gaya Buku Sketsa) ----
// Narasi BEBAS per job (berita apa pun); katalog stiker/animasi di bawah adalah
// TEMA RENDER. Setiap stiker WAJIB punya triggerWord yang muncul persis di
// narasi scene-nya — validator menolak stiker yatim. Posisi diisi engine.

export type NotebookPose = 'idle' | 'shrug' | 'bored' | 'point' | 'surprised' | 'happy';

export type NotebookStickerKind =
  | 'speech_bubble'
  | 'progress_bar'
  | 'percent'
  | 'clock'
  | 'notification'
  | 'error_x'
  | 'checklist'
  | 'gear'
  | 'folder'
  | 'search'
  | 'play_button'
  | 'filmstrip'
  | 'code_terminal'
  | 'lightbulb'
  | 'question'
  | 'arrow'
  | 'star_burst'
  | 'thumbs_up'
  | 'hourglass'
  | 'server';

export type NotebookSticker = {
  id: string;
  kind: NotebookStickerKind;
  /** Kata persis di narration scene ini; stiker muncul saat kata itu diucapkan. */
  triggerWord: string;
  /** Teks kecil di stiker (label, angka persen, kode error, dll). */
  label?: string;
  /** Kata kunci yang disorot highlighter di dalam bubble (mis. kata kunci kalimat). */
  highlightWord?: string;
};

export type NotebookScene = {
  /** Tape label seri di pojok kanan atas, mis. "RENDER" / "DEADLINE". */
  tape?: string;
  /** Judul marker besar di bawah tape; default = title job. */
  title?: string;
  narration: string;
  pose?: NotebookPose;
  stickers: NotebookSticker[];
  /** startMs/endMs disuntik generator VO. */
  startMs: number;
  endMs: number;
};

export type NotebookProps = {
  title: string;
  /** Handle watermark + CTA. Default @mhfajri_silmi dari engine. */
  handle?: string;
  fps: number;
  width: number;
  height: number;
  audioDuration: number;
  scenes: NotebookScene[];
  wordTimestamps: WordTimestamp[];
};

export type ExplainerTopBar = {
  title: string;
  badge: string;
  liveDot?: boolean;
};

export type ExplainerProps = {
  title: string;
  voice: string;
  fps: number;
  width: number;
  height: number;
  audioDuration: number;
  scenes: RemotionScene[];
  wordTimestamps: WordTimestamp[];
  topBar?: ExplainerTopBar;
};
