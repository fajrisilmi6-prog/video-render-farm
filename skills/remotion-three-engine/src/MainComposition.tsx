import React from 'react';
import {AbsoluteFill, Audio, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import ActiveScene from './ActiveScene';
import sceneTimingsJson from '../public/scene_timings.json';
import wordTimestampsJson from '../public/word_timestamps.json';
import type {SceneTiming, ThreeProps, WordTimestamp} from './types';

const scenes = sceneTimingsJson as unknown as SceneTiming[];
const words = wordTimestampsJson as unknown as WordTimestamp[];

const findSceneIndex = (items: SceneTiming[], frame: number) => {
  if (items.length === 0) return 0;
  for (let i = 0; i < items.length; i += 1) {
    if (frame < items[i].end_frame) return i;
  }
  return items.length - 1;
};

export const MainComposition: React.FC<ThreeProps> = () => {
  const frame = useCurrentFrame();
  const {width, height, fps} = useVideoConfig();
  const tMs = (frame / fps) * 1000;

  const sceneIndex = findSceneIndex(scenes, frame);
  const activeScene = scenes[sceneIndex];
  const sceneWords = words.filter((word) => word.scene_id === activeScene?.id);
  const visibleWords = sceneWords.filter((word) => tMs >= word.start_ms);
  const activeIndex = visibleWords.length - 1;
  // Karaoke ringkas: hanya 7 kata terakhir yang tampil agar tidak terpotong
  // oleh tombol/caption platform di kanan dan tetap masuk safe zone.
  const MAX_VISIBLE_WORDS = 6;
  const recentWords = visibleWords.slice(-MAX_VISIBLE_WORDS);
  const firstRecentIndex = visibleWords.length - recentWords.length;

  return (
    <AbsoluteFill style={{backgroundColor: '#0B1020'}}>
      <Audio src={staticFile('vo.mp3')} />

      <ThreeCanvas
        width={width}
        height={height}
        camera={{fov: 55, position: [0, 1.4, 6.5]}}
        style={{backgroundColor: '#0B1020'}}
      >
        <ActiveScene sceneTimings={scenes} />
      </ThreeCanvas>

      <div
        style={{
          position: 'absolute',
          left: 60,
          width: 820,
          bottom: 340,
          zIndex: 2,
          textAlign: 'center',
          padding: '18px 22px',
          borderRadius: 24,
          background: 'rgba(5, 7, 12, 0.34)',
          boxShadow: '0 18px 50px rgba(0,0,0,0.28)',
          boxSizing: 'border-box',
          display: 'flex',
          justifyContent: 'center',
          flexWrap: 'wrap',
          gap: 6,
          maxWidth: '100%',
        }}
      >
        {recentWords.map((word, index) => {
          const active =
            firstRecentIndex + index === activeIndex && tMs <= word.end_ms + 100;
          return (
            <span
              key={`${word.scene_id}-${word.start_ms}-${word.text}`}
              style={{
                margin: '0 6px',
                fontFamily: 'DejaVu Sans, sans-serif',
                fontSize: active ? 46 : 40,
                fontWeight: active ? 800 : 700,
                lineHeight: 1.28,
                whiteSpace: 'normal',
                overflowWrap: 'normal',
                color: active ? '#FFD84D' : '#FFFFFF',
                WebkitTextStroke: '3px #05070C',
                textShadow: '0 5px 0 #05070C, 0 0 22px rgba(0,0,0,0.95)',
                opacity: active ? 1 : 0.86,
              }}
            >
              {word.text}
            </span>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};
