import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import type { AvatarName, CaseSheet, CoverageAreaId, CoverageEvent, CueEvent, MatchScores, Mood, PatientSummary, PersonalityId, SessionState, StudentSignal, TurnAssessment } from '@ninti/shared';
import { areaForCategory, coverageStates, cueFor, emptyTally, sortCues } from './coverage/coverage.js';
import { avatarVoice } from '../avatars/avatar-profiles.js';
import { AppConfig } from '../config/app-config.js';
import type { FeedbackEvidence } from '../feedback/feedback-evidence.js';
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
import { FactRouter, type RouteResult } from './matching/fact-router.js';
import type { RoutedTurn } from './matching/routing-context.js';

export interface PatientAgentConfig {
  instructions: string;
  greetingInstructions: string;
  caseId: string;
  personalityId: PersonalityId;
  personalityLabel: string;
  avatar: AvatarName;
  voice: string;
  tools: ReturnType<typeof createPatientTools>;
}

/** Mood or trust changed. Only a mood change gives the voice new instructions; both update the interview room. */
export interface MoodChange {
  mood: Mood;
  trust: number;
  moodChanged: boolean;
  instructions: string;
}

interface PatientSession {
  caseSheet: CaseSheet;
  personality: PersonalityProfile;
  transcript: FeedbackEvidence['transcript'];
  decisions: FeedbackEvidence['decisions'];
  assessments: FeedbackEvidence['assessments'];
  state: SessionState;
  latestTranscript: StudentTranscript | null;
  previousRecallAt: number;
  /** The last few routed turns, the router's conversation context. */
  routedTurns: RoutedTurn[];
  /** Routing started as soon as the transcript arrived, so `recall` usually finds it done. */
  earlyRoute: { student: string; result: Promise<RouteResult | null> } | null;
  moodListener?: (change: MoodChange) => void;
  eventListener?: (event: CoverageEvent | CueEvent) => void;
  coverage: Partial<Record<CoverageAreaId, number>>;
  tally: Record<StudentSignal, number>;
  cueCount: number;
  /** The student started speaking while the patient's audio was playing. */
  interruptedPatient: boolean;
  transcriptWaiters: (() => void)[];
}

const transcriptWaitMs = 300;

/** The areas a turn touched by the router's judgement: its chosen facts' categories, or worries for the patient's own view. */
function topAreas(caseSheet: CaseSheet, scores: MatchScores): Set<CoverageAreaId> {
  const best = Math.max(0, ...Object.values(scores.facts));
  if ((scores.ownView ?? 0) > Math.max(best, scores.notInCase, scores.normal ?? 0)) return new Set(['worries']);
  if (best <= Math.max(scores.notInCase, scores.normal ?? 0) || best < 0.25) return new Set();
  return new Set(
    caseSheet.facts.filter((fact) => (scores.facts[fact.id] ?? 0) >= 0.25 && (scores.facts[fact.id] ?? 0) >= best - 0.35).map((fact) => areaForCategory(fact.category)),
  );
}

/** The early route found a fact or the patient's own view, rather than "none". */
function answers(scores: MatchScores): boolean {
  const best = Math.max(0, ...Object.values(scores.facts), scores.ownView ?? 0, scores.normal ?? 0);
  return best > scores.notInCase;
}

@Injectable()
export class EngineService {
  private readonly logger = new Logger(EngineService.name);
  private readonly sessions = new Map<string, PatientSession>();

  constructor(
    private readonly config: AppConfig,
    private readonly gate: GateService,
    private readonly cases: CaseEngineService,
    private readonly personalities: PersonalitiesService,
    private readonly router: FactRouter,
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
      transcript: [],
      decisions: [],
      assessments: [],
      latestTranscript: null,
      previousRecallAt: 0,
      routedTurns: [],
      earlyRoute: null,
      coverage: {},
      tally: emptyTally(),
      cueCount: 0,
      interruptedPatient: false,
      transcriptWaiters: [],
    });
    const instructions = compileInstructions(caseSheet, encounter.personality, state.mood);
    return {
      instructions,
      greetingInstructions: compileGreeting(instructions),
      caseId: caseSheet.id,
      personalityId: encounter.personality.id,
      personalityLabel: encounter.personality.label,
      avatar: encounter.avatar,
      voice: avatarVoice(encounter.avatar),
      tools: createPatientTools((question) => this.recall(sessionId, question)),
    };
  }

  /** From the realtime layer: the student started talking while the patient was speaking. */
  studentInterrupted(sessionId: string): void {
    const session = this.sessions.get(sessionId);
    if (session) session.interruptedPatient = true;
  }

  /** Coverage and communication cues for the interview panel. */
  onCallEvent(sessionId: string, listener: (event: CoverageEvent | CueEvent) => void): void {
    const session = this.sessions.get(sessionId);
    if (session) session.eventListener = listener;
  }

  /** Called by the realtime layer to re-send instructions and update the avatar when the patient's mood changes. */
  onMoodChange(sessionId: string, listener: (change: MoodChange) => void): void {
    const session = this.sessions.get(sessionId);
    if (session) session.moodListener = listener;
  }

  /**
   * Every student transcript: the router model judges it right away (what it asks, and the student's manner), so trust
   * and mood move on small talk too and `recall` usually finds the answer ready.
   */
  studentSaid(sessionId: string, text: string): null {
    const session = this.sessions.get(sessionId);
    if (!session || !text.trim()) return null;
    session.transcript.push({ speaker: 'student', text });
    const interrupted = session.interruptedPatient && text.trim().split(/\s+/).length >= 3;
    session.interruptedPatient = false;
    session.latestTranscript = { text, at: performance.now() };
    session.transcriptWaiters.splice(0).forEach((resolve) => resolve());
    const route = this.router
      .route(session.caseSheet, session.routedTurns, text, undefined, Object.keys(session.state.factStages))
      .then((result) => {
        // Without the router, fall back to the rule-based signals.
        const assessment = result ? this.gate.assessSignals(session.state, result.signals) : this.gate.assess(session.state, { text });
        // Talking over the patient is measured by the realtime layer; it counts once a real sentence follows.
        if (interrupted) assessment.signals = [...assessment.signals, 'interrupted'];
        session.assessments.push({ text, assessment });
        this.applyManner(sessionId, assessment, text);
        if (result) this.markCoverage(session, topAreas(session.caseSheet, result.scores));
        return result;
      });
    session.earlyRoute = { student: text, result: route };
    return null;
  }

  private markCoverage(session: PatientSession, areas: Set<CoverageAreaId>): void {
    if (!areas.size) return;
    for (const area of areas) session.coverage[area] = (session.coverage[area] ?? 0) + 1;
    session.eventListener?.({ type: 'coverage', areas: coverageStates(session.coverage) });
  }

  private applyManner(sessionId: string, assessment: TurnAssessment, quote: string): void {
    const session = this.sessions.get(sessionId);
    if (!session) return;
    const before = session.state;
    session.state = applyAssessment(before, assessment);
    for (const signal of assessment.signals) session.tally[signal] += 1;
    if (cueFor(assessment.signals)) {
      session.cueCount += 1;
      session.eventListener?.({ type: 'cue', id: `cue-${session.cueCount}`, signals: sortCues(assessment.signals), quote: quote.trim(), tally: { ...session.tally } });
    }
    if (assessment.signals.length > 0) {
      this.logger.log(`Assess (session ${sessionId}) [${assessment.signals.join(', ')}] trust ${before.trust}→${session.state.trust} mood ${before.mood}→${session.state.mood}`);
    }
    const moodChanged = session.state.mood !== before.mood;
    if (moodChanged || session.state.trust !== before.trust) {
      const { mood, trust } = session.state;
      session.moodListener?.({ mood, trust, moodChanged, instructions: compileInstructions(session.caseSheet, session.personality, mood) });
    }
  }

  mood(sessionId: string): Mood | null {
    return this.sessions.get(sessionId)?.state.mood ?? null;
  }

  trust(sessionId: string): number | null {
    return this.sessions.get(sessionId)?.state.trust ?? null;
  }

  patientSaid(sessionId: string, text: string): void {
    if (text.trim()) this.sessions.get(sessionId)?.transcript.push({ speaker: 'patient', text });
  }

  feedbackEvidence(sessionId: string): FeedbackEvidence | undefined {
    const session = this.sessions.get(sessionId);
    if (!session) return;
    return {
      caseSheet: session.caseSheet,
      transcript: [...session.transcript],
      decisions: [...session.decisions],
      assessments: [...session.assessments],
    };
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

    // One router call per turn, started when the transcript arrived. If it found nothing (a mis-transcription like
    // "I bring you in today"), ask again with the model's reading of the question; without the router, word overlap.
    const student = utterance.source === 'tool' ? toolQuestion : session.latestTranscript!.text;
    const early = session.earlyRoute?.student === student ? await session.earlyRoute.result : null;
    session.earlyRoute = null;
    const told = Object.keys(session.state.factStages);
    const routed = early && answers(early.scores)
      ? early
      : ((await this.router.route(session.caseSheet, session.routedTurns, student, toolQuestion, told)) ?? early);
    const scores = routed?.scores;
    const decision = this.gate.decide(session.caseSheet, session.state, { text: utterance.text, scores });
    session.decisions.push({ question: utterance.text, decision });
    session.state = applyDecision(session.state, session.caseSheet, decision);
    // Coverage normally comes from the router's early judgement; only count here when there was none.
    if (!early) {
      const categories = decision.facts.map((fact) => session.caseSheet.facts.find((item) => item.id === fact.factId)?.category);
      this.markCoverage(session, new Set(categories.filter((category) => category !== undefined).map(areaForCategory)));
    }
    session.routedTurns = [...session.routedTurns, { student, patientSaid: decision.facts.map((fact) => fact.lay).join(' ') }].slice(-4);
    const envelope = recallEnvelope(session.caseSheet, session.state, decision);

    this.logger.log(
      `Recall (session ${sessionId}) "${utterance.text}" [${utterance.source}, ${routed ? `decisions${scores?.depth === 'all' ? ' all' : ''}` : 'words'}] → ` +
        `${decision.facts.map((fact) => `${fact.factId}#${fact.stage}`).join(', ') || 'fallback'} ` +
        `${decision.withheld.length > 0 ? `(held back ${decision.withheld.join(', ')} at trust ${session.state.trust}) ` : ''}` +
        `in ${Math.round(performance.now() - startedAt)}ms`,
    );
    return JSON.stringify(envelope);
  }
}
