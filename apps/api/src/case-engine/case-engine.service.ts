import { Injectable, Logger, NotFoundException, Optional } from '@nestjs/common';
import type { CasePlan, CaseSheet, CreateCaseRequest, PatientSummary } from '@ninti/shared';
import { caseAvatars } from '../avatars/avatar-profiles.js';
import { CaseEngineRepository } from './case-engine.repository.js';
import { authoredCase } from './authoring/authored-case.js';
import { InterviewPlanner } from './planning/interview-planner.js';

@Injectable()
export class CaseEngineService {
  private readonly logger = new Logger(CaseEngineService.name);
  constructor(
    private readonly cases: CaseEngineRepository,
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
    await this.cases.save(sheet);
    return this.toSummary(sheet);
  }

  async delete(caseId: string): Promise<void> {
    if (!this.cases.known(caseId)) throw new NotFoundException('Case not found.');
    await this.cases.markDeleted(caseId);
  }

  listSummaries(): PatientSummary[] {
    return this.cases.list().map((sheet) => this.toSummary(sheet));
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
    const sheet = this.cases.get(id);
    if (!sheet) throw new NotFoundException('Case not found.');
    return sheet;
  }
}
