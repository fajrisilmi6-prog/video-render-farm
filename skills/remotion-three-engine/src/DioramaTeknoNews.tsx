import React from 'react';
import {AbsoluteFill, Audio, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import ActiveScene from './ActiveScene';
import SvgMotionScene, {type SvgMotionSceneData} from './SvgMotionScene';
import sceneTimingsJson from '../public/scene_timings.json';
import wordTimestampsJson from '../public/word_timestamps.json';
import svgSceneJson from '../public/job-assets/svg_scene.json';
import type {SceneTiming, WordTimestamp, ThreeProps} from './types';

const scenes = sceneTimingsJson as unknown as SceneTiming[];
const words = wordTimestampsJson as unknown as WordTimestamp[];
const svgScene = svgSceneJson as unknown as SvgMotionSceneData;

type SceneCopy = {
  kicker: string;
  line1: string;
  line2: string;
  keyword: string;
  explainer: string;
};

const copyByScene: Record<string, SceneCopy> = {
  hook: {
    kicker: 'KABAR NASIONAL',
    line1: 'KURSI WAPRES',
    line2: 'RESMI TERISI',
    keyword: 'AMRAN SULAIMAN',
    explainer: 'Wakil Presiden RI untuk sisa masa jabatan 2024–2029',
  },
  mechanism: {
    kicker: 'PROSES PEMILIHAN',
    line1: 'BUKAN LEWAT',
    line2: 'PEMUNGUTAN SUARA',
    keyword: 'MUSYAWARAH MUFAKAT',
    explainer: 'Dua nama dibahas sebelum kesepakatan dicapai',
  },
  consensus: {
    kicker: 'DUA CALON',
    line1: 'SUGIONO',
    line2: 'PERSILAKAN AMRAN',
    keyword: 'JAGA SOLIDITAS',
    explainer: 'Ketua MPR menyampaikan penjelasan proses kesepakatan',
  },
  appointment: {
    kicker: 'DASAR PELANTIKAN',
    line1: 'KETETAPAN MPR',
    line2: 'NOMOR 5/2026',
    keyword: 'SUMPAH JABATAN',
    explainer: 'Amran mengucapkan sumpah di hadapan MPR',
  },
  cta: {
    kicker: 'MASA TUGAS',
    line1: 'HINGGA AKHIR',
    line2: 'MASA JABATAN',
    keyword: '2024–2029',
    explainer: 'Ikuti perkembangan berita Indonesia berikutnya',
  },
};

const findSceneIndex = (items: SceneTiming[], frame: number) => {
  if (items.length === 0) return 0;
  for (let i = 0; i < items.length; i += 1) {
    if (frame < items[i].end_frame) return i;
  }
  return items.length - 1;
};

const getCaptionChunk = (sceneWords: WordTimestamp[], timeMs: number) => {
  if (sceneWords.length === 0) return {words: [] as WordTimestamp[], active: -1};

  let active = sceneWords.findIndex((word) => timeMs >= word.start_ms && timeMs <= word.end_ms);
  if (active < 0) {
    for (let i = 0; i < sceneWords.length; i += 1) {
      if (sceneWords[i].start_ms <= timeMs) active = i;
    }
  }
  if (active < 0) active = 0;

  // Static chunk of four words: words stay in place while the orange highlight advances.
  const start = Math.floor(active / 4) * 4;
  return {words: sceneWords.slice(start, start + 4), active};
};

export const DioramaTeknoNews: React.FC<ThreeProps> = () => {
  const frame = useCurrentFrame();
  const {width, height, fps} = useVideoConfig();
  const timeMs = (frame / fps) * 1000;
  const sceneIndex = findSceneIndex(scenes, frame);
  const activeScene = scenes[sceneIndex];
  const meta = copyByScene[activeScene?.id] ?? copyByScene.hook;
  const sceneWords = words.filter((word) => word.scene_id === activeScene?.id);
  const caption = getCaptionChunk(sceneWords, timeMs);

  return (
    <AbsoluteFill
      style={{
        backgroundColor: '#F7F0DF',
        backgroundImage: 'radial-gradient(rgba(117, 91, 58, 0.24) 1.15px, transparent 1.15px)',
        backgroundSize: '24px 24px',
        overflow: 'hidden',
      }}
    >
      <Audio src={staticFile('vo.mp3')} />

      <ThreeCanvas
        width={width}
        height={height}
        camera={{fov: 48, position: [4.2, 4.0, 7.2]}}
        style={{position: 'absolute', inset: 0, backgroundColor: 'transparent'}}
      >
        <ActiveScene sceneTimings={scenes} />
      </ThreeCanvas>

      <div
        style={{
          position: 'absolute',
          inset: 0,
          zIndex: 2,
          pointerEvents: 'none',
        }}
      >
        <SvgMotionScene scene={svgScene} />
      </div>

      <div
        style={{
          position: 'absolute',
          top: 92,
          left: 66,
          right: 66,
          zIndex: 4,
          fontFamily: 'DejaVu Sans, sans-serif',
          color: '#242628',
        }}
      >
        <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between'}}>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              padding: '9px 17px',
              borderRadius: 999,
              background: '#24364A',
              color: '#FFF9EE',
              fontSize: 26,
              fontWeight: 900,
              letterSpacing: 1.5,
              boxShadow: '4px 4px 0 #242628',
            }}
          >
            {meta.kicker}
          </div>
          <div
            style={{
              fontSize: 22,
              fontWeight: 900,
              letterSpacing: 1,
              color: '#6E634F',
            }}
          >
            11 DES 2026
          </div>
        </div>

        <div style={{marginTop: 25, lineHeight: 0.94, letterSpacing: -3}}>
          <div style={{fontSize: 73, fontWeight: 900, color: '#252A2D'}}>
            {meta.line1}
          </div>
          <div style={{fontSize: 73, fontWeight: 900, color: '#E56E32', marginTop: 7}}>
            {meta.line2}
          </div>
        </div>

        <div
          style={{
            marginTop: 20,
            display: 'inline-flex',
            padding: '11px 19px',
            background: '#F6D18A',
            border: '3px solid #262626',
            borderRadius: 13,
            boxShadow: '5px 5px 0 #262626',
            fontSize: 29,
            fontWeight: 900,
            color: '#2B2A27',
            letterSpacing: 0.6,
          }}
        >
          {meta.keyword}
        </div>

        <div
          style={{
            marginTop: 16,
            fontSize: 24,
            fontWeight: 700,
            color: '#6A604F',
            maxWidth: 880,
          }}
        >
          {meta.explainer}
        </div>
      </div>

      <div
        style={{
          position: 'absolute',
          left: 80,
          right: 80,
          bottom: 250,
          zIndex: 5,
          minHeight: 96,
          boxSizing: 'border-box',
          padding: '17px 22px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexWrap: 'wrap',
          gap: 9,
          border: '4px solid #252A2D',
          borderRadius: 20,
          background: 'rgba(255, 251, 241, 0.96)',
          boxShadow: '8px 8px 0 #252A2D',
          fontFamily: 'DejaVu Sans, sans-serif',
        }}
      >
        {caption.words.map((word) => {
          const isActive = word === sceneWords[caption.active];
          return (
            <span
              key={word.start_ms + word.text}
              style={{
                display: 'inline-block',
                padding: '7px 10px',
                borderRadius: 8,
                background: isActive ? '#EB7836' : 'transparent',
                color: isActive ? '#FFFFFF' : '#29313A',
                fontSize: 37,
                fontWeight: 900,
                lineHeight: 1.15,
              }}
            >
              {word.text}
            </span>
          );
        })}
      </div>

      <div
        style={{
          position: 'absolute',
          left: 78,
          right: 78,
          bottom: 135,
          zIndex: 5,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          fontFamily: 'DejaVu Sans, sans-serif',
        }}
      >
        <div
          style={{
            padding: '10px 15px',
            borderRadius: 999,
            border: '2px solid #B7A98F',
            background: 'rgba(255,251,241,0.82)',
            color: '#6C604F',
            fontSize: 19,
            fontWeight: 800,
          }}
        >
          SUMBER: ANTARA · MPR RI
        </div>
        <div
          style={{
            padding: '10px 15px',
            borderRadius: 999,
            background: '#26394C',
            color: '#FFF8E9',
            fontSize: 21,
            fontWeight: 900,
            letterSpacing: 0.4,
          }}
        >
          @mhfajri_silmi
        </div>
      </div>
    </AbsoluteFill>
  );
};

export default DioramaTeknoNews;
