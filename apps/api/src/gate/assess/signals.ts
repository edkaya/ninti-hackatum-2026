import type { StudentSignal } from '@ninti/shared';

// Rules first (plan 0010): instant, testable, and off no network path. They miss implicit empathy; a text-model
// classifier off the critical path can add recall later behind the same signature.
const patterns: Record<StudentSignal, RegExp[]> = {
  empathy: [
    /\b(i'?m|i am) (so |really |very )?sorry\b/,
    /\bsorry to hear\b/,
    /\b(that|it) (must|sounds|seems)( be| like)? (really |very |quite )?(hard|difficult|tough|worrying|frightening|scary|stressful|exhausting|frustrating|awful|horrible)\b/,
    /\bi (can )?(understand|imagine)\b/,
    /\bi can see (why|how|that)\b/,
    /\b(take your time|no rush|no hurry)\b/,
    /\bthank you for (telling|sharing|being honest)\b/,
    /\b(understandable|that makes sense)\b/,
  ],
  summary: [
    /\b(let me|can i|could i|i'?d like to) (summari[sz]e|recap|check|make sure)\b/,
    /\bjust to (check|make sure|confirm|recap|summari[sz]e)\b/,
    /\bif i (understand|understood|heard) (you )?(correctly|right)\b/,
    /^so,? (to sum up|in summary|overall|altogether)\b/,
  ],
  judgemental: [
    /\bwhy (didn'?t|haven'?t|don'?t|wouldn'?t) you\b/,
    /\byou (really )?(should|shouldn'?t|must|need to|have to) (have|stop|know|quit|not)\b/,
    /\b(that'?s|that is|it'?s|it is) (your (own )?fault|stupid|irresponsible|ridiculous|bad for you)\b/,
    /\bhow could you\b/,
    /\b(are you|you'?re) (lying|lazy|exaggerating|kidding)\b/,
    /^seriously\b/,
  ],
  jargon: [
    /\b(dyspno?ea|dyspnea|orthopno?ea|angina|hypertension|hypertensive|antihypertensives?|myocardial|infarction|ischa?emi[ac]|exertional|syncope|presyncope|tachycardia|bradycardia|haemoptysis|hemoptysis|claudication|paroxysmal|nocturnal|aetiology|etiology|idiopathic|comorbidit(y|ies)|pack[- ]years?|hyperlipida?emia|dysuria|polyuria|haematuria|hematuria|diaphoresis|pruritus|malaise|emesis|melaena|melena|oedema|edema|lymphadenopathy|analgesi(a|cs?)|nsaids?|ace inhibitors?)\b/,
  ],
  // Judged by the router or measured by the realtime layer, not by rules.
  stacked: [],
  interrupted: [],
  'open-question': [/^(how|what|tell me|can you (tell|describe)|could you (tell|describe)|describe|talk me through|walk me through)\b/],
};

const order: StudentSignal[] = ['judgemental', 'empathy', 'summary', 'jargon', 'open-question'];

/** Pure: the signals in one student turn. Open questions only count at the start of the turn. */
export function detectSignals(text: string): StudentSignal[] {
  const normalized = text.toLowerCase().replace(/[’`]/g, "'").replace(/\s+/g, ' ').trim();
  return order.filter((signal) => patterns[signal].some((pattern) => pattern.test(normalized)));
}
