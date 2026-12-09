#!/usr/bin/env python3
"""Generates the illustrated banner scenes used by the desktop site (www): shared/www-img/*.svg  (run: python3 tools/make-www-scenes.py)"""
import math, random, os
W, H = 1920, 640
OUT = os.path.join(os.path.dirname(__file__), '..', 'shared', 'www-img')

def ridge(seed, base, amp, rough, n=26, w=W):
    r = random.Random(seed); pts = []
    ph = [r.uniform(0, 6.28) for _ in range(4)]
    for i in range(n + 1):
        x = w * i / n
        y = base - amp * (0.5 * math.sin(i * rough + ph[0]) + 0.3 * math.sin(i * rough * 2.3 + ph[1]) + 0.2 * math.sin(i * rough * 4.1 + ph[2])) - r.uniform(0, amp * .12)
        pts.append((x, y))
    d = 'M0,%d ' % H + ' '.join('L%.0f,%.0f' % p for p in pts) + ' L%d,%d Z' % (w, H)
    return d

def dunes(seed, base, amp):
    r = random.Random(seed); d = 'M0,%d ' % H
    for i in range(0, 9):
        x = W * i / 8; y = base - amp * (0.5 + 0.5 * math.sin(i * 1.3 + r.uniform(0, 3)))
        d += 'L%.0f,%.0f ' % (x, y)
    return d + 'L%d,%d Z' % (W, H)

def palm(x, y, s, col, lean=1):
    # trunk + fronds
    out = '<g fill="%s" stroke="%s" transform="translate(%d %d) scale(%s)">' % (col, col, x, y, s)
    out += '<path d="M0,0 C%d,-120 %d,-240 %d,-330" fill="none" stroke-width="9" stroke-linecap="round"/>' % (10 * lean, 30 * lean, 40 * lean)
    tx, ty = 40 * lean, -330
    for a in (-160, -125, -90, -55, -20, 15, 200):
        rad = math.radians(a); ex, ey = tx + 150 * math.cos(rad), ty + 110 * math.sin(rad) + 50
        out += '<path d="M%d,%d Q%d,%d %d,%d Q%d,%d %d,%d Z" stroke="none"/>' % (tx, ty, (tx + ex) / 2, ty - 60 + 20 * math.sin(rad), ex, ey, (tx + ex) / 2, ty - 25, tx, ty)
    return out + '</g>'

def yacht(x, y, s, hull, cab):
    return ('<g transform="translate(%d %d) scale(%s)"><path d="M-170,0 L170,0 L135,34 L-135,34 Z" fill="%s"/>'
            '<path d="M-110,0 L-95,-34 L95,-34 L120,0 Z" fill="%s"/><path d="M-70,-34 L-55,-64 L55,-64 L75,-34 Z" fill="%s" opacity=".92"/>'
            '<rect x="-50" y="-92" width="100" height="28" rx="5" fill="%s"/><rect x="-6" y="-130" width="4" height="40" fill="%s"/></g>') % (x, y, s, hull, cab, cab, cab, hull)

def jeep(x, y, s, col):
    return ('<g transform="translate(%d %d) scale(%s)" fill="%s"><path d="M-120,0 L-120,-38 L-92,-44 L-70,-84 L40,-84 L62,-46 L118,-40 L124,0 Z"/>'
            '<circle cx="-72" cy="2" r="24"/><circle cx="76" cy="2" r="24"/></g>') % (x, y, s, col)

def van(x, y, s, col):
    return ('<g transform="translate(%d %d) scale(%s)" fill="%s"><path d="M-140,0 L-140,-72 Q-140,-92 -118,-92 L70,-92 Q96,-92 112,-62 L140,-34 L140,0 Z"/>'
            '<circle cx="-84" cy="2" r="22"/><circle cx="86" cy="2" r="22"/></g>') % (x, y, s, col)

def stars(seed, n, ymax):
    r = random.Random(seed); return ''.join('<circle cx="%d" cy="%d" r="%.1f" fill="#fff" opacity="%.2f"/>' % (r.randint(0, W), r.randint(0, ymax), r.uniform(.6, 2), r.uniform(.3, .9)) for _ in range(n))

def bokeh(seed, n, cols, y0, y1):
    r = random.Random(seed); return ''.join('<circle cx="%d" cy="%d" r="%d" fill="%s" opacity="%.2f"/>' % (r.randint(0, W), r.randint(y0, y1), r.randint(8, 46), r.choice(cols), r.uniform(.12, .45)) for _ in range(n))

def waves(y, col, op, seed):
    r = random.Random(seed); d = 'M0,%d ' % H
    for i in range(0, 41):
        x = W * i / 40; d += 'L%.0f,%.0f ' % (x, y + 7 * math.sin(i * 1.1 + r.uniform(0, 1)))
    return '<path d="%s L%d,%d Z" fill="%s" opacity="%s"/>' % (d, W, H, col, op)

def svg(body, defs=''):
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 %d %d" preserveAspectRatio="xMidYMid slice"><defs>%s</defs>%s</svg>' % (W, H, defs, body)

def grad(i, stops, x2=0, y2=1):
    return '<linearGradient id="%s" x1="0" y1="0" x2="%d" y2="%d">%s</linearGradient>' % (i, x2, y2, ''.join('<stop offset="%s" stop-color="%s"/>' % s for s in stops))

def glow(i, col):
    return '<radialGradient id="%s"><stop offset="0" stop-color="%s" stop-opacity=".95"/><stop offset=".35" stop-color="%s" stop-opacity=".35"/><stop offset="1" stop-color="%s" stop-opacity="0"/></radialGradient>' % (i, col, col, col)

scenes = {}
# --- hero: Red Sea, yacht, sunset coast
scenes['hero'] = svg(
    '<rect width="%d" height="%d" fill="url(#sky)"/><circle cx="1380" cy="300" r="320" fill="url(#sun)"/><circle cx="1380" cy="300" r="62" fill="#ffe08a"/>' % (W, H) +
    '<path d="%s" fill="#3b2b63" opacity=".75"/><path d="%s" fill="#2a2150"/>' % (ridge(3, 330, 150, .5), ridge(8, 380, 110, .7)) +
    '<rect y="372" width="%d" height="%d" fill="url(#sea)"/>' % (W, H) + waves(398, '#0e5a8a', .55, 1) + waves(450, '#0a4a78', .6, 2) +
    '<ellipse cx="1380" cy="440" rx="360" ry="20" fill="#ffc861" opacity=".35"/>' + yacht(1000, 392, 1.5, '#f4f7fb', '#e6edf6') +
    waves(520, '#06345c', .85, 3) + waves(580, '#04264a', .95, 4) + palm(120, 640, 1.4, '#071a33', 1) + palm(300, 640, 1.0, '#0a2140', -1),
    grad('sky', [(0, '#1b2a6b'), ('.45', '#7a3f8f'), ('.8', '#ff8a4c')]) + glow('sun', '#ffb347') + grad('sea', [(0, '#0f6aa3'), (1, '#05335d')]))
# --- tours: desert, mountains, jeep
scenes['tours'] = svg(
    '<rect width="%d" height="%d" fill="url(#sky)"/><circle cx="1500" cy="250" r="300" fill="url(#sun)"/><circle cx="1500" cy="250" r="52" fill="#fff0b8"/>' % (W, H) +
    '<path d="%s" fill="#a85a4a" opacity=".7"/><path d="%s" fill="#8a4339"/>' % (ridge(11, 340, 170, .45), ridge(5, 400, 120, .6)) +
    '<path d="%s" fill="#d98b45"/><path d="%s" fill="#c2702f"/>' % (dunes(2, 470, 50), dunes(9, 540, 55)) + jeep(1250, 528, 1.0, '#1a0e0b') +
    '<path d="M1010,538 C900,545 820,552 700,556" stroke="#e8b070" stroke-width="12" opacity=".5" fill="none"/>',
    grad('sky', [(0, '#2a3a7a'), ('.5', '#e1708a'), (1, '#ffc16b')]) + glow('sun', '#ffd27a'))
# --- hotels: palms, resort, pool at dusk
scenes['hotels'] = svg(
    '<rect width="%d" height="%d" fill="url(#sky)"/><circle cx="1500" cy="330" r="280" fill="url(#sun)"/>' % (W, H) +
    '<path d="%s" fill="#4a3a78" opacity=".6"/>' % ridge(4, 360, 110, .5) +
    '<rect x="520" y="300" width="760" height="160" rx="6" fill="#1b2146"/><rect x="560" y="268" width="260" height="40" fill="#242a56"/>' +
    ''.join('<rect x="%d" y="%d" width="30" height="44" fill="#ffc861" opacity="%.2f"/>' % (545 + c * 60, 330 + r * 56, .55 + .3 * ((c * 7 + r * 3) % 3) / 2) for c in range(12) for r in range(2)) +
    '<rect y="448" width="%d" height="%d" fill="url(#pool)"/>' % (W, H) + waves(470, '#2aa3c9', .5, 6) +
    '<ellipse cx="900" cy="500" rx="520" ry="22" fill="#ffc861" opacity=".25"/>' + palm(210, 650, 1.5, '#06142c', 1) + palm(1700, 650, 1.6, '#06142c', -1) + palm(1480, 650, 1.0, '#0a1c3a', 1),
    grad('sky', [(0, '#1d2a68'), ('.55', '#a14a8f'), (1, '#ff9a55')]) + glow('sun', '#ffb870') + grad('pool', [(0, '#1b88b8'), (1, '#0a3a66')]))
# --- restaurants: sunset terrace, string lights
scenes['restaurants'] = svg(
    '<rect width="%d" height="%d" fill="url(#sky)"/><circle cx="1350" cy="360" r="300" fill="url(#sun)"/><circle cx="1350" cy="360" r="56" fill="#ffe3a0"/>' % (W, H) +
    '<rect y="380" width="%d" height="%d" fill="url(#sea)"/>' % (W, H) + waves(420, '#1a5f93', .5, 7) + '<ellipse cx="1350" cy="470" rx="300" ry="16" fill="#ffc861" opacity=".4"/>' +
    '<path d="M0,120 Q480,230 960,150 T1920,170" stroke="#2a1a3a" stroke-width="3" fill="none"/>' +
    ''.join('<circle cx="%d" cy="%d" r="9" fill="#ffd27a"/><circle cx="%d" cy="%d" r="26" fill="#ffd27a" opacity=".22"/>' % (x, 120 + 70 * math.sin(x / 1920 * 6.28) * .55 + 40, x, 120 + 70 * math.sin(x / 1920 * 6.28) * .55 + 40) for x in range(60, 1900, 90)) +
    '<rect x="0" y="540" width="%d" height="100" fill="#1a1230"/>' % W +
    ''.join('<rect x="%d" y="505" width="120" height="14" rx="3" fill="#2a1d44"/><rect x="%d" y="519" width="8" height="30" fill="#2a1d44"/><rect x="%d" y="519" width="8" height="30" fill="#2a1d44"/>' % (x, x + 10, x + 102) for x in (80, 380, 680, 980)) + palm(1700, 650, 1.5, '#0b0a1e', -1),
    grad('sky', [(0, '#231a52'), ('.5', '#c0467a'), (1, '#ffa05a')]) + glow('sun', '#ffb86a') + grad('sea', [(0, '#1b6aa0'), (1, '#0a2c52')]))
# --- nightlife: neon beams, bokeh
scenes['nightlife'] = svg(
    '<rect width="%d" height="%d" fill="url(#bg)"/>' % (W, H) + stars(5, 70, 260) +
    ''.join('<polygon points="%d,0 %d,640 %d,640" fill="%s" opacity=".13"/>' % (x, x - 240 + i * 55, x + 240 + i * 55, c) for i, (x, c) in enumerate([(300, '#ff2d95'), (700, '#38d3ff'), (1100, '#a65bff'), (1500, '#ff2d95'), (1800, '#38d3ff')])) +
    bokeh(3, 46, ['#ff2d95', '#38d3ff', '#a65bff', '#ffc233'], 250, 600) +
    '<path d="%s" fill="#0b0720"/>' % ridge(14, 600, 70, 1.2) +
    ''.join('<circle cx="%d" cy="%d" r="30" fill="#0b0720"/><rect x="%d" y="%d" width="46" height="70" rx="14" fill="#0b0720"/>' % (x, 560 - (i % 3) * 8, x - 23, 586 - (i % 3) * 8) for i, x in enumerate(range(80, 1900, 120))),
    grad('bg', [(0, '#0a0a2a'), ('.6', '#2a0f55'), (1, '#4a1560')]))
# --- transfers: road, van, desert dusk
scenes['transfers'] = svg(
    '<rect width="%d" height="%d" fill="url(#sky)"/><circle cx="1400" cy="320" r="260" fill="url(#sun)"/>' % (W, H) +
    '<path d="%s" fill="#7a4a6e" opacity=".7"/><path d="%s" fill="#c2702f"/>' % (ridge(6, 380, 120, .5), dunes(4, 470, 40)) +
    '<polygon points="0,640 0,540 1920,500 1920,640" fill="#2b2433"/><path d="M0,590 L1920,566" stroke="#ffd27a" stroke-width="5" stroke-dasharray="60 46" opacity=".8"/>' + van(980, 548, 1.5, '#f2f5fa') +
    '<ellipse cx="980" cy="560" rx="230" ry="10" fill="#000" opacity=".35"/>',
    grad('sky', [(0, '#27386f'), ('.55', '#d7607f'), (1, '#ffb865')]) + glow('sun', '#ffc77a'))
# --- sea: ocean waves + yacht (packages, boat trips, default)
scenes['sea'] = svg(
    '<rect width="%d" height="%d" fill="url(#sky)"/><circle cx="1200" cy="260" r="260" fill="url(#sun)"/>' % (W, H) +
    '<rect y="330" width="%d" height="%d" fill="url(#sea)"/>' % (W, H) + waves(360, '#1d86bc', .55, 1) + waves(430, '#0e6aa0', .6, 2) + yacht(1250, 380, 1.1, '#f4f7fb', '#dfe8f3') + waves(500, '#0a4d80', .75, 3) + waves(570, '#06335f', .9, 4) +
    '<path d="%s" fill="#2a2a60" opacity=".55"/>' % ridge(2, 340, 90, .6),
    grad('sky', [(0, '#1e3d8a'), ('.5', '#5e8fd0'), (1, '#ffcf96')]) + glow('sun', '#fff0b0') + grad('sea', [(0, '#1380b8'), (1, '#05345e')]))
# --- coast: mountains + bay (about, contact, bookings, reviews, login)
scenes['coast'] = svg(
    '<rect width="%d" height="%d" fill="url(#sky)"/><circle cx="1650" cy="220" r="240" fill="url(#sun)"/>' % (W, H) +
    '<path d="%s" fill="#b0603f" opacity=".75"/><path d="%s" fill="#8a4a3a"/>' % (ridge(21, 330, 190, .4), ridge(23, 400, 130, .6)) +
    '<rect y="430" width="%d" height="%d" fill="url(#sea)"/>' % (W, H) + waves(452, '#2aa3c9', .5, 5) + waves(520, '#0e6aa0', .65, 6) + waves(584, '#06335f', .9, 7) + palm(1760, 650, 1.4, '#071a33', -1),
    grad('sky', [(0, '#2f4a9a'), ('.5', '#e58aa0'), (1, '#ffd0a0')]) + glow('sun', '#ffe0a0') + grad('sea', [(0, '#1690c0'), (1, '#05345e')]))

os.makedirs(OUT, exist_ok=True)
for k, v in scenes.items():
    open(os.path.join(OUT, k + '.svg'), 'w').write(v)
print('wrote', ', '.join(scenes))
