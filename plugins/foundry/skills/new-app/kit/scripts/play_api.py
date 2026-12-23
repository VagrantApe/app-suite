"""Shared helpers for the Google Play Developer API scripts (play-products.py, play-listing.py).

The service-account key is passed by path and handed straight to gcloud; nothing here reads or prints it.
Default key: play-service-account.json in the foundry keys folder (one key for every app). The folder is
FOUNDRY_KEYS_DIR, else keys_dir in ~/.config/foundry/settings.json, else ~/.config/foundry/keys. --key overrides it.
"""
import json, os, subprocess, sys, tempfile, urllib.error, urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
def _keys_dir():
    if os.environ.get('FOUNDRY_KEYS_DIR'):
        return Path(os.environ['FOUNDRY_KEYS_DIR']).expanduser()
    try:
        saved = json.loads((Path.home() / '.config/foundry/settings.json').read_text()).get('keys_dir')
    except (OSError, ValueError):
        saved = None
    return Path(saved).expanduser() if saved else Path.home() / '.config/foundry/keys'


DEFAULT_KEY = _keys_dir() / 'play-service-account.json'
SCOPE = 'https://www.googleapis.com/auth/androidpublisher'


def package_name(app_json=ROOT / 'app.json'):
    return json.loads(Path(app_json).read_text())['expo']['android']['package']


def base_url(pkg):
    return f'https://androidpublisher.googleapis.com/androidpublisher/v3/applications/{pkg}'


def token(key):
    """An access token for the key's service account, from a throwaway gcloud config."""
    key = Path(key).expanduser()
    if not key.exists():
        sys.exit(f'No key at {key}. The owner saves the shared Play service-account key there (an @owner item).')
    env = {**os.environ, 'CLOUDSDK_CONFIG': tempfile.mkdtemp(prefix='play-gcloud-'), 'SSL_CERT_FILE': '/etc/ssl/cert.pem'}
    run = lambda *a: subprocess.run(['gcloud', *a], env=env, check=True, capture_output=True, text=True).stdout.strip()
    run('auth', 'activate-service-account', f'--key-file={key}')
    return run('auth', 'print-access-token', f'--scopes={SCOPE}')


class Client:
    def __init__(self, tok):
        self.tok = tok

    def call(self, method, url, body=None, raw=None, content_type='application/json', missing_ok=False):
        data = raw if raw is not None else (json.dumps(body).encode() if body is not None else None)
        req = urllib.request.Request(url, method=method, data=data,
                                     headers={'Authorization': f'Bearer {self.tok}', 'Content-Type': content_type})
        try:
            with urllib.request.urlopen(req) as r:
                txt = r.read().decode()
                return json.loads(txt) if txt else {}
        except urllib.error.HTTPError as e:
            if missing_ok and e.code == 404:
                return None
            sys.exit(f'{method} {url} -> {e.code}\n{e.read().decode()[:1500]}')


def money(usd):
    units, cents = divmod(round(usd * 100), 100)
    return {'currencyCode': 'USD', 'units': str(units), 'nanos': cents * 10_000_000}
