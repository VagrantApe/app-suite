import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';

import { useDb } from '@/db/hooks';
import { isRatingDue, maybeAskForRating } from '@/services/rating';

/** Long enough that the screen has settled and the person is looking at it, not passing through. */
const SETTLE_MS = 2500;

/**
 * Side-effect-only: renders nothing. Put it on the calm screens someone lands on after a win
 * (a home or history tab), never on a screen where they are busy. When the screen has been in view
 * for a few seconds and `lib/rating.ts` says the moment is right, it asks the store to show its
 * rating card. The card is the store's own and may not appear.
 */
export function RatingMoment() {
  const db = useDb();

  useFocusEffect(
    useCallback(() => {
      // Cheap check before the timer: most people, most of the time, are not due.
      if (!isRatingDue(db)) return;

      let cancelled = false;
      const timer = setTimeout(() => void maybeAskForRating(db, () => !cancelled), SETTLE_MS);
      return () => {
        cancelled = true;
        clearTimeout(timer);
      };
    }, [db]),
  );

  return null;
}
