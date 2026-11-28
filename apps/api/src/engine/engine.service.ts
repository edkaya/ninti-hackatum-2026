import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import type { AvatarName, CaseSheet, Mood, PatientSummary, PersonalityId, SessionState } from '@ninti/shared';
import { avatarVoice } from '../avatars/avatar-profiles.js';
import { AppConfig } from '../config/app-config.js';
import { GateService } from '../gate/gate.service.js';
import { CaseEngineService } from '../case-engine/case-engine.service.js';
import { EncounterError, resolveEncounter, type EncounterChoice } from './encounter/resolve-encounter.js';
import { compileGreeting, compileInstructions } from './persona/persona-compiler.js';
import type { PersonalityProfile } from './personality/personalities.js';
import { createPatientTools } from './recall/patient-tools.js';
import { pickUtterance, type StudentTranscript } from './recall/pick-utterance.js';
import { recallEnvelope } from './recall/recall-envelope.js';
import { applyAssessment } from './state/apply-assessment.js';
import { applyDecision } from './state/apply-decision.js';
import { createSessionState } from './state/session-state.js';
import { PersonalitiesService } from './personalities.service.js';

export interface PatientAgentConfig {
  instructions: string;
  greetingInstructions: string;
  personalityId: PersonalityId;
  avatar: AvatarName;
  voice: string;
  tools: ReturnType<typeof createPatientTools>;
}

/** The patient's mood changed: the voice gets new instructions, the avatar a new face. */
export interface MoodChange {
  mood: Mood;
  instructions: string;
}

interface PatientSession {
  caseSheet: CaseSheet;
  personality: PersonalityProfile;
  state: SessionState;
  latestTranscript: StudentTranscript | null;
  previousRecallAt: number;
  transcriptWaiters: (() => void)[];
}

const transcriptWaitMs = 300;

@Injectable()
export class EngineService {
  private readonly logger = new Logger(EngineService.name);
  private readonly sessions = new Map<string, PatientSession>();

  constructor(
    private readonly config: AppConfig,
    private readonly gate: GateService,
    private readonly cases: CaseEngineService,
    private readonly personalities: PersonalitiesService,
  ) {}

  /** Browser-safe: who the student is about to meet on the default consultation route. */
  currentPatient(): PatientSummary {
    return this.cases.summary(this.config.patient.caseId);
  }

  /** One interview: the case, played with the chosen (or default) personality and a fitting avatar. */
  start(sessionId: string, choice: EncounterChoice & { caseId?: string } = {}): PatientAgentConfig {
    const caseSheet = this.cases.getCase(choice.caseId ?? this.config.patient.caseId);
    let encounter;
    try {
      encounter = resolveEncounter(caseSheet, {
        personalityId: choice.personalityId ?? (choice.caseId === undefined ? this.config.patient.personalityId : undefined),
        avatar: choice.avatar,
      }, (id) => this.personalities.profile(id));
    } catch (error) {
      if (error instanceof EncounterError) throw new BadRequestException(error.message);
      throw error;
    }

    const state = createSessionState(sessionId, caseSheet, encounter);
    this.sessions.set(sessionId, {
      caseSheet,
      personality: encounter.personality,
      state,
      latestTranscript: null,
      previousRecallAt: 0,
      transcriptWaiters: [],
    });
    const instructions = compileInstructions(caseSheet, encounter.personality, state.mood);
    return {
      instructions,
      greetingInstructions: compileGreeting(instructions),
      personalityId: encounter.personality.id,
      avatar: encounter.avatar,
      voice: avatarVoice(encounter.avatar),
      tools: createPatientTools((question) => this.recall(sessionId, question)),
    };
  }

  /** Every student transcript: the gate assesses it before any `recall` waiting on it reads the state. */
  studentSaid(sessionId: string, text: string): MoodChange | null {
    const session = this.sessions.get(sessionId);
    if (!session || !text.trim()) return null;
    const before = session.state;
    const assessment = this.gate.assess(before, { text });
    session.state = applyAssessment(before, assessment);
    session.latestTranscript = { text, at: performance.now() };
    session.transcriptWaiters.splice(0).forEach((resolve) => resolve());

    if (assessment.signals.length > 0) {
      this.logger.log(
        `Assess (session ${sessionId}) [${assessment.signals.join(', ')}] trust ${before.trust}→${session.state.trust} mood ${before.mood}→${session.state.mood}`,
      );
    }
    if (session.state.mood === before.mood) return null;
    return {
      mood: session.state.mood,
      instructions: compileInstructions(session.caseSheet, session.personality, session.state.mood),
    };
  }

  mood(sessionId: string): Mood | null {
    return this.sessions.get(sessionId)?.state.mood ?? null;
  }

  end(sessionId: string): void {
    this.sessions.delete(sessionId);
  }

  private async recall(sessionId: string, toolQuestion: string): Promise<string> {
    const session = this.sessions.get(sessionId);
    if (!session) return JSON.stringify({ you_can_say: [], if_nothing_fits: null });
    const startedAt = performance.now();

    if (!session.latestTranscript || session.latestTranscript.at <= session.previousRecallAt) {
      await new Promise<void>((resolve) => {
        session.transcriptWaiters.push(resolve);
        setTimeout(resolve, transcriptWaitMs);
      });
    }
    const utterance = pickUtterance(session.latestTranscript, session.previousRecallAt, toolQuestion);
    session.previousRecallAt = performance.now();

    const decision = this.gate.decide(session.caseSheet, session.state, utterance);
    session.state = applyDecision(session.state, session.caseSheet, decision);
    const envelope = recallEnvelope(session.caseSheet, session.state, decision);

    this.logger.log(
      `Recall (session ${sessionId}) "${utterance.text}" [${utterance.source}] → ` +
        `${decision.facts.map((fact) => `${fact.factId}#${fact.stage}`).join(', ') || 'fallback'} ` +
        `${decision.withheld.length > 0 ? `(held back ${decision.withheld.join(', ')} at trust ${session.state.trust}) ` : ''}` +
        `in ${Math.round(performance.now() - startedAt)}ms`,
    );
    return JSON.stringify(envelope);
  }
}
