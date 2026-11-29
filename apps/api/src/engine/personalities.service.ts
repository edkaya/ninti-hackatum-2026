import { randomUUID } from 'node:crypto';
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import type { CreatePersonalityRequest, PersonalityPreview, PersonalitySummary } from '@ninti/shared';
import { personalityLines } from './persona/persona-compiler.js';
import { compilePersonality } from './personality/compile-personality.js';
import {
  builtInPersonality,
  builtInSummaries,
  isBuiltInPersonalityId,
  type PersonalityProfile,
} from './personality/personalities.js';
import { PersonalityRepository, type StoredPersonality } from './personality.repository.js';

/** Built-in personalities plus the ones teachers create. Only compiled behaviour ever reaches the voice model. */
@Injectable()
export class PersonalitiesService {
  constructor(private readonly custom: PersonalityRepository) {}

  list(): PersonalitySummary[] {
    return [...builtInSummaries(), ...this.custom.list().map(toSummary)];
  }

  profile(id: string): PersonalityProfile | undefined {
    if (isBuiltInPersonalityId(id)) return builtInPersonality(id);
    const stored = this.custom.get(id);
    return stored && compile(stored);
  }

  async create(request: CreatePersonalityRequest): Promise<PersonalitySummary> {
    const stored: StoredPersonality = {
      id: `custom-${randomUUID()}`,
      label: request.label.trim(),
      description: request.description?.trim() ?? '',
      traits: request.traits,
      speakingStyle: request.speakingStyle,
      createdAt: new Date().toISOString(),
    };
    await this.custom.save(stored);
    return toSummary(stored);
  }

  preview(request: Pick<CreatePersonalityRequest, 'traits' | 'speakingStyle'>): PersonalityPreview {
    return { lines: personalityLines(compilePersonality({ id: 'preview', label: '', description: '' }, request.traits, request.speakingStyle)) };
  }

  async delete(id: string): Promise<void> {
    if (isBuiltInPersonalityId(id)) throw new BadRequestException('Built-in personalities cannot be deleted.');
    if (!this.custom.get(id)) throw new NotFoundException('Personality not found.');
    await this.custom.delete(id);
  }
}

function compile(stored: StoredPersonality): PersonalityProfile {
  return compilePersonality(stored, stored.traits, stored.speakingStyle);
}

function toSummary({ id, label, description, traits, speakingStyle }: StoredPersonality): PersonalitySummary {
  return { id, label, description, builtIn: false, traits, speakingStyle };
}
