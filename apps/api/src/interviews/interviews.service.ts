import { Injectable, NotFoundException } from '@nestjs/common';
import type { InterviewRecord, InterviewRecordSummary } from '@ninti/shared';
import { InterviewsRepository } from './interviews.repository.js';
import { transcriptWorkbook } from './transcript-workbook.js';

@Injectable()
export class InterviewsService {
  constructor(private readonly interviews: InterviewsRepository) {}

  async save(record: InterviewRecord): Promise<void> {
    await this.interviews.save(record);
  }

  async history(caseId?: string): Promise<InterviewRecordSummary[]> {
    return (await this.interviews.list(caseId)).map(toSummary);
  }

  /** Every transcript (or one interview's) as an Excel workbook. */
  async transcripts(id?: string): Promise<Buffer> {
    return transcriptWorkbook(id === undefined ? await this.interviews.list() : [await this.get(id)]);
  }

  async get(id: string): Promise<InterviewRecord> {
    const record = await this.interviews.get(id);
    if (!record) throw new NotFoundException('Interview not found.');
    return record;
  }
}

function toSummary(record: InterviewRecord): InterviewRecordSummary {
  const { coverage, diagnosis } = record.feedback;
  return {
    id: record.id,
    caseId: record.caseId,
    patientName: record.patient.doorNote.name,
    reasonForVisit: record.patient.doorNote.reasonForVisit,
    avatar: record.avatar,
    personalityLabel: record.personality.label,
    startedAt: record.startedAt,
    finishedAt: record.finishedAt,
    factsRevealed: coverage.revealed,
    factsTotal: coverage.total,
    weightedPercent: coverage.weightedPercent,
    diagnosis: diagnosis.outcome,
    coverage: record.coverage,
  };
}
