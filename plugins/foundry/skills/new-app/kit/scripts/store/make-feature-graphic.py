"""Play feature graphic (1024x500, RGB): the icon mark on the left, name, tagline and one promise on the right.

Play may crop the edges and cover the center with a play button, so text stays in the right half, clear of edges.
Usage:
  python3 scripts/store/make-feature-graphic.py --tagline "Hunting log & stand journal" --promise "No ads. No login." \
      [--mark assets/images/android-icon-foreground.png] [--font F.ttf] [--out store/play/play-feature-graphic.png]
"""
import argparse
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

from brand import ROOT, app_name, font_path, palette

W, H, K = 1024, 500, 2  # draw at 2x, downsample for smooth edges


def fit(d, text, path, size, width):
    """The font at `size`, shrunk until `text` fits in `width`."""
    while size > 10:
        f = ImageFont.truetype(path, size)
        if d.textlength(text, font=f) <= width:
            return f
        size -= 2
    return ImageFont.truetype(path, size)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--tagline', required=True)
    ap.add_argument('--promise', default='No ads. No login.')
    ap.add_argument('--name')
    ap.add_argument('--mark', default=ROOT / 'assets/images/android-icon-foreground.png')
    ap.add_argument('--font')
    ap.add_argument('--out', default=ROOT / 'store/play/play-feature-graphic.png')
    a = ap.parse_args()
    pal, font = palette(), a.font or font_path()
    bg, accent, text, sub = pal['background'], pal['accent'], pal['text'], pal['textSecondary']
    w, h = W * K, H * K

    img = Image.new('RGB', (w, h), bg)
    cx, cy = int(w * 0.25), h // 2
    glow = Image.new('L', (w, h), 0)
    ImageDraw.Draw(glow).ellipse((cx - 420, cy - 420, cx + 420, cy + 420), fill=150)
    img.paste(Image.new('RGB', (w, h), accent), mask=glow.filter(ImageFilter.GaussianBlur(190)))

    mark = Image.open(a.mark).convert('RGBA')
    mark = mark.crop(mark.getbbox())
    s = 520 / max(mark.size)
    mark = mark.resize((int(mark.width * s), int(mark.height * s)), Image.LANCZOS)
    img.paste(mark, (cx - mark.width // 2, cy - mark.height // 2), mark)

    d = ImageDraw.Draw(img)
    tx, tw = int(w * 0.52), int(w * 0.43)  # right half, 5% clear of the right edge
    title = fit(d, a.name or app_name(), font, 180, tw)
    tag = fit(d, a.tagline, font, 64, tw)
    prom = fit(d, a.promise, font, 46, tw)
    y = h // 2 - 200
    d.text((tx, y), a.name or app_name(), font=title, fill=text)
    d.rectangle((tx + 4, y + 210, tx + 100, y + 218), fill=accent)
    d.text((tx, y + 250), a.tagline, font=tag, fill=sub)
    d.text((tx, y + 340), a.promise, font=prom, fill=accent)

    out = Path(a.out)
    out.parent.mkdir(parents=True, exist_ok=True)
    img.resize((W, H), Image.LANCZOS).save(out, optimize=True)
    print(out)


if __name__ == '__main__':
    main()
