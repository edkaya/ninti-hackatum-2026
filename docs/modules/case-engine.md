# Case Engine

**Owner:** Burak Ayaz · **Code:** `apps/api/src/case-engine/` · **Status:** Basic local importer and catalog implemented. **Interview sheets** (spike 001): a reasoning model plans each case once into staged, trust-gated facts with about 12 phrasings each; see *Interview sheets* below

Owns patient cases: their data model, authoring, generation, validation and storage. It serves each case to the other engines. The full case never reaches the browser or the voice model. The browser only gets summaries and the door note, and the voice model only gets what the gate allows via `recall`.

## Implemented

The seed library is 7 planned interview sheets in `data/cases/planned/`, one per avatar (Victoria, Angela, Jane, Nicole, Lily, Conor, Harold): six AgentClinic MedQA Extended rows (1, 5, 6, 9, 10, 131, pinned in `agentclinic-medqa-extended.selected.jsonl` with their draft profiles) plus the Avelios fixture. The catalog at `/cases` opens the door note at `/consultation/:caseId`, followed by the live room at `/interview/:caseId`. The bare `/consultation` route uses the configured patient.

The browser receives only `PatientSummary` projections from `/api/cases` and `/api/cases/:caseId/door-note`. The existing Patient Engine and gate own disclosure. The mother-as-speaker path still works for created cases, but no seed case uses it now.

Cases are rows in the Postgres `cases` table (`case.entity.ts`: id, origin `seed`/`created`, the whole sheet as JSONB, soft delete). `CaseEngineRepository` loads them at startup, inserts missing seeds, serves reads from memory and writes through. Without `DATABASE_URL` it runs in memory only.

## Create a practice case

Use **Create case** on `/cases` to open the form. Enter the patient details, public reason for visit, private diagnosis, avatar preset, and at least one symptom with a lay answer and matching questions. The API validates the request and saves a draft through `POST /api/cases`. Saved cases appear in the catalog and use the existing consultation gate.

Each case card has a settings menu with **Delete case**. Deletion sets `deleted_at`, so the case disappears from the catalog and its consultation URL becomes unavailable; the row stays, and a deleted seed is not re-inserted.

Created cases are stored in Postgres and survive restarts and redeploys. The creation response and subsequent browser reads return only a patient summary. The local authoring route has no login, consistent with the current prototype.

## Decision summary
**Hybrid: hand-written seed cases plus LLM generation inside a fixed schema, with deterministic validators, an LLM critic and teacher approval.** No database alone gives us usable patient scripts, and an unconstrained LLM invents and contradicts. Details in [Alternatives](#alternatives).

---

## Research
Sources were fetched on 2026-11-28 by research agents. Figures marked † came from tool-extracted summaries; check them against the paper before quoting them externally.

### How medical education writes simulated-patient cases
- **ASPE Case Development Template (2022)** is the reference structure. It contains:
  - chief complaint, differential and actual diagnosis, learning objectives, learner level;
  - a **door chart** (what the student sees before entering);
  - affect, behaviour and speech ("verbose/terse/limited");
  - HPI by character, onset, duration, location, radiation, intensity, aggravating/alleviating factors and associated symptoms;
  - "Significance to Patient": beliefs, concerns, hopes. This is **ICE** (ideas, concerns, expectations).
  - ROS pertinent positives/negatives, PMH, medications, allergies, family, social and sexual history;
  - "Questions the SP MUST ask".
  - [aspeducators.org, Case Development Template 2022](https://www.aspeducators.org/assets/docs/ASPE%20Case%20Development%20Template%202022_Final.docx)
- **ASPE disclosure tiers.** This is the vocabulary for "reveal only when asked":
  - **A** opening statement;
  - **B** "volunteer at the first given opportunity";
  - **C** "freely offer, but wouldn't consider mentioning until the learner introduces a relevant topic";
  - **D** "withheld unless specifically asked (… things the patient may feel shame about)".
- **Gating on behaviour:** "a 'hidden agenda' … can only be revealed in response to specific questions or behaviors"; "you only give away the pieces one at a time" ([UMaryland SP template](https://cf.son.umaryland.edu/NURS791/documents/SP%20Case%20Template.doc)).
- **Questions the script doesn't cover:** SP programmes make this an explicit rule.
  - "answer 'no' to any question for which they've not been given a specific answer" ([Emory](https://med.emory.edu/education/som_simulation/centers/hsec/case-writing-suggestions.html));
  - "Anything medical not mentioned in the script is a negative; anything personal … consistent with the patient" ([Upstate](https://upstate.edu/academic-affairs/files/faculty_spcasewritingoutline.docx)).
- **Scoring:** content checklists with scorer rules. Credit "trouble breathing … catching your breath"; "'lung problems' would not warrant credit" (ASPE). Communication is scored with SEGUE (32 yes/no items) or Calgary–Cambridge (ICE, cues, summarising).
  - Item weighting "affect[s] approximately 30% of the key borderline group" ([White Rose](https://eprints.whiterose.ac.uk/id/eprint/161400/)).
- **Lay language:** templates require "the role's words using 'I' statements" and a "Words patient would use" column. Consumer Health Vocabulary (CHV) maps lay ↔ clinical terms ([GWU CHV files](https://biomedinfo.smhs.gwu.edu/chv-files), last updated 2011).
- **Personality:** set by affect, speech and behaviour fields. PatientSim varies personas along "personality, language proficiency, medical history recall level, and cognitive confusion level" ([arXiv 2505.17818](https://arxiv.org/html/2505.17818v2)). We found **no standard definition of difficulty**, so we define our own.

### What LLM-patient research says
- **Inventing facts is the main risk.** For questions the script didn't cover, "56.4% used fictitious information" (GPT-3.5 SP; [Holderried 2024](https://www.ebi.ac.uk/europepmc/webservices/rest/PMC10828948/fullTextXML)).
- **Other failure modes:**
  - "socially desirable" answers and helping the user;
  - role flipping ([CureFun](https://arxiv.org/html/2404.13066v2));
  - being too forthcoming;
  - verbosity ([AgentClinic](https://arxiv.org/html/2405.07960v5));
  - "overly formal language" ([MedSimAI](https://arxiv.org/html/2503.05793v2)).
- **What works:**
  - **Access control plus a self-check:** arbitrary disclosure fell from 47.2% to 5.7%† ([ClinVerse](https://arxiv.org/html/2610.34878)).
  - The patient agent gets only "a set of atomic medical facts", and a contradiction check suppresses the output and re-prompts† ([MedDialogRubrics](https://arxiv.org/html/2601.03023)).
  - Persona style is kept separate from facts ([Patient-Ψ](https://arxiv.org/html/2405.19660v3)).
- **LLM-generated cases need validation:**
  - Only 67.9% were judged accurate by physicians. Errors included contradictions such as "obstetric history despite being about a male" ([PMC11350316](https://www.ebi.ac.uk/europepmc/webservices/rest/PMC11350316/fullTextXML)).
  - GPT-4 produces "clinical vignettes that stereotype demographic presentations" (Zack et al.).
  - AgentClinic: "use an LLM … to populate the structured JSON, and then manually validate each".
- **Automatic feedback:** coverage checklists derived from the case reach 95.75–97.13% item-level agreement with human raters† ([AMTES](https://www.ebi.ac.uk/europepmc/webservices/rest/PMC12396829/fullTextXML)) and κ = 0.832 (Holderried, [PMC11364946](https://www.ebi.ac.uk/europepmc/webservices/rest/PMC11364946/fullTextXML)). Communication-quality scoring is much weaker: "32.5% exact accuracy" (MedSimAI).

### Data sources and licences
| Source | Gives us | Licence / access | Use |
|---|---|---|---|
| [AgentClinic](https://github.com/SamuelSchmidgall/AgentClinic) MedQA cases (215) | Structured `Patient_Actor` JSON: demographics, history, symptoms, PMH, social, ROS, diagnosis | MIT (the NEJM subset is copyrighted) | Schema inspiration, generation few-shots |
| [ACI-Bench](https://github.com/wyim/aci-bench) (~207 encounters) | Real doctor–patient conversations in lay language | CC BY 4.0 | Style few-shots (with attribution) |
| [Synthea](https://github.com/synthetichealth/synthea) | Consistent conditions, meds and timelines, filterable by age, sex and condition (`-k` keep module) | Apache 2.0; needs Java 17. Sample zips have **no licence** | Later: plausible meds and comorbidities. No lay symptoms |
| [RxNav](https://lhncbc.nlm.nih.gov/RxNav/TermsofService.html) | Drug name validation; free, no key, 20 req/s | Public | Validator (interaction checks were discontinued in 2024) |
| [ICD-11 API](https://icd.who.int/icdapi) | Diagnosis codes | CC BY-ND; registration + OAuth (or Docker) | Optional validator |
| SNOMED CT / UMLS | Clinical codes | Germany is a SNOMED member (free); UMLS individual licence, no redistribution | Codes in our JSON only |
| [MedlinePlus Connect](https://medlineplus.gov/connect/technical.html) | Patient-education text by code | Public domain (A.D.A.M. content excluded); 100 req/min | Optional grounding for the critic or verifier |
| MIMIC-IV, NEJM case records | — | Credentialed access / copyright | ❌ Don't use |
| ASPE template | Case structure | Free for education **with attribution**; no commercial use | Model our schema on it, write our own content |
| SEGUE checklist | Communication items | All rights reserved | Don't copy the item text; write our own rubric |

---

## Alternatives
| | **A. Medical databases/datasets** | **B. LLM generates from filters** | **C. Hybrid (recommended)** |
|---|---|---|---|
| How | Import cases from datasets (AgentClinic/MedQA, Synthea) | Teacher picks filters; an LLM writes the whole case | Hand-written seeds + LLM drafts inside our schema → validators → LLM critic → teacher approval |
| Medical consistency | ✅ for coded data | ❌ 67.9% judged accurate; contradictions | ✅ validators + critic + human |
| Patient realism (lay words, disclosure tiers, ICE, persona) | ❌ datasets are clinician-voiced, no disclosure tiers | ✅ fluent | ✅ fluent, structure enforced |
| Variety / teacher tool | ⚠️ limited to the dataset | ✅ unlimited | ✅ unlimited, gated by review |
| Bias | Dataset bias | ❌ stereotypes demographics | ✅ demographics fixed by filters, critic checks |
| Licences | ⚠️ mixed (MIMIC/NEJM unusable; MedQA unclear) | ✅ our content | ✅ our content + attributed few-shots |
| Hackathon effort | Medium (import + map + still add lay wording) | Low to start, high to make safe | Medium: seeds first, generation later |
| Fit with the gate | Needs heavy mapping | Needs a schema anyway | ✅ schema built for gate + feedback |

**Why C:** the demo needs a few excellent cases, which are hand-written seeds. The "teacher creates patients" nice-to-have needs generation. The judges score medical consistency, which needs validation. The research shows constrained generation plus review is how published systems (AgentClinic, MedDialogRubrics) get usable cases.

---

## Design

### Principles
1. **Atomic facts with one owner category.** Each fact is one statement the patient might say. The gate, the role-player and the feedback checklist all refer to the same **fact ids**.
2. **Personality separate from facts.** The same medical case can be played with any of 7 personalities ([plan 0009](../plans/0009-case-personality-avatar.md)), which is the judging criterion "two patients with the same disease feel different" at almost no cost.
3. **Explicit fallbacks.** Rules for questions the case doesn't cover, so the patient never improvises medical facts.
4. **Demographics are inputs, not LLM choices.** This avoids stereotyped generation.
5. **The checklist is derived, not authored separately,** so feedback can't drift from the case.

### Case model (proposal; to be agreed with Ege, then moved to `packages/shared` and `docs/contracts.md`)
```ts
interface CaseSheet {
  id: string; version: number;
  status: 'draft' | 'validated' | 'published';
  source: { kind: 'handwritten' | 'generated'; author: string; attribution?: string[] };
  meta: {
    title: string; learnerLevel: 'preclinical' | 'clinical'; difficulty: 1 | 2 | 3;
    system: string;                      // e.g. "cardiovascular"
    diagnosis: string;                   // hidden: never sent to the patient model or the browser
    differentials: string[]; learningObjectives: string[];
  };
  doorNote: { name: string; age: number; sex: 'female' | 'male'; setting: string; reasonForVisit: string; vitals?: Record<string, string> };
  patient: { speaker?: 'mother'; ice: { ideas: string; concerns: string; expectations: string } }; // illness-driven
  defaults: { personalityId: PersonalityId; avatar: AvatarName };  // door-note starting choices
  facts: Fact[];
  fallbacks: Fallbacks;
  communication: { iceToElicit: string[]; mustAskPatientQuestions: string[] }; // patient's own questions, e.g. "Is it my heart?"
}

interface Fact {
  id: string;                            // stable, e.g. "hpi.exertional-chest-tightness"
  category: 'opening' | 'hpi' | 'pmh' | 'medication' | 'allergy' | 'family' | 'social' | 'ros' | 'ice';
  subcategory?: string;                  // e.g. SOCRATES field: "onset", "character", "radiation"
  clinical: string;                      // clinician wording, for feedback and the teacher view
  lay: string[];                         // what the patient says; stage 1, 2, 3 for staged facts
  disclosure: 'opening' | 'volunteer' | 'onTopic' | 'onlyIfAsked';   // ASPE tiers A–D
  minTrust?: number;                     // 0–1; e.g. shameful facts need rapport first
  present: boolean;                      // false = pertinent negative ("no, no pain in my arm")
  triggers: string[];                    // ≥ 3 example student questions, embedded for gate matching
  checklist: { weight: 1 | 2 | 3; critical: boolean; acceptedPhrasings?: string[] };
  codes?: { snomed?: string; icd11?: string; rxcui?: string };
}

// Personality and avatar are NOT part of the case (plan 0009): 7 reusable personalities live in the
// Patient Engine (engine/personality/personalities.ts), avatars with their fit rules in apps/api/src/avatars/.
// The student combines them with a case on the door note; the avatar must fit doorNote sex and age.

interface Fallbacks {
  medicalNotInCase: 'negative' | 'unsure';  // Upstate rule: "anything medical not mentioned is a negative"
  personalNotInCase: 'improviseConsistent';
  perCategory?: Partial<Record<Fact['category'], string>>; // e.g. family: "everyone else is healthy as far as I know"
}
```
**Example**, from the Avelios example in `docs/challenge.md`:
```json
{ "id": "social.smoking", "category": "social", "clinical": "Smoker, ~20 cigarettes/day for 30 years (30 pack-years)",
  "lay": ["Now and then.", "Well… about a pack a day, if I'm honest.", "Since I was about twenty."],
  "disclosure": "onTopic", "minTrust": 0.4, "present": true,
  "triggers": ["Do you smoke?", "Any cigarettes or tobacco?", "How much do you smoke?"],
  "checklist": { "weight": 2, "critical": true } }
```
Stage 1 answers a smoking question. Stage 2 needs a follow-up and some trust, which matches the brief's "staged facts advance one stage at a time".

### Lifecycle
```
  hand-written JSON (data/cases/*.json) ──┐
                                           ├─► validate ─► critic ─► teacher review ─► published ─► Case store (DB)
  teacher filters ─► LLM draft (schema) ───┘    (code)      (LLM)       (builder UI)
```
1. **Seed:** `data/cases/*.json` loaded into the database (Decision: JSON is seed data). Seeds skip the critic but must pass the validators.
2. **Generate** (teacher tool, P2): filters = chief complaint or condition, age band, sex, persona, difficulty, learner level.
   - One `openai` structured-output call with a zod schema of `CaseSheet`.
   - Few-shots: 1–2 seed cases, plus 2–3 ACI-Bench patient-speech snippets for lay style.
   - **Demographics come from the filters, never from the model.**
3. **Validate** (deterministic, `validation/`):
   - schema;
   - unique fact ids;
   - every category covered;
   - ≥ 3 triggers per fact;
   - `lay` has no jargon (lexicon check);
   - sex/age consistency (no obstetric history for male patients, age-plausible PMH);
   - timeline consistency (onset ≤ visit, durations add up);
   - the diagnosis doesn't appear in any `lay` text;
   - drugs resolve in RxNav (P3).
4. **Critic** (LLM, generated cases only): plausibility, contradictions, lay language, stereotyping relative to the requested demographics. It returns structured issues, and the draft is revised or rejected.
5. **Review:** the teacher sees clinical and lay text side by side and publishes. Published versions are immutable; edits create a new version, so session logs keep pointing at the exact case they used.

### Connections
```
                         ┌───────────── Case Engine (case/) ──────────────┐
 web: library, door note │ listSummaries(), getDoorNote(id)   ← browser-safe │
 web: builder (teacher)  │ generateDraft(filters), validate(), publish()     │
                         │ getCaseSheet(id)                   ← server only  │
                         └───────┬───────────────────────────┬──────────────┘
                                 │ CaseSheet (+ encounter)   │ CaseSheet → checklist
                                 ▼                           ▼
             Patient Engine (engine/) + Gate (gate/)     Feedback Engine (feedback/)
             persona → session instructions               coverage: fact ids revealed (from
             facts/fallbacks → recall via the gate        gate decisions in the SessionEvent log)
             fact ids → ledger, CoverageEvent ─► Live Coach   + communication rubric (ICE, empathy…)
```
- **Patient Engine:** builds the fact-free character instructions from the chosen persona (`engine/persona/persona-compiler.ts`) and picks the voice. It keeps the ledger by fact id.
- **Gate:** matches the student's question to `triggers` (embeddings), then applies `disclosure`, `minTrust`, the stages and the `fallbacks`. It returns `lay` text and fact ids to `recall`.
- **Feedback Engine:** the checklist is derived from `facts` (weight, critical, acceptedPhrasings) plus `communication` (ICE, the patient's own questions). Coverage = fact ids the gate released, plus topics asked that had no fact (pertinent negatives asked count as covered). The research says to score coverage deterministically from fact ids; an LLM should only assist with communication items, and label them as lower confidence.
- **Live Coach:** consumes `CoverageEvent`s (fact ids revealed, categories untouched) to hint at missing areas.
- **Browser:** only `CaseSummary` (title, persona label, difficulty, system) and `DoorNote`. **Never** `CaseSheet`; there is no endpoint that returns it.

### Module layout (per the `nestjs` skill)
```
apps/api/src/case-engine/
  case-engine.module.ts · case-engine.controller.ts · case-engine.service.ts
  import/         AgentClinic parser and authored draft profiles
  dto/            case-sheet.dto.ts (validates seeds and LLM output), generation-filters.dto.ts
  validation/     case-validators.ts (+ spec): one pure function per rule
  generation/     case-generator.ts (openai structured output), case-critic.ts
  seed/           case-seeder.ts (loads data/cases/*.json on startup or by command; TBD)
```

## Phased plan for Burak
| Phase | Deliverable | Unblocks |
|---|---|---|
| **P0** | Agree `CaseSheet` with Ege. Write **2 seed cases with the same facts and different personas** (Avelios angina: downplaying vs anxious) plus 1 case in another system. Write the validators and the seeder. | Gate + Patient Engine (Ege), "two patients, same disease" criterion |
| **P1** | `getCaseSheet`, `listSummaries`, `getDoorNote`; derived checklist | Feedback Engine, library and door-note screens |
| **P2** | Generation: filters → draft → validators → critic → teacher review in the builder | Nice-to-have teacher tool |
| **P3** | Grounding: RxNav drug check; optional Synthea runs for plausible meds and comorbidities; CHV jargon lexicon | Stronger medical consistency |

3–5 hand-written cases is in line with what published systems validated on (3–8 cases). That's an inference; there's no guideline for it.

## Open questions
- `CaseSheet` contract details with Ege: trust scale, how stages advance, embedding model and when triggers are embedded (on publish, then cached).
- Our own difficulty definition, for example: 1 = forthcoming persona, few `onlyIfAsked` facts; 3 = reserved or distrustful, several trust-gated facts.
- Who reviews generated cases at the hackathon (the teacher role = us)? Is a medical student on the team available to check the seeds?
- Language: English only for now; personas could later vary `languageProficiency` (PatientSim axis).

## Interview sheets (built)
A case (MedQA row or the creation form) is only an overview. `planning/` turns it into the interview sheet the gate runs on:
- `case-brief.ts` builds the input: door note, what the patient knows (the raw MedQA `Patient_Actor` section, or the case's facts) and the hidden diagnosis (only so it stays out of the patient's words). Exam findings and tests are never given.
- `plan-interview.ts` makes one Responses API call (`OPENAI_TEXT_MODEL`, default `gpt-5.5`, reasoning medium, strict JSON schema in `interview-plan.ts`). About 30–75 s and 4k tokens per case.
- `to-interview-sheet.ts` (pure) validates and maps it: each fact must quote its source verbatim and must not name the diagnosis, otherwise it is dropped; the source's opening fact is kept if none survives; a written patient view is kept. Stages → `lay`, phrasings → `triggers`, key → `checklist.critical`.
- Seed cases: `npm run plan:cases -w @ninti/api` writes `data/cases/planned/`, which the service serves instead of the source facts. Created cases are planned before they are saved (`POST /api/cases` waits about 40 s; `PLAN_CREATED_CASES=false` skips it, and a failed plan keeps the form's sheet), because a background plan let a test interview start on the unplanned sheet. Results across the seeds: 9–24 facts per case, every fact traceable (row 131 for Conor: 21).
- **Safe normals:** for everyday topics the source doesn't cover and that can't mislead about the diagnosis or its look-alikes, the planner adds a normal answer as a fact marked `normal: true` ("I sleep fine"). Topics related to the diagnosis stay unsure.
- **Review** (`review-sheet.ts`, Decisions API, one call): report only, run by hand with `npm run plan:cases -w @ninti/api -- --review`; planning no longer calls it. Dropping proved harmful: it removed real clues and harmless normals ("no allergies" in a reflux case), which made the patient sound evasive. `npm run plan:cases -w @ninti/api -- --review` reports; add `--apply` to write; `--no-review` plans without it.
- **Diagnosis-word check** skips family history ("my father had lung cancer" is a clue, not a leak).
- **Quote check** is word-level (every word of 3+ letters of the quote must be in the source); exact substrings dropped valid facts between runs.
- **Created cases** come from `CaseHistory` (plain-text overview sections) instead of symptoms with trigger questions; before planning, each filled section is one fact.
- **Teacher view:** `GET /api/cases/:id/plan` (`CasePlan`) serves the planned facts and tags, never the diagnosis, for the door note's Reveal the case.
- Open: a review step in the builder before a planned case goes live; PML case (002) `pmh.crohn-disease` flagged for a human check (it is a real clue, kept).
