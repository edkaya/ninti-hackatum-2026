import { Injectable } from '@nestjs/common';
import type { CaseSheet, GateDecision, MatchScores, SessionState, StudentSignal, TurnAssessment } from '@ninti/shared';
import { assess, assessSignals } from './assess/assess.js';
import { decide } from './decision/decide.js';

@Injectable()
export class GateService {
  assess(state: SessionState, utterance: { text: string }): TurnAssessment {
    return assess(state, utterance);
  }

  assessSignals(state: SessionState, signals: StudentSignal[]): TurnAssessment {
    return assessSignals(state, signals);
  }

  decide(caseSheet: CaseSheet, state: SessionState, utterance: { text: string; scores?: MatchScores }): GateDecision {
    return decide(caseSheet, state, utterance);
  }
}
