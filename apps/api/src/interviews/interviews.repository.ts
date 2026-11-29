import { Injectable, Optional } from '@nestjs/common';
import { DataSource, type Repository } from 'typeorm';
import type { InterviewRecord } from '@ninti/shared';
import { InterviewEntity } from './interview.entity.js';

/** Finished interviews. Written once after the call, read only by the history views, so no memory cache. */
@Injectable()
export class InterviewsRepository {
  private readonly memory = new Map<string, InterviewRecord>();
  private readonly table?: Repository<InterviewEntity>;

  constructor(@Optional() dataSource?: DataSource) {
    this.table = dataSource?.getRepository(InterviewEntity);
  }

  async save(record: InterviewRecord): Promise<void> {
    if (!this.table) {
      this.memory.set(record.id, record);
      return;
    }
    await this.table.insert({
      id: record.id,
      caseId: record.caseId,
      startedAt: new Date(record.startedAt),
      finishedAt: new Date(record.finishedAt),
      record,
    });
  }

  /** Newest first; every case unless one is named. */
  async list(caseId?: string): Promise<InterviewRecord[]> {
    if (!this.table) {
      return [...this.memory.values()]
        .filter((record) => caseId === undefined || record.caseId === caseId)
        .sort((a, b) => b.finishedAt.localeCompare(a.finishedAt));
    }
    const rows = await this.table.find({ where: caseId === undefined ? {} : { caseId }, order: { finishedAt: 'DESC' } });
    return rows.map((row) => row.record);
  }

  async get(id: string): Promise<InterviewRecord | undefined> {
    if (!this.table) return this.memory.get(id);
    return (await this.table.findOneBy({ id }))?.record;
  }
}
