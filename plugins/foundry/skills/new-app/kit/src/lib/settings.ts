/** App settings, stored as strings in the `settings` table. Add keys here with a default. */
export interface AppSettings {
  /** Unlock Pro without a purchase. Shown in Settings → Testing while `PURCHASES_LIVE` is false, and in development. */
  simulatePro: boolean;
  /** The first-run welcome tour has been shown. */
  onboarded: boolean;
  /** When the store rating card was last requested (ISO), or '' if never. See `lib/rating.ts`. */
  ratingAskedAt: string;
  /** Wins counted towards asking for a rating, the days they fell on, and the latest one (ISO). */
  ratingWins: number;
  ratingWinDays: number;
  ratingLastWinAt: string;
}

export const DEFAULT_SETTINGS: AppSettings = {
  simulatePro: false,
  onboarded: false,
  ratingAskedAt: '',
  ratingWins: 0,
  ratingWinDays: 0,
  ratingLastWinAt: '',
};

export function parseSettings(raw: Record<string, string>): AppSettings {
  const out: Record<string, unknown> = { ...DEFAULT_SETTINGS };
  for (const key of Object.keys(DEFAULT_SETTINGS) as (keyof AppSettings)[]) {
    const value = raw[key];
    if (value === undefined) continue;
    const fallback = DEFAULT_SETTINGS[key];
    if (typeof fallback === 'boolean') out[key] = value === 'true';
    else if (typeof fallback === 'number') out[key] = Number.isFinite(Number(value)) ? Number(value) : fallback;
    else out[key] = value;
  }
  return out as unknown as AppSettings;
}

export const serializeSetting = (value: AppSettings[keyof AppSettings]) => String(value);
