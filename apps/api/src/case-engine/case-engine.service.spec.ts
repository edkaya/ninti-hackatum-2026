import { CaseEngineService } from './case-engine.service.js';

describe('CaseEngineService', () => {
  const cases = new CaseEngineService();

  it('exposes ten draft previews without clinical evidence', () => {
    const summaries = cases.listSummaries();
    expect(summaries).toHaveLength(10);
    expect(summaries.slice(0, 3)).toEqual([
      {
        id: 'agentclinic-medqa-extended-001',
        version: 1,
        status: 'draft',
        title: 'Double vision',
        avatar: 'Nicole',
      },
      {
        id: 'agentclinic-medqa-extended-002',
        version: 1,
        status: 'draft',
        title: 'Difficulty walking',
        avatar: 'Nicole',
      },
      {
        id: 'agentclinic-medqa-extended-003',
        version: 1,
        status: 'draft',
        title: 'Feeding difficulties',
        avatar: 'Jane',
      },
    ]);
  });

  it('keeps the infant patient distinct from the caregiver speaker', () => {
    expect(cases.getDoorNote('agentclinic-medqa-extended-003')).toEqual({
      id: 'agentclinic-medqa-extended-003',
      version: 1,
      status: 'draft',
      age: { value: 8, unit: 'months' },
      sex: 'male',
      reasonForVisit: 'Feeding difficulties',
      speaker: 'caregiver',
      avatar: 'Jane',
    });
  });

  it('keeps the diagnosis and evidence available to server consumers', () => {
    const entry = cases.getCase('agentclinic-medqa-extended-002');
    expect(entry.meta.diagnosis).toContain('multifocal');
    expect(entry.sourceEvidence.testResults).toBeDefined();
    expect(entry.fallbacks.medicalNotInCase).toBe('unsure');
    expect(
      entry.facts.every(
        (fact) => fact.lay.length === 0 && fact.triggers.length === 0,
      ),
    ).toBe(true);
    expect(cases.getDoorNote(entry.id)).not.toHaveProperty('meta');
  });

  it('supplies only matched lay answers to the draft consultation', () => {
    const session = cases.getConsultation('agentclinic-medqa-extended-001');
    expect(session.avatar).toBe('Nicole');
    expect(session.instructions).not.toContain('double');
    expect(session.replyFor('Do you see double?')).toContain(
      'I see two of things.',
    );
    expect(session.replyFor('What is the diagnosis?')).not.toContain(
      'Myasthenia',
    );
    expect(session.replyFor('What is the diagnosis?')).not.toContain('stairs');
  });

  it('starts a draft consultation for all ten records in source order', () => {
    for (const [index, summary] of cases.listSummaries().entries()) {
      const id = `agentclinic-medqa-extended-${String(index + 1).padStart(3, '0')}`;
      expect(summary.id).toBe(id);
      const consultation = cases.getConsultation(id);
      expect(consultation.avatar).toBe(summary.avatar);
      expect(consultation.replyFor('What brings you here today?')).toContain(
        'details for this reply: [',
      );
    }
    const newborn = cases.getDoorNote('agentclinic-medqa-extended-008');
    expect(newborn.speaker).toBe('caregiver');
    expect(newborn.avatar).toBe('Jane');
  });

  it('rejects unknown IDs', () => {
    expect(() => cases.getDoorNote('unknown')).toThrow('Unknown case: unknown');
  });
});
