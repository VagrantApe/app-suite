"""Frame raw phone captures as 1080x1920 Play screenshots: caption and subcaption on the app's background, the
screen below with rounded corners. Captures are cropped to drop the status bar and gesture bar.

captions.json, in upload order (file names are relative to --shots):
  [{"file": "home.png", "title": "One tap logs every sighting", "sub": "Live timer, wind and last light"}]
Usage:
  python3 scripts/store/frame-screenshots.py --shots <captures dir> [--captions store/play/captions.json] \
      [--out store/play/screenshots] [--font F.ttf] [--crop-top 140] [--crop-bottom 60]
"""
import argparse, json
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

from brand import ROOT, font_path, palette

W, H = 1080, 1920


def fit(d, text, path, size, width):
    while size > 10:
        f = ImageFont.truetype(path, size)
        if d.textlength(text, font=f) <= width:
            return f
        size -= 2
    return ImageFont.truetype(path, size)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--shots', required=True)
    ap.add_argument('--captions', default=ROOT / 'store/play/captions.json')
    ap.add_argument('--out', default=ROOT / 'store/play/screenshots')
    ap.add_argument('--font')
    ap.add_argument('--crop-top', type=int, default=140)
    ap.add_argument('--crop-bottom', type=int, default=60)
    a = ap.parse_args()
    pal, font = palette(), a.font or font_path()
    out = Path(a.out)
    out.mkdir(parents=True, exist_ok=True)

    for i, item in enumerate(json.loads(Path(a.captions).read_text()), 1):
        shot = Image.open(Path(a.shots) / item['file']).convert('RGB')
        shot = shot.crop((0, a.crop_top, shot.width, shot.height - a.crop_bottom))
        img = Image.new('RGB', (W, H), pal['background'])
        glow = Image.new('L', (W, H), 0)
        ImageDraw.Draw(glow).ellipse((-200, 900, W + 200, 2400), fill=110)
        img.paste(Image.new('RGB', (W, H), pal['accent']), mask=glow.filter(ImageFilter.GaussianBlur(220)))
        d = ImageDraw.Draw(img)

        title = fit(d, item['title'], font, 84, W - 100)
        d.text(((W - d.textlength(item['title'], font=title)) / 2, 92), item['title'], font=title, fill=pal['text'])
        d.rectangle((W / 2 - 44, 205, W / 2 + 44, 211), fill=pal['accent'])
        if item.get('sub'):
            sub = fit(d, item['sub'], font, 44, W - 120)
            d.text(((W - d.textlength(item['sub'], font=sub)) / 2, 232), item['sub'], font=sub, fill=pal['textSecondary'])

        top = 340
        sh = H - top + 40
        sw = int(shot.width * sh / shot.height)
        phone = shot.resize((sw, sh), Image.LANCZOS)
        mask = Image.new('L', phone.size, 0)
        ImageDraw.Draw(mask).rounded_rectangle((0, 0, sw - 1, sh + 80), radius=44, fill=255)
        x = (W - sw) // 2
        d.rounded_rectangle((x - 4, top - 4, x + sw + 3, H + 100), radius=48, fill=pal['border'])
        img.paste(phone, (x, top), mask)
        name = f"{i:02d}-{Path(item['file']).stem}.png"
        img.save(out / name, optimize=True)
        print(out / name)


if __name__ == '__main__':
    main()
