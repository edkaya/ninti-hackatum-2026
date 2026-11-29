import { Column, Entity, Index, PrimaryColumn } from 'typeorm';
import type { InterviewRecord } from '@ninti/shared';

@Entity('interviews')
export class InterviewEntity {
  @PrimaryColumn('uuid')
  id!: string;

  @Index()
  @Column({ name: 'case_id', type: 'text' })
  caseId!: string;

  @Column({ name: 'started_at', type: 'timestamptz' })
  startedAt!: Date;

  @Column({ name: 'finished_at', type: 'timestamptz' })
  finishedAt!: Date;

  @Column('jsonb')
  record!: InterviewRecord;
}
