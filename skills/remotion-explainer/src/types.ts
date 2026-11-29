export type SceneType =
  | 'checklist_card'
  | 'phone_mockup'
  | 'code_card'
  | 'cta_profile';

export type ThemeName = 'light' | 'dark';

export type Expression = 'idle' | 'thinking' | 'happy' | 'alert';

export interface RemotionScene {
  type: SceneType;
  theme: ThemeName;
  title: string;
  narration: string;
  expression?: Expression;
  badge?: string;
  items?: string[];
  lines?: string[];
  status?: 'success' | 'fail';
  highlightSafeZone?: boolean;
  profile?: {
    name: string;
    handle: string;
    bio?: string;
  };
  cta?: string;
  startMs: number;
  endMs: number;
}

export interface WordTimestamp {
  text: string;
  start_ms: number;
  end_ms: number;
  scene_index: number;
  scene_start_ms: number;
  scene_end_ms: number;
}

export interface ExplainerProps {
  title: string;
  voice: string;
  fps: number;
  width: number;
  height: number;
  audioDuration: number;
  scenes: RemotionScene[];
  wordTimestamps: WordTimestamp[];
}
