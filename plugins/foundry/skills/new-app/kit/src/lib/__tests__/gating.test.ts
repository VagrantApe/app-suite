import { isUnlocked, PRO_FEATURES } from '../gating';

describe('gating', () => {
  it('locks every Pro feature for free users and unlocks it for Pro', () => {
    for (const f of PRO_FEATURES) {
      expect(isUnlocked(f.id, false)).toBe(false);
      expect(isUnlocked(f.id, true)).toBe(true);
    }
  });

  it('has unique feature ids', () => {
    expect(new Set(PRO_FEATURES.map((f) => f.id)).size).toBe(PRO_FEATURES.length);
  });
});
