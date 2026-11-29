export type SceneTiming = {
  id: string;
  start_frame: number;
  end_frame: number;
  duration_frames: number;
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
