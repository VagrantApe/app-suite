#!/usr/bin/env python3
"""Turn the owner's finished square icon into the source images Expo builds every icon size from.

Usage: icon-from-art.py <art.png> [app-dir] [--mode auto|mark|whole] [--threshold N] [--preview FILE]

Writes into <app-dir>/assets/images (the kit's names) and points app.json at them:
  iOS      icon.png (1024, no alpha), icon-dark.png, icon-tinted.png
  Android  android-icon-background.png, android-icon-foreground.png, android-icon-monochrome.png
  Also     splash-icon.png, favicon.png, and assets/icon-source.png (the art as given, for reruns)
and a preview sheet of every platform look.

Expo prebuild / EAS Build then generates every size from these. Nothing here is a size table.

How the variants are derived: the art's background is modelled as a flat or linear-gradient
colour fitted to its border, and the mark is whatever stands out from it. The mark alone gives
the tinted, Android foreground, monochrome and splash images, and the dark image when the art's
background is dark (on light art the mark's own fill would vanish, so dark mode keeps the art).
When the background is busy (a photo, a texture), the art runs off the edges, or --mode whole is
passed, the whole art is used instead: Android gets it as the background layer, and the themed
(monochrome) icon is left out.
"""
import argparse
import json
import math
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFont, ImageOps, ImageStat

S = 1024
VISIBLE = 72 / 108   # share of an adaptive-icon layer a launcher shows
SAFE_R = 33 / 108    # radius of the circle no launcher mask cuts into, as a share of the layer
BUSY_RMS = 8         # border colour error above which the background counts as busy
EDGE_MAX = 0.04      # share of the border the mark may cover before the art counts as edge-to-edge

IMG = './assets/images/'


def die(msg):
    sys.exit(f'error: {msg}')


def warn(msg):
    print(f'warning: {msg}')


def hexcolor(c):
    return '#%02X%02X%02X' % tuple(int(v) for v in c[:3])


def parse_hex(s):
    s = s.lstrip('#')
    return tuple(int(s[i:i + 2], 16) for i in (0, 2, 4))


# --- loading -------------------------------------------------------------------------------

def load_art(path):
    img = ImageOps.exif_transpose(Image.open(path)).convert('RGBA')
    w, h = img.size
    if abs(w - h) > 0.02 * max(w, h):
        die(f'{path} is {w}x{h}; the icon must be square.')
    side = min(w, h)
    if w != h:
        warn(f'{w}x{h} is nearly square; cropped the centre {side}x{side}.')
        x, y = (w - side) // 2, (h - side) // 2
        img = img.crop((x, y, x + side, y + side))
    if side < S:
        warn(f'{side}px art is upscaled to {S}px; a {S}px or larger file will look sharper.')
    return img.resize((S, S), Image.LANCZOS)


# --- background model ----------------------------------------------------------------------

def border_samples(art, n=128, ring=4):
    small = art.resize((n, n), Image.BOX)
    px = small.load()
    out = []
    for y in range(n):
        for x in range(n):
            if x < ring or y < ring or x >= n - ring or y >= n - ring:
                out.append(((x + 0.5) / n, (y + 0.5) / n, px[x, y]))
    return out


def solve3(a, b):
    def det(m):
        return (m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1])
                - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0])
                + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]))
    d = det(a)
    out = []
    for i in range(3):
        m = [row[:] for row in a]
        for r in range(3):
            m[r][i] = b[r]
        out.append(det(m) / d)
    return out


def fit_plane(samples):
    """Per channel c = k0 + k1*x + k2*y, least squares over the border. Returns (coeffs, rms)."""
    n = len(samples)
    sx = sum(s[0] for s in samples)
    sy = sum(s[1] for s in samples)
    sxx = sum(s[0] * s[0] for s in samples)
    syy = sum(s[1] * s[1] for s in samples)
    sxy = sum(s[0] * s[1] for s in samples)
    a = [[n, sx, sy], [sx, sxx, sxy], [sy, sxy, syy]]
    coeffs = []
    for ch in range(3):
        sv = sum(s[2][ch] for s in samples)
        sxv = sum(s[0] * s[2][ch] for s in samples)
        syv = sum(s[1] * s[2][ch] for s in samples)
        coeffs.append(solve3(a, [sv, sxv, syv]))
    err = 0.0
    for x, y, c in samples:
        for ch in range(3):
            k = coeffs[ch]
            err += (c[ch] - (k[0] + k[1] * x + k[2] * y)) ** 2
    return coeffs, math.sqrt(err / (3 * n))


def plane_color(coeffs, x, y):
    return tuple(max(0, min(255, round(k[0] + k[1] * x + k[2] * y))) for k in coeffs)


def plane_image(coeffs, size, scale=1.0):
    """The modelled background; scale < 1 maps the art's square onto the middle of the canvas."""
    n = 64
    img = Image.new('RGB', (n, n))
    px = img.load()
    for j in range(n):
        for i in range(n):
            u, v = (i + 0.5) / n, (j + 0.5) / n
            px[i, j] = plane_color(coeffs, 0.5 + (u - 0.5) / scale, 0.5 + (v - 0.5) / scale)
    return img.resize((size, size), Image.BILINEAR)


# --- mark extraction -----------------------------------------------------------------------

def extract_mask(art, coeffs, rms, threshold):
    """Alpha: how far each pixel stands out from the modelled background."""
    n = 512
    rgb = art.convert('RGB').resize((n, n), Image.LANCZOS)
    r, g, b = ImageChops.difference(rgb, plane_image(coeffs, n)).split()
    d = ImageChops.lighter(ImageChops.lighter(r, g), b)
    t0 = threshold if threshold is not None else max(14, 3 * rms)
    t1 = t0 + 28
    mask = d.point(lambda v: 0 if v <= t0 else 255 if v >= t1 else int(255 * (v - t0) / (t1 - t0)))
    # The core leaves out glows and soft shadows: what stands out at least 40% as much as the
    # mark's strongest pixels. The tinted and themed icons use it; they're flat silhouettes.
    hist = d.histogram()
    above = sum(hist[int(t0) + 1:])
    acc, p99 = 0, 255
    for v in range(255, int(t0), -1):
        acc += hist[v]
        if acc >= above * 0.01:
            p99 = v
            break
    c0 = max(t0, 0.4 * p99)
    core = d.point(lambda v: 0 if v <= c0 else 255 if v >= c0 + 24 else int(255 * (v - c0) / 24))
    return mask.resize((S, S), Image.BILINEAR), core.resize((S, S), Image.BILINEAR), t0


def mark_radius(mask):
    """Distance from the centre to the farthest clearly visible mark pixel, in px at S."""
    n = 256
    small = mask.resize((n, n), Image.BILINEAR)
    best = 0.0
    c = n / 2
    for i, v in enumerate(small.tobytes()):
        if v > 64:
            x, y = i % n + 0.5, i // n + 0.5
            best = max(best, (x - c) ** 2 + (y - c) ** 2)
    return math.sqrt(best) * S / n


def rounded_art(img):
    out = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    out.paste(img, (0, 0), shape_mask(S, 'ios'))
    return out


def centered(img, scale, fill=(0, 0, 0, 0)):
    mode = img.mode
    out = Image.new(mode, (S, S), fill if mode == 'RGBA' else fill[0])
    side = max(1, round(S * scale))
    off = (S - side) // 2
    out.paste(img.resize((side, side), Image.LANCZOS), (off, off))
    return out


def tinted_from(mark, bg):
    """Grayscale mark for iOS tinted mode: brighter parts take more tint."""
    lum = mark.convert('RGB').convert('L')
    alpha = mark.getchannel('A')
    mark_l = ImageStat.Stat(lum, alpha).mean[0]
    bg_l = 0.299 * bg[0] + 0.587 * bg[1] + 0.114 * bg[2]
    if mark_l < bg_l:  # a dark mark on a light background: tint the shape, not its shadows
        lum = ImageOps.invert(lum)
    lum = ImageOps.autocontrast(lum, cutoff=1, mask=alpha).point(lambda v: 110 + v * 145 // 255)
    out = Image.merge('RGBA', (lum, lum, lum, alpha))
    return out


def splash_from(mark, mask):
    box = mask.point(lambda v: 255 if v > 64 else 0).getbbox() or (0, 0, S, S)
    cx, cy = (box[0] + box[2]) / 2, (box[1] + box[3]) / 2
    half = max(box[2] - box[0], box[3] - box[1]) * 0.6
    crop = mark.crop((round(cx - half), round(cy - half), round(cx + half), round(cy + half)))
    return crop.resize((S, S), Image.LANCZOS)


# --- preview -------------------------------------------------------------------------------

def shape_mask(size, kind):
    k = 4
    m = Image.new('L', (size * k, size * k), 0)
    d = ImageDraw.Draw(m)
    box = [0, 0, size * k - 1, size * k - 1]
    if kind == 'circle':
        d.ellipse(box, fill=255)
    else:
        d.rounded_rectangle(box, radius=size * k * {'ios': 0.225, 'squircle': 0.32, 'square': 0.12}[kind], fill=255)
    return m.resize((size, size), Image.LANCZOS)


def vgradient(size, top, bottom):
    g = Image.new('RGB', (1, 2))
    g.putpixel((0, 0), top)
    g.putpixel((0, 1), bottom)
    return g.resize((size, size), Image.BILINEAR).convert('RGBA')


def android_visible(bg, fg):
    layer = bg.convert('RGBA')
    layer.alpha_composite(fg)
    off = round(S * (1 - VISIBLE) / 2)
    return layer.crop((off, off, S - off, S - off))


def font(size):
    try:
        return ImageFont.load_default(size=size)
    except TypeError:
        return ImageFont.load_default()


def lum(c):
    return 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]


def edge_cover(mask, ring=0.03):
    n = 256
    px = mask.resize((n, n), Image.BOX).tobytes()
    k = max(1, round(n * ring))
    vals = [px[y * n + x] for y in range(n) for x in range(n) if x < k or y < k or x >= n - k or y >= n - k]
    return sum(vals) / (255 * len(vals))


def preview(path, art, files, mode, note, splash_bg):
    t = 220
    pad = 28
    tiles = []

    def tile(img, shape, label, back=None):
        img = img.convert('RGBA').resize((t, t), Image.LANCZOS)
        if back is not None:
            base = back.resize((t, t))
            base.alpha_composite(img)
            img = base
        out = Image.new('RGBA', (t, t), (0, 0, 0, 0))
        out.paste(img, (0, 0), shape_mask(t, shape) if shape else None)
        tiles.append((out, label))

    tile(art, None, 'Art as given')
    tile(files['icon.png'], 'ios', 'iOS')
    dark_back = vgradient(S, (44, 44, 48), (10, 10, 12))
    tile(files['icon-dark.png'], 'ios', 'iOS dark', dark_back)
    tint = Image.new('RGBA', (S, S), (255, 176, 84, 255))
    tinted = files['icon-tinted.png']
    tint.putalpha(ImageChops.multiply(tinted.convert('L'), tinted.getchannel('A')) if tinted.mode == 'RGBA' else tinted.convert('L'))
    tile(tint, 'ios', 'iOS tinted', vgradient(S, (34, 30, 26), (8, 7, 6)))
    vis = android_visible(files['android-icon-background.png'], files['android-icon-foreground.png'])
    tile(vis, 'circle', 'Android circle')
    tile(vis, 'squircle', 'Android squircle')
    mono = files.get('android-icon-monochrome.png')
    if mono is not None:
        themed = Image.new('RGBA', (S, S), (32, 54, 112, 255))
        themed.putalpha(mono.getchannel('A'))
        themed = android_visible(Image.new('RGBA', (S, S), (214, 226, 250, 255)), themed)
        tile(themed, 'circle', 'Android themed')
    else:
        tile(Image.new('RGBA', (S, S), (40, 40, 44, 255)), 'circle', 'No themed icon')
    guide = android_visible(files['android-icon-background.png'], files['android-icon-foreground.png'])
    gs = guide.size[0]
    d = ImageDraw.Draw(guide)
    r = SAFE_R / VISIBLE * gs
    d.ellipse([gs / 2 - r, gs / 2 - r, gs / 2 + r, gs / 2 + r], outline=(255, 64, 64, 255), width=max(2, gs // 160))
    tile(guide, None, 'Android safe circle')
    tile(files['splash-icon.png'], None, 'Splash', Image.new('RGBA', (S, S), splash_bg + (255,)))

    cols = 3
    rows = math.ceil(len(tiles) / cols)
    lines = [f'{mode}: ' + note.split('; ')[0]] + note.split('; ')[1:]
    head = 30 + 24 * len(lines)
    w = cols * t + (cols + 1) * pad
    h = head + rows * (t + 40) + pad
    sheet = Image.new('RGB', (w, h), (17, 17, 19))
    d = ImageDraw.Draw(sheet)
    for i, line in enumerate(lines):
        d.text((pad, 16 + 24 * i), line, fill=(220, 220, 225) if i == 0 else (170, 170, 178), font=font(18))
    for i, (img, label) in enumerate(tiles):
        x = pad + (i % cols) * (t + pad)
        y = head + (i // cols) * (t + 40)
        sheet.paste(img, (x, y), img)
        d.text((x, y + t + 8), label, fill=(160, 160, 168), font=font(16))
    sheet.save(path)


# --- app.json ------------------------------------------------------------------------------

def update_config(app, has_mono):
    p = app / 'app.json'
    raw = json.loads(p.read_text())
    e = raw.get('expo', raw)
    changes = []

    def put(obj, key, val, label):
        if obj.get(key) != val:
            changes.append(f'{label}: {json.dumps(obj.get(key))} -> {json.dumps(val)}')
            obj[key] = val

    put(e, 'icon', IMG + 'icon.png', 'icon')
    put(e.setdefault('ios', {}), 'icon', {
        'light': IMG + 'icon.png', 'dark': IMG + 'icon-dark.png', 'tinted': IMG + 'icon-tinted.png',
    }, 'ios.icon')
    android = e.setdefault('android', {})
    android.pop('icon', None) and changes.append('android.icon: removed (adaptive icon covers it)')
    ad = android.setdefault('adaptiveIcon', {})
    put(ad, 'foregroundImage', IMG + 'android-icon-foreground.png', 'android.adaptiveIcon.foregroundImage')
    put(ad, 'backgroundImage', IMG + 'android-icon-background.png', 'android.adaptiveIcon.backgroundImage')
    if has_mono:
        put(ad, 'monochromeImage', IMG + 'android-icon-monochrome.png', 'android.adaptiveIcon.monochromeImage')
    elif ad.pop('monochromeImage', None):
        changes.append('android.adaptiveIcon.monochromeImage: removed (no mark to theme)')
    if 'web' in e:
        put(e['web'], 'favicon', IMG + 'favicon.png', 'web.favicon')
    for plugin in e.get('plugins', []):
        if isinstance(plugin, list) and plugin[0] == 'expo-splash-screen' and len(plugin) > 1:
            opts = plugin[1]
            for scope, label in ((opts, 'splash'), (opts.get('dark'), 'splash.dark'),
                                 (opts.get('ios'), 'splash.ios'), (opts.get('android'), 'splash.android')):
                if isinstance(scope, dict) and (scope is opts or 'image' in scope):
                    put(scope, 'image', IMG + 'splash-icon.png', label + '.image')
    p.write_text(json.dumps(raw, indent=2, ensure_ascii=False) + '\n')
    return changes


def splash_background(app):
    e = json.loads((app / 'app.json').read_text()).get('expo', {})
    for plugin in e.get('plugins', []):
        if isinstance(plugin, list) and plugin[0] == 'expo-splash-screen' and len(plugin) > 1:
            if plugin[1].get('backgroundColor'):
                return parse_hex(plugin[1]['backgroundColor'])
    c = (e.get('android', {}).get('adaptiveIcon') or {}).get('backgroundColor')
    return parse_hex(c) if c else (0, 0, 0)


def preview_path(app):
    dist = app / 'dist'
    try:
        ignored = subprocess.run(['git', 'check-ignore', '-q', 'dist/icon-preview.png'],
                                 cwd=app, capture_output=True).returncode == 0
    except FileNotFoundError:
        ignored = False
    if ignored:
        dist.mkdir(exist_ok=True)
        return dist / 'icon-preview.png'
    return Path(tempfile.gettempdir()) / f'{app.name}-icon-preview.png'


# --- main ----------------------------------------------------------------------------------

def main():
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    ap.add_argument('art')
    ap.add_argument('app', nargs='?', default='.')
    ap.add_argument('--mode', choices=['auto', 'mark', 'whole'], default='auto',
                    help='mark: cut the mark out even if the art looks busy; whole: use the whole art everywhere')
    ap.add_argument('--threshold', type=float, help='how far (0-255) a pixel must stand out to be mark')
    ap.add_argument('--preview', help='where to write the preview sheet')
    a = ap.parse_args()

    app = Path(a.app).resolve()
    if not (app / 'app.json').exists():
        die(f'no app.json in {app}')
    src = Path(a.art).resolve()
    art = load_art(src)
    out = app / 'assets' / 'images'
    out.mkdir(parents=True, exist_ok=True)

    splash_bg = splash_background(app)
    samples = border_samples(art)
    border_alpha = sum(s[2][3] for s in samples) / len(samples)
    files = {}
    if border_alpha < 128:
        # The art is a mark on transparency: the mark is its alpha; the palette is the background.
        bg = splash_background(app)
        mask = art.getchannel('A')
        core = mask.point(lambda v: 0 if v < 200 else 255 if v > 232 else (v - 200) * 255 // 32)
        coeffs = [[c, 0, 0] for c in bg]
        mode, note = 'mark', f'transparent art; background from app.json {hexcolor(bg)}'
    else:
        coeffs, rms = fit_plane(samples)
        bg = plane_color(coeffs, 0.5, 0.5)
        mask = core = t0 = None
        why = None
        if a.mode == 'whole':
            why = '--mode whole'
        elif a.mode == 'auto' and rms > BUSY_RMS:
            why = f'busy background (border error {rms:.1f} > {BUSY_RMS})'
        else:
            mask, core, t0 = extract_mask(art, coeffs, rms, a.threshold)
            cover = ImageStat.Stat(mask).mean[0] / 255
            edge = edge_cover(mask)
            if a.mode == 'auto' and not 0.01 <= cover <= 0.8:
                why = f'no clear mark (it would cover {cover:.0%} of the icon)'
            elif a.mode == 'auto' and edge > EDGE_MAX:
                why = f'the art runs off the edges ({edge:.0%} of the border)'
            if why:
                mask = None
        if mask is not None:
            mode = 'mark'
            note = f'background {hexcolor(plane_color(coeffs, 0, 0))}->{hexcolor(plane_color(coeffs, 1, 1))}, border error {rms:.1f}, threshold {t0:.0f}'
        else:
            mode = 'whole art'
            note = f'{why}; no themed icon'

    flat = Image.new('RGBA', (S, S), bg + (255,))
    flat.alpha_composite(art)
    files['icon.png'] = flat.convert('RGB')

    if mode == 'mark':
        mark = art.copy()
        mark.putalpha(ImageChops.multiply(mask, art.getchannel('A')) if border_alpha >= 128 else mask)
        r = mark_radius(mask)
        scale = min(VISIBLE, SAFE_R * S / r) if r else VISIBLE
        if scale < VISIBLE - 0.005:
            note += f'; Android mark shrunk to {scale / VISIBLE:.0%} to fit the safe circle'
        if lum(bg) < 90:
            files['icon-dark.png'] = mark
        else:
            files['icon-dark.png'] = files['icon.png']
            note += '; light background, so dark mode keeps the whole art'
        solid = art.copy()
        solid.putalpha(ImageChops.multiply(core, art.getchannel('A')) if border_alpha >= 128 else core)
        files['icon-tinted.png'] = tinted_from(solid, bg)
        files['android-icon-background.png'] = plane_image(coeffs, S, VISIBLE)
        files['android-icon-foreground.png'] = centered(mark, scale)
        white = Image.new('RGBA', (S, S), (255, 255, 255, 255))
        white.putalpha(solid.getchannel('A'))
        files['android-icon-monochrome.png'] = centered(white, scale)
        if math.dist(bg, splash_bg) < 48:
            files['splash-icon.png'] = splash_from(mark, mark.getchannel('A'))
        else:
            files['splash-icon.png'] = rounded_art(files['icon.png'])
            note += f'; splash shows the whole art (its background {hexcolor(splash_bg)} differs from the art\'s)'
    else:
        files['icon-dark.png'] = files['icon.png']
        files['icon-tinted.png'] = ImageOps.grayscale(files['icon.png']).convert('RGB')
        files['android-icon-background.png'] = centered(files['icon.png'].convert('RGBA'), VISIBLE, bg + (255,)).convert('RGB')
        files['android-icon-foreground.png'] = Image.new('RGBA', (S, S), (0, 0, 0, 0))
        files['splash-icon.png'] = rounded_art(files['icon.png'])
    files['favicon.png'] = files['icon.png'].resize((48, 48), Image.LANCZOS)

    for name, img in files.items():
        img.save(out / name)
    keep = app / 'assets' / 'icon-source.png'
    if src != keep:
        Image.open(src).save(keep) if src.suffix.lower() != '.png' else shutil.copyfile(src, keep)

    changes = update_config(app, 'android-icon-monochrome.png' in files)
    pv = Path(a.preview) if a.preview else preview_path(app)
    preview(pv, art, files, mode, note, splash_bg)

    print(f'Mode: {mode} ({note})')
    print(f'Background: {hexcolor(bg)}')
    print(f'Wrote {len(files)} images to {out}, art kept at {keep}')
    print('app.json:' if changes else 'app.json: already pointed at these files')
    for c in changes:
        print('  ' + c)
    if any(app.glob('app.config.*')):
        print('note: app.config.* exists; check it does not override these keys.')
    print(f'Preview: {pv}')


if __name__ == '__main__':
    main()
