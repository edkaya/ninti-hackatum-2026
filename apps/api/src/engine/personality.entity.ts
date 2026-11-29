import { Column, Entity, PrimaryColumn } from 'typeorm';
import type { PersonalityTraits, SpeakingStyle } from '@ninti/shared';

@Entity('personalities')
export class PersonalityEntity {
  @PrimaryColumn('text')
  id!: string;

  @Column('text')
  label!: string;

  @Column('text')
  description!: string;

  @Column('jsonb')
  traits!: PersonalityTraits;

  @Column({ name: 'speaking_style', type: 'text' })
  speakingStyle!: SpeakingStyle;

  @Column({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
}
