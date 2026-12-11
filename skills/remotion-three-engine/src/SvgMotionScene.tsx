import React, {createElement} from 'react';
import {useCurrentFrame} from 'remotion';

type SvgScalar = string | number | boolean;

type SvgKeyframe = {
  frame: number;
  x?: number;
  y?: number;
  scale?: number;
  rotate?: number;
  opacity?: number;
};

export type SvgMotionNode = {
  id: string;
  type: 'g' | 'rect' | 'circle' | 'ellipse' | 'line' | 'path' | 'polygon' | 'polyline' | 'text' | 'defs' | 'linearGradient' | 'radialGradient' | 'stop' | 'clipPath';
  attrs?: Record<string, SvgScalar>;
  text?: string;
  children?: SvgMotionNode[];
  keyframes?: SvgKeyframe[];
};

export type SvgMotionSceneData = {
  version: 1;
  viewBox?: string;
  width?: number;
  height?: number;
  durationFrames?: number;
  elements: SvgMotionNode[];
};

type AnimatedProperty = 'x' | 'y' | 'scale' | 'rotate' | 'opacity';

const defaultValues: Record<AnimatedProperty, number> = {
  x: 0,
  y: 0,
  scale: 1,
  rotate: 0,
  opacity: 1,
};

const valueAt = (
  frames: SvgKeyframe[],
  property: AnimatedProperty,
  frame: number,
): number => {
  if (frames.length === 0) return defaultValues[property];
  const sorted = [...frames].sort((a, b) => a.frame - b.frame);
  let previousFrame = sorted[0];
  let previousValue = previousFrame[property] ?? defaultValues[property];

  if (frame <= previousFrame.frame) return previousValue;

  for (let index = 1; index < sorted.length; index += 1) {
    const nextFrame = sorted[index];
    const nextValue = nextFrame[property] ?? previousValue;
    if (frame <= nextFrame.frame) {
      const span = Math.max(1, nextFrame.frame - previousFrame.frame);
      const progress = Math.max(0, Math.min(1, (frame - previousFrame.frame) / span));
      return previousValue + (nextValue - previousValue) * progress;
    }
    previousFrame = nextFrame;
    previousValue = nextValue;
  }
  return previousValue;
};

const safeAttributes = (attrs: Record<string, SvgScalar> = {}) => {
  const safe: Record<string, SvgScalar> = {};
  for (const [key, value] of Object.entries(attrs)) {
    // Job-authored SVG is declarative only: no event handlers, script URLs or HTML injection.
    if (/^on/i.test(key) || key === 'dangerouslySetInnerHTML' || key === 'style' || key === 'href' || key === 'xlinkHref') continue;
    if (typeof value === 'string' && (/^\s*javascript:/i.test(value) || /url\((?!\s*#)/i.test(value))) continue;
    safe[key] = value;
  }
  return safe;
};

const renderNode = (node: SvgMotionNode, frame: number): React.ReactNode => {
  const attrs = safeAttributes(node.attrs);
  const props: Record<string, unknown> = {...attrs, key: node.id};
  const tracks = node.keyframes ?? [];

  if (tracks.length > 0) {
    const x = valueAt(tracks, 'x', frame);
    const y = valueAt(tracks, 'y', frame);
    const scale = valueAt(tracks, 'scale', frame);
    const rotate = valueAt(tracks, 'rotate', frame);
    props.transform = [attrs.transform, `translate(${x} ${y}) rotate(${rotate}) scale(${scale})`]
      .filter(Boolean)
      .join(' ');
    if (tracks.some((keyframe) => keyframe.opacity !== undefined)) {
      props.opacity = valueAt(tracks, 'opacity', frame);
    }
  }

  const children = [
    ...(node.text !== undefined ? [node.text] : []),
    ...(node.children ?? []).map((child) => renderNode(child, frame)),
  ];

  return createElement(node.type as React.ElementType, props as any, ...children);
};

/**
 * Renders a declarative SVG scene at the current Remotion frame.
 * Motion is evaluated from explicit keyframes, so seeking and parallel rendering
 * produce the same result for a given frame. No CSS/SMIL runtime animation is used.
 */
export const SvgMotionScene: React.FC<{scene: SvgMotionSceneData}> = ({scene}) => {
  const frame = useCurrentFrame();
  if (!scene || scene.version !== 1 || !Array.isArray(scene.elements) || scene.elements.length === 0) {
    return null;
  }

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={scene.viewBox ?? '0 0 1080 1920'}
      width={scene.width ?? 1080}
      height={scene.height ?? 1920}
      preserveAspectRatio="xMidYMid meet"
      style={{position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', overflow: 'visible'}}
      aria-hidden="true"
    >
      {scene.elements.map((node) => renderNode(node, frame))}
    </svg>
  );
};

export default SvgMotionScene;
