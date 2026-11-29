import { Injectable, type OnModuleInit, Optional } from '@nestjs/common';
import { DataSource, type Repository } from 'typeorm';
import type { CaseSheet } from '@ninti/shared';
import { toCurrentShape } from './authoring/case-shape.js';
import { CaseEntity } from './case.entity.js';
import { seedCases } from './seed-cases.js';

/**
 * Cases live in Postgres and are read from memory: the engine looks a case up when a call starts, and a database
 * round trip there would add latency. Every write goes to both, so this holds for one API instance.
 */
@Injectable()
export class CaseEngineRepository implements OnModuleInit {
  private readonly cases = new Map<string, CaseEntity>();
  private readonly table?: Repository<CaseEntity>;

  constructor(@Optional() dataSource?: DataSource) {
    this.table = dataSource?.getRepository(CaseEntity);
  }

  async onModuleInit(): Promise<void> {
    const rows = (await this.table?.find({ order: { createdAt: 'ASC', id: 'ASC' } })) ?? [];
    const missing = seedCases()
      .filter((sheet) => !rows.some((row) => row.id === sheet.id))
      .map((sheet) => this.entity(sheet, 'seed'));
    if (missing.length) await this.table?.insert(missing);
    for (const row of [...rows, ...missing].sort(bySeedThenAge)) this.cases.set(row.id, row);
  }

  list(): CaseSheet[] {
    return [...this.cases.values()].filter((row) => !row.deletedAt).map((row) => toCurrentShape(row.sheet));
  }

  get(id: string): CaseSheet | undefined {
    const row = this.cases.get(id);
    return row && !row.deletedAt ? toCurrentShape(row.sheet) : undefined;
  }

  /** Known, deleted or not: deleting twice is fine. */
  known(id: string): boolean {
    return this.cases.has(id);
  }

  async markDeleted(id: string): Promise<void> {
    const row = this.cases.get(id);
    if (!row) return;
    const deletedAt = new Date();
    await this.table?.update(id, { deletedAt });
    row.deletedAt = deletedAt;
  }

  async save(sheet: CaseSheet): Promise<void> {
    const row = this.entity(sheet, 'created');
    await this.table?.insert(row);
    this.cases.set(row.id, row);
  }

  private entity(sheet: CaseSheet, origin: CaseEntity['origin']): CaseEntity {
    return Object.assign(new CaseEntity(), { id: sheet.id, origin, sheet, createdAt: new Date(), deletedAt: null });
  }
}

function bySeedThenAge(a: CaseEntity, b: CaseEntity): number {
  if (a.origin !== b.origin) return a.origin === 'seed' ? -1 : 1;
  return a.createdAt.getTime() - b.createdAt.getTime() || a.id.localeCompare(b.id);
}
