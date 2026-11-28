import { Injectable, Logger } from '@nestjs/common';
import type { AvatarName, CaseSheet, PatientSummary, Persona, SessionState } from '@ninti/shared';
import { AppConfig } from '../config/app-config.js';
import { GateService } from '../gate/gate.service.js';
import { loadCaseFixture } from './fixtures/case-fixture-loader.js';
import { compileGreeting, compileInstructions } from './persona/persona-compiler.js';
import { createPatientTools } from './recall/patient-tools.js';
import { pickUtterance, type StudentTranscript } from './recall/pick-utterance.js';
import { recallEnvelope } from './recall/recall-envelope.js';
import { applyDecision } from './state/apply-decision.js';
import { createSessionState } from './state/session-state.js';

export interface PatientAgentConfig {
  instructions: string;
  greetingInstructions: string;
  avatar?: AvatarName;
  voice?: string;
  tools: ReturnType<typeof createPatientTools>;
}

interface PatientSession {
  caseSheet: CaseSheet;
  persona: Persona;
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
  ) {}

  /** Browser-safe: who the student is about to meet. */
  currentPatient(): PatientSummary {
    const { caseSheet, persona } = this.configuredPatient();
    return { caseId: caseSheet.id, personaId: persona.id, doorNote: caseSheet.doorNote, avatar: persona.avatar };
  }

  start(sessionId: string): PatientAgentConfig {
    const { caseSheet, persona } = this.configuredPatient();

    const state = createSessionState(sessionId, caseSheet, persona);
    this.sessions.set(sessionId, {
      caseSheet,
      persona,
      state,
      latestTranscript: null,
      previousRecallAt: 0,
      transcriptWaiters: [],
    });
    const instructions = compileInstructions(caseSheet, persona, state.mood);
    return {
      instructions,
      greetingInstructions: compileGreeting(instructions),
      avatar: persona.avatar,
      voice: persona.voice,
      tools: createPatientTools((question) => this.recall(sessionId, question)),
    };
  }

  private configuredPatient(): { caseSheet: CaseSheet; persona: Persona } {
    const { caseId, personaId } = this.config.patient;
    const caseSheet = loadCaseFixture(caseId);
    const persona = caseSheet.personas.find((candidate) => candidate.id === personaId);
    if (!persona) throw new Error(`Case ${caseId} has no persona ${personaId}.`);
    return { caseSheet, persona };
  }

  studentSaid(sessionId: string, text: string): void {
    const session = this.sessions.get(sessionId);
    if (!session || !text.trim()) return;
    session.latestTranscript = { text, at: performance.now() };
    session.transcriptWaiters.splice(0).forEach((resolve) => resolve());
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
        `in ${Math.round(performance.now() - startedAt)}ms`,
    );
    return JSON.stringify(envelope);
  }
}
