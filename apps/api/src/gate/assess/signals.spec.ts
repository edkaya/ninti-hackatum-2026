import { detectSignals } from './signals.js';

describe('detectSignals', () => {
  it.each([
    ["I'm sorry to hear that, that must be really hard.", ['empathy']],
    ['Take your time.', ['empathy']],
    ['Just to check I understood: you get tired on the stairs?', ['summary']],
    ["Why didn't you come in earlier?", ['judgemental']],
    ['You really should stop smoking.', ['judgemental']],
    ['Do you have any dyspnoea or angina?', ['jargon']],
    ['How has your sleep been?', ['open-question']],
    ['Tell me more about the tiredness.', ['open-question']],
    ['Do you smoke?', []],
    ['Okay.', []],
  ])('hears "%s" as %j', (text, signals) => {
    expect(detectSignals(text)).toEqual(signals);
  });

  it('ignores typographic apostrophes and case', () => {
    expect(detectSignals('WHY DIDN’T YOU take them?')).toEqual(['judgemental']);
  });
});
