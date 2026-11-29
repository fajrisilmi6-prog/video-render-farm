import React, {useEffect, useState} from "react";
import {AbsoluteFill, continueRender, delayRender, staticFile, useCurrentFrame, useVideoConfig} from "remotion";
import {ThreeCanvas} from "@remotion/three";
// @react-three/postprocessing tetap DI-PIN 3.0.4 di package.json sesuai DESIGN.md.
// Depth-of-field ringan memakai fog deterministik di ActiveScene, TANPA EffectComposer
// (dilarang oleh aturan remotion-three-dynamic, dan blank pada --gl=angle).
import ActiveScene from "./ActiveScene";
import type {CartoonJob, SceneTiming, WordTiming} from "./types";

type Bundle = {job: CartoonJob; words: WordTiming[]; timings: SceneTiming[]};

const readJson = async <T,>(name: string): Promise<T> => {
  const response = await fetch(staticFile(name));
  if (!response.ok) throw new Error(`Gagal memuat ${name}: HTTP ${response.status}`);
  return (await response.json()) as T;
};

const fallback: Bundle = {
  job: {title: "Cartoon 3D Short", segments: [{id: "scene", text: ""}]},
  words: [],
  timings: [{id: "scene", start_frame: 0, end_frame: 900, duration_frames: 900}],
};

export const MainComposition: React.FC = () => {
  const frame = useCurrentFrame();
  const {durationInFrames, fps, width, height} = useVideoConfig();
  const [bundle, setBundle] = useState<Bundle | null>(null);
  const [handle] = useState(() => delayRender("cartoon-3d bundle"));

  useEffect(() => {
    let alive = true;
    Promise.all([
      readJson<CartoonJob>("cartoon_job.json"),
      readJson<WordTiming[]>("word_timestamps.json"),
      readJson<SceneTiming[]>("scene_timings.json"),
    ])
      .then(([job, words, timings]) => {
        if (!alive) return;
        setBundle({job, words, timings: timings.length ? timings : fallback.timings});
        continueRender(handle);
      })
      .catch((error) => {
        console.error(error);
        if (alive) setBundle(fallback);
        continueRender(handle);
      });
    return () => {alive = false;};
  }, [handle]);

  if (!bundle) return null;

  const ms = (frame / fps) * 1000;
  const visible = bundle.words.filter((word) => ms >= word.start_ms && ms < word.end_ms + 120);
  const window = bundle.words.filter((word) => ms >= word.start_ms - 2600 && ms <= word.end_ms + 160).slice(-7);
  const cta = frame >= durationInFrames - 45;

  return (
    <AbsoluteFill style={{backgroundColor: "#8fc9f2"}}>
      <ThreeCanvas
        width={width}
        height={height}
        dpr={1}
        gl={{antialias: false, stencil: false, powerPreference: "high-performance"}}
        camera={{fov: 42, near: 0.1, far: 100}}
      >
        <ActiveScene sceneTimings={bundle.timings} segments={bundle.job.segments ?? []} />
      </ThreeCanvas>

      {bundle.job.title ? (
        <div style={{position: "absolute", left: 56, top: 110, width: 864, color: "#fffdf4", fontSize: 44, fontWeight: 800, letterSpacing: "-0.03em", textShadow: "0 4px 16px rgba(20,15,28,.55)"}}>
          {bundle.job.title}
        </div>
      ) : null}

      <div style={{position: "absolute", left: 56, bottom: 400, width: 864, display: "flex", flexWrap: "wrap", gap: "0 14px", alignItems: "baseline", justifyContent: "center", textShadow: "0 3px 12px rgba(20,15,28,.85)"}}>
        {window.map((word, i) => {
          const active = visible.some((v) => v.start_ms === word.start_ms);
          return (
            <span key={`${word.scene_id}-${word.start_ms}-${i}`} style={{fontSize: 64, lineHeight: 1.16, fontWeight: 800, color: active ? "#ffd84d" : "#fffdf4", letterSpacing: "-0.02em"}}>
              {word.text}
            </span>
          );
        })}
      </div>

      {cta ? (
        <div style={{position: "absolute", left: 56, top: 760, width: 864, textAlign: "center", color: "#fffdf4"}}>
          <div style={{fontSize: 76, fontWeight: 800, letterSpacing: "-0.04em", textShadow: "0 6px 22px rgba(20,15,28,.6)"}}>@mhfajri_silmi</div>
          <div style={{marginTop: 12, fontSize: 34, opacity: 0.92}}>Muhammad Al-Fajri Silmi | AI Engineer</div>
          <div style={{marginTop: 6, fontSize: 30, opacity: 0.85}}>mhfajrisilmi.my.id</div>
        </div>
      ) : null}
    </AbsoluteFill>
  );
};
