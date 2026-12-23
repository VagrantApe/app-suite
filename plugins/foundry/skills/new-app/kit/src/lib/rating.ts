/**
 * When to ask for a store rating. The store shows its own card (or quietly doesn't, and never says
 * which), so all the app decides is the moment: just after something went well, once someone knows
 * the app, and rarely. Both stores forbid asking "do you like it?" first, so nothing goes in front.
 *
 * A "win" is whatever going well means in this app (a saved entry, a finished session, a cleared
 * level). The app records one with `recordRatingWin` (`services/rating.ts`).
 */

// TODO(app): tune these to how often a win happens in this app.
/** Enough wins, on more than one day, to have an opinion of the app. */
export const MIN_WINS = 5;
export const MIN_DAYS = 2;
/** A win this recent means the person has just come back from something that went well. */
export const RECENT_WIN_MINUTES = 10;
/** Google and Apple both cap how often their card appears; asking about three times a year stays under both. */
export const ASK_AGAIN_AFTER_DAYS = 120;

const MINUTE_MS = 60 * 1000;
const DAY_MS = 24 * 60 * MINUTE_MS;

export interface RatingFacts {
  /** Wins recorded on this device. */
  wins: number;
  /** Different days with a win. */
  days: number;
  /** ISO timestamp of the latest win, or '' if there isn't one. */
  lastWinAt: string;
}

const dayOf = (ms: number) => new Date(ms).toDateString();

/** The facts after one more win at `now`. A second win on the same day does not add a day. */
export function addWin(facts: RatingFacts, now: number): RatingFacts {
  const last = Date.parse(facts.lastWinAt);
  const newDay = Number.isNaN(last) || dayOf(last) !== dayOf(now);
  return { wins: facts.wins + 1, days: facts.days + (newDay ? 1 : 0), lastWinAt: new Date(now).toISOString() };
}

/** Someone who knows the app has just had a win. */
export function isGoodMoment({ wins, days, lastWinAt }: RatingFacts, now: number): boolean {
  if (wins < MIN_WINS || days < MIN_DAYS || !lastWinAt) return false;
  const at = Date.parse(lastWinAt);
  if (Number.isNaN(at)) return false;
  // A clock set backwards puts the win in the future: not a moment to trust.
  return now >= at && now - at <= RECENT_WIN_MINUTES * MINUTE_MS;
}

/** `lastAskedAt` is an ISO timestamp, or '' if never asked. An unreadable value counts as "just asked". */
export function canAskAgain(lastAskedAt: string, now: number): boolean {
  if (!lastAskedAt) return true;
  const at = Date.parse(lastAskedAt);
  if (Number.isNaN(at)) return false;
  return now - at >= ASK_AGAIN_AFTER_DAYS * DAY_MS;
}

export function shouldAskForRating(facts: RatingFacts, lastAskedAt: string, now: number): boolean {
  return isGoodMoment(facts, now) && canAskAgain(lastAskedAt, now);
}
