import math, random, subprocess, sys, os
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import numpy as np

W, H, FPS = 576, 1024, 30
def _find_font():
    import glob
    env = os.environ.get('VIDEO_FONT')
    cands = [env] if env else []
    cands += ['/usr/share/fonts/truetype/google-fonts/Poppins-Bold.ttf',
              os.path.expanduser('~/.fonts/Poppins-Bold.ttf'),
              '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',
              '/usr/share/fonts/dejavu/DejaVuSans-Bold.ttf',
              '/Library/Fonts/Arial Bold.ttf', '/System/Library/Fonts/Supplemental/Arial Bold.ttf',
              'C:/Windows/Fonts/arialbd.ttf']
    for c in cands:
        if c and os.path.exists(c): return c
    for pat in ('/usr/share/fonts/**/*Bold.ttf', '/usr/share/fonts/**/*Bold.otf'):
        g = glob.glob(pat, recursive=True)
        if g: return g[0]
    raise SystemExit('Tidak ada font bold. Set env VIDEO_FONT=/path/ke/font-bold.ttf')
FB = _find_font()

# ---------------------------------------------------------------- helpers
def clamp(x, a=0.0, b=1.0): return max(a, min(b, x))
def lerp(a, b, t): return a + (b - a) * t
def out_back(t, s=2.0):
    t = clamp(t) - 1
    return 1 + t * t * ((s + 1) * t + s)
def out_elastic(t):
    t = clamp(t)
    if t in (0, 1): return t
    return 2 ** (-10 * t) * math.sin((t * 10 - 0.75) * (2 * math.pi) / 3) + 1
def io_cubic(t):
    t = clamp(t)
    return 4 * t ** 3 if t < .5 else 1 - (-2 * t + 2) ** 3 / 2
def out_cubic(t): t = clamp(t); return 1 - (1 - t) ** 3
def hexc(h, a=255):
    h = h.lstrip('#'); return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), a)
def mixc(c1, c2, t): return tuple(int(lerp(c1[i], c2[i], t)) for i in range(4))

_fonts = {}
def font(sz):
    if sz not in _fonts: _fonts[sz] = ImageFont.truetype(FB, sz)
    return _fonts[sz]

# ---------------------------------------------------------------- scenes
DEFAULT_SC = [
    dict(kind='sleepy', dur=3.2, bg=('#2a1d16', '#3d2b20'), badge=None,
         lines=[('NGANTUK', 'white', 84), ('PAS KERJA?', 'yellow', 80)], ty=(175, 285),
         sub='Mata udah 5 watt, kerjaan belum kelar?', hl={'5', 'watt,'}),
    dict(kind='drink', dur=4.0, bg=('#10304c', '#1a4a70'), badge='TIP 1',
         lines=[('MINUM', 'white', 78), ('AIR DULU', 'yellow', 78)], ty=(222, 305),
         sub='Minum air putih dulu, jangan langsung kopi ketiga.', hl={'air', 'putih'}),
    dict(kind='stretch', dur=4.0, bg=('#2f1a4c', '#472a72'), badge='TIP 2',
         lines=[('BERDIRI &', 'white', 78), ('REGANG', 'yellow', 78)], ty=(222, 305),
         sub='Berdiri, regangin badan, tulangmu bakal bilang makasih.', hl={'regangin'}),
    dict(kind='walk', dur=4.0, bg=('#10402e', '#1a5c42'), badge='TIP 3',
         lines=[('JALAN', 'white', 78), ('5 MENIT', 'yellow', 78)], ty=(222, 305),
         sub='Jalan lima menit aja, otak langsung ke-restart.', hl={'ke-restart.'}),
    dict(kind='nap', dur=3.8, bg=('#4c1a2c', '#702a46'), badge='BONUS',
         lines=[('POWER NAP', 'white', 74), ('15 MENIT', 'yellow', 74)], ty=(222, 305),
         sub='Awas, jangan sampai sejam. Nanti bangun malah linglung.', hl={'jangan', 'sejam.'}),
    dict(kind='wave', dur=3.8, bg=('#4c2c12', '#704218'), badge=None,
         lines=[('SIMPAN', 'yellow', 90), ('BIAR NGGAK LUPA!', 'white', 47)], ty=(180, 262),
         sub='Kirim ke temen yang tiap siang kepalanya jatuh.', hl={'temen', 'jatuh.'}),
]

SC = []; TOTAL = 0.0; SUBL = []
def setup(scenes):
    global SC, TOTAL, SUBL
    SC = scenes
    t = 0.0
    for sc in SC:
        sc['start'] = t; t += sc['dur']
    TOTAL = t
    SUBL = [layout_sub(sc['sub'].split()) for sc in SC]

def load_config(path):
    import json
    cfg = json.load(open(path, encoding='utf-8'))
    out = []
    for sc in cfg['scenes']:
        out.append(dict(kind=sc['kind'], dur=float(sc['dur']), bg=tuple(sc['bg']), badge=sc.get('badge'),
                        lines=[tuple(l) for l in sc['lines']], ty=tuple(sc['ty']), sub=sc['sub'], hl=set(sc.get('hl', []))))
    return out

COL = {'white': hexc('#ffffff'), 'yellow': hexc('#ffd23f')}

# ---------------------------------------------------------------- character
K = 2.4                       # px per unit in 2x layer (final 1.2 after halving)
LU = 560                      # layer units
LPX = int(LU * K)             # layer px (2x)
OX, OY = 280 * K, 360 * K     # hip origin (2x px)
HIP_PX = (OX / 2, OY / 2)     # hip origin after downscale
FEET_DY = 126                 # feet below hip at final px

OUT = hexc('#17151c'); HEADC = hexc('#2b2a33'); SKIN = hexc('#ffd9b3')
HOOD = hexc('#ffcf33'); HOODD = hexc('#e0a912'); PANTS = hexc('#3a4a96')
WHITE = hexc('#ffffff'); PINK = hexc('#ff8fa3', 150)
L1, L2 = 58, 54

def P_(x, y): return (OX + x * K, OY + y * K)

def limb(d, p0, p1, w, col):
    a = P_(*p0); b = P_(*p1)
    for ww, cc in ((w + 7, OUT), (w, col)):
        d.line([a, b], fill=cc, width=int(ww * K))
        for q in (a, b):
            r = ww * K / 2
            d.ellipse([q[0] - r, q[1] - r, q[0] + r, q[1] + r], fill=cc)

def fk(sh, a1, a2, l1=L1, l2=L2):
    e = (sh[0] + l1 * math.cos(math.radians(a1)), sh[1] + l1 * math.sin(math.radians(a1)))
    h = (e[0] + l2 * math.cos(math.radians(a2)), e[1] + l2 * math.sin(math.radians(a2)))
    return e, h

def clip_poly_below(poly, ylevel):
    out = []
    n = len(poly)
    for i in range(n):
        a, b = poly[i], poly[(i + 1) % n]
        ina, inb = a[1] >= ylevel, b[1] >= ylevel
        if ina: out.append(a)
        if ina != inb:
            t = (ylevel - a[1]) / (b[1] - a[1])
            out.append((a[0] + (b[0] - a[0]) * t, ylevel))
    return out

def draw_glass(d, hand, tilt, fill):
    hw_top, hw_bot, hh = 17, 12, 48
    loc = [(-hw_top, -hh / 2), (hw_top, -hh / 2), (hw_bot, hh / 2), (-hw_bot, hh / 2)]
    ang = math.radians(tilt)
    def rot(p):
        return (hand[0] + p[0] * math.cos(ang) - p[1] * math.sin(ang),
                hand[1] + p[0] * math.sin(ang) + p[1] * math.cos(ang))
    poly = [rot(p) for p in loc]
    # water
    if fill > 0.02:
        ylocal = hh / 2 - fill * hh
        lvl = rot((0, ylocal))[1]
        wp = clip_poly_below(poly, lvl)
        if len(wp) >= 3:
            d.polygon([P_(*p) for p in wp], fill=hexc('#5cc8ff', 235))
    d.polygon([P_(*p) for p in poly], outline=hexc('#e8f6ff', 255))
    pts = [P_(*p) for p in poly] + [P_(*poly[0])]
    d.line(pts, fill=hexc('#e8f6ff', 255), width=int(3 * K), joint='curve')
    return poly

def draw_head(P, T):
    S = int(300 * K)
    im = Image.new('RGBA', (S, S), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    c = (150 * K, 150 * K)
    def R(x0, y0, x1, y1): return [c[0] + x0 * K, c[1] + y0 * K, c[0] + x1 * K, c[1] + y1 * K]
    for sx in (-1, 1):  # ears
        d.ellipse(R(sx * 88 - 11, -12, sx * 88 + 11, 14), fill=OUT)
        d.ellipse(R(sx * 88 - 7, -8, sx * 88 + 7, 10), fill=HEADC)
    d.rounded_rectangle(R(-86, -82, 86, 82), radius=int(30 * K), fill=OUT)
    d.rounded_rectangle(R(-80, -76, 80, 76), radius=int(25 * K), fill=HEADC)
    d.rounded_rectangle(R(-67, -59, 67, 66), radius=int(19 * K), fill=SKIN)
    # hair tuft
    d.polygon([(c[0] - 14 * K, c[1] - 76 * K), (c[0] + 2 * K, c[1] - 100 * K), (c[0] + 16 * K, c[1] - 76 * K)], fill=OUT)
    # blush
    for sx in (-1, 1): d.ellipse(R(sx * 46 - 12, 18, sx * 46 + 12, 34), fill=PINK)
    kind, lx, ly = P['eyes']
    brow_lift, brow_ang = P['brow']
    for sx in (-1, 1):
        ex, ey = sx * 31, -8
        if kind in ('open', 'half', 'wide'):
            rx, ry = (15, 19) if kind != 'wide' else (18, 23)
            d.ellipse(R(ex - rx, ey - ry, ex + rx, ey + ry), fill=WHITE, outline=OUT, width=int(2.5 * K))
            pr = 7 if kind != 'wide' else 5
            d.ellipse(R(ex + lx - pr, ey + ly - pr, ex + lx + pr, ey + ly + pr), fill=OUT)
            d.ellipse(R(ex + lx - 2.5, ey + ly - 5, ex + lx + 1, ey + ly - 1.5), fill=WHITE)
            if kind == 'half':
                d.rectangle(R(ex - rx - 3, ey - ry - 4, ex + rx + 3, ey + 1), fill=SKIN)
                d.line([P2(c, ex - rx, ey + 1), P2(c, ex + rx, ey + 1)], fill=OUT, width=int(3.5 * K))
        elif kind == 'closed':
            d.arc(R(ex - 14, ey - 8, ex + 14, ey + 10), 20, 160, fill=OUT, width=int(4 * K))
        elif kind == 'happy':
            d.arc(R(ex - 14, ey - 6, ex + 14, ey + 18), 200, 340, fill=OUT, width=int(4.5 * K))
        # brows
        by = -36 - brow_lift
        inner = by - brow_ang * 6; outer = by + brow_ang * 6
        d.line([P2(c, ex - sx * 14, inner), P2(c, ex + sx * 14, outer)], fill=OUT, width=int(4 * K))
    mk, ma = P['mouth']
    my = 36
    if mk == 'smile':
        d.arc(R(-16, my - 14, 16, my + 10), 20, 160, fill=OUT, width=int(4 * K))
    elif mk == 'flat':
        d.line([P2(c, -9, my), P2(c, 9, my)], fill=OUT, width=int(4 * K))
    elif mk == 'open':
        rx = lerp(8, 17, ma); ry = lerp(3, 25, ma)
        d.ellipse(R(-rx, my - ry * 0.4, rx, my + ry), fill=hexc('#3a0f1a'), outline=OUT, width=int(2.5 * K))
        d.ellipse(R(-rx * 0.6, my + ry * 0.35, rx * 0.6, my + ry * 0.95), fill=hexc('#ff6b81'))
    elif mk == 'grin':
        d.chord(R(-22, my - 18, 22, my + 20), 0, 180, fill=hexc('#3a0f1a'), outline=OUT, width=int(2.5 * K))
        d.rectangle(R(-17, my - 1, 17, my + 5), fill=WHITE)
        d.chord(R(-22, my - 18, 22, my + 20), 0, 180, outline=OUT, width=int(2.5 * K))
    if P.get('sweat'):
        sx0, sy0 = 70, -50 + 6 * math.sin(T * 8)
        d.ellipse(R(sx0 - 6, sy0, sx0 + 6, sy0 + 16), fill=hexc('#7fd4ff'), outline=OUT, width=int(1.5 * K))
    return im

def P2(c, x, y): return (c[0] + x * K, c[1] + y * K)

def draw_char(P, T):
    im = Image.new('RGBA', (LPX, LPX), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    # legs
    for sx, key in ((-1, 'legL'), (1, 'legR')):
        a1, a2 = P[key]
        hip = (sx * 22, 0)
        knee, ank = fk(hip, a1, a2, 48, 46)
        limb(d, hip, knee, 24, PANTS); limb(d, knee, ank, 22, PANTS)
        shoe = (ank[0] + sx * 5, ank[1] + 7)
        s0 = P_(shoe[0] - 19, shoe[1] - 9); s1 = P_(shoe[0] + 19, shoe[1] + 9)
        d.ellipse([s0[0] - 3 * K, s0[1] - 3 * K, s1[0] + 3 * K, s1[1] + 3 * K], fill=OUT)
        d.ellipse([s0[0], s0[1], s1[0], s1[1]], fill=WHITE)
    # torso
    t0_, t1_ = P_(-50, -114), P_(50, 4)
    d.rounded_rectangle([t0_[0] - 3 * K, t0_[1] - 3 * K, t1_[0] + 3 * K, t1_[1] + 3 * K], radius=int(30 * K), fill=OUT)
    d.rounded_rectangle([t0_[0], t0_[1], t1_[0], t1_[1]], radius=int(27 * K), fill=HOOD)
    p0, p1 = P_(-28, -34), P_(28, -6)
    d.rounded_rectangle([p0[0], p0[1], p1[0], p1[1]], radius=int(10 * K), fill=HOODD)
    for sx in (-1, 1):
        d.line([P_(sx * 10, -100), P_(sx * 12, -72)], fill=WHITE, width=int(3 * K))
    d.ellipse([*P_(-13, -66), *P_(13, -44)], fill=OUT)
    # star badge
    cx, cy = P_(0, -55); r = 7 * K
    d.polygon([(cx, cy - r), (cx + r * .3, cy - r * .3), (cx + r, cy), (cx + r * .3, cy + r * .3),
               (cx, cy + r), (cx - r * .3, cy + r * .3), (cx - r, cy), (cx - r * .3, cy - r * .3)], fill=hexc('#ffd23f'))
    # arms (back ones now, front ones after head)
    hands = {}; segs = {}; front = {}
    for sx, key in ((-1, 'armL'), (1, 'armR')):
        a1, a2 = P[key]
        sh = (sx * 42, -94)
        el, ha = fk(sh, a1, a2)
        hands[sx] = ha; segs[sx] = (sh, el, ha)
        front[sx] = (ha[1] < -118 and abs(ha[0]) < 80)
    def paint_arm(sx):
        sh, el, ha = segs[sx]
        limb(d, sh, el, 21, HOOD); limb(d, el, ha, 20, HOOD)
        if sx == 1 and P.get('glass'):
            tilt, fill = P['glass']
            draw_glass(d, hands[1], tilt, fill)
        h = hands[sx]; r = 11.5
        d.ellipse([*P_(h[0] - r - 2.5, h[1] - r - 2.5), *P_(h[0] + r + 2.5, h[1] + r + 2.5)], fill=OUT)
        d.ellipse([*P_(h[0] - r, h[1] - r), *P_(h[0] + r, h[1] + r)], fill=SKIN)
    for sx in (-1, 1):
        if not front[sx]: paint_arm(sx)
    # head
    hd = draw_head(P, T)
    tilt = P['tilt']
    hc = (150 * K, 150 * K + 74 * K)
    hd = hd.rotate(tilt, center=hc, resample=Image.BICUBIC)
    hx = OX - 150 * K
    hy = OY + (-182 + P['hdy']) * K - 150 * K
    im.alpha_composite(hd, (int(hx), int(hy)))
    for sx in (-1, 1):
        if front[sx]: paint_arm(sx)
    return im.resize((LPX // 2, LPX // 2), Image.LANCZOS)

def over(frame, layer, x, y):
    x, y = int(round(x)), int(round(y))
    w, h = layer.size
    sx0 = max(0, -x); sy0 = max(0, -y)
    sx1 = min(w, frame.size[0] - x); sy1 = min(h, frame.size[1] - y)
    if sx1 <= sx0 or sy1 <= sy0: return
    frame.alpha_composite(layer.crop((sx0, sy0, sx1, sy1)), (x + sx0, y + sy0))

def place_char(frame, layer, P, cx, hip_y):
    sx, sy = P['sq']
    hx, hy = HIP_PX
    fy = hy + FEET_DY
    w, h = layer.size
    if abs(sx - 1) > 1e-3 or abs(sy - 1) > 1e-3:
        l2 = layer.resize((max(1, int(w * sx)), max(1, int(h * sy))), Image.BICUBIC)
        nl = Image.new('RGBA', (w, h), (0, 0, 0, 0))
        nl.paste(l2, (int(round(hx - hx * sx)), int(round(fy - fy * sy))))
        layer = nl
    rot = P['rot']
    if abs(rot) > 1e-3:
        c = (hx, hy) if P['rotc'] == 'hip' else (hx, fy)
        layer = layer.rotate(rot, center=c, resample=Image.BICUBIC)
        if P['rotc'] != 'hip':
            pass
    # hip target
    ty = hip_y - P['jump']
    if P['rotc'] != 'hip':
        # keep feet planted when scaling: hip moves with sy
        ty = hip_y + (1 - sy) * FEET_DY * 0 - P['jump']
    over(frame, layer, cx - hx, ty - hy)

# ---------------------------------------------------------------- poses
def blinking(T): return (T % 3.3) < 0.12

def base_pose(T):
    b = math.sin(T * 4.5)
    return dict(tilt=0, hdy=0, eyes=('open', 0, 0), mouth=('smile', 0), brow=(0, 0),
                armL=(104, 98), armR=(76, 82), legL=(95, 93), legR=(85, 87),
                sq=(1 - 0.012 * b, 1 + 0.018 * b), jump=0, rot=0, rotc='feet', sweat=False, glass=None)

def blend(a, b, t): return (lerp(a[0], b[0], t), lerp(a[1], b[1], t))

MOUTH_COVER = (-68, 175)

def pose(si, lt, T):
    P = base_pose(T)
    pop = out_back(lt / 0.5, 2.4)
    kd = SC[si]['kind']
    if kd == 'sleepy':
        p = lt % 1.7
        P['armR'] = (76, 82)
        if p < 1.15:
            k = io_cubic(p / 1.15)
            P['tilt'] = -22 * k; P['hdy'] = 12 * k
            P['eyes'] = ('open', 0, 0) if k < .3 else (('half', 0, 4) if k < .8 else ('closed', 0, 0))
            y = clamp((p - .25) / .65)
            if 0 < y < 1:
                P['mouth'] = ('open', math.sin(y * math.pi) * .95)
                P['armR'] = blend((76, 82), MOUTH_COVER, math.sin(y * math.pi) ** .6)
            P['brow'] = (-3 * k, -0.5 * k)
            P['sq'] = (1 + .02 * k, 1 - .03 * k)
        elif p < 1.32:
            k = (p - 1.15) / 0.17
            P['tilt'] = lerp(-22, 7, out_cubic(k)); P['hdy'] = lerp(12, -4, k)
            P['eyes'] = ('wide', 0, 0); P['mouth'] = ('open', .45); P['brow'] = (10, 0)
            P['jump'] = 18 * math.sin(k * math.pi); P['sq'] = (.95, 1.07)
        else:
            k = (p - 1.32) / 0.38
            P['tilt'] = lerp(7, 0, k); P['eyes'] = ('half', 0, 3); P['mouth'] = ('flat', 0)
            P['brow'] = (-3, -.5)
    elif kd == 'drink':
        if lt < 0.5:
            P['glass'] = (0, 0.9); P['armR'] = (60, -35)
            P['eyes'] = ('open', 3, 0); P['mouth'] = ('smile', 0)
            P['jump'] = 20 * math.sin(clamp(lt / .5) * math.pi)
        elif lt < 2.55:
            k = io_cubic((lt - .5) / .45)
            P['armR'] = blend((60, -35), (-68, 175), k)
            gt = io_cubic((lt - .8) / .5)
            P['glass'] = (lerp(0, 62, gt), lerp(0.9, 0.9, 0) if lt < 1.05 else 0.9 - 0.82 * io_cubic((lt - 1.05) / 1.35))
            P['tilt'] = lerp(0, 9, gt)
            P['eyes'] = ('closed', 0, 0) if lt > .8 else ('open', 0, 0)
            gulp = (lt - 1.2) % 0.33
            if lt > 1.2 and gulp < 0.12: P['hdy'] = 4 * math.sin(gulp / .12 * math.pi)
            P['mouth'] = ('flat', 0)
        else:
            k = clamp((lt - 2.55) / .35)
            P['armR'] = blend((-68, 175), (60, -35), io_cubic(k))
            P['glass'] = (lerp(62, 0, io_cubic(k)), 0.08)
            e = clamp((lt - 2.65) / .5)
            P['eyes'] = ('happy', 0, 0); P['mouth'] = ('grin', 0)
            P['jump'] = 24 * abs(math.sin((lt - 2.65) * 7)) * (1 - e) if lt > 2.65 else 0
            P['sq'] = (1 + .05 * math.sin((lt - 2.55) * 9) * (1 - e), 1 - .05 * math.sin((lt - 2.55) * 9) * (1 - e))
    elif kd == 'stretch':
        if lt < .5:
            k = io_cubic(lt / .5)
            P['sq'] = (lerp(1, 1.1, k), lerp(1, .84, k))
            P['armL'] = blend((104, 98), (125, 120), k); P['armR'] = blend((76, 82), (55, 60), k)
            P['eyes'] = ('closed', 0, 0); P['mouth'] = ('flat', 0); P['brow'] = (-2, .5)
        elif lt < 1.0:
            k = (lt - .5) / .5
            P['jump'] = 34 * math.sin(clamp(k) * math.pi)
            P['sq'] = (lerp(.9, .96, k), lerp(1.14, 1.06, k))
            P['armL'] = blend((125, 120), (-152, -108), out_cubic(k)); P['armR'] = blend((55, 60), (-28, -72), out_cubic(k))
            P['eyes'] = ('wide', 0, -2); P['mouth'] = ('open', .6); P['brow'] = (9, 0)
            P['legL'] = (100, 112) if k < .8 else (95, 93); P['legR'] = (80, 68) if k < .8 else (85, 87)
        else:
            s = lt - 1.0
            sw = math.sin(s * 4.2)
            P['rot'] = 11 * sw
            P['armL'] = (-152 + 7 * sw, -108 + 10 * sw); P['armR'] = (-28 + 7 * sw, -72 + 10 * sw)
            P['sq'] = (.97, 1.06 + .012 * math.sin(s * 8))
            P['eyes'] = ('happy', 0, 0); P['mouth'] = ('open', .55 + .2 * math.sin(s * 3)); P['brow'] = (6, 0)
            P['tilt'] = -6 * sw
    elif kd == 'walk':
        ph = T * 2 * math.pi * 1.5
        s_ = math.sin(ph)
        P['legL'] = (90 + 34 * s_, 90 + 34 * s_ + 30 * max(0, -math.cos(ph)))
        P['legR'] = (90 - 34 * s_, 90 - 34 * s_ + 30 * max(0, math.cos(ph)))
        P['armL'] = (92 - 38 * s_, 92 - 38 * s_ - 25)
        P['armR'] = (88 + 38 * s_, 88 + 38 * s_ - 25)
        P['jump'] = 9 * abs(math.cos(ph))
        P['tilt'] = 3 * s_
        P['eyes'] = ('open', 4, 0) if not blinking(T) else ('closed', 0, 0)
        P['mouth'] = ('open', .25 + .1 * math.sin(ph * 2)) if lt > 2.9 else ('smile', 0)
        if lt > 2.9: P['sweat'] = True
        P['sq'] = (1, 1)
    elif kd == 'nap':
        P['rot'] = 90; P['rotc'] = 'hip'
        b = math.sin(lt * 3.2)
        P['eyes'] = ('closed', 0, 0); P['mouth'] = ('open', .15 + .12 * b)
        P['sq'] = (1 + .012 * b, 1 + .018 * b)
        P['armL'] = (112, 100); P['armR'] = (68, 80)
        P['legL'] = (92, 90); P['legR'] = (88, 90)
        if lt > 2.7:
            k = lt - 2.7
            P['eyes'] = ('wide', 0, 0); P['mouth'] = ('open', .7); P['brow'] = (10, 0)
            P['rot'] = 90 - 14 * math.sin(k * 18) * math.exp(-k * 1.2) - 10 * clamp(k / .3)
            P['jump'] = 0
    elif kd == 'ride':
        b = math.sin(T * 3.2)
        P['legL'] = (12 + 5 * b, 88); P['legR'] = (14 - 5 * b, 92)
        P['armL'] = (120, 150); P['armR'] = (60, 30)
        P['tilt'] = 9 + 3 * b
        P['jump'] = 6 * abs(math.sin(T * 3.2))
        P['sq'] = (1 + .01 * b, 1 - .015 * b)
        P['eyes'] = ('open', 4, -1) if not blinking(T) else ('closed', 0, 0)
        P['mouth'] = ('open', .35) if lt > 1.2 else ('smile', 0)
        P['brow'] = (5, 0); P['sweat'] = lt > 2.2
    elif kd == 'brake':
        k = math.exp(-((lt - .35) / .45) ** 2)
        sh = math.sin(T * 34) * k
        P['legL'] = (118 + 12 * k, 132); P['legR'] = (62 - 12 * k, 48)
        P['armL'] = (150 + 15 * k, 165); P['armR'] = (30 - 15 * k, 15)
        P['tilt'] = -16 * k + 4 * sh
        P['rot'] = 7 * sh
        P['jump'] = 0
        P['sq'] = (1 + .08 * k, 1 - .07 * k)
        P['eyes'] = ('wide', -3, 0) if k > .25 else ('open', 0, 0)
        P['mouth'] = ('open', .25 + .7 * k); P['brow'] = (12, 0)
        P['sweat'] = True
    elif kd == 'helmet':
        k = io_cubic(clamp(lt / .8))
        P['armL'] = (lerp(104, -108, k), lerp(98, -128, k))
        P['armR'] = (lerp(76, -72, k), lerp(82, -86, k))
        P['tilt'] = 4 * math.sin(T * 2.5)
        P['eyes'] = ('happy', 0, 0) if lt > 1.6 else ('open', 0, 0)
        P['mouth'] = ('grin', 0) if lt > 1.6 else ('flat', 0)
        P['brow'] = (4, 0)
        P['sq'] = (1 + .02 * math.sin(T * 4), 1 - .02 * math.sin(T * 4))
    elif kd == 'burned':
        P['tilt'] = -9 + 2 * math.sin(T * 1.4); P['hdy'] = 9
        P['eyes'] = ('half', 0, 5) if lt < 2.4 else ('closed', 0, 0)
        P['mouth'] = ('flat', 0); P['brow'] = (-6, 0)
        P['armL'] = (96, 104); P['armR'] = (84, 92)
        P['sq'] = (0.97, 0.97)
    elif kd == 'seed':
        P['armL'] = (96, 132); P['armR'] = (72, 128)
        P['tilt'] = 5 + 2 * math.sin(T * 2)
        P['eyes'] = ('happy', 0, 0); P['mouth'] = ('grin', 0); P['brow'] = (4, 0)
        P['jump'] = 4 * abs(math.sin(T * 2.5))
    elif kd == 'plant':
        k = io_cubic(clamp(lt / 0.7))
        P['sq'] = (lerp(1, 1.12, k), lerp(1, .78, k))
        P['tilt'] = 13 * k; P['hdy'] = 4 * k
        P['armR'] = blend((76, 82), (-58, 152), k)
        P['armL'] = blend((104, 98), (108, 136), k)
        P['eyes'] = ('happy', 0, 0) if lt > 1.2 else ('open', 3, 0)
        P['mouth'] = ('open', .35) if lt > 1.2 else ('flat', 0)
    elif kd == 'grow':
        s = math.sin(T * 2.2)
        P['armL'] = (-140 + 6 * s, -108); P['armR'] = (-28 + 6 * s, -74)
        P['jump'] = 12 * abs(math.sin(T * 2.2))
        P['sq'] = (1 + .02 * s, 1 - .02 * s)
        P['eyes'] = ('happy', 0, 0); P['mouth'] = ('grin', 0); P['tilt'] = -4 * s
    else:
        s = math.sin(T * 9)
        P['armR'] = (-62, -92 + 34 * s)
        P['armL'] = (112 + 6 * math.sin(T * 5), 100)
        P['jump'] = 26 * abs(math.sin(T * 4.5))
        P['sq'] = (1 + .05 * (1 - abs(math.sin(T * 4.5))), 1 - .05 * (1 - abs(math.sin(T * 4.5))))
        P['eyes'] = ('happy', 0, 0); P['mouth'] = ('grin', 0); P['tilt'] = 5 * math.sin(T * 4.5)
    # entrance pop
    if lt < 0.5:
        sx, sy = P['sq']
        P['sq'] = (sx * lerp(.55, 1, pop), sy * lerp(.55, 1, pop))
    if blinking(T) and P['eyes'][0] == 'open': P['eyes'] = ('closed', 0, 0)
    return P

# ---------------------------------------------------------------- backgrounds
def sunburst(d, col, cx, cy, ang, n=14, R=1900):
    for i in range(0, n, 1):
        if i % 2: continue
        a0 = ang + i * 2 * math.pi / n; a1 = ang + (i + 1) * 2 * math.pi / n
        d.polygon([(cx, cy), (cx + R * math.cos(a0), cy + R * math.sin(a0)),
                   (cx + R * math.cos(a1), cy + R * math.sin(a1))], fill=col)

def draw_bg(si, T, lt):
    s = SC[si]
    c0, c1 = hexc(s['bg'][0]), hexc(s['bg'][1])
    im = Image.new('RGBA', (W * 2, H * 2), c0); d = ImageDraw.Draw(im, 'RGBA')
    sunburst(d, c1, W, int(H * 0.62), T * 0.12, 16)
    # vignette (cheap): dark gradient strip bottom
    ground_y = 826 * 2
    kd = s['kind']
    if kd == 'walk':   # moving street + parallax
        d.rectangle([0, ground_y - 40, W * 2, H * 2], fill=mixc(c0, hexc('#000000'), .35))
        off = (T * 260) % 360
        for i in range(-1, 6):
            x = i * 360 - off
            d.rounded_rectangle([x, ground_y - 22, x + 150, ground_y - 8], radius=6, fill=hexc('#ffffff', 90))
        off2 = (T * 70) % 520
        for i in range(-1, 4):
            x = i * 520 - off2 * 1
            for (bx, bw, bh) in ((60, 150, 330), (250, 120, 230), (400, 100, 410)):
                d.rectangle([x + bx, ground_y - 40 - bh, x + bx + bw, ground_y - 40], fill=mixc(c0, c1, .55))
                for wy in range(int(ground_y - 40 - bh + 30), int(ground_y - 70), 70):
                    d.rectangle([x + bx + 20, wy, x + bx + 40, wy + 28], fill=hexc('#ffd23f', 110))
                    d.rectangle([x + bx + bw - 45, wy, x + bx + bw - 25, wy + 28], fill=hexc('#ffd23f', 70))
        off3 = (T * 150) % 700
        for i in range(-1, 3):
            x = i * 700 - off3
            d.ellipse([x + 100, 900, x + 380, 990], fill=hexc('#ffffff', 40))
    elif kd == 'nap':  # bed
        ground_y = 784 * 2
        d.rounded_rectangle([40, ground_y - 60, W * 2 - 40, ground_y + 110], radius=40, fill=hexc('#2a1a3e'))
        d.rounded_rectangle([60, ground_y - 80, W * 2 - 60, ground_y - 20], radius=30, fill=hexc('#8a63d2'))
        d.rounded_rectangle([70, ground_y - 170, 400, ground_y - 50], radius=48, fill=hexc('#ffffff'))
        d.rounded_rectangle([80, ground_y - 160, 390, ground_y - 62], radius=40, fill=hexc('#eaf0ff'))
        blanket = hexc('#5a3ea8')
        d.rounded_rectangle([560, ground_y - 90, W * 2 - 60, ground_y + 60], radius=40, fill=blanket)
        for i in range(5):
            d.line([(620 + i * 90, ground_y - 90), (620 + i * 90, ground_y + 55)], fill=hexc('#7a5cc8'), width=10)
    elif kd in ('ride', 'brake'):
        gy = 826 * 2
        d.rectangle([0, gy - 70, W * 2, H * 2], fill=mixc(c0, hexc('#000000'), .42))
        off = (T * (300 if kd == 'ride' else 40)) % 320
        for i in range(-1, 7):
            x = i * 320 - off
            d.rounded_rectangle([x, gy + 120, x + 150, gy + 138], radius=8, fill=hexc('#ffffff', 120))
        d.line([(130 * 2, 680 * 2), (446 * 2, 680 * 2)], fill=(25, 20, 30, 255), width=14)
        for hx in (147, 429):
            d.rounded_rectangle([(hx - 18) * 2, 664 * 2, (hx + 18) * 2, 696 * 2], radius=8 * 2, fill=(35, 30, 40, 255))
        for wx in (180, 400):
            d.ellipse([wx * 2 - 150, gy - 150, wx * 2 + 150, gy + 150], fill=hexc('#121017'))
            d.ellipse([wx * 2 - 90, gy - 90, wx * 2 + 90, gy + 90], fill=hexc('#3a3a44'))
            for a in range(0, 360, 60):
                r0, r1 = math.radians(a), math.radians(a + 30)
                d.line([(wx * 2 + 70 * math.cos(r0), gy + 70 * math.sin(r0)),
                        (wx * 2 + 70 * math.cos(r1), gy + 70 * math.sin(r1))], fill=hexc('#9aa0b5'), width=8)
        if kd == 'brake':
            for wx in (180, 400):
                d.rounded_rectangle([wx * 2 - 170, gy + 90, wx * 2 + 60, gy + 112], radius=10, fill=hexc('#1a1a20'))
        off2 = (T * (120 if kd == 'ride' else 15)) % 620
        for i in range(-1, 4):
            x = i * 620 - off2
            d.rectangle([x + 30, gy - 330, x + 190, gy - 90], fill=mixc(c0, c1, .5))
            d.rectangle([x + 260, gy - 260, x + 390, gy - 90], fill=mixc(c0, c1, .35))
            for wy in range(int(gy - 300), int(gy - 110), 64):
                d.rectangle([x + 60, wy, x + 90, wy + 26], fill=hexc('#ffd23f', 100))
    elif kd == 'helmet':
        d.rectangle([0, 826 * 2 - 40, W * 2, H * 2], fill=mixc(c0, hexc('#000000'), .3))
    elif kd == 'burned':
        gy = 826 * 2
        d.rectangle([0, gy - 70, W * 2, H * 2], fill=hexc('#1b1512'))
        for i, (sx, sh_, sw) in enumerate([(60, 150, 34), (150, 95, 28), (255, 180, 42), (380, 120, 30), (470, 150, 36)]):
            bx = sx * 2; top = gy - 40 - sh_ * 2
            d.polygon([(bx - sw * 2, gy - 30), (bx + sw * 2, gy - 30), (bx + sw * 1.4 * 2, top + 20), (bx - sw * 0.6 * 2, top)], fill=hexc('#0e0b0a'))
            d.line([(bx - sw * 2, gy - 30), (bx + sw * 1.4 * 2, top + 40)], fill=hexc('#5a4034'), width=6)
        for i in range(6):
            ph = ((T * .28) + i * .17) % 1
            x = (90 + i * 80) * 2 + 40 * math.sin(T + i)
            y = (760 - ph * 520) * 2
            r = (28 + ph * 46) * 2
            d.ellipse([x - r, y - r, x + r, y + r], fill=hexc('#8a7a70', int(45 * (1 - ph))))
    elif kd in ('seed', 'plant'):
        gy = 826 * 2
        d.rectangle([0, gy - 40, W * 2, H * 2], fill=hexc('#4b3324'))
        d.ellipse([(288 - 210) * 2, gy - 70, (288 + 210) * 2, gy + 20], fill=hexc('#6a4931'))
        for i in range(9):
            x = (90 + i * 50) * 2; y = (gy - 52 + (i % 3) * 8) * 2
            d.ellipse([x - 8, y - 4, x + 8, y + 4], fill=hexc('#8a6242'))
    elif kd == 'grow':
        gy = 826 * 2
        d.polygon([(0, gy), (W * 2, gy), (W * 2, gy - 150), (0, gy - 90)], fill=hexc('#1f6b3a'))
        d.ellipse([-100, gy - 260, 1000, gy + 100], fill=hexc('#2d8a49'))
        d.ellipse([300, gy - 220, 1520, gy + 100], fill=hexc('#256f3d'))
        g = clamp(lt / 2.6)
        mx = 0.45 if SC[si]['badge'] == 'HARI 30' else 1.0
        extra = 0 if SC[si]['badge'] == 'HARI 30' else 6
        for i in range(len([(70, .7), (470, .8), (150, .5), (400, .6)]) + extra):
            trees = [(70, .7), (470, .8), (150, .5), (400, .6)] + [(25, .55), (230, .65), (330, .5), (520, .6), (115, .45), (420, .5)]
            tx, scale = trees[i]
            h = (60 + 230 * g * mx) * scale * 2
            x = tx * 2; basey = gy - 40
            d.rectangle([x - 10 * 2, basey - h, x + 10 * 2, basey], fill=hexc('#5b3a22'))
            for j in range(3):
                r = (42 + 18 * j) * scale * 2
                cy = basey - h - j * 30 * scale * 2
                d.ellipse([x - r, cy - r, x + r, cy + r], fill=hexc('#3ab85e' if j < 2 else '#48cf6b'))
        d.ellipse([(480) * 2, 120, (560) * 2, 200], fill=hexc('#ffe27a', 180))
    else:
        pass
    return im

# ---------------------------------------------------------------- fx helpers (2x overlay)
def sparkle(d, x, y, r, col):
    pts = []
    for i in range(8):
        a = i * math.pi / 4
        rr = r if i % 2 == 0 else r * .28
        pts.append((x + rr * math.cos(a), y + rr * math.sin(a)))
    d.polygon(pts, fill=col)

def heart(d, x, y, r, col):
    pts = []
    for i in range(40):
        t = i / 40 * 2 * math.pi
        hx = 16 * math.sin(t) ** 3
        hy = -(13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t))
        pts.append((x + hx * r / 16, y + hy * r / 16))
    d.polygon(pts, fill=col)

def zs(d, T, x, y, n=3, size=44, per=1.9, col=(255, 255, 255)):
    for i in range(n):
        ph = ((T / per) + i / n) % 1.0
        a = int(255 * math.sin(ph * math.pi) ** .7)
        sz = int(size * (0.55 + 0.7 * ph) * 2)
        xx = x + 60 * ph + 14 * math.sin(ph * 6 + i)
        yy = y - 170 * ph
        d.text((xx * 2, yy * 2), 'Z', font=font(sz), fill=col + (a,), anchor='mm', stroke_width=4, stroke_fill=(20, 10, 30, a))

def fx_layer(si, lt, T, P):
    im = Image.new('RGBA', (W * 2, H * 2), (0, 0, 0, 0)); d = ImageDraw.Draw(im, 'RGBA')
    kd = SC[si]['kind']
    if kd == 'sleepy':
        zs(d, T, 380, 520, 3, 46, 1.8, (200, 220, 255))
    elif kd == 'drink':
        if lt > 2.55:
            for i in range(7):
                ang = i * 2 * math.pi / 7 + 0.4
                k = clamp((lt - 2.55 - i * .03) / 1.0)
                r = 150 + 90 * out_cubic(k)
                a = int(255 * (1 - k))
                if a > 0: sparkle(d, (288 + r * math.cos(ang)) * 2, (560 + r * math.sin(ang) * .8) * 2, 16 * 2 * (1 - k * .5), (255, 230, 90, a))
        for i in range(10):  # bubbles
            ph = ((T * .35) + i * 0.1) % 1
            x = 40 + (i * 53) % 500 + 16 * math.sin(T * 2 + i)
            y = 960 - ph * 700
            d.ellipse([(x - 7) * 2, (y - 7) * 2, (x + 7) * 2, (y + 7) * 2], outline=(255, 255, 255, 90), width=3)
    elif kd == 'stretch':
        if lt > .5:
            for i in range(8):
                ph = ((lt - .5) * .9 + i / 8) % 1
                x = 288 + (-1 if i % 2 else 1) * (130 + 40 * ((i * 37) % 5) / 4)
                y = 640 - ph * 330
                a = int(255 * math.sin(ph * math.pi))
                sparkle(d, x * 2, y * 2, (10 + (i * 7) % 12) * 2, (255, 230, 90, a))
            k = clamp((lt - 1.1) / .3)
            if k > 0:
                for sx in (-1, 1):
                    xx = 288 + sx * 190
                    for j in range(3):
                        yy = 620 - j * 30 - ((lt * 60) % 30)
                        d.line([(xx * 2 - 18, yy * 2 + 12), (xx * 2, yy * 2 - 10), (xx * 2 + 18, yy * 2 + 12)], fill=(255, 255, 255, int(200 * k)), width=8)
    elif kd == 'walk':
        for i in range(9):
            ph = ((T * 1.6) + i * .37) % 1
            x = 600 - ph * 700
            y = 380 + (i * 83) % 420
            d.line([(x * 2, y * 2), ((x + 60) * 2, y * 2)], fill=(255, 255, 255, int(120 * math.sin(ph * math.pi))), width=6)
        # timer pill
        k = io_cubic((lt - .5) / 3.0)
        sec = int(round(300 * (1 - k)))
        txt = '%02d:%02d' % (sec // 60, sec % 60)
        pop = out_back(lt / .4)
        cx, cy, w_, h_ = 430, 470, 150 * pop, 58 * pop
        d.rounded_rectangle([(cx - w_ / 2) * 2, (cy - h_ / 2) * 2, (cx + w_ / 2) * 2, (cy + h_ / 2) * 2], radius=int(26 * 2 * pop), fill=(255, 255, 255, 245), outline=(20, 12, 8, 255), width=6)
        if pop > .5:
            d.text((cx * 2, cy * 2 + 2), txt, font=font(int(34 * 2 * pop)), fill=(20, 40, 30, 255), anchor='mm')
    elif kd == 'nap':
        # snore bubble + zzz + clock
        if lt < 2.7:
            b = (math.sin(lt * 3.2) + 1) / 2
            r = 16 + 36 * b
            bx, by = 190, 560
            d.ellipse([(bx - r) * 2, (by - r) * 2, (bx + r) * 2, (by + r) * 2], fill=(255, 255, 255, 120), outline=(255, 255, 255, 220), width=5)
            zs(d, T, 240, 560, 3, 52, 2.0, (200, 190, 255))
        cx, cy = 470, 440
        shake = 0
        ring = lt > 2.7
        if ring: shake = 7 * math.sin(lt * 70)
        k = clamp((lt - .25) / 2.35)
        ang = -math.pi / 2 + io_cubic(k) * 2 * math.pi
        pop = out_back(lt / .45)
        R = 62 * pop
        X, Y = (cx + shake) * 2, cy * 2
        d.ellipse([X - R * 2, Y - R * 2, X + R * 2, Y + R * 2], fill=(255, 255, 255, 255), outline=(20, 10, 30, 255), width=8)
        for i in range(12):
            a = i * math.pi / 6
            d.line([(X + R * 2 * .82 * math.cos(a), Y + R * 2 * .82 * math.sin(a)), (X + R * 2 * .92 * math.cos(a), Y + R * 2 * .92 * math.sin(a))], fill=(60, 40, 90, 255), width=5)
        d.line([(X, Y), (X + R * 2 * .62 * math.cos(ang), Y + R * 2 * .62 * math.sin(ang))], fill=(230, 60, 90, 255), width=9)
        d.line([(X, Y), (X + R * 2 * .38 * math.cos(ang / 12 - 1.57), Y + R * 2 * .38 * math.sin(ang / 12 - 1.57))], fill=(30, 20, 60, 255), width=10)
        d.ellipse([X - 10, Y - 10, X + 10, Y + 10], fill=(30, 20, 60, 255))
        if ring:
            for i in range(6):
                a = i * math.pi / 3 + .3
                r0 = R * 2 * 1.12; r1 = r0 + 26 + 10 * math.sin(lt * 40 + i)
                d.line([(X + r0 * math.cos(a), Y + r0 * math.sin(a)), (X + r1 * math.cos(a), Y + r1 * math.sin(a))], fill=(255, 210, 60, 255), width=9)
            tp = out_back((lt - 2.7) / .3)
            d.text(((cx - 40) * 2, (cy + 108) * 2), 'TRING!', font=font(int(56 * 2 * tp) + 2), fill=(255, 220, 60, 255), anchor='mm', stroke_width=8, stroke_fill=(30, 10, 20, 255))
    elif kd == 'ride':
        for i in range(14):
            ph = ((T * 2.2) + i / 14) % 1
            y = 380 + (i * 71) % 380
            x = 620 - ph * 760
            ln = 40 + 150 * ph
            d.line([(x * 2, y * 2), ((x + ln) * 2, y * 2)], fill=(255, 255, 255, int(150 * math.sin(ph * math.pi))), width=6)
        cx, cy = 288, 486
        pop = out_back(lt / .4)
        d.ellipse([(cx - 104 * pop) * 2, (cy - 74 * pop) * 2, (cx + 104 * pop) * 2, (cy + 62 * pop) * 2],
                  outline=(255, 210, 63, 255), width=16)
        d.rounded_rectangle([(cx - 88 * pop) * 2, (cy + 8 * pop) * 2, (cx + 88 * pop) * 2, (cy + 46 * pop) * 2],
                            radius=18 * 2, fill=(70, 190, 255, 130), outline=(25, 15, 10, 255), width=6)
    elif kd == 'brake':
        for i in range(10):
            ph = ((T * .8) + i / 10) % 1
            x = 288 + (i - 5) * 46 + 30 * math.sin(T * 3 + i)
            y = 830 - ph * 180
            a = int(200 * math.sin(ph * math.pi))
            d.ellipse([(x - 14) * 2, (y - 14) * 2, (x + 14) * 2, (y + 14) * 2], fill=(230, 220, 200, a))
        for i in range(6):
            ang = i * math.pi / 3
            cx, cy = 288, 470
            r0, r1 = 120, 170 + 20 * math.sin(T * 20 + i)
            d.line([(cx + r0 * math.cos(ang)) * 2, (cy + r0 * math.sin(ang)) * 2,
                    (cx + r1 * math.cos(ang)) * 2, (cy + r1 * math.sin(ang)) * 2], fill=(255, 230, 90, 220), width=8)
        d.text((288 * 2, 430 * 2), 'SKRII!', font=font(68 * 2), fill=(255, 220, 60, 255), anchor='mm', stroke_width=10, stroke_fill=(30, 10, 20, 255))
    elif kd == 'helmet':
        pop = out_back(lt / .5)
        cx, cy = 288, 486
        d.ellipse([(cx - 100 * pop) * 2, (cy - 70 * pop) * 2, (cx + 100 * pop) * 2, (cy + 58 * pop) * 2],
                  outline=(255, 210, 63, 255), width=16)
        d.rounded_rectangle([(cx - 84 * pop) * 2, (cy + 6 * pop) * 2, (cx + 84 * pop) * 2, (cy + 42 * pop) * 2],
                            radius=18 * 2, fill=(70, 190, 255, 130), outline=(25, 15, 10, 255), width=6)
        d.line([(cx - 70 * 2, cy + 52 * 2), (cx - 52 * 2, cy + 84 * 2)], fill=(25, 15, 10, 255), width=8)
        d.line([(cx + 70 * 2, cy + 52 * 2), (cx + 52 * 2, cy + 84 * 2)], fill=(25, 15, 10, 255), width=8)
        for i in range(6):
            ph = ((lt * .8) + i / 6) % 1
            sparkle(d, (cx + (i - 3) * 60) * 2, (cy + 120 - ph * 90) * 2, 12 * 2, (255, 230, 90, int(220 * math.sin(ph * math.pi))))
    elif kd == 'burned':
        for i in range(18):
            ph = ((T * .45) + i * .11) % 1
            x = (60 + (i * 67) % 470) * 2 + 30 * math.sin(T * 2 + i)
            y = (820 - ph * 620) * 2
            a = int(220 * math.sin(ph * math.pi))
            r = (3 + (i % 4)) * 2
            d.ellipse([x - r, y - r, x + r, y + r], fill=(255, 150 - (i % 3) * 30, 60, a))
    elif kd == 'seed':
        sx, sy = 400 * 2, 630 * 2
        pulse = 1 + .12 * math.sin(T * 5)
        r = 34 * 2 * pulse
        d.ellipse([sx - r, sy - r, sx + r, sy + r], fill=(255, 220, 90, 40), outline=(255, 225, 100, 180), width=6)
        d.ellipse([sx - 20, sy - 14, sx + 20, sy + 14], fill=(126, 84, 48, 255), outline=(40, 25, 12, 255), width=4)
        for i in range(6):
            ang = i * math.pi / 3 + T * .6
            sparkle(d, sx + 70 * math.cos(ang), sy + 70 * math.sin(ang), 10 * 2, (255, 235, 120, 200))
    elif kd == 'plant':
        for i in range(12):
            ph = ((T * .8) + i * .083) % 1
            x = (400 + 20 * math.sin(T * 2 + i)) * 2
            y = (600 + ph * 200) * 2
            d.ellipse([x - 6, y - 14, x + 6, y + 6], fill=(110, 200, 255, int(200 * (1 - ph))))
        g = clamp((lt - 1.0) / 1.5)
        if g > 0:
            h = (10 + 70 * g) * 2
            x = 430 * 2; basey = 826 * 2 - 50
            d.line([(x, basey), (x, basey - h)], fill=(60, 180, 80, 255), width=10)
            for sgn in (-1, 1):
                d.ellipse([x + sgn * 44 - 18, basey - h - 12, x + sgn * 44 + 18, basey - h + 18], fill=(80, 220, 110, 255))
    elif kd == 'grow':
        for i in range(3):
            bx = (80 + i * 190) * 2
            by = (360 + i * 70) * 2 + 30 * math.sin(T * 1.5 + i)
            d.arc([bx - 18, by - 8, bx + 18, by + 8], 200, 340, fill=(255, 255, 255, 200), width=5)
            d.arc([bx + 2, by - 8, bx + 38, by + 8], 200, 340, fill=(255, 255, 255, 200), width=5)
        for i in range(10):
            ph = ((T * .5) + i * .1) % 1
            x = (60 + (i * 97) % 460) * 2
            y = (900 - ph * 760) * 2
            sparkle(d, x, y, 8 * 2, (200, 255, 180, int(180 * math.sin(ph * math.pi))))
    else:
        for i in range(14):
            ph = ((T * .55) + i / 14) % 1
            x = (i * 97) % 560 + 20 + 18 * math.sin(T * 2 + i)
            y = 980 - ph * 800
            a = int(255 * math.sin(ph * math.pi))
            if i % 3 == 0: heart(d, x * 2, y * 2, (12 + (i % 4) * 5) * 2, (255, 90, 120, a))
            elif i % 3 == 1: sparkle(d, x * 2, y * 2, 14 * 2, (255, 230, 90, a))
            else: d.ellipse([(x - 6) * 2, (y - 6) * 2, (x + 6) * 2, (y + 6) * 2], fill=(120, 220, 255, a))
        # bookmark icon
        pop = out_elastic((lt - .5) / .6)
        bx, by = 448, 560 + 6 * math.sin(T * 5)
        w_, h_ = 70 * pop, 100 * pop
        if pop > .05:
            pts = [(bx - w_ / 2, by - h_ / 2), (bx + w_ / 2, by - h_ / 2), (bx + w_ / 2, by + h_ / 2), (bx, by + h_ * .25), (bx - w_ / 2, by + h_ / 2)]
            pts = [(x * 2, y * 2) for x, y in pts]
            d.polygon(pts, fill=(255, 210, 63, 255), outline=(30, 15, 8, 255))
            d.line(pts + [pts[0]], fill=(30, 15, 8, 255), width=8, joint='curve')
    return im.resize((W, H), Image.LANCZOS)

# ---------------------------------------------------------------- text
_tl = {}
def text_layer(txt, size, fill):
    key = (txt, size, fill)
    if key in _tl: return _tl[key]
    f = font(size); sw = max(4, size // 9)
    l = int(f.getlength(txt)) + sw * 2 + 40; h = int(size * 1.6) + sw * 2 + 30
    im = Image.new('RGBA', (l, h), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    cx, cy = l // 2, h // 2
    d.text((cx, cy + int(size * .09)), txt, font=f, fill=(0, 0, 0, 140), anchor='mm', stroke_width=sw + 3, stroke_fill=(0, 0, 0, 140))
    d.text((cx, cy), txt, font=f, fill=fill, anchor='mm', stroke_width=sw, stroke_fill=(22, 12, 8, 255))
    _tl[key] = im
    return im

_bl = {}
def badge_layer(txt, size=40):
    if txt in _bl: return _bl[txt]
    f = font(size); w = int(f.getlength(txt)) + 70; h = int(size * 1.7)
    im = Image.new('RGBA', (w + 30, h + 30), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.rounded_rectangle([15, 21, 15 + w, 21 + h], radius=h // 2, fill=(0, 0, 0, 120))
    d.rounded_rectangle([15, 15, 15 + w, 15 + h], radius=h // 2, fill=(255, 210, 63, 255), outline=(22, 12, 8, 255), width=5)
    d.text((15 + w // 2, 15 + h // 2 + 1), txt, font=f, fill=(35, 20, 10, 255), anchor='mm')
    _bl[txt] = im
    return im

def pasted(frame, layer, cx, cy, scale, angle):
    if scale < .03: return
    w, h = layer.size
    l = layer.resize((max(1, int(w * scale)), max(1, int(h * scale))), Image.BICUBIC)
    if abs(angle) > .05: l = l.rotate(angle, resample=Image.BICUBIC, expand=True)
    over(frame, l, cx - l.size[0] / 2, cy - l.size[1] / 2)

SUBF = font(31)
def layout_sub(words, maxw=500):
    sp = SUBF.getlength(' ')
    lines, cur, cw = [], [], 0
    for w in words:
        wl = SUBF.getlength(w)
        add = wl if not cur else sp + wl
        if cur and cw + add > maxw: lines.append(cur); cur = []; cw = 0; add = wl
        cur.append((w, wl)); cw += add
    lines.append(cur)
    out = []
    y0 = 880 - (len(lines) - 1) * 24
    for li, ln in enumerate(lines):
        tw = sum(wl for _, wl in ln) + sp * (len(ln) - 1)
        x = (W - tw) / 2
        for w, wl in ln:
            out.append((w, x, y0 + li * 48)); x += wl + sp
    return out

setup(DEFAULT_SC)

# ---------------------------------------------------------------- compose
def scene_at(t):
    for i, s in enumerate(SC):
        if t < s['start'] + s['dur']: return i
    return len(SC) - 1

def compose(t):
    si = scene_at(t); s = SC[si]; lt = t - s['start']; T = t
    # background w/ circle wipe
    bg = draw_bg(si, T, lt)
    WIPE = 0.45
    if si > 0 and lt < WIPE:
        old = draw_bg(si - 1, T, SC[si - 1]['dur'])
        m = Image.new('L', (W * 2, H * 2), 0); md = ImageDraw.Draw(m)
        r = out_cubic(lt / WIPE) * 1500 * 2
        cx, cy = W, int(H * 0.68)
        md.ellipse([cx - r, cy - r, cx + r, cy + r], fill=255)
        bg = Image.composite(bg, old, m)
    frame = bg.resize((W, H), Image.LANCZOS)
    # shadow
    P = pose(si, lt, T)
    layer = draw_char(P, T)
    kd = s['kind']
    if kd == 'nap':
        cx, hip = 345, 708
    else:
        cx, hip = 288, 700
    # ground shadow
    if kd not in ('walk', 'nap'):
        sh = Image.new('RGBA', (W, H), (0, 0, 0, 0)); sd = ImageDraw.Draw(sh)
        k = 1 - clamp(P['jump'] / 120) * .5
        sd.ellipse([cx - 110 * k, 826 - 14, cx + 110 * k, 826 + 14], fill=(0, 0, 0, 90))
        frame.alpha_composite(sh)
    if kd == 'walk':
        sh = Image.new('RGBA', (W, H), (0, 0, 0, 0)); sd = ImageDraw.Draw(sh)
        sd.ellipse([cx - 100, 826 - 12, cx + 100, 826 + 12], fill=(0, 0, 0, 80)); frame.alpha_composite(sh)
    place_char(frame, layer, P, cx, hip)
    frame.alpha_composite(fx_layer(si, lt, T, P))
    # titles
    d = ImageDraw.Draw(frame, 'RGBA')
    ti = 0
    if s['badge']:
        loc = lt - 0.05
        pasted(frame, badge_layer(s['badge']), 288, 138, out_back(loc / .35, 2.6), -4 + 3 * math.sin(T * 3))
        ti = 1
    for i, (txt, cn, sz) in enumerate(s['lines']):
        loc = lt - (0.05 + 0.16 * (i + ti))
        k = out_back(loc / .38, 2.8)
        wob = (1 - clamp(loc / .6)) * -9 + 1.2 * math.sin(T * 3 + i)
        pasted(frame, text_layer(txt, sz, COL[cn]), 288, s['ty'][i], k * (1 + .015 * math.sin(T * 5 + i)), wob)
    # subtitle
    words = SUBL[si]
    n = len(words)
    ts, te = 0.4, s['dur'] - 0.6
    for wi, (w, x, y) in enumerate(words):
        wt = ts + (te - ts) * wi / max(1, n)
        loc = lt - wt
        if loc < 0: continue
        hl = w in s['hl']
        col = (255, 214, 64, 255) if hl else (255, 255, 255, 255)
        yy = y - 9 * (1 - out_cubic(loc / .16))
        ft = SUBF
        d.text((x, yy), w, font=ft, fill=col, anchor='lm', stroke_width=6, stroke_fill=(15, 8, 4, 255))
    return frame.convert('RGB')

# ---------------------------------------------------------------- audio
def make_audio(path):
    sr = 44100
    n = int(sr * (TOTAL + 0.3))
    mix = np.zeros(n, dtype=np.float32)
    def add(sig, t, g=1.0):
        i = int(t * sr)
        if i >= n: return
        j = min(n, i + len(sig)); mix[i:j] += sig[:j - i] * g
    rng = np.random.RandomState(3)
    def env(L, a=0.004, dcy=6.0):
        x = np.arange(L) / sr
        return np.minimum(1, x / a) * np.exp(-x * dcy)
    bpm = 112; beat = 60 / bpm
    kick_L = int(sr * .25); x = np.arange(kick_L) / sr
    kick = np.sin(2 * np.pi * (45 * x + 70 * (1 - np.exp(-x * 30)) / 30 * 0 + 90 * np.exp(-x * 30) / 30 * 30)) * np.exp(-x * 14)
    kick = np.sin(2 * np.pi * np.cumsum(50 + 110 * np.exp(-x * 40)) / sr) * np.exp(-x * 12)
    hat_L = int(sr * .06); hat = rng.randn(hat_L) * np.exp(-np.arange(hat_L) / sr * 70)
    hat = np.diff(np.concatenate([[0], hat])) * 1.4
    scale = [0, 3, 5, 7, 10, 12, 10, 7]
    root = 196.0  # G3
    prog = [0, 0, -4, -2]
    k = 0
    t = 0.0
    bar = 0
    while t < TOTAL:
        for b in range(4):
            tb = t + b * beat
            add(kick, tb, .55 if b % 2 == 0 else .35)
            add(hat, tb + beat / 2, .22)
            r = root * 2 ** ((prog[bar % 4]) / 12)
            L = int(sr * .28); xx = np.arange(L) / sr
            bass = np.sin(2 * np.pi * r / 2 * xx) * env(L, .005, 7)
            add(bass, tb, .32)
            for h in range(2):
                st = scale[(bar * 8 + b * 2 + h + (3 if bar % 2 else 0)) % len(scale)]
                f = r * 2 * 2 ** (st / 12)
                L2 = int(sr * .22); x2 = np.arange(L2) / sr
                pl = (np.sin(2 * np.pi * f * x2) + .35 * np.sin(2 * np.pi * 2 * f * x2)) * env(L2, .003, 11)
                add(pl, tb + h * beat / 2, .11)
        t += 4 * beat; bar += 1
    # sfx
    def pop(t, f0=900, f1=260, g=.55):
        L = int(sr * .14); x = np.arange(L) / sr
        ph = 2 * np.pi * np.cumsum(f1 + (f0 - f1) * np.exp(-x * 28)) / sr
        add(np.sin(ph) * np.exp(-x * 22), t, g)
    def whoosh(t, g=.35):
        L = int(sr * .45); x = np.arange(L) / sr
        nz = rng.randn(L)
        ker = 40
        sm = np.convolve(nz, np.ones(ker) / ker, 'same')
        e = np.sin(np.pi * np.minimum(1, x / .45)) ** 2
        add(sm * e * 3.2, t, g)
    for i, s in enumerate(SC):
        if i > 0: whoosh(s['start'] - 0.02)
        ti = 1 if s['badge'] else 0
        if s['badge']: pop(s['start'] + .05, 1000, 340)
        for j in range(len(s['lines'])):
            pop(s['start'] + .05 + .16 * (j + ti), 800 - 60 * j, 220, .5)
    # event sfx
    for sc in SC:
        ev = sc['start']
        if sc['kind'] == 'drink':
            for g in range(6): pop(ev + 1.2 + g * .33, 300, 150, .25)  # gulps
            pop(ev + 2.7, 1200, 600, .4)
        elif sc['kind'] == 'stretch':
            pop(ev + .5, 500, 900, .45)
        elif sc['kind'] == 'nap':
            for k2 in range(14): add(np.sin(2 * np.pi * 2100 * np.arange(int(sr * .045)) / sr) * np.exp(-np.arange(int(sr * .045)) / sr * 40), ev + 2.7 + k2 * .07, .3 if k2 % 2 == 0 else .15)
    # fade out
    fo = int(sr * 1.0); mix[-fo - int(sr * .3):-int(sr * .3)] *= np.linspace(1, 0, fo)
    mix[-int(sr * .3):] = 0
    mix = np.tanh(mix * 1.3) * .85
    pcm = (mix * 32767).astype('<i2')
    import wave
    w = wave.open(path, 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr); w.writeframes(pcm.tobytes()); w.close()

# ---------------------------------------------------------------- main
if __name__ == '__main__':
    import argparse, tempfile, shutil
    ap = argparse.ArgumentParser(description='Cartoon vertical video maker (9:16, PIL + ffmpeg)')
    ap.add_argument('mode', choices=['render', 'test'], nargs='?', default='render')
    ap.add_argument('--config', help='JSON scenes config (default: built-in demo)')
    ap.add_argument('--out', default='output.mp4')
    ap.add_argument('--times', nargs='*', type=float, help='mode test: detik frame yang dicek')
    ap.add_argument('--sheet', default='test_sheet.jpg')
    a = ap.parse_args()
    if a.config: setup(load_config(a.config))
    if shutil.which('ffmpeg') is None: raise SystemExit('ffmpeg tidak ditemukan di PATH')
    if a.mode == 'test':
        times = a.times or [sc['start'] + sc['dur'] * f for sc in SC for f in (0.15, 0.6)]
        tiles = [compose(t) for t in times]
        cols = 4; rows = (len(tiles) + cols - 1) // cols
        sheet = Image.new('RGB', (cols * 288, rows * 512))
        for i, im in enumerate(tiles):
            sheet.paste(im.resize((288, 512), Image.LANCZOS), ((i % cols) * 288, (i // cols) * 512))
        sheet.save(a.sheet, quality=90)
        print('sheet ->', a.sheet)
    else:
        tmp = tempfile.mkdtemp()
        wav = os.path.join(tmp, 'audio.wav'); silent = os.path.join(tmp, 'silent.mp4')
        make_audio(wav)
        nfr = int(TOTAL * FPS)
        p = subprocess.Popen(['ffmpeg', '-y', '-v', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS),
                              '-i', '-', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '18', '-preset', 'veryfast', silent], stdin=subprocess.PIPE)
        for f in range(nfr):
            p.stdin.write(compose(f / FPS).tobytes())
            if f % 30 == 0: print('frame', f, '/', nfr, flush=True)
        p.stdin.close(); p.wait()
        subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', silent, '-i', wav, '-c:v', 'copy', '-c:a', 'aac', '-b:a', '160k',
                        '-shortest', '-movflags', '+faststart', a.out], check=True)
        shutil.rmtree(tmp, ignore_errors=True)
        print('DONE ->', a.out)
