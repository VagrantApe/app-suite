import { PRO_FEATURES } from '../gating';
import { TOUR } from '../tour';

describe('tour', () => {
  it('has unique pages and ends on privacy', () => {
    expect(new Set(TOUR.map((p) => p.id)).size).toBe(TOUR.length);
    expect(TOUR.at(-1)?.id).toBe('privacy');
  });

  it('only badges real Pro features', () => {
    const real = new Set(PRO_FEATURES.map((f) => f.id));
    for (const pt of TOUR.flatMap((p) => p.points)) if (pt.pro) expect(real.has(pt.pro)).toBe(true);
  });
});
