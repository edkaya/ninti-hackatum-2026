import type { CaseSheet, SessionState } from '@ninti/shared';
import type { Encounter } from '../encounter/resolve-encounter.js';

export function createSessionState(sessionId: string, caseSheet: CaseSheet, { personality, avatar }: Encounter): SessionState {
  return {
    sessionId,
    caseId: caseSheet.id,
    caseVersion: caseSheet.version,
    personalityId: personality.id,
    avatar,
    disclosure: { surfaceFirst: personality.surfaceFirst },
    turn: 0,
    trust: personality.startingTrust,
    mood: personality.startingMood,
    factStages: {},
    revealed: [],
    topicsAsked: [],
  };
}
