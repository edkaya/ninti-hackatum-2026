import { CaseEngineRepository } from './case-engine.repository.js';
import { CaseEngineService } from './case-engine.service.js';

describe('CaseEngineService', () => {
  // No DataSource: the repository keeps the seeded library in memory.
  let repository: CaseEngineRepository;
  let cases: CaseEngineService;
  beforeEach(async () => {
    repository = new CaseEngineRepository();
    await repository.onModuleInit();
    cases = new CaseEngineService(repository);
  });
  afterEach(() => vi.restoreAllMocks());

  it('seeds seven planned patients, each with its own avatar and no clinical facts in the summary', () => {
    const summaries = cases.listSummaries();
    expect(summaries).toHaveLength(7);
    expect(new Set(summaries.map((entry) => entry.defaults.avatar)).size).toBe(7);
    for (const summary of summaries) {
      const caseSheet = cases.getCase(summary.caseId);
      expect(caseSheet.facts.length).toBeGreaterThan(1);
      expect(summary.defaults).toEqual(caseSheet.defaults);
      expect(summary.compatibleAvatars).toContain(caseSheet.defaults.avatar);
      expect(summary).not.toHaveProperty('facts');
      expect(summary).not.toHaveProperty('meta');
    }
  });

  it('hides a deleted case and lists created cases after the seeds', async () => {
    await cases.delete('agentclinic-medqa-extended-001');
    expect(() => cases.getCase('agentclinic-medqa-extended-001')).toThrow('Case not found.');
    const created = await cases.create({ name: 'Example Patient', age: 59, sex: 'female', reasonForVisit: 'Cough', diagnosis: 'Private diagnosis', avatar: 'Angela', history: { presentingComplaint: 'It’s worse at night.' } });
    expect(cases.listSummaries().map((entry) => entry.caseId).at(-1)).toBe(created.caseId);
    expect(cases.listSummaries()).toHaveLength(7);
  });

  it('creates a case with private diagnosis and gate facts', async () => {
    const save = vi.spyOn(repository, 'save').mockResolvedValue();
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
