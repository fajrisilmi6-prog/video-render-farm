import React from 'react';
import {spring} from 'remotion';
import {jakarta, jetbrainsMono} from './fonts';
import {Badge, Kicker, cardBase, clamp01, easeOut, enter} from './primitives';
import type {MotionTheme} from './theme';
import type {DirectorScene} from './types';

export type SceneCtx = {
  frame: number;
  fps: number;
  durationInFrames: number;
  theme: MotionTheme;
  scene: DirectorScene;
};

const frameOf = (ctx: SceneCtx) => ctx.frame;

export const KineticHook: React.FC<SceneCtx & {scene: Extract<DirectorScene, {kind: 'kinetic_hook'}>}> = (ctx) => {
  const {theme, scene} = ctx;
  const words = scene.words.length ? scene.words : (scene.title || '').split(' ');
  return (
    <div style={{position: 'absolute', left: 90, right: 90, top: 380}}>
      <Badge text={scene.kicker ?? 'HARUS TAHU'} theme={theme} mono={jetbrainsMono} />
      <div style={{marginTop: 62, display: 'flex', flexDirection: 'column', gap: 8}}>
        {words.map((word, i) => {
          const p = easeOut(enter(frameOf(ctx), ctx.fps, 5 + i * 5, 14));
          const accented = scene.accentWord && word.toLowerCase() === scene.accentWord.toLowerCase();
          return (
            <div
              key={`${word}-${i}`}
              style={{
                fontFamily: jakarta,
                fontWeight: 900,
                fontSize: words.length > 4 ? 104 : 122,
                lineHeight: 0.98,
                letterSpacing: '-0.055em',
                color: accented ? theme.accent : theme.ink,
                textTransform: 'uppercase',
                opacity: p,
                transform: `translateY(${(1 - p) * 54}px) rotate(${(1 - p) * -2}deg)`,
                transformOrigin: 'left center',
              }}
            >
              {word}
            </div>
          );
        })}
      </div>
      {scene.sub ? (
        <div
          style={{
            marginTop: 48,
            maxWidth: 760,
            fontSize: 34,
            lineHeight: 1.35,
            fontWeight: 600,
            color: theme.muted,
            opacity: easeOut(enter(frameOf(ctx), ctx.fps, 18 + words.length * 5)),
          }}
        >
          {scene.sub}
        </div>
      ) : null}
    </div>
  );
};

export const StatReveal: React.FC<SceneCtx & {scene: Extract<DirectorScene, {kind: 'stat_reveal'}>}> = (ctx) => {
  const {theme, scene} = ctx;
  const p = easeOut(enter(frameOf(ctx), ctx.fps, 2));
  const count = Math.round(p * 100);
  return (
    <div style={{position: 'absolute', left: 90, right: 90, top: 390}}>
      <Badge text={scene.kicker ?? 'ANGKA PENTING'} theme={theme} mono={jetbrainsMono} />
      <div
        style={{
          marginTop: 64,
          ...cardBase(theme),
          padding: '62px 46px',
          transform: `translateY(${(1 - p) * 70}px) scale(${0.94 + p * 0.06})`,
          opacity: p,
        }}
      >
        <div style={{display: 'flex', alignItems: 'baseline', gap: 16, flexWrap: 'wrap'}}>
          <span
            style={{
              fontFamily: jakarta,
              fontWeight: 900,
              fontSize: scene.value.length > 5 ? 118 : 156,
              letterSpacing: '-0.07em',
              lineHeight: 1,
              color: theme.ink,
            }}
          >
            {scene.value}
          </span>
          {scene.unit ? (
            <span style={{fontFamily: jakarta, fontWeight: 800, fontSize: 54, color: theme.accent}}>
              {scene.unit}
            </span>
          ) : null}
        </div>
        <div
          style={{
            marginTop: 34,
            height: 18,
            width: `${count}%`,
            maxWidth: '100%',
            background: theme.accent,
            borderRadius: 999,
            border: `2px solid ${theme.border}`,
          }}
        />
        <div style={{marginTop: 32, fontFamily: jakarta, fontWeight: 800, fontSize: 43, lineHeight: 1.18, color: theme.ink}}>
          {scene.label}
        </div>
        {scene.note ? (
          <div style={{marginTop: 18, fontFamily: jakarta, fontWeight: 600, fontSize: 28, lineHeight: 1.35, color: theme.muted}}>
            {scene.note}
          </div>
        ) : null}
      </div>
    </div>
  );
};

export const BulletList: React.FC<SceneCtx & {scene: Extract<DirectorScene, {kind: 'bullet_list'}>}> = (ctx) => {
  const {theme, scene} = ctx;
  return (
    <div style={{position: 'absolute', left: 90, right: 90, top: 350}}>
      <Badge text={scene.kicker ?? 'POIN UTAMA'} theme={theme} mono={jetbrainsMono} />
      <div style={{marginTop: 36, fontFamily: jakarta, fontWeight: 900, fontSize: 72, lineHeight: 1.03, letterSpacing: '-0.045em', color: theme.ink}}>
        {scene.title}
      </div>
      <div style={{marginTop: 44, display: 'flex', flexDirection: 'column', gap: 24}}>
        {scene.items.map((item, i) => {
          const p = easeOut(enter(frameOf(ctx), ctx.fps, 12 + i * 8, 17));
          return (
            <div
              key={`${item.title}-${i}`}
              style={{
                ...cardBase(theme),
                padding: '28px 30px',
                display: 'flex',
                gap: 24,
                alignItems: 'flex-start',
                opacity: p,
                transform: `translateX(${(1 - p) * 110}px)`,
              }}
            >
              <div
                style={{
                  flexShrink: 0,
                  width: 58,
                  height: 58,
                  borderRadius: 18,
                  background: theme.accent,
                  border: `2px solid ${theme.border}`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontFamily: jetbrainsMono,
                  fontWeight: 800,
                  fontSize: 28,
                  color: theme.accentInk,
                }}
              >
                {i + 1}
              </div>
              <div>
                <div style={{fontFamily: jakarta, fontWeight: 800, fontSize: 37, lineHeight: 1.16, color: theme.ink}}>
                  {item.title}
                </div>
                {item.desc ? (
                  <div style={{marginTop: 8, fontFamily: jakarta, fontWeight: 600, fontSize: 27, lineHeight: 1.3, color: theme.muted}}>
                    {item.desc}
                  </div>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const SplitCompare: React.FC<SceneCtx & {scene: Extract<DirectorScene, {kind: 'split_compare'}>}> = (ctx) => {
  const {theme, scene} = ctx;
  const side = (data: {label: string; items: string[]}, right: boolean) => {
    const p = easeOut(enter(frameOf(ctx), ctx.fps, right ? 12 : 4));
    const win = scene.winner === (right ? 'right' : 'left');
    return (
      <div
        style={{
          ...cardBase(theme),
          padding: 30,
          minHeight: 610,
          opacity: p,
          transform: `translateX(${(1 - p) * (right ? 100 : -100)}px)`,
          borderColor: win ? theme.accent : theme.border,
        }}
      >
        <div
          style={{
            padding: '14px 16px',
            borderRadius: 14,
            background: win ? theme.accent : theme.soft,
            color: win ? theme.accentInk : theme.ink,
            fontFamily: jakarta,
            fontWeight: 900,
            fontSize: 31,
            textAlign: 'center',
          }}
        >
          {data.label}
        </div>
        <div style={{marginTop: 28, display: 'flex', flexDirection: 'column', gap: 20}}>
          {data.items.map((text, i) => (
            <div key={`${text}-${i}`} style={{display: 'flex', gap: 14, alignItems: 'flex-start'}}>
              <div style={{width: 13, height: 13, borderRadius: 999, background: theme.accent, marginTop: 13, flexShrink: 0}} />
              <div style={{fontFamily: jakarta, fontWeight: 700, fontSize: 29, lineHeight: 1.25, color: theme.ink}}>
                {text}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  };
  return (
    <div style={{position: 'absolute', left: 80, right: 80, top: 350}}>
      <Badge text={scene.kicker ?? 'PERBANDINGAN'} theme={theme} mono={jetbrainsMono} />
      <div style={{marginTop: 34, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 22}}>
        {side(scene.left, false)}
        {side(scene.right, true)}
      </div>
    </div>
  );
};

export const ProcessFlow: React.FC<SceneCtx & {scene: Extract<DirectorScene, {kind: 'process_flow'}>}> = (ctx) => {
  const {theme, scene} = ctx;
  return (
    <div style={{position: 'absolute', left: 90, right: 90, top: 350}}>
      <Badge text={scene.kicker ?? 'ALURNYA'} theme={theme} mono={jetbrainsMono} />
      <div style={{marginTop: 34, fontFamily: jakarta, fontWeight: 900, fontSize: 66, lineHeight: 1.05, letterSpacing: '-0.04em', color: theme.ink}}>
        {scene.title}
      </div>
      <div style={{marginTop: 46, display: 'flex', flexDirection: 'column', gap: 0}}>
        {scene.steps.map((step, i) => {
          const p = easeOut(enter(frameOf(ctx), ctx.fps, 10 + i * 8));
          return (
            <div key={`${step.title}-${i}`}>
              <div
                style={{
                  display: 'flex',
                  gap: 22,
                  alignItems: 'center',
                  opacity: p,
                  transform: `translateY(${(1 - p) * 40}px)`,
                }}
              >
                <div
                  style={{
                    width: 68,
                    height: 68,
                    borderRadius: 999,
                    background: theme.accent,
                    border: `2px solid ${theme.border}`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontFamily: jetbrainsMono,
                    fontSize: 30,
                    fontWeight: 800,
                    color: theme.accentInk,
                    flexShrink: 0,
                  }}
                >
                  {i + 1}
                </div>
                <div style={{...cardBase(theme), padding: '24px 28px', flex: 1}}>
                  <div style={{fontFamily: jakarta, fontWeight: 800, fontSize: 33, color: theme.ink}}>{step.title}</div>
                  {step.desc ? (
                    <div style={{marginTop: 7, fontFamily: jakarta, fontWeight: 600, fontSize: 25, color: theme.muted}}>
                      {step.desc}
                    </div>
                  ) : null}
                </div>
              </div>
              {i < scene.steps.length - 1 ? (
                <div style={{width: 4, height: 30, background: theme.border, marginLeft: 33, opacity: 0.3}} />
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const QuoteCard: React.FC<SceneCtx & {scene: Extract<DirectorScene, {kind: 'quote_card'}>}> = (ctx) => {
  const {theme, scene} = ctx;
  const p = easeOut(enter(frameOf(ctx), ctx.fps, 2));
  return (
    <div style={{position: 'absolute', left: 90, right: 90, top: 410}}>
      <Badge text={scene.kicker ?? 'KUTIPAN'} theme={theme} mono={jetbrainsMono} />
      <div
        style={{
          ...cardBase(theme),
          marginTop: 48,
          padding: '50px 42px',
          opacity: p,
          transform: `translateY(${(1 - p) * 64}px) rotate(${(1 - p) * -1.5}deg)`,
        }}
      >
        <div style={{fontFamily: jakarta, fontWeight: 900, fontSize: 100, lineHeight: 0.7, color: theme.accent}}>
          “
        </div>
        <div style={{marginTop: 26, fontFamily: jakarta, fontWeight: 800, fontSize: 45, lineHeight: 1.28, letterSpacing: '-0.025em', color: theme.ink}}>
          {scene.quote}
        </div>
        <div style={{marginTop: 34, fontFamily: jakarta, fontWeight: 700, fontSize: 28, color: theme.muted}}>
          {scene.source}
        </div>
        {scene.context ? (
          <div style={{marginTop: 12, fontFamily: jakarta, fontWeight: 600, fontSize: 24, color: theme.muted}}>
            {scene.context}
          </div>
        ) : null}
      </div>
    </div>
  );
};

export const CtaFollow: React.FC<SceneCtx & {scene: Extract<DirectorScene, {kind: 'cta_follow'}>}> = (ctx) => {
  const {theme, scene} = ctx;
  const p = easeOut(enter(frameOf(ctx), ctx.fps, 2));
  const pulse = 1 + Math.sin((frameOf(ctx) / ctx.fps) * Math.PI * 2 * 0.8) * 0.018;
  return (
    <div style={{position: 'absolute', left: 100, right: 100, top: 450, textAlign: 'center'}}>
      <div style={{display: 'flex', justifyContent: 'center'}}>
        <Badge text={scene.kicker ?? 'IKUTI SAYA'} theme={theme} mono={jetbrainsMono} />
      </div>
      <div
        style={{
          ...cardBase(theme),
          marginTop: 48,
          padding: '58px 42px',
          opacity: p,
          transform: `translateY(${(1 - p) * 60}px) scale(${0.94 + p * 0.06})`,
        }}
      >
        <div
          style={{
            width: 132,
            height: 132,
            margin: '0 auto',
            borderRadius: 44,
            background: theme.accent,
            border: `2px solid ${theme.border}`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontFamily: jakarta,
            fontWeight: 900,
            fontSize: 65,
            color: theme.accentInk,
          }}
        >
          F
        </div>
        <div style={{marginTop: 34, fontFamily: jakarta, fontWeight: 900, fontSize: 48, color: theme.ink}}>
          {scene.name}
        </div>
        <div style={{marginTop: 12, fontFamily: jetbrainsMono, fontWeight: 700, fontSize: 39, color: theme.ink}}>
          {scene.handle}
        </div>
        {scene.role ? (
          <div style={{marginTop: 16, fontFamily: jakarta, fontWeight: 600, fontSize: 28, color: theme.muted}}>
            {scene.role}
          </div>
        ) : null}
        {scene.url ? (
          <div style={{marginTop: 10, fontFamily: jakarta, fontWeight: 600, fontSize: 25, color: theme.muted}}>
            {scene.url}
          </div>
        ) : null}
        <div
          style={{
            marginTop: 40,
            padding: '22px 38px',
            borderRadius: 999,
            background: theme.accent,
            color: theme.accentInk,
            border: `2px solid ${theme.border}`,
            fontFamily: jakarta,
            fontWeight: 900,
            fontSize: 34,
            transform: `scale(${pulse})`,
          }}
        >
          {scene.button ?? 'Follow Sekarang'}
        </div>
      </div>
    </div>
  );
};

export const SceneSwitch: React.FC<SceneCtx> = (ctx) => {
  switch (ctx.scene.kind) {
    case 'kinetic_hook':
      return <KineticHook {...ctx} scene={ctx.scene} />;
    case 'stat_reveal':
      return <StatReveal {...ctx} scene={ctx.scene} />;
    case 'bullet_list':
      return <BulletList {...ctx} scene={ctx.scene} />;
    case 'split_compare':
      return <SplitCompare {...ctx} scene={ctx.scene} />;
    case 'process_flow':
      return <ProcessFlow {...ctx} scene={ctx.scene} />;
    case 'quote_card':
      return <QuoteCard {...ctx} scene={ctx.scene} />;
    case 'cta_follow':
      return <CtaFollow {...ctx} scene={ctx.scene} />;
  }
};
