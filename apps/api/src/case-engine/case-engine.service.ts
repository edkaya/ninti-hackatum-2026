import { readFileSync } from 'node:fs';
import { existsSync } from 'node:fs';
import { Injectable, Logger, NotFoundException, Optional } from '@nestjs/common';
import type { CasePlan, CaseSheet, CreateCaseRequest, PatientSummary } from '@ninti/shared';
import { caseAvatars } from '../avatars/avatar-profiles.js';
import { toCurrentShape } from './authoring/case-shape.js';
import { CaseEngineRepository } from './case-engine.repository.js';
import { authoredCase } from './authoring/authored-case.js';
import { parseMedqaCases } from './import/medqa-parser.js';
import { InterviewPlanner } from './planning/interview-planner.js';

const caseDirectory = new URL('../../../../data/cases/', import.meta.url);
// Interview sheets planned offline (`npm run plan:cases -w @ninti/api`); they replace the source facts when present.
const plannedDirectory = new URL('planned/', caseDirectory);
const medqaFile = new URL('agentclinic-medqa-extended.first-ten.jsonl', caseDirectory);

function plannedOr(sheet: CaseSheet): CaseSheet {
  const file = new URL(`${sheet.id}.json`, plannedDirectory);
  return existsSync(file) ? (JSON.parse(readFileSync(file, 'utf8')) as CaseSheet) : sheet;
}

@Injectable()
export class CaseEngineService {
  private readonly logger = new Logger(CaseEngineService.name);
  private readonly importedCases = new Map(
    parseMedqaCases(readFileSync(medqaFile, 'utf8')).map((sheet) => [sheet.id, plannedOr(sheet)]),
  );

  constructor(
    private readonly createdCases: CaseEngineRepository,
    @Optional() private readonly planner?: InterviewPlanner,
  ) {}

  /**
   * Plans the interview before the case appears (about 40 s), so nobody can interview a half-built case: a live test
   * started on the form's sheet and kept it, revealing a whole section at once. If planning fails, the form's sheet is used.
   */
  async create(input: CreateCaseRequest): Promise<PatientSummary> {
    const authored = authoredCase(input);
    let sheet = authored;
    if (this.planner?.enabled) {
      try {
        sheet = (await this.planner.plan(authored)).sheet;
      } catch (error) {
        this.logger.warn(`Planning ${authored.id} failed; it keeps the authored sheet: ${String(error)}`);
      }
    }
    this.createdCases.save(sheet);
    return this.toSummary(sheet);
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
      .map((sheet) => this.toSummary(sheet));
  }

  plan(caseId: string): CasePlan {
    const sheet = this.getCase(caseId);
    return {
      caseId: sheet.id,
      facts: sheet.facts.map((fact) => ({
        id: fact.id,
        category: fact.category,
        topic: fact.subcategory ?? fact.category,
        stages: fact.lay,
        needsTrust: (fact.minTrust ?? 0) > 0,
        key: fact.checklist.critical,
        normal: fact.normal ?? false,
        present: fact.present,
      })),
    };
  }

  summary(caseId: string): PatientSummary {
    return this.toSummary(this.getCase(caseId));
  }

  private toSummary(caseSheet: CaseSheet): PatientSummary {
    const { name, age, sex, setting, reasonForVisit, vitals } =
      caseSheet.doorNote;
    return {
      caseId: caseSheet.id,
      doorNote: { name, age, sex, setting, reasonForVisit, vitals },
      speaker: caseSheet.patient.speaker,
      defaults: caseSheet.defaults,
      compatibleAvatars: caseAvatars(caseSheet),
    };
  }

  /** Server only: the full case, including facts and diagnosis. */
  getCase(id: string): CaseSheet {
    if (this.createdCases.isDeleted(id))
      throw new NotFoundException('Case not found.');
    const imported = this.importedCases.get(id);
    if (imported) return imported;
    const created = this.createdCases.get(id);
    if (created) return toCurrentShape(created);
    if (!/^[a-z0-9-]+$/.test(id))
      throw new NotFoundException('Case not found.');
    try {
      return plannedOr(toCurrentShape(
        JSON.parse(readFileSync(new URL(`${id}.json`, caseDirectory), 'utf8')) as CaseSheet,
      ));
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
