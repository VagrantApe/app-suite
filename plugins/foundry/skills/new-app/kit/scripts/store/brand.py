"""The app's look for store graphics: palette from src/theme/colors.ts, display font from assets/fonts."""
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


def hex_rgb(h):
    h = h.lstrip('#')
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def palette():
    """The first palette object in colors.ts, as {key: (r, g, b)} for its hex values."""
    text = (ROOT / 'src' / 'theme' / 'colors.ts').read_text()
    return {k: hex_rgb(v) for k, v in re.findall(r"^\s*(\w+):\s*'(#[0-9A-Fa-f]{6})'", text, re.M)}


def font_path():
    fonts = sorted((ROOT / 'assets' / 'fonts').glob('*.ttf'))
    if not fonts:
        raise SystemExit('No .ttf in assets/fonts; pass --font')
    return str(fonts[0])


def app_name():
    import json
    return json.loads((ROOT / 'app.json').read_text())['expo']['name']
