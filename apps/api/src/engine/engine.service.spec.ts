import type { FunctionTool } from '@openai/agents-realtime';
import { Test } from '@nestjs/testing';
import { CaseEngineRepository } from '../case-engine/case-engine.repository.js';
import { CaseEngineService } from '../case-engine/case-engine.service.js';
import { AppConfig } from '../config/app-config.js';
import { GateService } from '../gate/gate.service.js';
import { EngineService } from './engine.service.js';

async function startPatient() {
  const moduleRef = await Test.createTestingModule({
    providers: [
      EngineService,
      GateService,
      CaseEngineService,
      { provide: CaseEngineRepository, useValue: { get: () => undefined, isDeleted: () => false } },
      { provide: AppConfig, useValue: { patient: { caseId: 'avelios-fatigue', personaId: 'downplaying' } } },
    ],
  }).compile();
  const engine = moduleRef.get(EngineService);
  const patient = engine.start('session-1');
  const recall = patient.tools.find((tool) => tool.name === 'recall') as FunctionTool;
  const ask = async (question: string) => {
    engine.studentSaid('session-1', question);
    return JSON.parse((await recall.invoke(undefined as never, JSON.stringify({ question }))) as string);
  };
  return { engine, patient, ask };
}

describe('EngineService (engine + gate, fixture case)', () => {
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
    const { engine, patient } = await startPatient();
    const recall = patient.tools.find((tool) => tool.name === 'recall') as FunctionTool;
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
      if_nothing_fits: "You are not sure and haven't noticed anything like that.",
    });
  });

  it('tells the browser who it meets, without case facts', async () => {
    const { engine } = await startPatient();
    const summary = engine.currentPatient();
    expect(summary).toMatchObject({ caseId: 'avelios-fatigue', avatar: 'Harold', doorNote: { name: 'Alex Weber', age: 71 } });
    expect(JSON.stringify(summary)).not.toContain('pack a day');
  });

  it('recalls only the selected imported case’s facts', async () => {
    const { engine } = await startPatient();
    const patient = engine.start('imported', 'agentclinic-medqa-extended-001');
    expect(patient.avatar).toBe('Nicole');
    expect(patient.instructions).not.toContain('seeing double');
    const recall = patient.tools.find((tool) => tool.name === 'recall') as FunctionTool;
    const question = 'What brings you in today?';
    engine.studentSaid('imported', question);
    const envelope = JSON.parse(
      (await recall.invoke(undefined as never, JSON.stringify({ question }))) as string,
    );
    expect(envelope.you_can_say).toContain('I’ve been seeing double.');
    expect(JSON.stringify(envelope)).not.toContain('Myasthenia');
    const infant = engine.start('infant', 'agentclinic-medqa-extended-008');
    expect(infant.instructions).toContain('the mother of Iris Lane');
  });

  it('gives the voice model instructions without case facts', async () => {
    const { patient } = await startPatient();
    expect(patient.instructions.toLowerCase()).not.toContain('pack a day');
    expect(patient.avatar).toBe('Harold');
  });
});
