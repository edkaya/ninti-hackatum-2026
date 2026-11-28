import { parseMedqaJsonl } from './medqa-parser.js';

function record(patient: Record<string, unknown>): string {
  return JSON.stringify({
    OSCE_Examination: {
      Objective_for_Doctor: 'Example objective',
      Correct_Diagnosis: 'Example diagnosis',
      Patient_Actor: {
        Demographics: 'Age not given',
        Symptoms: {},
        ...patient,
      },
    },
  });
}

describe('parseMedqaJsonl', () => {
  it('preserves source rows, optional history shapes and unknown demographics', () => {
    const input = record({
      Symptoms: {
        Primary_Symptom: 'Example',
        Secondary_Symptoms: ['example', 'Another symptom'],
      },
      Review_of_Systems: { example: 'Information not provided.' },
      Past_Medical_History: ['History item'],
    });
    const cases = parseMedqaJsonl(
      `${input}\r\n\r\n${record({})}\r\n`,
      'revision',
    );
    expect(cases.map((entry) => entry.source.row)).toEqual([1, 3]);
    expect(cases[0].facts.map((fact) => fact.clinical)).toEqual([
      'Example',
      'Another symptom',
    ]);
    expect(cases[0].sourceEvidence.pastMedicalHistory).toEqual([
      'History item',
    ]);
    expect(cases[0].sourceEvidence.reviewOfSystems).toEqual({
      example: 'Information not provided.',
    });
    expect(cases[1].doorNote).toEqual({
      age: null,
      sex: null,
      reasonForVisit: null,
    });
    expect(cases[1].persona.speaker).toBe('review');
  });

  it('identifies the physical row when source validation fails', () => {
    expect(() => parseMedqaJsonl(`${record({})}\n{}\n`, 'revision')).toThrow(
      'Invalid AgentClinic record on line 2',
    );
  });
});
