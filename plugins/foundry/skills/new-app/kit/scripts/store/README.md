# Store kit

Scripts that make and upload this app's Google Play store presence. The `foundry` pipeline runs them in workstreams B and C (`skills/foundry/references/stages.md` in the foundry plugin); the plugin's `skills/new-app/references/store-assets.md` has the rules behind them. They need Pillow (see `scripts/generate-icons.py` for a venv) and, for the API scripts, `gcloud` plus the shared key, `play-service-account.json` in the foundry keys folder (`~/.config/foundry/keys` unless the `keys_dir` setting says otherwise), passed by path and never read.

Run from the app folder, in this order:

1. **Graphics** into `store/play/`:
   - The Play icon (`play-store-icon.png`, 512) and the one-time product image come from the app's `scripts/generate-icons.py`. The product image is square RGBA, with no text, logo or "PRO" label.
   - `python3 scripts/store/make-feature-graphic.py --tagline "…" --promise "No ads. No login."`
   - Phone captures (demo data, clean status bar: `store-assets.md`), then `python3 scripts/store/frame-screenshots.py --shots <captures>` with `store/play/captions.json`.
2. **Check:** `python3 scripts/check-store-assets.py --icon store/play/play-store-icon.png --feature store/play/play-feature-graphic.png --shots store/play/screenshots --product store/play/product-pro.png`. Copy everything to `~/Downloads/<folder>/` for the listing gate.
3. **Products** (after the pricing gate and once the app exists in Play Console): write `store/products.json` (format in `scripts/play-products.py`), then `python3 scripts/play-products.py --dry-run`, then without `--dry-run`.
4. **Listing** (after the listing gate): `python3 scripts/play-listing.py --dry-run`, then without it. Play shows the changes once they're sent for review in Publishing overview.
