import { isBackchannel } from './backchannel.js';

describe('isBackchannel', () => {
  it.each(['Ok.', 'Okay, okay.', 'Mhm', 'I see.', 'Alright, got it.', 'Uh-huh.', 'Thank you.', 'All right.'])(
    'treats "%s" as an acknowledgement',
    (transcript) => {
      expect(isBackchannel(transcript)).toBe(true);
    },
  );

  it.each([
    'Ok, and do you smoke?',
    'You okay?',
    'Okay, tell me more about the tiredness.',
    'Right, since when?',
    'I see, so you are tired all the time',
    '',
  ])('expects a reply to "%s"', (transcript) => {
    expect(isBackchannel(transcript)).toBe(false);
  });
});
