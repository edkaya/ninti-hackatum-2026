import { Injectable, NotFoundException } from '@nestjs/common';
import type { CaseDoorNote, CaseSummary } from '@ninti/shared';
import { draftConsultation, type Consultation } from './import/draft-consultation.js';
import type { Case } from './entities/case.js';
import { loadMedqaCases } from './import/load-medqa-cases.js';

@Injectable()
export class CaseEngineService {
  private readonly cases = new Map(
    loadMedqaCases().map((entry) => [entry.id, entry]),
  );

  getCase(id: string): Case {
    const entry = this.cases.get(id);
    if (!entry) throw new NotFoundException(`Unknown case: ${id}`);
    return structuredClone(entry);
  }

  getConsultation(id: string): Consultation {
    const entry = this.getCase(id);
    const { avatar, speaker } = entry.persona;
    const consultation =
      avatar && speaker !== 'review' && draftConsultation(id, avatar, speaker);
    if (!consultation)
      throw new NotFoundException('This case has no consultation preview.');
    return consultation;
  }

  listSummaries(): CaseSummary[] {
    return [...this.cases.values()].map(
      ({ id, version, status, meta, persona }) => ({
        id,
        version,
        status,
        title: meta.title,
        avatar: persona.avatar,
      }),
    );
  }

  getDoorNote(id: string): CaseDoorNote {
    const entry = this.getCase(id);
    const { age, sex, reasonForVisit } = entry.doorNote;
    return {
      id: entry.id,
      version: entry.version,
      status: entry.status,
      age,
      sex,
      reasonForVisit,
      speaker: entry.persona.speaker,
      avatar: entry.persona.avatar,
    };
  }
}
