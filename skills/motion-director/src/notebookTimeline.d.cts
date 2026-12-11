import type {WordTimestamp} from './types';

export function cueFrame(words: WordTimestamp[], phrase: string, sceneStartMs: number, fps: number): number | null;
export function captionAt(words: WordTimestamp[], tMs: number, size?: number): {words: WordTimestamp[]; active: number};
