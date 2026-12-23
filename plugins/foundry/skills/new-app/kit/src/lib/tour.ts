import { APP_NAME } from '@/constants/app';

import type { Feature } from './gating';

export interface TourPoint {
  text: string;
  /** Set when the point describes a Pro feature, so the tour can badge it. */
  pro?: Feature;
}

export interface TourPage {
  id: string;
  /** The page's illustration: an SF Symbol / Material Symbol pair. Swap for a drawn plate when the app has one. */
  sf: string;
  md: string;
  overline: string;
  title: string;
  body: string;
  points: TourPoint[];
}

/**
 * The first-run tour: one page per thing the app does, ending on privacy.
 * Copy for the app goes here; `welcome.tsx` only lays it out.
 */
// TODO(app): the tour copy, one page per thing the app does.
export const TOUR: TourPage[] = [
  {
    id: 'hello',
    sf: 'sparkles',
    md: 'auto_awesome',
    overline: `Welcome to ${APP_NAME}`,
    title: 'What the app does, in one line',
    body: 'Two sentences on the problem it solves and who it’s for.',
    points: [{ text: 'The first thing people love about it' }, { text: 'The second thing' }],
  },
  {
    id: 'pro',
    sf: 'star.circle',
    md: 'stars',
    overline: 'Go further',
    title: 'The Pro feature that matters most',
    body: 'Why someone would pay, said plainly.',
    points: [{ text: 'Example Pro feature', pro: 'example' }],
  },
  {
    id: 'privacy',
    sf: 'lock.shield',
    md: 'shield_lock',
    overline: 'Yours alone',
    title: 'No account. No signal needed.',
    body: `Everything stays on this phone. ${APP_NAME} has no servers and no sign-in.`,
    points: [{ text: 'Works fully offline' }, { text: 'No ads, no tracking' }],
  },
];
