"""Placeholder icons: the app's initial in the display face, glowing in the accent color.

Writes every icon the app needs into assets/images:
  iOS     icon.png (1024, opaque), icon-dark.png and icon-tinted.png (dark / tinted home screens)
  Android android-icon-foreground/background/monochrome.png (adaptive, mark inside the safe circle)
  Also    splash-icon.png, favicon.png

Once the owner supplies real art, the app-icon skill (in the foundry plugin) replaces these and keeps the
art at assets/icon-source.png; this script then refuses to run, so a placeholder can't overwrite it.
Needs Pillow. Without it installed:
  python3 -m venv <scratch>/icons-venv && <scratch>/icons-venv/bin/pip install pillow
  <scratch>/icons-venv/bin/python scripts/generate-icons.py
After running: npx expo prebuild -p <platform> --no-install, rebuild, and check the icon on the home screen.
"""
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'assets' / 'images'
FONT = ROOT / 'assets' / 'fonts' / 'BricolageGrotesque_700Bold.ttf'

# Keep in step with src/theme/colors.ts (background, accent) and app.json backgroundColor.
BG = (11, 11, 15)
ACCENT = (124, 156, 255)
GLYPH = 'B'
SS = 4  # supersampling factor for smooth edges


def glyph_mask(size: int, scale: float) -> Image.Image:
    """The glyph's silhouette, optically centered in a square."""
    s = size * SS
    img = Image.new('L', (s, s), 0)
    d = ImageDraw.Draw(img)
    font = ImageFont.truetype(str(FONT), int(s * 0.62 * scale))
    left, top, right, bottom = d.textbbox((0, 0), GLYPH, font=font)
    x = (s - (right - left)) / 2 - left
    y = (s - (bottom - top)) / 2 - top
    d.text((x, y), GLYPH, font=font, fill=255)
    return img.resize((size, size), Image.LANCZOS)


def lighten(color, t):
    return tuple(int(c + (255 - c) * t) for c in color)


def gradient(size: int, top, bottom) -> Image.Image:
    g = Image.new('RGBA', (1, size))
    for y in range(size):
        t = y / (size - 1)
        g.putpixel((0, y), tuple(int(top[i] + (bottom[i] - top[i]) * t) for i in range(3)) + (255,))
    return g.resize((size, size))


def mark(size: int, scale: float = 1.0, glow: bool = True) -> Image.Image:
    """The glyph filled with an accent gradient, with a soft halo."""
    mask = glyph_mask(size, scale)
    out = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    if glow:
        halo = Image.new('RGBA', (size, size), ACCENT + (0,))
        halo.putalpha(mask.filter(ImageFilter.GaussianBlur(size * 0.05)).point(lambda v: int(v * 0.8)))
        out.alpha_composite(halo)
    body = gradient(size, lighten(ACCENT, 0.35), ACCENT)
    body.putalpha(mask)
    out.alpha_composite(body)
    return out


def background(size: int) -> Image.Image:
    """Background with a faint accent wash behind the mark."""
    base = Image.new('RGBA', (size, size), BG + (255,))
    wash = Image.new('RGBA', (size, size), ACCENT + (0,))
    w = Image.new('L', (size, size), 0)
    ImageDraw.Draw(w).ellipse([size * 0.15, size * 0.15, size * 0.85, size * 0.85], fill=60)
    wash.putalpha(w.filter(ImageFilter.GaussianBlur(size * 0.12)))
    base.alpha_composite(wash)
    return base


def icon(size: int = 1024) -> Image.Image:
    base = background(size)
    base.alpha_composite(mark(size))
    return base


def main():
    if (ROOT / 'assets' / 'icon-source.png').exists():
        raise SystemExit('This app has real icon art (assets/icon-source.png); rerun the app-icon skill instead.')
    OUT.mkdir(parents=True, exist_ok=True)
    icon().convert('RGB').save(OUT / 'icon.png')
    # iOS dark: the mark on transparent; iOS draws its own dark backdrop.
    mark(1024).save(OUT / 'icon-dark.png')
    # iOS tinted: a grayscale mark; iOS applies the tint.
    white = Image.new('RGBA', (1024, 1024), (255, 255, 255, 255))
    white.putalpha(glyph_mask(1024, 1.0))
    white.save(OUT / 'icon-tinted.png')
    # Android adaptive: the mark inside the 66% safe zone, background separate, white monochrome.
    mark(1024, 0.66).save(OUT / 'android-icon-foreground.png')
    background(1024).save(OUT / 'android-icon-background.png')
    mono = Image.new('RGBA', (1024, 1024), (255, 255, 255, 0))
    mono.putalpha(glyph_mask(1024, 0.66))
    mono.save(OUT / 'android-icon-monochrome.png')
    mark(512, 1.1).save(OUT / 'splash-icon.png')
    icon(48).save(OUT / 'favicon.png')
    print('Wrote icons to', OUT)


if __name__ == '__main__':
    main()
