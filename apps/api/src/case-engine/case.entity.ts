import { Column, CreateDateColumn, Entity, PrimaryColumn } from 'typeorm';
import type { CaseSheet } from '@ninti/shared';

/** A whole case sheet as JSONB: the gate and planner work on the full sheet, so splitting it into tables gains nothing. */
@Entity('cases')
export class CaseEntity {
  @PrimaryColumn('text')
  id!: string;

  @Column('text')
  origin!: 'seed' | 'created';

  @Column('jsonb')
  sheet!: CaseSheet;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @Column({ name: 'deleted_at', type: 'timestamptz', nullable: true })
  deletedAt!: Date | null;
}
