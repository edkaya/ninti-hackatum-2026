import type { CaseSheet, Mood, Persona, Personality, SessionState } from '@ninti/shared';

const startingTrust: Record<Personality, number> = {
  distrustful: 1,
  reserved: 2,
  irritable: 2,
  downplaying: 2,
  anxious: 2,
  neutral: 3,
  chatty: 3,
};

const startingMood: Partial<Record<Personality, Mood>> = { anxious: 'anxious', irritable: 'irritated' };

export function createSessionState(sessionId: string, caseSheet: CaseSheet, persona: Persona): SessionState {
  return {
    sessionId,
    caseId: caseSheet.id,
    caseVersion: caseSheet.version,
    personaId: persona.id,
    turn: 0,
    trust: startingTrust[persona.personality],
    mood: startingMood[persona.personality] ?? 'neutral',
    factStages: {},
    revealed: [],
    topicsAsked: [],
  };
}
