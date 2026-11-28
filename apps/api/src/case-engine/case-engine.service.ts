import { readFileSync } from 'node:fs';
import { Injectable, NotFoundException } from '@nestjs/common';
import type {
  CaseSheet,
  CreateCaseRequest,
  PatientSummary,
  Persona,
} from '@ninti/shared';
import { CaseEngineRepository } from './case-engine.repository.js';
import { authoredCase } from './authoring/authored-case.js';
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

  constructor(private readonly createdCases: CaseEngineRepository) {}

  create(input: CreateCaseRequest): PatientSummary {
    const sheet = authoredCase(input);
    this.createdCases.save(sheet);
    return this.toSummary(sheet, sheet.personas[0]);
  }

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

  delete(caseId: string): void {
    if (this.createdCases.isDeleted(caseId)) return;
    if (!this.importedCases.has(caseId) && !this.createdCases.get(caseId)) {
      throw new NotFoundException('Case not found.');
    }
    this.createdCases.markDeleted(caseId);
  }

  listSummaries(): PatientSummary[] {
    return [...this.importedCases.values(), ...this.createdCases.list()]
      .filter((sheet) => !this.createdCases.isDeleted(sheet.id))
      .map((sheet) => this.toSummary(sheet, sheet.personas[0]));
  }

  summary(caseId: string, personaId?: string): PatientSummary {
    const { caseSheet, persona } = this.getPatient(caseId, personaId);
    return this.toSummary(caseSheet, persona);
  }

  private toSummary(caseSheet: CaseSheet, persona: Persona): PatientSummary {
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
    if (this.createdCases.isDeleted(id))
      throw new NotFoundException('Case not found.');
    const imported = this.importedCases.get(id);
    if (imported) return imported;
    const created = this.createdCases.get(id);
    if (created) return created;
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
