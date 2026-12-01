// Komponen UI untuk ui-lyric-motion. Semua motion deterministic dari frame/props.
// Tidak ada Math.random(), Date.now(), logo platform, atau elemen di luar safe zone.
const React = require('react');
const { staticFile } = require('remotion');

const h = React.createElement;
const YELLOW = '#FACC15';

function assetUrl(assets, name) {
  return assets && assets.available && assets.available[name]
    ? staticFile('assets/' + name)
    : null;
}

function Words({ text, progress, size = 64, inactiveColor = '#fffdf4', activeColor = YELLOW, activeBg = 'rgba(250,204,21,0.14)' }) {
  const words = (text || '').split(/\s+/).filter(Boolean).slice(-5);
  if (!words.length) return null;
  const active = Math.min(words.length - 1, Math.max(0, Math.floor(progress * words.length)));
  const raw = progress * words.length; // posisi fokus relatif desimal, bergerak tiap frame
  return h(
    'div',
    {
      style: {
        position: 'relative',
        display: 'flex',
        flexWrap: 'wrap',
        gap: '0 12px',
        fontSize: size,
        fontWeight: 800,
        lineHeight: 1.14,
        letterSpacing: -1.5,
      },
    },
    ...words.map((word, index) => {
      // Gerak hidup pada subjek utama: kata di sekitar fokus naik-turun halus dan
      // menyala bertahap. Bukan latar/gradien, jadi tidak menyamarkan teks diam.
      const focus = Math.max(0, 1 - Math.abs(raw - (index + 0.5)));
      return h(
        'span',
        {
          key: index,
          style: {
            color: index === active ? activeColor : inactiveColor,
            background: index === active
              ? activeBg
              : (focus > 0.02 ? 'rgba(250,204,21,' + (focus * 0.12).toFixed(3) + ')' : 'transparent'),
            borderRadius: 10,
            padding: '0 4px',
            transform: 'translateY(' + (-10 * focus).toFixed(2) + 'px) scale(' + (0.96 + 0.06 * focus).toFixed(3) + ')',
            opacity: (0.82 + 0.18 * focus).toFixed(3),
            display: 'inline-block',
          },
        },
        word
      );
    }),
    h('div', {
      style: {
        position: 'absolute',
        left: ((raw / words.length) * 100).toFixed(2) + '%',
        top: '100%',
        width: (100 / words.length).toFixed(2) + '%',
        height: 8,
        borderRadius: 4,
        background: YELLOW,
        boxShadow: '0 0 22px rgba(250,204,21,0.65)',
      },
    })
  );
}

function SpotifyLyrics({ scene, progress, assets, track }) {
  const L = scene.layout;
  const cover = assetUrl(assets, 'cover.jpg');
  return h(
    'div',
    {
      style: {
        position: 'absolute',
        inset: 0,
        background: 'linear-gradient(180deg,#0d241b 0%,#091510 48%,#050806 100%)',
        color: '#ffffff',
      },
    },
    h('div', { style: { position: 'absolute', left: L.x, top: 110, fontSize: 22, letterSpacing: 5, color: '#9fe8bd' } }, 'NOW PLAYING'),
    h('div', { style: { position: 'absolute', left: L.x, top: 152, fontSize: 36, fontWeight: 700 } }, (track && track.title) || ''),
    h('div', { style: { position: 'absolute', left: L.x, top: 202, fontSize: 24, color: '#a9b5ad' } }, (track && track.artist) || ''),
    cover
      ? h('img', {
          src: cover,
          style: {
            position: 'absolute', left: L.cover.x, top: L.cover.y,
            width: L.cover.w, height: L.cover.h, borderRadius: 28,
            objectFit: 'cover', boxShadow: '0 24px 60px rgba(0,0,0,.55)',
          },
        })
      : null,
    h(
      'div',
      {
        style: {
          position: 'absolute', left: L.x, top: L.y, width: L.w, height: L.h,
          display: 'flex', alignItems: 'center',
        },
      },
      h(Words, { text: scene.text, progress, size: 66 })
    ),
    h(
      'div',
      {
        style: {
          position: 'absolute', left: L.x, top: 1490, width: L.w, height: 8,
          borderRadius: 8, background: 'rgba(255,255,255,.18)',
        },
      },
      h('div', { style: { width: (progress * 100) + '%', height: '100%', borderRadius: 8, background: YELLOW } })
    )
  );
}

function IosSettings({ scene, progress, assets }) {
  const L = scene.layout;
  const avatar = assetUrl(assets, 'avatar.jpg');
  const rows = [0, 1, 2].map((index) => {
    const active = index === 1;
    return h(
      'div',
      {
        key: index,
        style: {
          margin: '26px 36px', padding: '24px 28px', borderRadius: 22,
          background: active ? '#fff6d8' : '#f6f7fa',
          border: active ? '2px solid ' + YELLOW : '1px solid #e8eaf0',
          display: 'flex', alignItems: 'center', gap: 18,
        },
      },
      avatar ? h('img', { src: avatar, style: { width: 72, height: 72, borderRadius: 36, objectFit: 'cover' } }) : null,
      h(
        'div',
        { style: { flex: 1, fontSize: active ? 34 : 28, fontWeight: active ? 700 : 500, color: '#111827' } },
        active
          ? h(Words, {
              text: scene.text, progress, size: 34,
              inactiveColor: '#111827', activeColor: '#111827', activeBg: YELLOW,
            })
          : (index === 0 ? 'Bahasa · English' : 'Sinkronisasi lirik')
      ),
      h(
        'div',
        { style: { width: 84, height: 46, borderRadius: 23, background: active ? YELLOW : '#34c759', position: 'relative' } },
        h('div', {
          style: {
            position: 'absolute', top: 4, left: active ? 42 : 4,
            width: 38, height: 38, borderRadius: 19, background: '#ffffff',
          },
        })
      )
    );
  });
  return h(
    'div',
    { style: { position: 'absolute', inset: 0, background: 'linear-gradient(180deg,#eef1f6,#dfe4ec)', color: '#111827' } },
    h(
      'div',
      {
        style: {
          position: 'absolute', left: L.x, top: 110, width: L.w,
          display: 'flex', justifyContent: 'space-between', fontSize: 22, fontWeight: 700,
        },
      },
      '9:41',
      '•••'
    ),
    h(
      'div',
      {
        style: {
          position: 'absolute', left: L.x, top: L.y, width: L.w, height: L.h,
          borderRadius: 42, background: 'rgba(255,255,255,.94)',
          boxShadow: '0 30px 70px rgba(20,30,50,.18)', overflow: 'hidden',
        },
      },
      h('div', { style: { padding: '36px 40px', fontSize: 30, fontWeight: 700, borderBottom: '1px solid #e5e7eb' } }, 'Lirik & Pengaturan'),
      ...rows
    )
  );
}

function IgDm({ scene, progress, assets }) {
  const L = scene.layout;
  const avatar = assetUrl(assets, 'avatar.jpg');
  const dots = [0, 1, 2].map((index) =>
    h('span', {
      key: index,
      style: {
        width: 14, height: 14, borderRadius: 7,
        background: (Math.floor(progress * 6) % 3) === index ? YELLOW : '#4b4b55',
      },
    })
  );
  return h(
    'div',
    { style: { position: 'absolute', inset: 0, background: 'linear-gradient(180deg,#17171c,#0d0d11)', color: '#ffffff' } },
    h(
      'div',
      {
        style: {
          position: 'absolute', left: L.x, top: L.y, width: L.w, height: L.h,
          borderRadius: 36, background: '#121216', border: '1px solid #26262c', overflow: 'hidden',
        },
      },
      h(
        'div',
        { style: { height: 110, borderBottom: '1px solid #26262c', display: 'flex', alignItems: 'center', gap: 16, padding: '0 28px' } },
        avatar ? h('img', { src: avatar, style: { width: 72, height: 72, borderRadius: 36, objectFit: 'cover' } }) : null,
        h(
          'div',
          {},
          h('div', { style: { fontSize: 28, fontWeight: 700 } }, 'Lirik'),
          h('div', { style: { fontSize: 18, color: '#8b8b93' } }, 'online')
        )
      ),
      h(
        'div',
        { style: { padding: '40px 28px' } },
        h(
          'div',
          {
            style: {
              maxWidth: 700, padding: '26px 30px', borderRadius: '26px 26px 26px 8px',
              background: '#2a2a31', fontSize: 46, lineHeight: 1.2,
            },
          },
          h(Words, { text: scene.text, progress, size: 46 })
        ),
        h('div', { style: { marginTop: 28, display: 'flex', gap: 10 } }, ...dots)
      )
    )
  );
}

function NotepadHighlight({ scene, progress }) {
  const L = scene.layout;
  return h(
    'div',
    { style: { position: 'absolute', inset: 0, background: '#f6efe2', color: '#2b2118' } },
    h(
      'div',
      {
        style: {
          position: 'absolute', left: L.x, top: L.y, width: L.w, height: L.h,
          borderRadius: 20, background: '#fffdf7', padding: '48px 44px',
          boxShadow: '0 26px 60px rgba(90,70,40,.18)',
          backgroundImage: 'repeating-linear-gradient(180deg,rgba(0,0,0,0) 0px,rgba(0,0,0,0) 63px,#e7dfcf 64px)',
        },
      },
      h('div', { style: { fontSize: 24, letterSpacing: 3, color: '#9a8a72' } }, 'CATATAN HARIAN'),
      h('div', { style: { marginTop: 90, fontSize: 60, fontWeight: 700, lineHeight: 1.25 } },
        h(Words, {
          text: scene.text, progress, size: 60,
          inactiveColor: '#2b2118', activeColor: '#2b2118', activeBg: YELLOW,
        })),
      h('div', { style: { marginTop: 40, width: (progress * 100) + '%', height: 14, borderRadius: 7, background: 'rgba(255,216,77,.75)' } })
    )
  );
}

function DesktopWindows({ scene, progress }) {
  const L = scene.layout;
  const chrome = ['#ff6b6b', YELLOW, '#5dd39e'].map((color, index) =>
    h('span', { key: index, style: { width: 18, height: 18, borderRadius: 9, background: color } })
  );
  return h(
    'div',
    { style: { position: 'absolute', inset: 0, background: 'linear-gradient(135deg,#1b2a4a,#0e1628)' } },
    h(
      'div',
      {
        style: {
          position: 'absolute', left: L.x, top: L.y, width: L.w, height: L.h,
          borderRadius: 18, background: '#1f2430', overflow: 'hidden',
          boxShadow: '0 30px 80px rgba(0,0,0,.5)', color: '#e6e9f0',
        },
      },
      h('div', { style: { height: 72, background: '#2a3040', display: 'flex', alignItems: 'center', gap: 12, padding: '0 26px' } },
        ...chrome,
        h('span', { style: { marginLeft: 20, fontSize: 22 } }, 'lirik.txt')),
      h('div', { style: { padding: '40px 36px 0', fontFamily: 'monospace', fontSize: 20, color: '#7f8aa3' } }, '1  |  # lirik'),
      h('div', { style: { padding: '10px 36px', fontFamily: 'monospace' } },
        h(Words, { text: scene.text, progress, size: 52 })),
      h('div', {
        style: {
          marginTop: 30, marginLeft: 36, width: 16, height: 52,
          background: YELLOW, opacity: (Math.floor(progress * 4) % 2 === 0) ? 1 : 0,
        },
      })
    )
  );
}

function EndCard({ scene, frame = 0 }) {
  const L = scene.layout;
  const t = Math.max(0, frame);
  const breathe = 1 + 0.025 * Math.sin(t * 0.13);
  const ctaLift = -4 * Math.sin(t * 0.1);
  const ring = (t % 30) / 30;
  return h(
    'div',
    {
      style: {
        position: 'absolute', inset: 0,
        background: 'linear-gradient(180deg,#10131c,#05070c)', color: '#ffffff',
      },
    },
    h(
      'div',
      {
        style: {
          position: 'absolute', left: L.x, top: L.y, width: L.w, height: L.h,
          display: 'flex', flexDirection: 'column', alignItems: 'center',
          justifyContent: 'center', textAlign: 'center',
        },
      },
      h('div', {
        style: {
          width: 220, height: 220, borderRadius: 110, marginBottom: 46,
          background: 'linear-gradient(145deg,' + YELLOW + ',#e9a900)',
          color: '#141414', display: 'flex', alignItems: 'center',
          justifyContent: 'center', fontSize: 120, fontWeight: 800,
          transform: 'scale(' + breathe.toFixed(4) + ') rotate(' + (0.6 * Math.sin(t * 0.07)).toFixed(2) + 'deg)',
        },
      }, 'F'),
      h('div', { style: { fontSize: 84, fontWeight: 800, color: YELLOW, transform: 'translateY(' + ctaLift.toFixed(2) + 'px)' } }, scene.cta || '@mhfajri_silmi'),
      h('div', { style: { marginTop: 24, fontSize: 30, color: '#c9d1dc' } }, scene.identity || ''),
      h('div', { style: { marginTop: 16, fontSize: 24, color: '#8b94a3' } }, scene.site || ''),
      h('div', { style: { marginTop: 46, padding: '18px 56px', borderRadius: 60, background: YELLOW, color: '#141414', fontSize: 30, fontWeight: 700 } }, 'Follow'),
      h('div', { style: { marginTop: 34, width: 240, height: 8, borderRadius: 4, background: 'rgba(255,255,255,.18)' } },
        h('div', { style: { width: (ring * 100).toFixed(1) + '%', height: '100%', borderRadius: 4, background: YELLOW } })
      )
    )
  );
}

module.exports = {
  spotify_lyrics: SpotifyLyrics,
  ios_settings: IosSettings,
  ig_dm: IgDm,
  notepad_highlight: NotepadHighlight,
  desktop_windows: DesktopWindows,
  end_card: EndCard,
};
