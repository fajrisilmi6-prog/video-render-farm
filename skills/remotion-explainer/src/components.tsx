import React from 'react';
import {interpolate, spring, useVideoConfig} from 'remotion';
import {jakarta, jetbrainsMono, manrope} from './fonts';
import {COLORS, LAYOUT, SAFE, themeColors} from './theme';
import type {
  Expression,
  ChecklistItem,
  RemotionDiagram,
  RemotionDiagramNode,
  RemotionChatMessage,
  RemotionChatThread,
  RemotionProfile,
  RemotionScene,
} from './types';

export const EASE_OUT = (t: number) => 1 - Math.pow(1 - t, 3);

export const SafeArea: React.FC<{children: React.ReactNode}> = ({children}) => (
  <div
    style={{
      position: 'absolute',
      left: SAFE.left,
      top: SAFE.top,
      width: SAFE.width,
      height: SAFE.height,
      overflow: 'hidden',
    }}
  >
    {children}
  </div>
);

const HARD_SHADOW = '4px 4px 0px #1A1A1A';
const INTERACTIVE_SHADOW = '6px 6px 0px #1A1A1A';

const HardCard: React.FC<{
  children?: React.ReactNode;
  theme: RemotionScene['theme'];
  style?: React.CSSProperties;
}> = ({children, theme, style}) => {
  const c = themeColors(theme);
  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        borderRadius: 10,
        background: theme === 'dark' ? COLORS.dark : c.card,
        border: `2px solid ${COLORS.ink}`,
        boxShadow: HARD_SHADOW,
        padding: 34,
        boxSizing: 'border-box',
        display: 'flex',
        flexDirection: 'column',
        ...style,
      }}
    >
      {children}
    </div>
  );
};

const HardBadge: React.FC<{
  text?: string;
  variant?: 'accent' | 'coral' | 'lavender';
}> = ({text, variant = 'lavender'}) => {
  if (!text) return null;

  const bg =
    variant === 'accent'
      ? COLORS.hero
      : variant === 'coral'
        ? COLORS.coral
        : COLORS.lavender;

  return (
    <div
      style={{
        alignSelf: 'flex-start',
        background: bg,
        color: COLORS.ink,
        fontFamily: jetbrainsMono,
        fontSize: 18,
        fontWeight: 800,
        letterSpacing: 0.06 + 'em',
        padding: '10px 16px',
        borderRadius: 999,
        border: `2px solid ${COLORS.ink}`,
        boxShadow: '2px 2px 0px #1A1A1A',
        textTransform: 'uppercase',
      }}
    >
      {text}
    </div>
  );
};

const expressionFromAvatarMode = (mode?: RemotionScene['avatarMode']): Expression => {
  switch (mode) {
    case 'reaction':
      return 'alert';
    case 'corner_bottom_left':
      return 'thinking';
    case 'corner_bottom_right':
      return 'happy';
    case 'center_big':
    default:
      return 'idle';
  }
};

export const Mascot: React.FC<{
  avatarMode?: RemotionScene['avatarMode'];
  theme: RemotionScene['theme'];
  expression?: Expression;
  localFrame: number;
  fps: number;
}> = ({avatarMode, theme, expression, localFrame, fps}) => {
  const size = avatarMode === 'center_big' ? 210 : 160;
  const bob = Math.sin(localFrame / 18) * 8;

  const pos = (() => {
    const right = 0;
    const left = 0;
    const top = 0;
    if (avatarMode === 'center_big') {
      return {
        left: (SAFE.width - size) / 2,
        top: LAYOUT.cardTop + 40,
      };
    }
    if (avatarMode === 'corner_bottom_right') {
      return {
        left: SAFE.width - size - 20,
        top: LAYOUT.cardTop + LAYOUT.cardHeight - size - 40,
      };
    }
    if (avatarMode === 'corner_bottom_left') {
      return {
        left: 20,
        top: LAYOUT.cardTop + LAYOUT.cardHeight - size - 40,
      };
    }
    if (avatarMode === 'reaction') {
      return {
        left: 20,
        top: LAYOUT.cardTop + LAYOUT.cardHeight - size - 40,
      };
    }
    return {
      left: SAFE.width - size - right,
      top,
    };
  })();

  const expr = expression ?? expressionFromAvatarMode(avatarMode);

  const eye = (cx: number) => (
    <circle cx={cx} cy={expr === 'thinking' ? 70 : 74} r={expr === 'alert' ? 10 : 8} fill={COLORS.ink} />
  );

  const mouth =
    expr === 'happy'
      ? 'M56 100 Q80 124 104 100'
      : expr === 'alert'
        ? 'M68 108 Q80 96 92 108'
        : expr === 'thinking'
          ? 'M64 106 L92 104'
          : 'M66 104 L94 104';

  return (
    <div
      style={{
        position: 'absolute',
        left: pos.left,
        top: pos.top,
        width: size,
        height: size,
        transform: `translateY(${bob}px)`,
        borderRadius: 999,
      }}
    >
      <svg width={size} height={size} viewBox="0 0 160 160">
        <rect x={0} y={0} width={160} height={160} fill="transparent" />
        <circle cx="80" cy="80" r="72" fill={COLORS.hero} />
        <circle
          cx="80"
          cy="80"
          r="60"
          fill={theme === 'dark' ? '#FFE7D6' : '#FFF3E8'}
          style={{stroke: COLORS.ink, strokeWidth: 3}}
        />
        {eye(60)}
        {eye(100)}
        {expr === 'thinking' ? (
          <path
            d="M52 56 Q60 48 68 55"
            stroke={COLORS.ink}
            strokeWidth={5}
            fill="none"
            strokeLinecap="round"
          />
        ) : null}
        {expr === 'alert' ? (
          <g stroke={COLORS.ink} strokeWidth={5} strokeLinecap="round">
            <path d="M50 54 L68 58" />
            <path d="M110 54 L92 58" />
          </g>
        ) : null}
        <path d={mouth} stroke={COLORS.ink} strokeWidth={6} fill="none" strokeLinecap="round" />
        <circle cx="34" cy="94" r="8" fill={COLORS.fail} opacity={expr === 'alert' ? 0.7 : 0.25} />
        <circle cx="126" cy="94" r="8" fill={COLORS.success} opacity={expr === 'happy' ? 0.7 : 0.25} />
      </svg>
    </div>
  );
};

const normalizeChecklistItems = (items: RemotionScene['items']): ChecklistItem[] => {
  if (!items) return [];
  return items.map((it) => {
    if (typeof it === 'string') {
      return {label: it, checked: false};
    }
    return {
      label: it.label,
      checked: Boolean((it as ChecklistItem).checked),
      tag: it.tag,
    };
  });
};

const ChecklistCard: React.FC<{
  scene: RemotionScene;
  localFrame: number;
  progress: number;
}> = ({scene, localFrame, progress}) => {
  const items = normalizeChecklistItems(scene.items);
  const step =
    typeof (scene.microMotion as any)?.stepIntervalFrames === 'number'
      ? (scene.microMotion as any).stepIntervalFrames
      : 24;

  const done = Math.min(items.length, Math.floor(progress * (items.length + 0.5)));
  return (
    <HardCard theme={scene.theme} style={{padding: 34}}>
      <HardBadge text={scene.badge} variant="accent" />

      <div style={{flex: 1, marginTop: 26, display: 'flex', flexDirection: 'column', gap: 18}}>
        {items.map((item, i) => {
          const enter = spring({
            frame: localFrame - i * step,
            fps: 30,
            config: {damping: 14, stiffness: 170, mass: 0.9},
          });

          const checkedNow = i < done || item.checked;

          return (
            <div
              key={`${item.label}-${i}`}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 16,
                opacity: EASE_OUT(enter),
                transform: `translateX(${(1 - enter) * -18}px)`,
              }}
            >
              <div
                style={{
                  width: 56,
                  height: 56,
                  borderRadius: 999,
                  border: `2px solid ${COLORS.ink}`,
                  background: checkedNow ? COLORS.hero : 'transparent',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  boxShadow: checkedNow ? '2px 2px 0px #1A1A1A' : undefined,
                  fontFamily: jakarta,
                  fontSize: 28,
                  fontWeight: 900,
                  color: checkedNow ? COLORS.ink : COLORS.ink,
                }}
              >
                {checkedNow ? '✓' : i + 1}
              </div>

              <div style={{flex: 1, fontFamily: manrope, fontSize: 28, fontWeight: 700, color: COLORS.ink}}>
                {item.label}
              </div>

              {item.tag ? (
                <div
                  style={{
                    padding: '8px 12px',
                    borderRadius: 999,
                    border: `2px solid ${COLORS.ink}`,
                    background: COLORS.lavender,
                    fontFamily: jetbrainsMono,
                    fontSize: 14,
                    fontWeight: 800,
                    letterSpacing: 0.06 + 'em',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {item.tag}
                </div>
              ) : null}
            </div>
          );
        })}
      </div>

      <div style={{marginTop: 20, fontFamily: manrope, fontSize: 24, fontWeight: 700, color: COLORS.muted}}>
        {done}/{items.length} langkah selesai
      </div>
    </HardCard>
  );
};

const DarkImpact: React.FC<{scene: RemotionScene; localFrame: number}> = ({scene, localFrame}) => {
  const keyword = (scene.keyword ?? '').toUpperCase();
  const badgeVariant = 'coral' as const;

  const jitter = scene.microMotion?.impactShake
    ? (localFrame % 3 < 1 ? -2 : localFrame % 3 < 2 ? 2 : 0)
    : 0;

  return (
    <HardCard theme={scene.theme} style={{padding: 34, justifyContent: 'center'}}>
      <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 20}}>
        <HardBadge text={scene.badge} variant={badgeVariant} />
        <div
          style={{
            fontFamily: jetbrainsMono,
            fontSize: 18,
            fontWeight: 800,
            letterSpacing: 0.06 + 'em',
            color: COLORS.paper,
            opacity: 0.9,
            textTransform: 'uppercase',
          }}
        >
          LIVE FEED
        </div>
      </div>

      <div
        style={{
          marginTop: 26,
          fontFamily: jakarta,
          fontSize: 92,
          fontWeight: 900,
          letterSpacing: '-0.035em',
          color: COLORS.paper,
          lineHeight: 1.0,
          textTransform: 'uppercase',
          transform: `translate(${jitter}px, ${-jitter}px)`,
          textAlign: 'left',
        }}
      >
        {keyword}
      </div>

      <div
        style={{
          marginTop: 18,
          fontFamily: manrope,
          fontSize: 28,
          fontWeight: 600,
          color: COLORS.paper,
          opacity: 0.88,
          maxWidth: 720,
        }}
      >
        {scene.context}
      </div>
    </HardCard>
  );
};

const DiagramFlowCard: React.FC<{scene: RemotionScene; localFrame: number; progress: number}> = ({
  scene,
  localFrame,
  progress,
}) => {
  const diagram = scene.diagram as RemotionDiagram | undefined;
  const nodes = diagram?.nodes ?? [];
  const flowSpeed =
    typeof (scene.microMotion as any)?.flowSpeedPx === 'number' ? (scene.microMotion as any).flowSpeedPx : 2.5;
  const radarPulse = Boolean(scene.microMotion?.radarPulse);

  return (
    <HardCard theme={scene.theme} style={{padding: 34}}>
      <HardBadge text={scene.badge} variant="accent" />

      <div style={{marginTop: 18, fontFamily: manrope, fontSize: 26, fontWeight: 700, color: COLORS.ink}}>
        {diagram?.title ?? 'ALUR LAYANAN PUBLIK DIGITAL'}
      </div>

      <div style={{flex: 1, display: 'flex', flexDirection: 'column', gap: 18, marginTop: 22}}>
        {nodes.map((node, i) => {
          const enter = spring({
            frame: localFrame - i * 18,
            fps: 30,
            config: {damping: 14, stiffness: 170, mass: 0.9},
          });
          const color = node.color ?? COLORS.hero;
          const active = progress > i * 0.22;
          const pulse = radarPulse ? 1 + 0.06 * Math.sin((localFrame / 22) * Math.PI) : 1;

          return (
            <div
              key={node.id}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 16,
                opacity: enter,
                transform: `translateX(${(1 - enter) * -20}px) scale(${active ? pulse : 1})`,
              }}
            >
              <div
                style={{
                  width: 46,
                  height: 46,
                  borderRadius: 999,
                  border: `2px solid ${COLORS.ink}`,
                  background: color,
                  boxShadow: active ? '2px 2px 0px #1A1A1A' : undefined,
                }}
              />
              <div style={{flex: 1, fontFamily: manrope, fontSize: 28, fontWeight: 800, color: COLORS.ink}}>
                {node.label}
              </div>
              <div
                style={{
                  width: 140,
                  height: 12,
                  border: `2px solid ${COLORS.ink}`,
                  borderRadius: 999,
                  overflow: 'hidden',
                }}
              >
                <div
                  style={{
                    width: `${Math.min(1, progress * flowSpeed + i * 0.15) * 100}%`,
                    height: '100%',
                    background: color,
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>

      {diagram?.flowLabel ? (
        <div style={{marginTop: 18, fontFamily: jetbrainsMono, fontWeight: 800, fontSize: 18, letterSpacing: 0.06 + 'em', textTransform: 'uppercase', color: COLORS.ink}}>
          {diagram.flowLabel}
        </div>
      ) : null}
    </HardCard>
  );
};

const ChatThreadCard: React.FC<{scene: RemotionScene; localFrame: number; progress: number}> = ({
  scene,
  localFrame,
  progress,
}) => {
  const chat = scene.chat as RemotionChatThread | undefined;
  const messages = chat?.messages ?? [];

  const stagger = Boolean(scene.microMotion?.staggerBubbles);
  const reactionBounce = Boolean(scene.microMotion?.reactionBounce);

  return (
    <HardCard theme={scene.theme} style={{padding: 34}}>
      <HardBadge text={scene.badge} variant="lavender" />
      <div style={{marginTop: 18, fontFamily: manrope, fontSize: 26, fontWeight: 800, color: COLORS.ink}}>
        {scene.context}
      </div>

      <div style={{flex: 1, display: 'flex', flexDirection: 'column', gap: 16, marginTop: 18}}>
        {messages.slice(0, 3).map((m, i) => {
          const enterFrame = i * 16;
          const enter = spring({
            frame: localFrame - enterFrame,
            fps: 30,
            config: {damping: 14, stiffness: 170, mass: 0.9},
          });
          const scale = reactionBounce && i === 1 ? 1 + 0.04 * Math.sin(localFrame / 7) * (progress > 0.6 ? 1 : 0) : 1;
          const bg = m.badgeColor ?? COLORS.lavender;

          return (
            <div
              key={`${m.sender}-${i}`}
              style={{
                opacity: enter,
                transform: `translateY(${(1 - enter) * 14}px) scale(${scale})`,
                border: `2px solid ${COLORS.ink}`,
                background: bg,
                borderRadius: 12,
                padding: 16,
                boxShadow: '2px 2px 0px #1A1A1A',
              }}
            >
              <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12}}>
                <div style={{fontFamily: manrope, fontWeight: 900, fontSize: 22, color: COLORS.ink}}>
                  {m.sender}
                </div>
                {m.reaction ? (
                  <div
                    style={{
                      padding: '6px 10px',
                      borderRadius: 999,
                      border: `2px solid ${COLORS.ink}`,
                      background: COLORS.paper,
                      fontFamily: jetbrainsMono,
                      fontWeight: 900,
                      fontSize: 16,
                      letterSpacing: 0.04 + 'em',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {m.reaction}
                  </div>
                ) : null}
              </div>

              {m.time ? (
                <div
                  style={{
                    marginTop: 4,
                    fontFamily: jetbrainsMono,
                    fontSize: 16,
                    fontWeight: 800,
                    letterSpacing: 0.06 + 'em',
                    textTransform: 'uppercase',
                    color: COLORS.ink,
                    opacity: 0.9,
                  }}
                >
                  {m.time}
                </div>
              ) : null}

              <div style={{marginTop: 10, fontFamily: manrope, fontSize: 26, fontWeight: 700, color: COLORS.ink, lineHeight: 1.25}}>
                {m.text}
              </div>
            </div>
          );
        })}
      </div>

      <div style={{marginTop: 18, fontFamily: manrope, fontSize: 22, fontWeight: 700, color: COLORS.muted}}>
        {scene.keyword}
      </div>
    </HardCard>
  );
};

const ProfileCTA: React.FC<{scene: RemotionScene; localFrame: number}> = ({scene, localFrame}) => {
  const profile = scene.profile ?? scene.profileCard;
  const name = profile?.name ?? 'Muhammad Al-Fajri Silmi';
  const handle = profile?.handle ?? '@mhfajri_silmi';
  const title = profile?.title ?? 'AI Engineer & Educator';

  const ctaButton = (profile as any)?.ctaButton ?? (scene.cta ? scene.cta : 'FOLLOW @mhfajri_silmi');
  const ctaSub = (profile as any)?.ctaSubtext ?? 'Update Harian Analisis Teknologi & Indonesia';

  const pop = spring({frame: localFrame, fps: 30, config: {damping: 14, stiffness: 170, mass: 0.9}});

  return (
    <HardCard theme={scene.theme} style={{padding: 34}}>
      <div style={{display: 'flex', alignItems: 'center', gap: 24}}>
        <div
          style={{
            width: 170,
            height: 170,
            borderRadius: 999,
            border: `2px solid ${COLORS.ink}`,
            background: COLORS.hero,
            boxShadow: INTERACTIVE_SHADOW,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontFamily: jakarta,
            fontSize: 72,
            fontWeight: 900,
            color: COLORS.ink,
          }}
        >
          {name.slice(0, 1).toUpperCase()}
        </div>

        <div style={{flex: 1}}>
          <HardBadge text={scene.badge} variant="accent" />
          <div style={{marginTop: 18, fontFamily: jakarta, fontSize: 48, fontWeight: 900, color: COLORS.ink, letterSpacing: '-0.03em'}}>
            {name}
          </div>
          <div style={{marginTop: 6, fontFamily: manrope, fontSize: 28, fontWeight: 800, color: COLORS.coral}}>
            {title}
          </div>
          <div style={{marginTop: 6, fontFamily: manrope, fontSize: 28, fontWeight: 800, color: COLORS.ink}}>
            {handle}
          </div>
        </div>
      </div>

      <div style={{flex: 1}} />

      <div
        style={{
          borderRadius: 999,
          border: `2px solid ${COLORS.ink}`,
          background: COLORS.hero,
          boxShadow: INTERACTIVE_SHADOW,
          padding: '18px 34px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 24,
        }}
      >
        <div
          style={{
            fontFamily: jakarta,
            fontSize: 34,
            fontWeight: 900,
            color: COLORS.ink,
            letterSpacing: '-0.02em',
            transform: `translateY(${(1 - pop) * 0.5}px)`,
          }}
        >
          {ctaButton}
        </div>
        <div style={{fontFamily: jetbrainsMono, fontWeight: 900, fontSize: 18, letterSpacing: 0.06 + 'em', textTransform: 'uppercase', color: COLORS.ink}}>
          NOW
        </div>
      </div>

      <div style={{marginTop: 16, fontFamily: manrope, fontSize: 22, fontWeight: 700, color: COLORS.muted}}>
        {ctaSub}
      </div>
    </HardCard>
  );
};

export const SceneCard: React.FC<{scene: RemotionScene; localFrame: number; progress: number}> = ({
  scene,
  localFrame,
  progress,
}) => {
  switch (scene.type) {
    case 'dark_impact':
      return <DarkImpact scene={scene} localFrame={localFrame} />;
    case 'checklist_card':
      return <ChecklistCard scene={scene} localFrame={localFrame} progress={progress} />;
    case 'visual_diagram':
      return <DiagramFlowCard scene={scene} localFrame={localFrame} progress={progress} />;
    case 'chat_bubble':
      return <ChatThreadCard scene={scene} localFrame={localFrame} progress={progress} />;
    case 'profile_card':
      return <ProfileCTA scene={scene} localFrame={localFrame} />;
    // legacy fallbacks (remotion_job.json lama)
    case 'phone_mockup':
    case 'code_card':
    case 'cta_profile':
    case 'checklist_card':
    default:
      return <HardCard theme={scene.theme} style={{alignItems: 'center', justifyContent: 'center'}} />;
  }
};
