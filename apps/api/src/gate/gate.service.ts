import { Injectable } from '@nestjs/common';
import type { CaseSheet, GateDecision, SessionState, TurnAssessment } from '@ninti/shared';
import { assess } from './assess/assess.js';
import { decide } from './decision/decide.js';

@Injectable()
export class GateService {
  assess(state: SessionState, utterance: { text: string }): TurnAssessment {
    return assess(state, utterance);
  }

  decide(caseSheet: CaseSheet, state: SessionState, utterance: { text: string }): GateDecision {
    return decide(caseSheet, state, utterance);
  }
}
