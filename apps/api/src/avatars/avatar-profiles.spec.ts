import type { AvatarName } from '@ninti/shared';
import { avatarVoice, fittingAvatars, isAvatarName } from './avatar-profiles.js';

describe('avatar profiles', () => {
  const expected: Record<AvatarName, string> = {
    Angela: 'sage',
    Conor: 'echo',
    Harold: 'cedar',
    Jane: 'marin',
    Lily: 'marin',
    Nicole: 'marin',
    Victoria: 'marin',
  };

  it.each(Object.entries(expected))('gives %s the %s voice', (name, voice) => {
    expect(avatarVoice(name as AvatarName)).toBe(voice);
  });

  it.each(['unknown', 'toString', null])('rejects %s as an avatar name', (value) => {
    expect(isAvatarName(value)).toBe(false);
  });

  describe('fittingAvatars', () => {
    it('keeps the same sex within 15 years, best fit first', () => {
      expect(fittingAvatars({ age: 30, sex: 'female' })).toEqual(['Lily', 'Victoria', 'Jane', 'Nicole']);
    });

    it('offers the closest same-sex avatar when none is within 15 years', () => {
      expect(fittingAvatars({ age: 53, sex: 'male' })).toEqual(['Harold']);
    });

    it('fits the mother, not the infant, when the mother speaks', () => {
      expect(fittingAvatars({ age: 0.1, sex: 'male' }, 'mother')).not.toContain('Angela');
      expect(fittingAvatars({ age: 0.1, sex: 'male' }, 'mother').length).toBeGreaterThan(0);
    });

    it('always includes the case default', () => {
      expect(fittingAvatars({ age: 30, sex: 'female' }, undefined, 'Angela')[0]).toBe('Angela');
    });
  });
});
