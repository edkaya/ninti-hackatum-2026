import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { Injectable } from '@nestjs/common';
import type { PersonalityTraits, SpeakingStyle } from '@ninti/shared';

export interface StoredPersonality {
  id: string;
  label: string;
  description: string;
  traits: PersonalityTraits;
  speakingStyle: SpeakingStyle;
  createdAt: string;
}

// Files until the team picks a database, like created cases (docs/architecture.md, Open decisions).
const directory = new URL('../../../../data/personalities/created/', import.meta.url);
const filename = /^custom-[0-9a-f-]{36}\.json$/;

@Injectable()
export class PersonalityRepository {
  list(): StoredPersonality[] {
    if (!existsSync(directory)) return [];
    return readdirSync(directory)
      .filter((file) => filename.test(file))
      .map((file) => JSON.parse(readFileSync(new URL(file, directory), 'utf8')) as StoredPersonality)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }

  get(id: string): StoredPersonality | undefined {
    const file = `${id}.json`;
    if (!filename.test(file)) return;
    const path = new URL(file, directory);
    return existsSync(path) ? (JSON.parse(readFileSync(path, 'utf8')) as StoredPersonality) : undefined;
  }

  save(personality: StoredPersonality): void {
    mkdirSync(directory, { recursive: true });
    const temporary = new URL(`${personality.id}.tmp`, directory);
    writeFileSync(temporary, `${JSON.stringify(personality, null, 2)}\n`);
    renameSync(temporary, new URL(`${personality.id}.json`, directory));
  }

  delete(id: string): void {
    const file = `${id}.json`;
    if (filename.test(file)) rmSync(new URL(file, directory), { force: true });
  }
}
