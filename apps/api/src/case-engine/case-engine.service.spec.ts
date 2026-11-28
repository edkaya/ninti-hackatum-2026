import { CaseEngineRepository } from './case-engine.repository.js';
import { CaseEngineService } from './case-engine.service.js';

describe('CaseEngineService', () => {
  const repository = new CaseEngineRepository();
  const cases = new CaseEngineService(repository);
  beforeEach(() => {
    vi.spyOn(repository, 'list').mockReturnValue([]);
    vi.spyOn(repository, 'isDeleted').mockReturnValue(false);
  });
  afterEach(() => vi.restoreAllMocks());

  it('lists ten draft patients in source order with no clinical facts or diagnoses', () => {
    const summaries = cases.listSummaries();
    expect(summaries.map((entry) => entry.caseId)).toEqual(
      Array.from(
        { length: 10 },
        (_, index) =>
          `agentclinic-medqa-extended-${String(index + 1).padStart(3, '0')}`,
      ),
    );
    for (const summary of summaries) {
      const caseSheet = cases.getCase(summary.caseId);
      expect(caseSheet.facts.length).toBeGreaterThan(1);
      expect(summary.defaults).toEqual(caseSheet.defaults);
      expect(summary.compatibleAvatars).toContain(caseSheet.defaults.avatar);
      expect(summary).not.toHaveProperty('facts');
      expect(summary).not.toHaveProperty('meta');
    }
  });

  it('preserves the infant patient and the caregiver role', () => {
    expect(cases.summary('agentclinic-medqa-extended-003')).toMatchObject({
      doorNote: { age: 8 / 12, sex: 'male' },
      defaults: { avatar: 'Jane' },
      speaker: 'mother',
    });
  });

  it('creates a case with private diagnosis and gate facts', async () => {
    const save = vi.spyOn(repository, 'save').mockImplementation(() => {});
    const summary = await cases.create({
      name: 'Example Patient',
      age: 59,
      sex: 'female',
      reasonForVisit: 'Cough',
      diagnosis: 'Private diagnosis',
      avatar: 'Angela',
      history: { presentingComplaint: 'It’s worse at night.', socialHistory: 'Never smoked.' },
    });
    const sheet = save.mock.calls[0][0];
    expect(sheet.meta.diagnosis).toBe('Private diagnosis');
    expect(sheet.facts.map((fact) => fact.id)).toEqual(['opening.complaint', 'hpi.presenting-complaint', 'social.history']);
    expect(sheet.facts[1]).toMatchObject({ lay: ['It’s worse at night.'] });
    expect(JSON.stringify(summary)).not.toContain('Private diagnosis');
    expect(summary).toMatchObject({
      defaults: { personalityId: 'neutral', avatar: 'Angela' },
      doorNote: { name: 'Example Patient', age: 59 },
    });
  });

  it('gives every case at least one fitting avatar', () => {
    for (const summary of cases.listSummaries()) expect(summary.compatibleAvatars.length).toBeGreaterThan(0);
  });

  it('rejects unknown and malformed IDs', () => {
    expect(() => cases.summary('missing')).toThrow('Case not found.');
    expect(() => cases.summary('../missing')).toThrow('Case not found.');
  });
});
