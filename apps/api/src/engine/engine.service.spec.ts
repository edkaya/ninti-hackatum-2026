import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { FunctionTool } from '@openai/agents-realtime';
import type { CaseSheet } from '@ninti/shared';
import { Test } from '@nestjs/testing';
import { CaseEngineRepository } from '../case-engine/case-engine.repository.js';
import { CaseEngineService } from '../case-engine/case-engine.service.js';
import { AppConfig } from '../config/app-config.js';
import { GateService } from '../gate/gate.service.js';
import { EngineService } from './engine.service.js';
import { PersonalitiesService } from './personalities.service.js';
import { FactMatcher } from './matching/fact-matcher.js';
import { FactRouter } from './matching/fact-router.js';
import { PersonalityRepository, type StoredPersonality } from './personality.repository.js';

// Gate mechanics are tested on the hand-written fixture, not on its planned sheet (model output that can be re-planned).
const fixture = JSON.parse(
  readFileSync(resolve(import.meta.dirname, '../../../../data/cases/avelios-fatigue.json'), 'utf8'),
) as CaseSheet;

function memoryPersonalities() {
  const stored = new Map<string, StoredPersonality>();
  return {
    list: () => [...stored.values()],
    get: (id: string) => stored.get(id),
    save: (personality: StoredPersonality) => stored.set(personality.id, personality),
    delete: (id: string) => stored.delete(id),
  };
}

async function startPatient() {
  const moduleRef = await Test.createTestingModule({
    providers: [
      EngineService,
      GateService,
      CaseEngineService,
      { provide: CaseEngineRepository, useValue: { get: () => undefined, isDeleted: () => false } },
      { provide: AppConfig, useValue: { patient: { caseId: 'avelios-fatigue' } } },
      PersonalitiesService,
      FactMatcher,
      FactRouter,
      { provide: PersonalityRepository, useValue: memoryPersonalities() },
    ],
  }).compile();
  const cases = moduleRef.get(CaseEngineService);
  const getCase = cases.getCase.bind(cases);
  vi.spyOn(cases, 'getCase').mockImplementation((id) => (id === 'avelios-fatigue' ? fixture : getCase(id)));
  const engine = moduleRef.get(EngineService);
  const patient = engine.start('session-1');
  const recall = patient.tools.find((tool) => tool.name === 'recall') as unknown as FunctionTool;
  const ask = async (question: string) => {
    engine.studentSaid('session-1', question);
    return JSON.parse((await recall.invoke(undefined as never, JSON.stringify({ question }))) as string);
  };
  return { engine, patient, ask, personalities: moduleRef.get(PersonalitiesService) };
}

describe('EngineService (engine + gate, fixture case)', () => {
  it('retains feedback evidence beyond the routing window until the session ends', async () => {
    const { engine, ask } = await startPatient();
    for (let turn = 0; turn < 6; turn++) {
      await ask('Do you smoke?');
      engine.patientSaid('session-1', 'Patient answer');
    }
    const evidence = engine.feedbackEvidence('session-1');
    expect(evidence?.transcript).toHaveLength(12);
    expect(evidence?.decisions).toHaveLength(6);
    expect(evidence?.assessments).toHaveLength(6);
    engine.end('session-1');
    expect(engine.feedbackEvidence('session-1')).toBeUndefined();
    expect(evidence?.transcript).toHaveLength(12);
  });

  it('reveals a staged fact one stage per question and remembers what was said', async () => {
    const { ask } = await startPatient();

    expect((await ask('Do you smoke?')).you_can_say).toEqual(['Now and then.']);
    const second = await ask('How much do you smoke?');
    expect(second.you_can_say).toEqual(["Well… about a pack a day, if I'm honest."]);
    expect(second.already_told_the_doctor).toEqual([]);

    const third = await ask('What brings you in today?');
    expect(third.you_can_say).toEqual(['Just a bit tired lately, really.']);
    expect(third.already_told_the_doctor).toEqual(['Now and then.', "Well… about a pack a day, if I'm honest."]);
  });

  it('still matches when the transcriber mishears but the model understood', async () => {
    const { engine } = await startPatient();
    const patient = engine.start('session-1', { personalityId: 'neutral' });
    const recall = patient.tools.find((tool) => tool.name === 'recall') as unknown as FunctionTool;
    engine.studentSaid('session-1', 'I don’t know, maybe for blood');
    const envelope = JSON.parse(
      (await recall.invoke(undefined as never, JSON.stringify({ question: 'Do you take anything for your blood pressure?' }))) as string,
    );
    expect(envelope.you_can_say).toEqual(['Oh — well, I do have tablets for my blood pressure.']);
  });

  it('falls back to the case line when nothing matches', async () => {
    const { ask } = await startPatient();
    expect(await ask('Any allergies?')).toMatchObject({
      you_can_say: [],
      if_nothing_fits: "Not that you've noticed; nothing like that comes to mind.",
    });
  });

  it('tells the browser who it meets, without case facts', async () => {
    const { engine } = await startPatient();
    const summary = engine.currentPatient();
    expect(summary).toMatchObject({ caseId: 'avelios-fatigue', defaults: { avatar: 'Harold' }, doorNote: { name: 'Alex Weber', age: 71 } });
    expect(JSON.stringify(summary)).not.toContain('pack a day');
  });

  it('recalls only the selected imported case’s facts', async () => {
    const { engine } = await startPatient();
    const patient = engine.start('imported', { caseId: 'agentclinic-medqa-extended-001' });
    expect(patient.avatar).toBe('Nicole');
    expect(patient.instructions).not.toContain('seeing double');
    const recall = patient.tools.find((tool) => tool.name === 'recall') as unknown as FunctionTool;
    const question = 'What brings you in today?';
    engine.studentSaid('imported', question);
    const envelope = JSON.parse(
      (await recall.invoke(undefined as never, JSON.stringify({ question }))) as string,
    );
    expect(envelope.you_can_say.join(' ')).toMatch(/double/);
    expect(JSON.stringify(envelope)).not.toContain('Myasthenia');
    const infant = engine.start('infant', { caseId: 'agentclinic-medqa-extended-008' });
    expect(infant.instructions).toContain('the mother of Iris Lane');
  });

  it('reveals identical facts whichever personality plays the case', async () => {
    const { engine } = await startPatient();
    const said = async (personalityId: 'neutral' | 'anxious' | 'chatty') => {
      const patient = engine.start(personalityId, { personalityId });
      const recall = patient.tools.find((tool) => tool.name === 'recall') as unknown as FunctionTool;
      const answers = [];
      for (const question of ['What brings you in today?', 'Do you smoke?', 'How much do you smoke?']) {
        engine.studentSaid(personalityId, question);
        answers.push(JSON.parse((await recall.invoke(undefined as never, JSON.stringify({ question }))) as string).you_can_say);
      }
      return { answers, instructions: patient.instructions };
    };
    const [neutral, anxious, chatty] = [await said('neutral'), await said('anxious'), await said('chatty')];
    expect(anxious.answers).toEqual(neutral.answers);
    expect(chatty.answers).toEqual(neutral.answers);
    expect(anxious.instructions).not.toEqual(neutral.instructions);
  });

  it('plays a teacher-made personality with its own behaviour and trust, and the same facts', async () => {
    const { engine, personalities } = await startPatient();
    const frank = personalities.create({
      label: 'Frank',
      traits: { anxiety: 0, talkativeness: 0, openness: 1, trustAtStart: 0, healthLiteracy: 1, humour: 3 },
      speakingStyle: 'gruff',
    });
    const patient = engine.start('custom', { personalityId: frank.id });
    expect(patient.personalityId).toBe(frank.id);
    expect(patient.instructions).toContain('dry humour');
    expect(patient.instructions).toContain('gruff and clipped');
    expect(patient.instructions).not.toContain('Frank,');

    const recall = patient.tools.find((tool) => tool.name === 'recall') as unknown as FunctionTool;
    engine.studentSaid('custom', 'Do you smoke?');
    expect(JSON.parse((await recall.invoke(undefined as never, JSON.stringify({ question: 'Do you smoke?' }))) as string).you_can_say).toEqual(['Now and then.']);
    // Trust 0 is below the smoking fact's threshold, so the amount stays back.
    engine.studentSaid('custom', 'How much do you smoke?');
    const guarded = JSON.parse((await recall.invoke(undefined as never, JSON.stringify({ question: 'How much do you smoke?' }))) as string);
    expect(guarded.holding_back).toEqual(expect.any(String));
  });

  it('rejects an unknown chosen personality', async () => {
    const { engine } = await startPatient();
    expect(() => engine.start('x', { personalityId: 'custom-missing' })).toThrow('Unknown personality');
  });

  it('rejects an avatar that does not fit the case before anything starts', async () => {
    const { engine } = await startPatient();
    expect(() => engine.start('wrong-avatar', { avatar: 'Jane' })).toThrow('does not fit');
  });

  it('gives the voice model instructions without case facts', async () => {
    const { patient } = await startPatient();
    expect(patient.instructions.toLowerCase()).not.toContain('pack a day');
    expect(patient.avatar).toBe('Harold');
  });

  describe('gate steering (default downplaying patient, trust 2)', () => {
    // Without a router (no gate config in this spec) the student's manner falls back to the rule-based signals,
    // judged asynchronously like the router's; mood changes arrive through the listener.
    const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

    it('holds the smoking amount back after a judgemental remark, and opens up again after empathy', async () => {
      const { engine, ask } = await startPatient();
      const moods: { mood: string; instructions: string }[] = [];
      engine.onMoodChange('session-1', (change) => moods.push(change));
      expect((await ask('Do you smoke?')).you_can_say).toEqual(['Now and then.']);

      engine.studentSaid('session-1', "Seriously? You should know that's bad for you.");
      await settle();
      expect(moods.at(-1)).toMatchObject({ mood: 'irritated', instructions: expect.stringContaining('clipped, short answers') });
      const guarded = await ask('How much do you smoke?');
      expect(guarded).toMatchObject({ you_can_say: ['Now and then.'], holding_back: expect.any(String), delivery: 'clipped, short answers' });

      engine.studentSaid('session-1', "I'm sorry, that came out wrong. I understand it's hard.");
      await settle();
      expect(moods.at(-1)).toMatchObject({ mood: 'relieved' });
      expect((await ask('How much do you smoke?')).you_can_say).toEqual(["Well… about a pack a day, if I'm honest."]);
    });

    it('streams coverage from revealed facts and a cue with the running tally', async () => {
      const { engine, ask } = await startPatient();
      const events: { type: string }[] = [];
      engine.onCallEvent('session-1', (event) => events.push(event));
      await ask('Do you smoke?');
      await ask('How much do you smoke?');
      expect(events.filter((event) => event.type === 'coverage').at(-1)).toMatchObject({ areas: { lifestyle: 'followedUp', family: 'notYet' } });
      engine.studentSaid('session-1', "I'm sorry, that must be hard.");
      await settle();
      expect(events.at(-1)).toMatchObject({ type: 'cue', signals: ['empathy'], quote: "I'm sorry, that must be hard.", tally: { empathy: 1 } });
    });

    it('counts talking over the patient once a real sentence follows, not a cough or "mhm"', async () => {
      const { engine } = await startPatient();
      const events: { type: string; signals?: string[] }[] = [];
      engine.onCallEvent('session-1', (event) => events.push(event));
      engine.studentInterrupted('session-1');
      engine.studentSaid('session-1', 'mhm');
      await settle();
      expect(events.filter((event) => event.type === 'cue')).toEqual([]);
      engine.studentInterrupted('session-1');
      engine.studentSaid('session-1', 'Sorry, when did it start?');
      await settle();
      expect(events.at(-1)).toMatchObject({ type: 'cue', signals: ['interrupted'], tally: { interrupted: 1 } });
    });

    it('reports no mood change for a plain question', async () => {
      const { engine } = await startPatient();
      const moods: unknown[] = [];
      engine.onMoodChange('session-1', (change) => moods.push(change));
      engine.studentSaid('session-1', 'Do you smoke?');
      await settle();
      expect(moods).toEqual([]);
      expect(engine.mood('session-1')).toBe('neutral');
    });
  });
});

