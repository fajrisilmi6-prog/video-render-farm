import React from 'react';
import {Img, spring, staticFile} from 'remotion';
import {jakarta, jetbrainsMono, manrope} from './fonts';
import {COLORS, getThemeColors, SAFE} from './theme';
import type {
  ChecklistItem,
  Expression,
  RemotionChatMessage,
  RemotionChatThread,
  RemotionDiagram,
  RemotionDiagramNode,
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

// Dynamic Card Container per Guardrail #1 & #4
export const HardCard: React.FC<{
  children?: React.ReactNode;
  theme: RemotionScene['theme'];
  style?: React.CSSProperties;
}> = ({children, theme, style}) => {
  const dt = getThemeColors(theme);
  return (
    <div
      style={{
        width: '100%',
        height: 'auto', // Guardrail #4: height auto sesuai isi
        borderRadius: 12,
        background: dt.cardBg,
        border: `2px solid ${dt.border}`,
        boxShadow: dt.shadow,
        padding: 36, // Guardrail #4: padding 36px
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

export const HardBadge: React.FC<{
  text?: string;
  variant?: 'accent' | 'coral' | 'lavender';
  theme?: RemotionScene['theme'];
}> = ({text, variant = 'accent', theme}) => {
  if (!text) return null;
  const dt = getThemeColors(theme);

  const bg =
    variant === 'coral'
      ? COLORS.coral
      : variant === 'lavender'
        ? COLORS.lavender
        : COLORS.hero;

  return (
    <div
      style={{
        alignSelf: 'flex-start',
        background: bg,
        color: COLORS.ink,
        fontFamily: jetbrainsMono,
        fontSize: 16,
        fontWeight: 800,
        letterSpacing: '0.06em',
        padding: '8px 16px',
        borderRadius: 999,
        border: `2px solid ${dt.border}`,
        boxShadow: '2px 2px 0px #1A1A1A',
        textTransform: 'uppercase',
      }}
    >
      {text}
    </div>
  );
};

// Mascot Avatar with stable position & light blinking per Guardrails #4 & #5
export const MascotSlot: React.FC<{
  theme: RemotionScene['theme'];
  expression?: Expression;
  localFrame: number;
  size?: number;
}> = ({theme, expression = 'idle', localFrame, size = 96}) => {
  const dt = getThemeColors(theme);
  const isBlinking = localFrame % 80 >= 76; // Light blink every ~2.6s, no motion shift

  const eyeY = expression === 'thinking' ? 70 : 74;
  const eyeR = expression === 'alert' ? 10 : 8;

  const mouth =
    expression === 'happy'
      ? 'M56 100 Q80 124 104 100'
      : expression === 'alert'
        ? 'M68 108 Q80 96 92 108'
        : expression === 'thinking'
          ? 'M64 106 L92 104'
          : 'M66 104 L94 104';

  return (
    <div
      style={{
        width: size,
        height: size,
        flexShrink: 0,
        borderRadius: 999,
        border: `2px solid ${dt.border}`,
        boxShadow: '2px 2px 0px #1A1A1A',
        background: COLORS.hero,
        overflow: 'hidden',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <svg width={size} height={size} viewBox="0 0 160 160">
        <circle cx="80" cy="80" r="72" fill={COLORS.hero} />
        <circle
          cx="80"
          cy="80"
          r="60"
          fill={theme === 'dark' ? '#FFE7D6' : '#FFF3E8'}
          style={{stroke: COLORS.ink, strokeWidth: 3}}
        />
        {isBlinking ? (
          <>
            <line x1={52} y1={eyeY} x2={68} y2={eyeY} stroke={COLORS.ink} strokeWidth={4} strokeLinecap="round" />
            <line x1={92} y1={eyeY} x2={108} y2={eyeY} stroke={COLORS.ink} strokeWidth={4} strokeLinecap="round" />
          </>
        ) : (
          <>
            <circle cx={60} cy={eyeY} r={eyeR} fill={COLORS.ink} />
            <circle cx={100} cy={eyeY} r={eyeR} fill={COLORS.ink} />
          </>
        )}
        {expression === 'thinking' ? (
          <path d="M52 56 Q60 48 68 55" stroke={COLORS.ink} strokeWidth={5} fill="none" strokeLinecap="round" />
        ) : null}
        {expression === 'alert' ? (
          <g stroke={COLORS.ink} strokeWidth={5} strokeLinecap="round">
            <path d="M50 54 L68 58" />
            <path d="M110 54 L92 58" />
          </g>
        ) : null}
        <path d={mouth} stroke={COLORS.ink} strokeWidth={5} fill="none" strokeLinecap="round" />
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
  const dt = getThemeColors(scene.theme);
  const items = normalizeChecklistItems(scene.items);
  const step =
    typeof (scene.microMotion as any)?.stepIntervalFrames === 'number'
      ? (scene.microMotion as any).stepIntervalFrames
      : 24;

  const done = Math.min(items.length, Math.floor(progress * (items.length + 0.5)));

  return (
    <HardCard theme={scene.theme}>
      <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between'}}>
        <HardBadge text={scene.badge} variant="accent" theme={scene.theme} />
        {scene.cardTitle ? (
          <div
            style={{
              fontFamily: jetbrainsMono,
              fontSize: 16,
              fontWeight: 800,
              letterSpacing: '0.04em',
              color: dt.secondaryText,
              textTransform: 'uppercase',
            }}
          >
            {scene.cardTitle}
          </div>
        ) : null}
      </div>

      <div style={{marginTop: 28, display: 'flex', flexDirection: 'column', gap: 20}}>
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
                transform: `translateX(${(1 - enter) * -16}px)`, // Stable after entry
              }}
            >
              <div
                style={{
                  width: 50,
                  height: 50,
                  borderRadius: 999,
                  border: `2px solid ${dt.border}`,
                  background: checkedNow ? COLORS.hero : 'transparent',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  boxShadow: checkedNow ? '2px 2px 0px #1A1A1A' : undefined,
                  fontFamily: jakarta,
                  fontSize: 26,
                  fontWeight: 900,
                  color: COLORS.ink,
                  flexShrink: 0,
                }}
              >
                {checkedNow ? '✓' : i + 1}
              </div>

              {/* Guardrail #3: Isi dalam Card 28px-34px */}
              <div
                style={{
                  flex: 1,
                  fontFamily: manrope,
                  fontSize: 28,
                  fontWeight: 700,
                  color: dt.mainText,
                  lineHeight: 1.3,
                  wordWrap: 'break-word',
                  whiteSpace: 'normal',
                }}
              >
                {item.label}
              </div>

              {item.tag ? (
                <div
                  style={{
                    padding: '6px 14px',
                    borderRadius: 999,
                    border: `2px solid ${dt.border}`,
                    background: COLORS.lavender,
                    color: COLORS.ink,
                    fontFamily: jetbrainsMono,
                    fontSize: 14,
                    fontWeight: 800,
                    letterSpacing: '0.04em',
                    whiteSpace: 'nowrap',
                    flexShrink: 0,
                  }}
                >
                  {item.tag}
                </div>
              ) : null}
            </div>
          );
        })}
      </div>

      {/* Guardrail #4: Dedicated slot for footer & mascot */}
      <div
        style={{
          marginTop: 32,
          paddingTop: 20,
          borderTop: `1.5px dashed ${dt.border}`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <div style={{fontFamily: manrope, fontSize: 24, fontWeight: 700, color: dt.secondaryText}}>
          {done}/{items.length} langkah selesai
        </div>
        <MascotSlot theme={scene.theme} expression={scene.expression ?? 'happy'} localFrame={localFrame} size={76} />
      </div>
    </HardCard>
  );
};

const DarkImpact: React.FC<{scene: RemotionScene; localFrame: number}> = ({scene, localFrame}) => {
  const dt = getThemeColors(scene.theme);
  const keyword = (scene.keyword ?? '').toUpperCase();

  return (
    <HardCard theme={scene.theme} style={{padding: 40}}>
      <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between'}}>
        <HardBadge text={scene.badge} variant="coral" theme={scene.theme} />
        <div
          style={{
            fontFamily: jetbrainsMono,
            fontSize: 16,
            fontWeight: 800,
            letterSpacing: '0.06em',
            color: dt.secondaryText,
            textTransform: 'uppercase',
          }}
        >
          LIVE FEED
        </div>
      </div>

      {/* Guardrail #3: 1-2 words impact headline (allowed 68px-76px in fullscreen impact) */}
      <div
        style={{
          marginTop: 36,
          fontFamily: jakarta,
          fontSize: 72,
          fontWeight: 900,
          letterSpacing: '-0.03em',
          color: dt.mainText,
          lineHeight: 1.08,
          textTransform: 'uppercase',
          wordWrap: 'break-word',
          whiteSpace: 'normal',
        }}
      >
        {keyword}
      </div>

      <div
        style={{
          marginTop: 24,
          fontFamily: manrope,
          fontSize: 30,
          fontWeight: 600,
          color: dt.secondaryText,
          lineHeight: 1.35,
          wordWrap: 'break-word',
          whiteSpace: 'normal',
        }}
      >
        {scene.context}
      </div>

      {/* Guardrail #4: Dedicated slot for mascot */}
      <div style={{marginTop: 36, display: 'flex', justifyContent: 'flex-end'}}>
        <MascotSlot theme={scene.theme} expression="alert" localFrame={localFrame} size={88} />
      </div>
    </HardCard>
  );
};

const DiagramFlowCard: React.FC<{
  scene: RemotionScene;
  localFrame: number;
  progress: number;
}> = ({scene, localFrame, progress}) => {
  const dt = getThemeColors(scene.theme);
  const diagram = scene.diagram as RemotionDiagram | undefined;
  const nodes = diagram?.nodes ?? [];
  const flowSpeed =
    typeof (scene.microMotion as any)?.flowSpeedPx === 'number' ? (scene.microMotion as any).flowSpeedPx : 2.5;

  return (
    <HardCard theme={scene.theme}>
      <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between'}}>
        <HardBadge text={scene.badge} variant="accent" theme={scene.theme} />
        <div style={{fontFamily: jetbrainsMono, fontSize: 16, fontWeight: 800, color: dt.secondaryText}}>
          {diagram?.flowLabel ?? 'PROSES OTOMATIS'}
        </div>
      </div>

      <div style={{marginTop: 20, fontFamily: jakarta, fontSize: 30, fontWeight: 800, color: dt.mainText}}>
        {diagram?.title ?? 'ALUR LAYANAN PUBLIK DIGITAL'}
      </div>

      <div style={{display: 'flex', flexDirection: 'column', gap: 18, marginTop: 24}}>
        {nodes.map((node, i) => {
          const enter = spring({
            frame: localFrame - i * 18,
            fps: 30,
            config: {damping: 14, stiffness: 170, mass: 0.9},
          });
          const color = node.color ?? COLORS.hero;

          return (
            <div
              key={node.id}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 16,
                opacity: enter,
                transform: `translateX(${(1 - enter) * -16}px)`, // Stable after enter
              }}
            >
              <div
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 999,
                  border: `2px solid ${dt.border}`,
                  background: color,
                  boxShadow: '2px 2px 0px #1A1A1A',
                  flexShrink: 0,
                }}
              />
              {/* Guardrail #3: Isi dalam card 28px-34px */}
              <div
                style={{
                  flex: 1,
                  fontFamily: manrope,
                  fontSize: 28,
                  fontWeight: 800,
                  color: dt.mainText,
                  wordWrap: 'break-word',
                }}
              >
                {node.label}
              </div>
              <div
                style={{
                  width: 140,
                  height: 12,
                  border: `2px solid ${dt.border}`,
                  borderRadius: 999,
                  overflow: 'hidden',
                  background: dt.isDark ? '#262626' : '#E2DFD7',
                  flexShrink: 0,
                }}
              >
                {/* Guardrail #5: Progress bar berjalan halus */}
                <div
                  style={{
                    width: `${Math.min(1, Math.max(0, progress * flowSpeed - i * 0.2)) * 100}%`,
                    height: '100%',
                    background: color,
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>

      {/* Guardrail #4: Dedicated slot for mascot */}
      <div
        style={{
          marginTop: 28,
          paddingTop: 18,
          borderTop: `1.5px dashed ${dt.border}`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <div style={{fontFamily: jetbrainsMono, fontSize: 16, fontWeight: 800, color: dt.secondaryText}}>
          {scene.keyword}
        </div>
        <MascotSlot theme={scene.theme} expression="thinking" localFrame={localFrame} size={76} />
      </div>
    </HardCard>
  );
};

const ChatThreadCard: React.FC<{
  scene: RemotionScene;
  localFrame: number;
  progress: number;
}> = ({scene, localFrame}) => {
  const dt = getThemeColors(scene.theme);
  const chat = scene.chat as RemotionChatThread | undefined;
  const messages = chat?.messages ?? [];

  return (
    <HardCard theme={scene.theme}>
      <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between'}}>
        <HardBadge text={scene.badge} variant="lavender" theme={scene.theme} />
        {chat?.channel ? (
          <div style={{fontFamily: jetbrainsMono, fontSize: 16, fontWeight: 800, color: dt.secondaryText}}>
            {chat.channel}
          </div>
        ) : null}
      </div>

      <div style={{marginTop: 18, fontFamily: jakarta, fontSize: 30, fontWeight: 800, color: dt.mainText}}>
        {scene.context}
      </div>

      <div style={{display: 'flex', flexDirection: 'column', gap: 16, marginTop: 22}}>
        {messages.slice(0, 2).map((m, i) => {
          const enter = spring({
            frame: localFrame - i * 20,
            fps: 30,
            config: {damping: 14, stiffness: 170, mass: 0.9},
          });
          const bg = m.badgeColor ?? COLORS.lavender;

          return (
            <div
              key={`${m.sender}-${i}`}
              style={{
                opacity: enter,
                transform: `translateY(${(1 - enter) * 14}px)`, // Stable after enter
                border: `2px solid ${dt.border}`,
                background: bg,
                borderRadius: 12,
                padding: 18,
                boxShadow: '2px 2px 0px #1A1A1A',
                color: COLORS.ink, // bubble bg is light pastel, text is dark ink
              }}
            >
              <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12}}>
                <div style={{fontFamily: manrope, fontWeight: 900, fontSize: 22, color: COLORS.ink}}>
                  {m.sender}
                </div>
                {m.reaction ? (
                  <div
                    style={{
                      padding: '4px 10px',
                      borderRadius: 999,
                      border: '1.5px solid #1A1A1A',
                      background: '#FFFFFF',
                      fontFamily: jetbrainsMono,
                      fontWeight: 900,
                      fontSize: 15,
                      color: COLORS.ink,
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {m.reaction}
                  </div>
                ) : null}
              </div>

              {/* Guardrail #3: Isi dalam Card 28px-34px */}
              <div
                style={{
                  marginTop: 10,
                  fontFamily: manrope,
                  fontSize: 28,
                  fontWeight: 700,
                  color: COLORS.ink,
                  lineHeight: 1.3,
                  wordWrap: 'break-word',
                  whiteSpace: 'normal',
                }}
              >
                {m.text}
              </div>
            </div>
          );
        })}
      </div>

      {/* Guardrail #4: Dedicated slot for mascot */}
      <div
        style={{
          marginTop: 24,
          paddingTop: 16,
          borderTop: `1.5px dashed ${dt.border}`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <div style={{fontFamily: manrope, fontSize: 22, fontWeight: 700, color: dt.secondaryText}}>
          {scene.keyword}
        </div>
        <MascotSlot theme={scene.theme} expression="alert" localFrame={localFrame} size={76} />
      </div>
    </HardCard>
  );
};

const ProfileCTA: React.FC<{scene: RemotionScene; localFrame: number}> = ({scene, localFrame}) => {
  const dt = getThemeColors(scene.theme);
  const profile = scene.profile ?? scene.profileCard;
  const name = profile?.name ?? 'Muhammad Al-Fajri Silmi';
  const handle = profile?.handle ?? '@mhfajri_silmi';
  const title = profile?.title ?? 'AI Engineer & Educator';

  const ctaButton = (profile as any)?.ctaButton ?? (scene.cta ? scene.cta : 'FOLLOW @mhfajri_silmi');
  const ctaSub = (profile as any)?.ctaSubtext ?? 'Update Harian Analisis Teknologi & Indonesia';
  const photo = (profile as any)?.photo as string | undefined;

  return (
    <HardCard theme={scene.theme} style={{padding: 36}}>
      <HardBadge text={scene.badge ?? 'JURNAL FAJRI'} variant="accent" theme={scene.theme} />

      {/* Guardrail #4: Dedicated flex slot for Avatar with safe gap >= 24px */}
      <div style={{display: 'flex', alignItems: 'center', gap: 26, marginTop: 24}}>
        <div
          style={{
            width: 120,
            height: 120,
            borderRadius: 999,
            border: `2px solid ${dt.border}`,
            background: COLORS.hero,
            boxShadow: '4px 4px 0px #1A1A1A',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontFamily: jakarta,
            fontSize: 54,
            fontWeight: 900,
            color: COLORS.ink,
            flexShrink: 0,
            overflow: 'hidden',
          }}
        >
          {photo ? (
            <Img
              src={staticFile(photo)}
              style={{width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center top'}}
            />
          ) : (
            name.slice(0, 1).toUpperCase()
          )}
        </div>

        <div style={{flex: 1, minWidth: 0}}>
          {/* Guardrail #3: Anti-overflow typography */}
          <div
            style={{
              fontFamily: jakarta,
              fontSize: 34,
              fontWeight: 900,
              color: dt.mainText,
              letterSpacing: '-0.02em',
              lineHeight: 1.15,
              wordWrap: 'break-word',
              whiteSpace: 'normal',
            }}
          >
            {name}
          </div>
          <div
            style={{
              marginTop: 6,
              fontFamily: manrope,
              fontSize: 24,
              fontWeight: 700,
              color: COLORS.coral,
              wordWrap: 'break-word',
            }}
          >
            {title}
          </div>
          <div
            style={{
              marginTop: 4,
              fontFamily: jetbrainsMono,
              fontSize: 22,
              fontWeight: 800,
              color: dt.secondaryText,
            }}
          >
            {handle}
          </div>
        </div>
      </div>

      {/* Guardrail #4: CTA Pill button with proper spacing */}
      <div
        style={{
          marginTop: 32,
          borderRadius: 999,
          border: `2px solid ${dt.border}`,
          background: COLORS.hero,
          boxShadow: '4px 4px 0px #1A1A1A',
          padding: '16px 28px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 20,
        }}
      >
        <div
          style={{
            fontFamily: jakarta,
            fontSize: 28,
            fontWeight: 900,
            color: COLORS.ink,
            letterSpacing: '-0.01em',
            wordWrap: 'break-word',
          }}
        >
          {ctaButton}
        </div>
        <div
          style={{
            fontFamily: jetbrainsMono,
            fontWeight: 900,
            fontSize: 16,
            letterSpacing: '0.06em',
            textTransform: 'uppercase',
            color: COLORS.ink,
            flexShrink: 0,
          }}
        >
          NOW
        </div>
      </div>

      <div
        style={{
          marginTop: 16,
          fontFamily: manrope,
          fontSize: 22,
          fontWeight: 700,
          color: dt.secondaryText,
          textAlign: 'center',
          wordWrap: 'break-word',
        }}
      >
        {ctaSub}
      </div>
    </HardCard>
  );
};

const CodeCard: React.FC<{
  scene: RemotionScene;
  localFrame: number;
}> = ({scene, localFrame}) => {
  const dt = getThemeColors(scene.theme);
  const lines = scene.lines ?? [];
  const dots = ['#FF605C', '#FFBD44', '#00CA4E'];

  return (
    <HardCard theme={scene.theme}>
      <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between'}}>
        <HardBadge text={scene.badge} variant="coral" theme={scene.theme} />
        <div
          style={{
            fontFamily: jetbrainsMono,
            fontSize: 16,
            fontWeight: 800,
            letterSpacing: '0.05em',
            color: dt.secondaryText,
            textTransform: 'uppercase',
          }}
        >
          terminal
        </div>
      </div>

      <div
        style={{
          marginTop: 24,
          borderRadius: 12,
          border: `2px solid ${dt.border}`,
          background: COLORS.codeCard,
          boxShadow: '3px 3px 0px #1A1A1A',
          padding: 26,
          display: 'flex',
          flexDirection: 'column',
          gap: 14,
        }}
      >
        <div style={{display: 'flex', gap: 10, marginBottom: 6}}>
          {dots.map((c) => (
            <div key={c} style={{width: 16, height: 16, borderRadius: 999, background: c}} />
          ))}
        </div>
        {lines.map((line, i) => {
          const enter = spring({
            frame: localFrame - i * 8,
            fps: 30,
            config: {damping: 16, stiffness: 180, mass: 0.8},
          });
          return (
            <div
              key={`${i}-${line}`}
              style={{
                fontFamily: jetbrainsMono,
                fontSize: 25,
                fontWeight: 600,
                lineHeight: 1.35,
                color: i === 0 ? COLORS.accent : '#E8E6E3',
                wordWrap: 'break-word',
                whiteSpace: 'normal',
                opacity: EASE_OUT(enter),
                transform: `translateY(${(1 - enter) * 10}px)`,
              }}
            >
              {line}
            </div>
          );
        })}
      </div>

      <div
        style={{
          marginTop: 26,
          paddingTop: 18,
          borderTop: `1.5px dashed ${dt.border}`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <div style={{fontFamily: manrope, fontSize: 23, fontWeight: 700, color: dt.secondaryText}}>
          {scene.cardTitle ?? 'render di runner'}
        </div>
        <MascotSlot theme={scene.theme} expression={scene.expression ?? 'thinking'} localFrame={localFrame} size={72} />
      </div>
    </HardCard>
  );
};

const PhoneMockup: React.FC<{
  scene: RemotionScene;
  localFrame: number;
}> = ({scene, localFrame}) => {
  const dt = getThemeColors(scene.theme);
  const ok = scene.status !== 'fail';
  const pulse = 1 + 0.012 * Math.sin((localFrame / 30) * Math.PI * 2);

  return (
    <HardCard theme={scene.theme} style={{alignItems: 'center'}}>
      <HardBadge text={scene.badge} variant={ok ? 'accent' : 'coral'} theme={scene.theme} />

      <div
        style={{
          marginTop: 24,
          width: 340,
          height: 520,
          borderRadius: 44,
          border: `6px solid ${dt.border}`,
          background: dt.cardBg,
          boxShadow: '4px 4px 0px #1A1A1A',
          boxSizing: 'border-box',
          padding: 22,
          transform: `scale(${pulse})`,
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        <div style={{height: 14, width: 96, borderRadius: 8, background: dt.border, alignSelf: 'center'}} />
        <div
          style={{
            marginTop: 24,
            fontFamily: jakarta,
            fontSize: 34,
            fontWeight: 900,
            color: dt.mainText,
            textAlign: 'center',
          }}
        >
          {ok ? 'Berhasil' : 'Gagal'}
        </div>
        <div
          style={{
            marginTop: 10,
            fontFamily: manrope,
            fontSize: 22,
            fontWeight: 700,
            color: ok ? COLORS.success : COLORS.fail,
            textAlign: 'center',
          }}
        >
          {ok ? 'Job terkirim ke runner' : 'Cek format job'}
        </div>
        <div
          style={{
            marginTop: 24,
            flex: 1,
            borderRadius: 22,
            border: `3px dashed ${scene.highlightSafeZone ? COLORS.accent : dt.border}`,
            background: scene.highlightSafeZone ? 'rgba(184,242,102,0.18)' : 'transparent',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 22,
            textAlign: 'center',
            fontFamily: manrope,
            fontSize: 22,
            fontWeight: 700,
            color: dt.secondaryText,
            wordWrap: 'break-word',
          }}
        >
          {scene.highlightSafeZone ? 'Area aman: teks di dalam garis ini' : 'Pratinjau kartu explainer'}
        </div>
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
    case 'cta_profile':
      return <ProfileCTA scene={scene} localFrame={localFrame} />;
    case 'phone_mockup':
      return <PhoneMockup scene={scene} localFrame={localFrame} />;
    case 'code_card':
      return <CodeCard scene={scene} localFrame={localFrame} />;
    default:
      return <HardCard theme={scene.theme} style={{alignItems: 'center', justifyContent: 'center'}} />;
  }
};
