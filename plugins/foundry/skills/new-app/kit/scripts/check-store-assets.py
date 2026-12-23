"""Check store graphics against Google Play's rules before anyone uploads them. Exits 1 if any check fails.

  --icon FILE      Play icon: 512x512 PNG, 32-bit RGBA
  --feature FILE   feature graphic: 1024x500 PNG or JPEG, no alpha channel
  --shots DIR      phone screenshots: at least 2, each 1080x1920 (9:16)
  --product FILE   one-time product image (repeatable): square 32-bit RGBA PNG, 512-1080 px, at most 8 MB

The product image must carry no text, logo or "PRO" label. That can't be measured, so it's listed as a manual
check for the owner at the listing gate. Usage:
  python3 scripts/check-store-assets.py --icon … --feature … --shots … --product …
Needs Pillow (see generate-icons.py for a venv).
"""
import argparse, sys
from pathlib import Path

from PIL import Image

failures, manual = [], []


def check(path, label, rules):
    p = Path(path)
    if not p.exists():
        failures.append(f'{label}: {p} not found')
        return
    with Image.open(p) as im:
        for ok, msg in rules(im, p):
            if not ok:
                failures.append(f'{label} {p.name}: {msg}')
    print(f'  checked {label}: {p}')


def has_alpha(im):
    return im.mode in ('RGBA', 'LA', 'PA') or 'transparency' in im.info


def icon(im, p):
    yield im.format == 'PNG', f'is {im.format}, needs PNG'
    yield im.size == (512, 512), f'is {im.size[0]}x{im.size[1]}, needs 512x512'
    yield im.mode == 'RGBA', f'is {im.mode}, needs 32-bit RGBA'


def feature(im, p):
    yield im.format in ('PNG', 'JPEG'), f'is {im.format}, needs PNG or JPEG'
    yield im.size == (1024, 500), f'is {im.size[0]}x{im.size[1]}, needs 1024x500'
    yield not has_alpha(im), f'has an alpha channel ({im.mode}); save it as RGB'


def shot(im, p):
    yield im.format in ('PNG', 'JPEG'), f'is {im.format}, needs PNG or JPEG'
    yield im.size == (1080, 1920), f'is {im.size[0]}x{im.size[1]}, needs 1080x1920'
    yield not has_alpha(im), f'has an alpha channel ({im.mode}); save it as RGB'


def product(im, p):
    w, h = im.size
    yield im.format == 'PNG', f'is {im.format}, needs PNG'
    yield im.mode == 'RGBA', f'is {im.mode}, needs 32-bit RGBA'
    yield w == h, f'is {w}x{h}, needs to be square'
    yield 512 <= w <= 1080, f'is {w} px a side, needs 512-1080'
    yield p.stat().st_size <= 8 * 1024 * 1024, 'is over 8 MB'


def main():
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    ap.add_argument('--icon')
    ap.add_argument('--feature')
    ap.add_argument('--shots')
    ap.add_argument('--product', action='append', default=[])
    a = ap.parse_args()

    if a.icon:
        check(a.icon, 'Play icon', icon)
    if a.feature:
        check(a.feature, 'feature graphic', feature)
    if a.shots:
        files = sorted(p for p in Path(a.shots).glob('*') if p.suffix.lower() in ('.png', '.jpg', '.jpeg'))
        if len(files) < 2:
            failures.append(f'screenshots: {len(files)} in {a.shots}, Play needs at least 2')
        for f in files:
            check(f, 'screenshot', shot)
    for f in a.product:
        check(f, 'product image', product)
        manual.append(f'{f}: no text, logo, promotion or "PRO" label')

    for m in manual:
        print(f'  MANUAL CHECK {m}')
    if failures:
        print('FAILED:\n  ' + '\n  '.join(failures))
        sys.exit(1)
    print('All store assets pass.')


if __name__ == '__main__':
    main()
