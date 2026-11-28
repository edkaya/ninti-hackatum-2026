import type { AvatarName } from '@ninti/shared';

export interface Consultation {
  avatar: AvatarName;
  instructions: string;
  replyFor(question: string): string;
}

const opening =
  /\b(brings? you|bring (him|her)|here today|help you|what happened|what('s| is) (wrong|going on)|main (concern|problem))\b/i;
const questions: Record<string, readonly (readonly [RegExp, string])[]> = {
  'agentclinic-medqa-extended-001': [
    [opening, 'I’ve been seeing double.'],
    [/\b(vision|eyes?|seeing|double)\b/i, 'I see two of things.'],
    [
      /\b(when did|how long|when it started|onset)\b/i,
      'It started about a month ago.',
    ],
    [
      /\b(stairs?|legs?|walking)\b/i,
      'I’ve been having trouble getting up the stairs.',
    ],
    [
      /\b(arms?|weak(ness)?|brush|hair)\b/i,
      'My arms feel weak when I try to brush my hair.',
    ],
    [
      /\b(rest|better|worse|activity|exercise)\b/i,
      'It gets worse after activity and improves after a few hours of rest.',
    ],
    [/\b(smok(e|ing)|tobacco)\b/i, 'I don’t smoke.'],
    [/\b(alcohol|drink|wine)\b/i, 'I drink wine occasionally.'],
    [/\b(work|job|occupation)\b/i, 'I work as a graphic designer.'],
  ],
  'agentclinic-medqa-extended-002': [
    [opening, 'I’ve been having trouble walking lately.'],
    [
      /\b(walking|balance|steady|unsteady|gait)\b/i,
      'People have told me I look unsteady when I walk.',
    ],
    [
      /\b(history|crohn|bowel)\b/i,
      'I was diagnosed with Crohn’s disease about two years ago.',
    ],
    [
      /\b(medication|medicines?|treatment|natalizumab)\b/i,
      'I’ve been taking natalizumab for about a year.',
    ],
  ],
  'agentclinic-medqa-extended-003': [
    [opening, 'He hasn’t been feeding as much as usual.'],
    [
      /\b(feed(ing)?|appetite|milk|eating)\b/i,
      'He’s been less interested in feeding for the last few days.',
    ],
    [/\b(crying|fussy|upset)\b/i, 'He’s been very fussy these past few days.'],
    [/\b(weight|growing)\b/i, 'I think he’s still been putting on weight.'],
    [/\b(fever|temperature)\b/i, 'I haven’t noticed a fever.'],
    [/\b(vomit(ing)?|throwing up)\b/i, 'He hasn’t been vomiting.'],
    [/\b(diarrh(ea|oea)|loose stools)\b/i, 'He hasn’t had diarrhoea.'],
    [
      /\b(birth|born|delivery)\b/i,
      'He was born at 39 weeks and there were no complications.',
    ],
  ],
  'agentclinic-medqa-extended-004': [
    [opening, 'I’ve been tired and my belly has been hurting.'],
    [
      /\b(belly|abdominal|stomach|how long|when did)\b/i,
      'My belly pain has been getting worse over the past four weeks.',
    ],
    [/\b(sweats?|sweating)\b/i, 'I’ve been sweating a lot at night.'],
    [/\b(weight|losing weight)\b/i, 'I’ve lost about twelve pounds.'],
    [/\b(neck|swelling)\b/i, 'I noticed swelling in my neck four days ago.'],
    [
      /\b(smok(e|ing)|tobacco)\b/i,
      'I’ve smoked a pack a day for about thirty years.',
    ],
  ],
  'agentclinic-medqa-extended-005': [
    [opening, 'I’ve had a fever and pain in my side, and I feel tired.'],
    [
      /\b(sinus|antibiotics?|amoxicillin|cephalexin|rash)\b/i,
      'I got a rash while taking amoxicillin for a sinus infection. It went away after I switched to cephalexin.',
    ],
    [
      /\b(urine|pee|urination)\b/i,
      'It hasn’t hurt to pee, and I haven’t noticed a change in the colour.',
    ],
    [
      /\b(regular medicines?|daily medicines?|medications?|lisinopril|simvastatin|omeprazole)\b/i,
      'I take lisinopril, simvastatin and omeprazole regularly.',
    ],
  ],
  'agentclinic-medqa-extended-006': [
    [opening, 'My knee has been hurting.'],
    [
      /\b(when did|how long|worse)\b/i,
      'It started yesterday and has been getting worse.',
    ],
    [
      /\b(where|kneecap|inside)\b/i,
      'It hurts on the inner side, just below my kneecap.',
    ],
    [
      /\b(sports?|volleyball|exercise|twist)\b/i,
      'I’ve been playing volleyball recently, with lots of twisting and turning.',
    ],
    [
      /\b(swell|swelling|bruise|colour|color)\b/i,
      'I haven’t noticed swelling or a change in colour.',
    ],
  ],
  'agentclinic-medqa-extended-007': [
    [opening, 'I passed out about an hour ago.'],
    [
      /\b(what were you doing|bathroom|toilet|pee|urinating)\b/i,
      'It happened just after I went to pee. My wife found me on the bathroom floor.',
    ],
    [
      /\b(how long|wake|woke|confusion|confused)\b/i,
      'I came round after about thirty seconds and didn’t feel confused.',
    ],
    [
      /\b(medicines?|medications?|tablets?)\b/i,
      'I don’t take any regular medicines.',
    ],
    [
      /\b(chest|palpitations|heart racing)\b/i,
      'I didn’t have chest pain or feel my heart racing.',
    ],
  ],
  'agentclinic-medqa-extended-008': [
    [opening, 'I’m here with my newborn daughter.'],
    [
      /\b(birth|born|delivery|full term)\b/i,
      'She was born at full term and weighed about three kilos.',
    ],
    [
      /\b(prenatal|antenatal|pregnancy|checkups)\b/i,
      'I didn’t have any prenatal care during this pregnancy.',
    ],
    [
      /\b(vaccines?|vaccinations?|immunizations?)\b/i,
      'I don’t have her vaccination records.',
    ],
  ],
  'agentclinic-medqa-extended-009': [
    [opening, 'I found a lump in my left breast.'],
    [
      /\b(when did|how long|bigger|growing|size)\b/i,
      'I noticed it four weeks ago, and it’s been getting bigger quickly.',
    ],
    [/\b(pain|painful|hurt|hurts)\b/i, 'The lump doesn’t hurt.'],
    [
      /\b(skin|nipple)\b/i,
      'I haven’t noticed any changes to the skin or nipple.',
    ],
    [
      /\b(family|relatives)\b/i,
      'There’s no history of breast cancer in my family.',
    ],
  ],
  'agentclinic-medqa-extended-010': [
    [opening, 'My lower belly has been tender since I had my baby.'],
    [
      /\b(delivery|labou?r|birth|born)\b/i,
      'It was a long labour. I delivered vaginally at forty weeks, and he weighed eleven pounds.',
    ],
    [
      /\b(pee|urinate|urination|toilet)\b/i,
      'I’ve been peeing more often, but it doesn’t hurt.',
    ],
    [/\b(breath|breathing)\b/i, 'I’ve had a little trouble breathing.'],
  ],
};

export function draftConsultation(
  id: string,
  avatar: AvatarName,
  speaker: 'patient' | 'caregiver',
): Consultation | undefined {
  if (!Object.hasOwn(questions, id)) return;
  const role =
    speaker === 'caregiver'
      ? 'the mother bringing her infant to a consultation'
      : 'the patient in a consultation';
  const instructions = `You are role-playing ${role}. Speak naturally in short, everyday sentences. Stay in character. Only use health details explicitly supplied for this reply. If asked for a detail you were not given, say you are unsure. Do not infer diagnoses, causes or treatments.`;
  return {
    avatar,
    instructions,
    replyFor(question) {
      const permitted = questions[id]
        .filter(([trigger]) => trigger.test(question))
        .slice(0, 2)
        .map(([, answer]) => answer);
      const reply = permitted.length
        ? JSON.stringify(permitted)
        : 'No facts are available. Say you are unsure if asked about health.';
      return `${instructions}\nPermitted details for this reply: ${reply}`;
    },
  };
}
