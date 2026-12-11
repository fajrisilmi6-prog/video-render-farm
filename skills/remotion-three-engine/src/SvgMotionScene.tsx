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

const valueAt = (frames: SvgKeyframe[], property: AnimatedProperty, frame: number): number => {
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
    const hasX = tracks.some((keyframe) => keyframe.x !== undefined);
    const hasY = tracks.some((keyframe) => keyframe.y !== undefined);
    const hasScale = tracks.some((keyframe) => keyframe.scale !== undefined);
    const hasRotate = tracks.some((keyframe) => keyframe.rotate !== undefined);
    const hasOpacity = tracks.some((keyframe) => keyframe.opacity !== undefined);

    // x/y are absolute for positioned SVG nodes; groups and paths use offsets.
    const supportsAbsolutePosition =
      node.type !== 'g' &&
      (Object.prototype.hasOwnProperty.call(attrs, 'x') ||
        Object.prototype.hasOwnProperty.call(attrs, 'y') ||
        Object.prototype.hasOwnProperty.call(attrs, 'cx') ||
        Object.prototype.hasOwnProperty.call(attrs, 'cy'));

    if (supportsAbsolutePosition) {
      if (hasX && Object.prototype.hasOwnProperty.call(attrs, 'x')) props.x = valueAt(tracks, 'x', frame);
      if (hasY && Object.prototype.hasOwnProperty.call(attrs, 'y')) props.y = valueAt(tracks, 'y', frame);
      if (hasX && Object.prototype.hasOwnProperty.call(attrs, 'cx')) props.cx = valueAt(tracks, 'x', frame);
      if (hasY && Object.prototype.hasOwnProperty.call(attrs, 'cy')) props.cy = valueAt(tracks, 'y', frame);
    }

    const transforms: string[] = [];
    if (!supportsAbsolutePosition && (hasX || hasY)) {
      transforms.push('translate(' + (hasX ? valueAt(tracks, 'x', frame) : 0) + ' ' + (hasY ? valueAt(tracks, 'y', frame) : 0) + ')');
    }
    if (hasRotate) transforms.push('rotate(' + valueAt(tracks, 'rotate', frame) + ')');
    if (hasScale) transforms.push('scale(' + valueAt(tracks, 'scale', frame) + ')');
    if (transforms.length > 0) props.transform = [attrs.transform, ...transforms].filter(Boolean).join(' ');
    if (hasOpacity) props.opacity = valueAt(tracks, 'opacity', frame);
  }

  const children = [
    ...(node.text !== undefined ? [node.text] : []),
    ...(node.children ?? []).map((child) => renderNode(child, frame)),
  ];
  return createElement(node.type as React.ElementType, props as any, ...children);
};

/** Frame-deterministic declarative SVG renderer for Remotion. */
export const SvgMotionScene: React.FC<{scene: SvgMotionSceneData}> = ({scene}) => {
  const frame = useCurrentFrame();
  if (!scene || scene.version !== 1 || !Array.isArray(scene.elements) || scene.elements.length === 0) return null;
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
