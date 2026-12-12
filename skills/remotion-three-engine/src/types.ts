export type SceneTiming = {
  id: string;
  start_frame: number;
  end_frame: number;
  duration_frames: number;
  // Metadata visual opsional untuk template sketchbook (generik, data-driven).
  // Diisi gen_three_vo.py dari narration.json bila segmen menyediakannya.
  // Tanpa field ini renderer menurunkan judul/tag/doodle dari teks segmen.
  title?: string;
  tag?: string;
  page?: number;
  kind?: 'hook' | 'problem' | 'oldway' | 'solution' | 'cta' | 'explain';
  mood?: 'surprised' | 'worried' | 'neutral' | 'thinking';
  doodles?: string[];
  bubble_lines?: string[];
  bubble_kind?: 'speech' | 'thought';
  cta_lines?: string[];
  checklist?: string[];
  handle?: string;
  typed_text?: string;
};

export type WordTimestamp = {
  text: string;
  start_ms: number;
  end_ms: number;
  scene_id: string;
};

export type ThreeProps = {
  fps?: number;
  width?: number;
  height?: number;
};
