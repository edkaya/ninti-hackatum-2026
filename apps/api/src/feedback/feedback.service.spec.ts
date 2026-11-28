import { readFileSync } from 'node:fs';
import type { CaseSheet } from '@ninti/shared';
import type { AppConfig } from '../config/app-config.js';
import type { FeedbackEvidence } from './feedback-evidence.js';
import { FeedbackService } from './feedback.service.js';

const decide = vi.hoisted(() => vi.fn());
const respond = vi.hoisted(() => vi.fn());
vi.mock('openai', () => ({
  default: class {
    decisions = { create: decide };
    responses = { create: respond };
  },
}));

const fixture = JSON.parse(
  readFileSync(
    new URL('../../../../data/cases/avelios-fatigue.json', import.meta.url),
    'utf8',
  ),
) as CaseSheet;
const evidence: FeedbackEvidence = {
  caseSheet: {
    ...fixture,
    meta: { ...fixture.meta, diagnosis: 'Expected example' },
  },
  transcript: [
    { speaker: 'student', text: 'Do you smoke?' },
    { speaker: 'patient', text: 'Now and then.' },
  ],
  decisions: [
    {
      question: 'Do you smoke?',
      decision: {
        facts: [{ factId: 'social.smoking', stage: 1, lay: 'Now and then.' }],
        withheld: ['social.smoking'],
        fallback: null,
        reasons: [],
      },
    },
  ],
  assessments: [],
};
const service = new FeedbackService({
  openaiApiKey: 'test',
  gate: { decisionsModel: 'test-model' },
} as AppConfig);

describe('FeedbackService', () => {
  beforeEach(() => {
    decide.mockReset();
    respond.mockReset();
    respond.mockRejectedValue(new Error('offline'));
  });

  it('scores stages from the gate and passes both sides and student notes to Decisions', async () => {
    decide.mockResolvedValue({
      answers: [
        { name: 'precision', type: 'choice', choice: 'precise' },
        { name: 'diagnosis', type: 'choice', choice: 'identified' },
      ],
    });
    const report = await service.evaluate(
      evidence,
      'My leading diagnosis is Expected example.',
    );
    expect(report.precision).toBe('precise');
    expect(report.diagnosis).toEqual({
      expected: 'Expected example',
      outcome: 'identified',
    });
    expect(report.coverage.revealed).toBe(1);
    expect(report.coverage.fullyRevealed).toBe(0);
    expect(
      report.facts.find(({ id }) => id === 'social.smoking'),
    ).toMatchObject({
      status: 'partial',
      released: ['Now and then.'],
      askedButWithheld: true,
    });
    expect(report.facts.some(({ status }) => status === 'hidden')).toBe(true);
    expect(JSON.parse(decide.mock.calls[0][0].input[1].content)).toMatchObject({
      transcript: evidence.transcript,
      decisions: evidence.decisions,
      studentNotes: 'My leading diagnosis is Expected example.',
    });
  });

  it('returns coverage with missing model answers and leaves placeholders ungraded', async () => {
    decide.mockResolvedValue({ answers: [] });
    const report = await service.evaluate(
      { ...evidence, caseSheet: fixture },
      '',
    );
    expect(report.precision).toBe('unavailable');
    expect(report.diagnosis).toEqual({
      expected: null,
      outcome: 'unavailable',
    });
    expect(report.coverage.revealed).toBe(1);
    expect(decide.mock.calls[0][0].questions).toHaveLength(1);
  });

  it('adds a written summary from the text model, and leaves it null when that fails', async () => {
    decide.mockResolvedValue({ answers: [] });
    respond.mockResolvedValue({ output_text: JSON.stringify({ overview: 'You found the smoking.', strength: 'Your opening.', focus: 'Ask about amount.' }) });
    expect((await service.evaluate(evidence, '')).summary).toEqual({ overview: 'You found the smoking.', strength: 'Your opening.', focus: 'Ask about amount.' });
    respond.mockRejectedValue(new Error('down'));
    expect((await service.evaluate(evidence, '')).summary).toBeNull();
  });
});

