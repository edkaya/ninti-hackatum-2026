import { readFileSync } from 'node:fs';
import { Injectable, NotFoundException } from '@nestjs/common';
import type { CaseSheet, PatientSummary, Persona } from '@ninti/shared';
import { parseMedqaCases } from './import/medqa-parser.js';

const caseDirectory = new URL('../../../../data/cases/', import.meta.url);

@Injectable()
export class CaseEngineService {
  private readonly importedCases = new Map(
    parseMedqaCases(
      readFileSync(
        new URL('agentclinic-medqa-extended.first-ten.jsonl', caseDirectory),
        'utf8',
      ),
    ).map((sheet) => [sheet.id, sheet]),
  );

  getPatient(
    caseId: string,
    personaId?: string,
  ): { caseSheet: CaseSheet; persona: Persona } {
    const caseSheet = this.getCase(caseId);
    const persona =
      personaId === undefined
        ? caseSheet.personas[0]
        : caseSheet.personas.find((candidate) => candidate.id === personaId);
    if (!persona)
      throw new NotFoundException(`Case ${caseId} has no matching persona.`);
    return { caseSheet, persona };
  }

  listSummaries(): PatientSummary[] {
    return [...this.importedCases.keys()].map((id) => this.summary(id));
  }

  summary(caseId: string, personaId?: string): PatientSummary {
    const { caseSheet, persona } = this.getPatient(caseId, personaId);
    const { name, age, sex, setting, reasonForVisit, vitals } =
      caseSheet.doorNote;
    return {
      caseId: caseSheet.id,
      personaId: persona.id,
      doorNote: { name, age, sex, setting, reasonForVisit, vitals },
      avatar: persona.avatar,
      speaker: persona.speaker,
    };
  }

  private getCase(id: string): CaseSheet {
    const imported = this.importedCases.get(id);
    if (imported) return imported;
    if (!/^[a-z0-9-]+$/.test(id))
      throw new NotFoundException('Case not found.');
    try {
      return JSON.parse(
        readFileSync(new URL(`${id}.json`, caseDirectory), 'utf8'),
      ) as CaseSheet;
    } catch (error) {
      if (
        error instanceof Error &&
        'code' in error &&
        error.code === 'ENOENT'
      ) {
        throw new NotFoundException('Case not found.');
      }
      throw error;
    }
  }
}
