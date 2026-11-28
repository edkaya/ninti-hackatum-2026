import type { FactCategory } from '@ninti/shared';

/** What the planner returns for one case (spike 001). Mapped into a `CaseSheet` by `toInterviewSheet`. */
export interface PlannedFact {
  id: string;
  sourceQuote: string;
  category: FactCategory;
  present: boolean;
  topic: string;
  disclosure: 'volunteer' | 'onTopic' | 'onlyIfAsked';
  stages: { lay: string; unlock: 'matchingQuestion' | 'followUp' | 'specificQuestion' | 'trust' }[];
  minTrust: number;
  key: boolean;
  questions: string[];
}

export interface SafeNormal {
  topic: string;
  category: FactCategory;
  lay: string;
  questions: string[];
}

export interface InterviewPlan {
  facts: PlannedFact[];
  safeNormals: SafeNormal[];
  patientView: { ideas: string; concerns: string; expectations: string };
  ownQuestion: string;
}

const text = { type: 'string' };

export const interviewPlanSchema: Record<string, unknown> = {
  type: 'object',
  additionalProperties: false,
  required: ['facts', 'safeNormals', 'patientView', 'ownQuestion'],
  properties: {
    facts: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['id', 'sourceQuote', 'category', 'present', 'topic', 'disclosure', 'stages', 'minTrust', 'key', 'questions'],
        properties: {
          id: { type: 'string', description: 'kebab-case, prefixed with the category, e.g. social.smoking-amount.' },
          sourceQuote: { type: 'string', description: 'Verbatim span of the source this fact comes from.' },
          category: { type: 'string', enum: ['opening', 'hpi', 'pmh', 'medication', 'allergy', 'family', 'social', 'ros', 'ice'] },
          present: { type: 'boolean', description: 'false for a pertinent negative the source states.' },
          topic: text,
          disclosure: { type: 'string', enum: ['volunteer', 'onTopic', 'onlyIfAsked'] },
          stages: {
            type: 'array',
            items: {
              type: 'object',
              additionalProperties: false,
              required: ['lay', 'unlock'],
              properties: {
                lay: { type: 'string', description: 'What the patient says, first person, everyday words.' },
                unlock: { type: 'string', enum: ['matchingQuestion', 'followUp', 'specificQuestion', 'trust'] },
              },
            },
          },
          minTrust: { type: 'number', description: '0 if not sensitive; 0.25–1 for details a patient only shares after rapport.' },
          key: { type: 'boolean', description: 'A fact the student must find for this diagnosis.' },
          questions: { type: 'array', items: text, description: '12–16 varied student phrasings that should reach this fact.' },
        },
      },
    },
    safeNormals: {
      type: 'array',
      description: 'Everyday topics the brief does not cover where a normal answer cannot mislead about this diagnosis or its look-alikes.',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['topic', 'category', 'lay', 'questions'],
        properties: {
          topic: text,
          category: { type: 'string', enum: ['pmh', 'medication', 'allergy', 'family', 'social', 'ros'] },
          lay: { type: 'string', description: 'A short normal answer, first person, everyday words ("I sleep fine, thanks.").' },
          questions: { type: 'array', items: text, description: '6–10 student phrasings for this topic.' },
        },
      },
    },
    patientView: {
      type: 'object',
      additionalProperties: false,
      required: ['ideas', 'concerns', 'expectations'],
      properties: {
        ideas: { type: 'string', description: 'Completes "You think it is …", second person, lower case.' },
        concerns: { type: 'string', description: 'Completes "Your concern: …".' },
        expectations: { type: 'string', description: 'Completes "You would like …".' },
      },
    },
    ownQuestion: { type: 'string', description: 'One worry the patient asks the doctor about, or empty.' },
  },
};

export const plannerInstructions = `You turn a case brief for a simulated patient into an interview sheet for a history-taking exercise.
The sheet drives a deterministic disclosure gate: it decides which question reveals which fact, and how much.

Rules:
- Use ONLY information in the brief. Never add symptoms, numbers, history, medication, habits or findings that the brief does not state. Every fact quotes its source verbatim in sourceQuote.
- Ignore physical examination findings and test results: the patient cannot report them.
- Split compound statements into separate facts (one idea each). Keep pertinent negatives the brief states (present: false).
- If the brief gives the patient's own words, keep them as the stages, in order.
- "lay" is what the patient would actually say: first person, everyday words, no medical jargon, never the diagnosis or a diagnostic hint. If the patient is a mother speaking for a child, she talks about her child.
- Stages: the first stage is the surface answer to a matching question; later stages add detail on follow-up or a specific question, as real patients do. Use 1 stage for simple facts, 2–3 where the brief has detail (onset, amount, duration, adherence).
- The main complaint is one fact with category "opening" and disclosure "volunteer". "onTopic" for things said once the topic comes up, "onlyIfAsked" for details a patient would not offer.
- minTrust > 0 only for socially sensitive details (amount smoked or drunk, missed medication, drugs, sexual history).
- key: true for facts that tell this diagnosis apart from look-alikes.
- questions: 12–16 different ways a medical student might ask that should reach this fact: open and closed, lay and clinical wording, indirect routes, and follow-ups ("since when", "how many"). Do not reuse the same wording across facts.
- patientView: if the brief gives one, copy it unchanged. Otherwise keep it vague ("not sure what it is") and never name or hint at the diagnosis. Do not invent life details.
- ownQuestion: copy one from the brief if given, else empty.
- safeNormals: standardized patients answer "normal" for things outside their script unless that would change the case. List the common history topics (for example sleep, appetite, weight, mood, bowels, urine, allergies, alcohol, family history, work and home) that the brief does NOT cover AND that are unrelated to the hidden diagnosis and to the conditions a student would consider alongside it. For each, give one short normal answer. Leave out any topic in the same body system, any symptom the diagnosis or a look-alike could cause, and anything the facts already cover: for those the patient stays unsure. When in doubt, leave it out.`;
