import { CaseEngineService } from './case-engine.service.js';

describe('CaseEngineService', () => {
  const cases = new CaseEngineService();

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
      const { caseSheet, persona } = cases.getPatient(summary.caseId);
      expect(caseSheet.facts.length).toBeGreaterThan(1);
      expect(summary.avatar).toBe(persona.avatar);
      expect(summary).not.toHaveProperty('facts');
      expect(summary).not.toHaveProperty('meta');
    }
  });

  it('preserves the infant patient and the caregiver role', () => {
    expect(cases.summary('agentclinic-medqa-extended-003')).toMatchObject({
      doorNote: { age: 8 / 12, sex: 'male' },
      avatar: 'Jane',
      speaker: 'mother',
    });
  });

  it('rejects unknown and malformed IDs', () => {
    expect(() => cases.summary('missing')).toThrow('Case not found.');
    expect(() => cases.summary('../missing')).toThrow('Case not found.');
  });
});
