import type { SQLiteDatabase } from 'expo-sqlite';
import * as StoreReview from 'expo-store-review';

import * as repo from '@/db/repo';
import { addWin, shouldAskForRating, type RatingFacts } from '@/lib/rating';
import { parseSettings, serializeSetting } from '@/lib/settings';

function read(db: SQLiteDatabase): { facts: RatingFacts; askedAt: string } {
  const s = parseSettings(repo.getSettingValues(db));
  return { facts: { wins: s.ratingWins, days: s.ratingWinDays, lastWinAt: s.ratingLastWinAt }, askedAt: s.ratingAskedAt };
}

/**
 * Call this when something has just gone well for the person (see `lib/rating.ts`). It only counts
 * the win; `RatingMoment` asks later, on a calm screen. Never throws.
 */
// TODO(app): call this from the app's own win (a saved entry, a finished session…).
export function recordRatingWin(db: SQLiteDatabase): void {
  try {
    const next = addWin(read(db).facts, Date.now());
    repo.setSettingValue(db, 'ratingWins', serializeSetting(next.wins));
    repo.setSettingValue(db, 'ratingWinDays', serializeSetting(next.days));
    repo.setSettingValue(db, 'ratingLastWinAt', serializeSetting(next.lastWinAt));
  } catch (e) {
    console.warn('[rating] could not record a win', e);
  }
}

/** Whether `lib/rating.ts` says now is the moment, read fresh from the database. */
export function isRatingDue(db: SQLiteDatabase): boolean {
  const { facts, askedAt } = read(db);
  return shouldAskForRating(facts, askedAt, Date.now());
}

/**
 * Asks the store for its rating card when the moment is right. Records the ask first, so a card
 * that never shows still counts and nobody is asked twice.
 */
export async function maybeAskForRating(db: SQLiteDatabase, stillWanted: () => boolean = () => true): Promise<void> {
  try {
    if (!isRatingDue(db)) return;
    if (!(await StoreReview.isAvailableAsync()) || !stillWanted()) return;
    repo.setSettingValue(db, 'ratingAskedAt', serializeSetting(new Date().toISOString()));
    await StoreReview.requestReview();
  } catch (e) {
    console.warn('[rating] request failed', e);
  }
}

/**
 * The store listing, for Settings → Rate (a button must always do something; the card may not show).
 * Null where the app has no listing (`android.playStoreUrl` and `ios.appStoreUrl` in app.json), and the row hides.
 */
export const storeListingUrl = (): string | null => StoreReview.storeUrl();
