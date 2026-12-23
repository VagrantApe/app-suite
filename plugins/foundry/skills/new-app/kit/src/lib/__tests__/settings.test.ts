import { DEFAULT_SETTINGS, parseSettings, serializeSetting } from '../settings';

describe('settings', () => {
  it('fills defaults for missing keys', () => {
    expect(parseSettings({})).toEqual(DEFAULT_SETTINGS);
  });

  it('round-trips booleans through strings', () => {
    expect(parseSettings({ onboarded: serializeSetting(true) }).onboarded).toBe(true);
    expect(parseSettings({ onboarded: 'false' }).onboarded).toBe(false);
  });

  it('ignores unknown keys', () => {
    expect(parseSettings({ nope: 'x' })).toEqual(DEFAULT_SETTINGS);
  });
});
