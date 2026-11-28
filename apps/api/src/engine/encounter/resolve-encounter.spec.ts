import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { CaseSheet } from '@ninti/shared';
import { builtInPersonality, isBuiltInPersonalityId } from '../personality/personalities.js';
import { EncounterError, resolveEncounter } from './resolve-encounter.js';

const find = (id: string) => (isBuiltInPersonalityId(id) ? builtInPersonality(id) : undefined);

const caseSheet = JSON.parse(
  readFileSync(resolve(import.meta.dirname, '../../../../../data/cases/avelios-fatigue.json'), 'utf8'),
) as CaseSheet;

describe('resolveEncounter', () => {
  it('uses the case defaults when nothing is chosen', () => {
    const { personality, avatar } = resolveEncounter(caseSheet, {}, find);
    expect([personality.id, avatar]).toEqual(['downplaying', 'Harold']);
  });

  it('accepts another personality for the same case', () => {
    expect(resolveEncounter(caseSheet, { personalityId: 'anxious' }, find).personality.id).toBe('anxious');
  });

  it.each([
    [{ personalityId: 'brave' }, 'Unknown personality'],
    [{ avatar: 'Nobody' }, 'Unknown avatar'],
    [{ avatar: 'Jane' }, 'does not fit a 71-year-old male patient'],
  ])('rejects %j', (choice, message) => {
    expect(() => resolveEncounter(caseSheet, choice, find)).toThrow(EncounterError);
    expect(() => resolveEncounter(caseSheet, choice, find)).toThrow(message);
  });

  it('falls back to neutral when the case default no longer exists', () => {
    const orphan = { ...caseSheet, defaults: { ...caseSheet.defaults, personalityId: 'custom-gone' } };
    expect(resolveEncounter(orphan, {}, find).personality.id).toBe('neutral');
  });
});
