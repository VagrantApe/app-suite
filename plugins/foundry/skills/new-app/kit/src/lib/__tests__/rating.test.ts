import { ASK_AGAIN_AFTER_DAYS, MIN_DAYS, MIN_WINS, RECENT_WIN_MINUTES, addWin, canAskAgain, isGoodMoment, shouldAskForRating, type RatingFacts } from '../rating';

const MINUTE = 60 * 1000;
const DAY = 24 * 60 * MINUTE;
const NOW = Date.parse('2026-12-01T12:00:00Z');
const ago = (ms: number) => new Date(NOW - ms).toISOString();

const good: RatingFacts = { wins: MIN_WINS, days: MIN_DAYS, lastWinAt: ago(MINUTE) };

describe('addWin', () => {
  const none: RatingFacts = { wins: 0, days: 0, lastWinAt: '' };
  it('counts the first win and its day', () => {
    expect(addWin(none, NOW)).toEqual({ wins: 1, days: 1, lastWinAt: new Date(NOW).toISOString() });
  });
  it('adds a day only when the day changes', () => {
    const first = addWin(none, NOW);
    expect(addWin(first, NOW + MINUTE)).toMatchObject({ wins: 2, days: 1 });
    expect(addWin(first, NOW + 2 * DAY)).toMatchObject({ wins: 2, days: 2 });
  });
  it('treats an unreadable last win as a new day', () => {
    expect(addWin({ wins: 3, days: 1, lastWinAt: 'garbage' }, NOW)).toMatchObject({ wins: 4, days: 2 });
  });
});

describe('isGoodMoment', () => {
  it('asks a regular just after a win', () => expect(isGoodMoment(good, NOW)).toBe(true));
  it('not before enough wins or days', () => {
    expect(isGoodMoment({ ...good, wins: MIN_WINS - 1 }, NOW)).toBe(false);
    expect(isGoodMoment({ ...good, days: MIN_DAYS - 1 }, NOW)).toBe(false);
  });
  it('not without a win, or long after one', () => {
    expect(isGoodMoment({ ...good, lastWinAt: '' }, NOW)).toBe(false);
    expect(isGoodMoment({ ...good, lastWinAt: ago(RECENT_WIN_MINUTES * MINUTE) }, NOW)).toBe(true);
    expect(isGoodMoment({ ...good, lastWinAt: ago((RECENT_WIN_MINUTES + 1) * MINUTE) }, NOW)).toBe(false);
  });
  it('not for a win dated in the future or unreadable', () => {
    expect(isGoodMoment({ ...good, lastWinAt: ago(-MINUTE) }, NOW)).toBe(false);
    expect(isGoodMoment({ ...good, lastWinAt: 'garbage' }, NOW)).toBe(false);
  });
});

describe('canAskAgain', () => {
  it('asks when never asked', () => expect(canAskAgain('', NOW)).toBe(true));
  it('waits the full gap', () => {
    expect(canAskAgain(ago((ASK_AGAIN_AFTER_DAYS - 1) * DAY), NOW)).toBe(false);
    expect(canAskAgain(ago(ASK_AGAIN_AFTER_DAYS * DAY), NOW)).toBe(true);
  });
  it('treats an unreadable date as just asked', () => expect(canAskAgain('garbage', NOW)).toBe(false));
});

it('needs both a good moment and the gap', () => {
  expect(shouldAskForRating(good, ago(DAY), NOW)).toBe(false);
  expect(shouldAskForRating(good, '', NOW)).toBe(true);
  expect(shouldAskForRating({ ...good, lastWinAt: '' }, '', NOW)).toBe(false);
});
