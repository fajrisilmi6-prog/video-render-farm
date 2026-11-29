export type WordTiming = {
  text: string;
  start_ms: number;
  end_ms: number;
  scene_id: string;
};

export type SceneTiming = {
  id: string;
  start_frame: number;
  end_frame: number;
  duration_frames: number;
};

export type JobSegment = {
  id: string;
  text: string;
  character?: "kid" | "adult" | "townsfolk";
};

export type CartoonJob = {
  title?: string;
  voice?: string;
  gap_seconds?: number;
  segments: JobSegment[];
};
