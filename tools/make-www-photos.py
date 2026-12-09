#!/usr/bin/env python3
"""Procedural photographic banners (JPG) for www: shared/img/scenes/*.jpg.  python3 tools/make-www-photos.py
Photo-like (fractal clouds, atmospheric haze, sun glare, water specular, film grain, vignette); no text inside, so they work in LTR and RTL
(the CSS mirrors the picture in RTL so the subject stays opposite the title)."""
import numpy as np, os
from PIL import Image, ImageFilter, ImageDraw
W, H = 2400, 800
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'shared', 'img', 'scenes')
rng = np.random.default_rng(7)
Y, X = np.mgrid[0:H, 0:W].astype(np.float32); Yn = Y / H; Xn = X / W

def fbm(sx, sy, oct=5, seed=0, gain=.5):
    r = np.random.default_rng(seed); out = np.zeros((H, W), np.float32); amp = 1; tot = 0
    for o in range(oct):
        gw, gh = max(2, int(sx * 2 ** o)), max(2, int(sy * 2 ** o))
        g = r.random((gh, gw)).astype(np.float32)
        im = Image.fromarray((g * 255).astype(np.uint8)).resize((W, H), Image.BICUBIC)
        out += np.asarray(im, np.float32) / 255 * amp; tot += amp; amp *= gain
    return out / tot

def lerp(a, b, t): return a + (b - a) * t[..., None]
def col(h): return np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], np.float32)
def ramp(t, stops):
    t = np.clip(t, 0, 1); out = np.zeros(t.shape + (3,), np.float32)
    for (p0, c0), (p1, c1) in zip(stops, stops[1:]):
        m = (t >= p0) & (t <= p1); u = ((t - p0) / (p1 - p0 + 1e-6))[m][:, None]
        out[m] = col(c0) * (1 - u) + col(c1) * u
    return out

def sky(stops, horizon):
    img = ramp(Yn / horizon, stops)
    c = fbm(3, 1.6, 6, 3); cl = np.clip((c - .5) * 3.2, 0, 1) * np.clip(1 - Yn / horizon * .9, 0, 1) ** .6
    return lerp(img, np.broadcast_to(col('#fff1e0'), img.shape) * .95 + img * .05, cl * .55)

def glow(img, cx, cy, r, c, k=1.0):
    d = np.sqrt(((X - cx * W) / (r * W)) ** 2 + ((Y - cy * H) / (r * W)) ** 2)
    g = np.exp(-d ** 2 * 3.2)[..., None] * k
    return img + g * col(c)

def ridge(img, base, amp, c, seed, hz=.0, rough=3):
    n = fbm(rough, 1, 7, seed, .55); line = base - (n - .5) * amp
    m = np.clip((Yn - line) * H / 2 + .5, 0, 1)[..., None]
    shade = (0.78 + 0.22 * fbm(40, 20, 3, seed + 9))[..., None]
    return img * (1 - m) + (col(c) * shade) * m

def haze(img, y0, c, k): 
    return lerp(img, np.broadcast_to(col(c), img.shape), np.clip(1 - np.abs(Yn - y0) * 4, 0, 1) * k)

def sea(img, y0, deep, shallow, sunx, k=1.0, glare='#ffd9a0'):
    d = np.clip((Yn - y0) / (1 - y0), 0, 1)
    base = ramp(1 - d, [(0, shallow), (1, deep)]) if False else lerp(np.broadcast_to(col(shallow), img.shape), np.broadcast_to(col(deep), img.shape), np.clip(d * 1.2, 0, 1))
    persp = 1 + d * 9
    n = fbm(18, 90, 5, 11)  # horizontal streaks
    ripple = (fbm(60 / 1, 220, 3, 5) - .5)
    water = base * (1 + ripple[..., None] * (.35 + d[..., None] * .2))
    sp = np.exp(-((X - sunx * W) / (W * (.04 + d * .22))) ** 2) * np.clip((n - .45) * 4, 0, 1) * (1 - d * .5)
    water = water + sp[..., None] * col(glare) * 1.1 * k
    m = (Yn >= y0)[..., None]
    return np.where(m, water, img)

def palm(img, x, y, s, c):
    return img
    pim = Image.new('L', (W, H), 0); d = ImageDraw.Draw(pim)
    import math
    pts = [(x, y)]; 
    for i in range(1, 25):
        t = i / 24; pts.append((x + 90 * s * math.sin(t * 1.4), y - 520 * s * t))
    d.line(pts, fill=255, width=max(4, int(16 * s)))
    tx, ty = pts[-1]
    for a in range(-8, 9):
        ang = math.radians(a * 21 + 270 + (a % 2) * 8); L = 260 * s * (0.8 + 0.2 * ((a * 7) % 3) / 2)
        for j in range(26):
            u = j / 25; px = tx + math.cos(ang) * L * u; py = ty + math.sin(ang) * L * u + 190 * s * u ** 2
            wdt = max(1, int(14 * s * (1 - u) ** .6)); d.ellipse([px - wdt, py - 3, px + wdt, py + 3], fill=255)
    m = np.asarray(pim.filter(ImageFilter.GaussianBlur(1.3)), np.float32)[..., None] / 255
    return img * (1 - m) + col(c) * m

def bokeh(img, n, cols, y0, y1, rmin=10, rmax=50, k=.5, seed=2):
    r = np.random.default_rng(seed); layer = Image.new('RGB', (W, H)); d = ImageDraw.Draw(layer)
    for _ in range(n):
        x, y, rad = r.integers(0, W), r.integers(int(y0 * H), int(y1 * H)), r.integers(rmin, rmax); c = tuple(int(v) for v in col(cols[r.integers(len(cols))]) * r.uniform(.5, 1))
        d.ellipse([x - rad, y - rad, x + rad, y + rad], fill=c)
    layer = layer.filter(ImageFilter.GaussianBlur(3))
    return img + np.asarray(layer, np.float32) * k

def finish(img, name, vig=.38, grain=7, warm=None):
    img = np.clip(img, 0, 255)
    v = 1 - vig * (((Xn - .5) * 1.4) ** 2 + ((Yn - .5) * 1.7) ** 2)
    img = img * np.clip(v, .45, 1)[..., None]
    img = img + rng.normal(0, grain, (H, W, 1)).astype(np.float32) + rng.normal(0, grain * .4, (H, W, 3)).astype(np.float32)
    img = 255 * (np.clip(img / 255, 0, 1) ** 0.95)
    im = Image.fromarray(np.clip(img, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(.7))
    im.save(os.path.join(OUT, name + '.jpg'), quality=80, optimize=True, progressive=True)

def boat(img, x, y, s, hull='#f1f3f6'):
    return img  # kept photographic: landscapes only, no clip-art objects
    pim = Image.new('L', (W, H), 0); d = ImageDraw.Draw(pim)
    d.polygon([(x - 230 * s, y), (x + 250 * s, y), (x + 200 * s, y + 40 * s), (x - 190 * s, y + 40 * s)], fill=255)
    d.polygon([(x - 150 * s, y), (x - 120 * s, y - 50 * s), (x + 150 * s, y - 50 * s), (x + 190 * s, y)], fill=255)
    d.rectangle([x - 90 * s, y - 100 * s, x + 90 * s, y - 50 * s], fill=255); d.rectangle([x - 50 * s, y - 150 * s, x + 50 * s, y - 100 * s], fill=255)
    m = np.asarray(pim.filter(ImageFilter.GaussianBlur(1.2)), np.float32)[..., None] / 255
    shade = (.8 + .2 * (Yn < (y - 45 * s) / H))[..., None]
    return img * (1 - m) + col(hull) * m * shade

def vehicle(img, x, y, s, c, dust=True):
    return img
    pim = Image.new('L', (W, H), 0); d = ImageDraw.Draw(pim)
    d.polygon([(x - 120 * s, y), (x - 120 * s, y - 40 * s), (x - 90 * s, y - 48 * s), (x - 68 * s, y - 90 * s), (x + 45 * s, y - 90 * s), (x + 66 * s, y - 50 * s), (x + 122 * s, y - 42 * s), (x + 128 * s, y)], fill=255)
    for cx in (-72, 78): d.ellipse([x + (cx - 26) * s, y - 22 * s, x + (cx + 26) * s, y + 30 * s], fill=255)
    m = np.asarray(pim.filter(ImageFilter.GaussianBlur(1.1)), np.float32)[..., None] / 255
    out = img * (1 - m) + col(c) * m
    if dust:
        dm = fbm(14, 6, 5, 21); dm = np.clip((dm - .45) * 3, 0, 1) * np.exp(-(((X - (x - 220 * s)) / (260 * s)) ** 2 + ((Y - (y - 20 * s)) / (60 * s)) ** 2))
        out = lerp(out, np.broadcast_to(col('#e8b878'), out.shape), dm * .6)
    return out

def build():
    os.makedirs(OUT, exist_ok=True)
    # sea / boat
    i = sky([(0, '#2a5fae'), (.55, '#7fb2e6'), (1, '#ffd9a8')], .45); i = glow(i, .72, .43, .22, '#ffe7b0', 1.1)
    i = ridge(i, .43, .06, '#6f7fa0', 30); i = haze(i, .45, '#ffe8c8', .35)
    i = sea(i, .45, '#05355e', '#2a9ccf', .72); i = boat(i, 1550, 395, .55); finish(i, 'sea')
    # tours / desert
    i = sky([(0, '#35508e'), (.5, '#e5877a'), (1, '#ffd49a')], .5); i = glow(i, .66, .46, .2, '#fff0c0', 1.2)
    i = ridge(i, .52, .22, '#9a5a55', 31, rough=2.2); i = haze(i, .52, '#f5c490', .5)
    i = ridge(i, .64, .12, '#c98150', 32, rough=3); i = ridge(i, .78, .10, '#b5683a', 33, rough=4)
    i = ridge(i, .93, .07, '#9c5028', 34, rough=5); i = vehicle(i, 1560, 640, .9, '#1d1411'); finish(i, 'tours')
    # hotels / pool dusk
    i = sky([(0, '#25356e'), (.5, '#b3598f'), (1, '#ffa56a')], .5); i = glow(i, .7, .5, .25, '#ffc080', 1.0)
    i = ridge(i, .52, .08, '#5b4a82', 35); b = Image.new('L', (W, H), 0); d = ImageDraw.Draw(b)
    m = np.asarray(b, np.float32)[..., None] / 255
    i = i * (1 - m) + col('#20254d') * m
    for r in range(3):
        for c in range(14): 
            if False: i[360 + r * 52:392 + r * 52, 790 + c * 52:812 + c * 52] += col('#ffc870') * .9
    i = sea(i, .66, '#0b4a7a', '#37b7d8', .7, .5, '#ffc88a'); i = bokeh(i, 40, ['#ffc870','#ffa050'], .5, .66, 5, 18, .6, 9); finish(i, 'hotels')
    # restaurants / sunset terrace
    i = sky([(0, '#2a2060'), (.5, '#c4487c'), (1, '#ffb066')], .55); i = glow(i, .68, .55, .2, '#ffe3a0', 1.4)
    i = sea(i, .55, '#102c58', '#2a6aa0', .68, 1.2); i = ridge(i, .56, .04, '#3b2b60', 36)
    i = bokeh(i, 70, ['#ffcf7a', '#ffb050', '#ffe09a'], .1, .42, 8, 30, .55, 5); i = bokeh(i, 18, ['#ffb050'], .62, .95, 20, 60, .25, 6)
    t = Image.new('L', (W, H), 0); d = ImageDraw.Draw(t)
    for x in (): d.rectangle([x, 640, x + 280, 664], fill=255); d.rectangle([x + 20, 664, x + 34, 760], fill=255); d.rectangle([x + 246, 664, x + 260, 760], fill=255)
    m = np.asarray(t, np.float32)[..., None] / 255; i = i * (1 - m) + col('#170f26') * m; i = palm(i, 2200, 800, 1.6, '#0a0818'); finish(i, 'restaurants')
    # nightlife
    i = np.zeros((H, W, 3), np.float32) + ramp(Yn, [(0, '#06061c'), (.6, '#240c4a'), (1, '#45125a')])
    for x, c in ((400, '#ff2d95'), (900, '#38d3ff'), (1500, '#a65bff'), (2000, '#ff2d95')):
        beam = np.clip(1 - np.abs((X - x - (Y * .35)) / (60 + Y * .35)), 0, 1) ** 2 * (1 - Yn * .4); i += beam[..., None] * col(c) * .55
    i = bokeh(i, 90, ['#ff2d95', '#38d3ff', '#a65bff', '#ffc233'], .25, .85, 10, 55, .55, 8)
    hz = fbm(5, 2, 5, 40); i = lerp(i, np.broadcast_to(col('#7a3fb0'), i.shape), np.clip(hz - .3, 0, 1) * .35)
    for k in range(40):
        pass
    i = ridge(i, .95, .12, '#07041a', 41, rough=9); finish(i, 'nightlife', vig=.5)
    # transfers / road
    i = sky([(0, '#2a3f78'), (.5, '#d9667f'), (1, '#ffbf70')], .52); i = glow(i, .62, .5, .2, '#ffe0a0', 1.1)
    i = ridge(i, .53, .16, '#82507a', 42, rough=2.4); i = haze(i, .53, '#f3b990', .5); i = ridge(i, .62, .08, '#c47a4a', 43, rough=3.5)
    road = np.clip(1 - np.abs((X - W * (.5 + .12 * (Yn - .6) * 0)) - 0) / (W * (.02 + (Yn - .6) * 1.1)), 0, 1) if False else None
    d = np.clip((Yn - .62) / .38, 0, 1); cx = W * .6; half = W * (.015 + d * .5)
    rd = (np.abs(X - cx) < half) & (Yn > .62); i = np.where(rd[..., None], ramp(1 - d, [(0, '#2a2530'), (1, '#4a4350')]) * (1 + (fbm(80, 60, 3, 9)[..., None] - .5) * .25), i)
    dash = (np.abs(X - cx) < half * .02 + 1.5) & (Yn > .64) & (((d * 40) % 1) < .55); i = np.where(dash[..., None], col('#ffd27a'), i)
    i = vehicle(i, 1500, 665, .75, '#e9edf2', dust=False); finish(i, 'transfers')
    # coast
    i = sky([(0, '#2f4f9e'), (.5, '#e6909f'), (1, '#ffd6aa')], .5); i = glow(i, .8, .42, .2, '#ffe2a8', 1.0)
    i = ridge(i, .46, .26, '#a85f4a', 44, rough=2); i = haze(i, .5, '#f7cfa6', .45); i = ridge(i, .56, .12, '#8a4a3a', 45, rough=3)
    i = sea(i, .6, '#06406e', '#28a8d0', .8, .8); i = palm(i, 2250, 800, 1.5, '#07162e'); finish(i, 'coast')
    # hero fallback: underwater reef
    d = np.clip(Yn, 0, 1); i = ramp(d, [(0, '#44c2e6'), (.5, '#0f7fb8'), (1, '#04325a')])
    for k, sx in enumerate((.18, .42, .65, .88)):
        ray = np.clip(1 - np.abs(Xn - sx - Yn * .12) / (.05 + Yn * .05), 0, 1) ** 2 * (1 - Yn) ; i = i + ray[..., None] * col('#bff4ff') * .35
    c = fbm(60, 30, 3, 50); i = i + np.clip((c - .55) * 6, 0, 1)[..., None] * col('#9fe8ff') * .12 * (1 - Yn[..., None])
    for k, (cc, s, sd) in enumerate((('#ff6f91', 3, 51), ('#ffb84d', 4, 52), ('#b36bff', 3.5, 53))):
        rf = Yn > (.78 - (fbm(s, 1, 6, sd) - .5) * .35); i = np.where(rf[..., None], col(cc) * (.55 + .5 * fbm(50, 30, 3, sd + 7))[..., None], i)
    finish(i, 'hero', vig=.3)
    print('ok')
build()
