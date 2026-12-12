import React from 'react';
import {AbsoluteFill, Audio, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import ActiveScene from './ActiveScene';
import SvgMotionScene, {type SvgMotionSceneData} from './SvgMotionScene';
import Sketchbook from './Sketchbook';
import DioramaTeknoNews from './DioramaTeknoNews';
import svgSceneJson from '../public/job-assets/svg_scene.json';
import Cinematic3DVSCode from './Cinematic3DVSCode';
import sceneTimingsJson from '../public/scene_timings.json';
import wordTimestampsJson from '../public/word_timestamps.json';
import renderModeJson from '../public/render_mode.json';
import type {SceneTiming, ThreeProps, WordTimestamp} from './types';

const scenes = sceneTimingsJson as unknown as SceneTiming[];
const words = wordTimestampsJson as unknown as WordTimestamp[];
const svgScene = svgSceneJson as unknown as SvgMotionSceneData;
// Mode /lirik & /vscode: subtitle overlay WAJIB mati (lirik hanya di editor).
const renderMode = renderModeJson as {
  captions?: boolean;
  caption_accent?: string;
  caption_mode?: string;
  mode?: string;
  template?: string;
};
const captionsEnabled = renderMode.captions !== false && words.length > 0;
const captionMode = renderMode.caption_mode ?? 'bottom';
const captionAccent = renderMode.caption_accent ?? '#FACC15';
// Template terkunci Standar Visual B (data-driven dari src/data/songConfig.json).
const useCinematicTemplate = renderMode.template === 'cinematic_3d_vscode';
const useSketchbookTemplate = renderMode.template === 'sketchbook';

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

  // /lirik & /vscode: template Cinematic 3D VS Code (audio + end-card include).
  if (useCinematicTemplate) {
    return <Cinematic3DVSCode />;
  }
  if (useSketchbookTemplate) {
    return <Sketchbook scenes={scenes} words={words} captions={captionsEnabled} renderMode={renderMode.mode} />;
  }
  if (renderMode.template === 'diorama_tekno_news') {
    return <DioramaTeknoNews />;
  }

  const sceneIndex = findSceneIndex(scenes, frame);
  const activeScene = scenes[sceneIndex];
  const sceneWords = words.filter((word) => word.scene_id === activeScene?.id);
  const visibleWords = sceneWords.filter((word) => tMs >= word.start_ms);
  const activeIndex = visibleWords.length - 1;
  // Karaoke ringkas: hanya 5 kata terakhir yang tampil agar tidak terpotong
  // oleh tombol/caption platform di kanan dan tetap masuk safe zone.
  const MAX_VISIBLE_WORDS = 5;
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

      {/* Optional declarative SVG layer: vector titles, labels, diagrams and callouts. */}
      <SvgMotionScene scene={svgScene} />

      {/* CTA badge hanya segmen terakhir (2D overlay) */}
      {activeScene?.id === 'cta' ? (
        <div
          style={{
            position: 'absolute',
            left: 56,
            right: 56,
            bottom: 520,
            zIndex: 3,
            display: 'flex',
            justifyContent: 'center',
            pointerEvents: 'none',
          }}
        >
          <div
            style={{
              padding: '12px 20px',
              borderRadius: 999,
              background: 'rgba(255, 195, 74, 0.96)',
              border: '4px solid #d4a359',
              boxShadow: '0 18px 55px rgba(0,0,0,0.35)',
              fontFamily: 'DejaVu Sans, sans-serif',
              fontSize: 44,
              fontWeight: 900,
              color: '#1A1A1A',
              letterSpacing: '-0.03em',
              WebkitTextStroke: '3px rgba(0,0,0,0.12)',
              opacity: 0.92 + 0.08 * Math.sin((frame / fps) * Math.PI * 2),
              transform: 'translateZ(0)',
            }}
          >
            @mhfajri_silmi
          </div>
        </div>
      ) : null}

      {captionsEnabled && captionMode === 'top_one' ? (
        <div
          style={{
            position: 'absolute',
            top: 270,
            left: 0,
            right: 0,
            zIndex: 2,
            display: 'flex',
            justifyContent: 'center',
            pointerEvents: 'none',
          }}
        >
          {(() => {
            const activeWord =
              activeIndex >= 0 ? visibleWords[activeIndex] : undefined;
            const show =
              activeWord && tMs <= activeWord.end_ms + 120 ? activeWord : null;
            if (!show) return null;
            return (
              <div
                style={{
                  display: 'inline-block',
                  padding: '10px 26px',
                  borderRadius: 26,
                  background: 'rgba(52, 45, 50, 0.42)',
                  border: '2px solid rgba(255,255,255,0.22)',
                  boxShadow: '0 18px 50px rgba(0,0,0,0.28)',
                  fontFamily: 'DejaVu Sans, sans-serif',
                  fontSize: 58,
                  fontWeight: 800,
                  lineHeight: 1.12,
                  color: '#FFFFFF',
                  letterSpacing: '-0.02em',
                }}
              >
                <span style={{color: captionAccent}}>{show.text}</span>
              </div>
            );
          })()}
        </div>
      ) : null}

      {captionsEnabled && captionMode !== 'top_one' ? (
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
                color: active ? '#FACC15' : '#FFFFFF',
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
      ) : null}
    </AbsoluteFill>
  );
};
