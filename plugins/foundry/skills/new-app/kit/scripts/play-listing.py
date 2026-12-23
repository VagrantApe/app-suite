"""Upload the en-US Google Play store listing: text from docs/store-listing.md, plus the icon, feature graphic and
phone screenshots. It edits the listing only and never touches tracks or releases.

docs/store-listing.md lines it reads (the format store-assets.md describes):
  **Title** (29): ...
  **Short description** (76): ...
  **Full description** (1960):   followed by the text in a ``` fenced block

Images (checked by scripts/check-store-assets.py first):
  --icon       512x512 PNG               (default store/play/play-store-icon.png)
  --feature    1024x500 PNG/JPEG         (default store/play/play-feature-graphic.png)
  --shots DIR  phone screenshots, uploaded in file-name order (default store/play/screenshots)

Usage:
  python3 scripts/play-listing.py --dry-run
  python3 scripts/play-listing.py [--key PATH]
"""
import argparse, re, subprocess, sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from play_api import DEFAULT_KEY, ROOT, Client, base_url, package_name, token

LIMITS = {'title': 30, 'shortDescription': 80, 'fullDescription': 4000}
UPLOAD = 'https://androidpublisher.googleapis.com/upload/androidpublisher/v3/applications'


def read_listing(path):
    text = Path(path).read_text()
    line = lambda label: re.search(rf'^\*\*{label}\*\*[^:]*:\s*(.+)$', text, re.M | re.I)
    full = re.search(r'^\*\*Full description\*\*[^\n]*\n+```[^\n]*\n(.*?)\n```', text, re.M | re.S | re.I)
    listing = {'title': line('Title'), 'shortDescription': line('Short description'), 'fullDescription': full}
    missing = [k for k, m in listing.items() if not m]
    if missing:
        sys.exit(f'{path}: missing {", ".join(missing)}')
    listing = {k: m.group(1).strip() for k, m in listing.items()}
    over = [f'{k} is {len(v)} characters (limit {LIMITS[k]})' for k, v in listing.items() if len(v) > LIMITS[k]]
    if over:
        sys.exit(f'{path}: ' + '; '.join(over))
    return listing


def main():
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    ap.add_argument('--listing', default=ROOT / 'docs' / 'store-listing.md')
    ap.add_argument('--icon', default=ROOT / 'store/play/play-store-icon.png')
    ap.add_argument('--feature', default=ROOT / 'store/play/play-feature-graphic.png')
    ap.add_argument('--shots', default=ROOT / 'store/play/screenshots')
    ap.add_argument('--app-json', default=ROOT / 'app.json')
    ap.add_argument('--key', default=DEFAULT_KEY)
    ap.add_argument('--dry-run', action='store_true')
    a = ap.parse_args()

    listing = read_listing(a.listing)
    shots = sorted(p for p in Path(a.shots).glob('*') if p.suffix.lower() in ('.png', '.jpg', '.jpeg'))
    images = [('icon', Path(a.icon)), ('featureGraphic', Path(a.feature))] + [('phoneScreenshots', s) for s in shots]
    pkg = package_name(a.app_json)

    check = subprocess.run([sys.executable, str(Path(__file__).with_name('check-store-assets.py')),
                            '--icon', str(a.icon), '--feature', str(a.feature), '--shots', str(a.shots)])
    print(f'{pkg} en-US listing:')
    for k, v in listing.items():
        print(f'  {k} ({len(v)}): {v[:70]}{"…" if len(v) > 70 else ""}')
    for kind, p in images:
        print(f'  {kind}: {p}')
    if check.returncode:
        sys.exit('Fix the assets above before uploading.')
    if a.dry_run:
        return

    c, b = Client(token(a.key)), base_url(pkg)
    edit = c.call('POST', f'{b}/edits', {})['id']
    c.call('PUT', f'{b}/edits/{edit}/listings/en-US', {'language': 'en-US', **listing})
    for kind in ('icon', 'featureGraphic', 'phoneScreenshots'):
        c.call('DELETE', f'{b}/edits/{edit}/listings/en-US/{kind}')
    for kind, p in images:
        mime = 'image/png' if p.suffix.lower() == '.png' else 'image/jpeg'
        c.call('POST', f'{UPLOAD}/{pkg}/edits/{edit}/listings/en-US/{kind}?uploadType=media', raw=p.read_bytes(), content_type=mime)
    c.call('POST', f'{b}/edits/{edit}:commit', {})
    print('Committed. Play shows listing changes after they are sent for review in Publishing overview.')


if __name__ == '__main__':
    main()
