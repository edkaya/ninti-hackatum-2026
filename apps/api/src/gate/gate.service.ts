import { Injectable } from '@nestjs/common';
import type { CaseSheet, GateDecision, SessionState } from '@ninti/shared';
import { decide } from './decision/decide.js';

@Injectable()
export class GateService {
  decide(caseSheet: CaseSheet, state: SessionState, utterance: { text: string }): GateDecision {
    return decide(caseSheet, state, utterance);
  }
}
