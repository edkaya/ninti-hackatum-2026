import type { AvatarName } from '@ninti/shared';
import { RealtimeCallOfferDto } from '../dto/realtime-call-offer.dto.js';
import { validate } from 'class-validator';
import { avatarVoice, resolveVoice } from './avatar-voice.js';

describe('avatar voices', () => {
  const expected: Record<AvatarName, string> = {
    Angela: 'sage',
    Conor: 'echo',
    Harold: 'cedar',
    Jane: 'marin',
    Lily: 'marin',
    Nicole: 'marin',
    Victoria: 'marin',
  };

  it.each(Object.entries(expected))('uses %s’s configured voice (%s)', (name, voice) => {
    expect(avatarVoice(name as AvatarName)).toBe(voice);
  });

  it.each(['unknown', 'toString', null])('rejects an invalid avatar (%s)', async (avatar) => {
    const offer = Object.assign(new RealtimeCallOfferDto(), { offerSdp: 'test', avatar });
    expect(await validate(offer)).toEqual([expect.objectContaining({ property: 'avatar' })]);
  });

  it.each([undefined, 'Harold'])('accepts a call with avatar %s', async (avatar) => {
    const offer = Object.assign(new RealtimeCallOfferDto(), { offerSdp: 'test', avatar });
    expect(await validate(offer)).toEqual([]);
  });

  describe('resolveVoice', () => {
    it('follows the avatar the student picked', () => {
      expect(resolveVoice('Jane', { avatar: 'Harold', voice: 'ash' })).toBe('marin');
    });

    it('uses an explicit persona voice next', () => {
      expect(resolveVoice(undefined, { avatar: 'Harold', voice: 'ash' })).toBe('ash');
    });

    it('derives the voice from the case avatar otherwise', () => {
      expect(resolveVoice(undefined, { avatar: 'Harold' })).toBe('cedar');
    });
  });
});
