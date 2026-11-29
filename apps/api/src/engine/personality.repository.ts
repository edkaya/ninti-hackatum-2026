import { Injectable, type OnModuleInit, Optional } from '@nestjs/common';
import { DataSource, type Repository } from 'typeorm';
import type { PersonalityTraits, SpeakingStyle } from '@ninti/shared';
import { PersonalityEntity } from './personality.entity.js';

export interface StoredPersonality {
  id: string;
  label: string;
  description: string;
  traits: PersonalityTraits;
  speakingStyle: SpeakingStyle;
  createdAt: string;
}

/** Custom personalities in Postgres, read from memory: a call start looks one up (see CaseEngineRepository). */
@Injectable()
export class PersonalityRepository implements OnModuleInit {
  private readonly personalities = new Map<string, StoredPersonality>();
  private readonly table?: Repository<PersonalityEntity>;

  constructor(@Optional() dataSource?: DataSource) {
    this.table = dataSource?.getRepository(PersonalityEntity);
  }

  async onModuleInit(): Promise<void> {
    for (const { id, label, description, traits, speakingStyle, createdAt } of (await this.table?.find({ order: { createdAt: 'ASC' } })) ?? []) {
      this.personalities.set(id, { id, label, description, traits, speakingStyle, createdAt: createdAt.toISOString() });
    }
  }

  list(): StoredPersonality[] {
    return [...this.personalities.values()];
  }

  get(id: string): StoredPersonality | undefined {
    return this.personalities.get(id);
  }

  async save(personality: StoredPersonality): Promise<void> {
    await this.table?.insert({ ...personality, createdAt: new Date(personality.createdAt) });
    this.personalities.set(personality.id, personality);
  }

  async delete(id: string): Promise<void> {
    await this.table?.delete(id);
    this.personalities.delete(id);
  }
}
