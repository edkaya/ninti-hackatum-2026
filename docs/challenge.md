# Challenge: Virtual Patient (HackaTUM, November 2026, by Avelios)

Avelios builds an AI-native operating system for hospitals (Munich, 300+ employees).

## Problem
Simulated-patient actors are the bottleneck in medical training. Many students need to practise history-taking and breaking bad news. Trained actors are paid by the hour and hard to schedule, slots are few, and students arrive nervous. What's missing is practice on demand: as often as you want, at 11 pm, with no one watching.

## Goal
Build a virtual patient students can actually talk to:
1. A medical background story (symptoms, past illnesses, medication, life story)
2. A distinct personality (anxious, chatty, downplaying…)
3. A conversation that flows like talking to a person, not filling in a form

## Key behaviour
Patients rarely say everything up front.

| Student asks | Patient says | Really |
|---|---|---|
| "What brings you in?" | "Just a bit tired lately" | chest tightness on stairs since Tuesday |
| "Any medication?" | "Nothing special" | blood-pressure tablets, often forgotten |
| "Do you smoke?" | "Now and then" | 20 a day for 30 years |

Patients use lay language ("tightness on the stairs", not "exertional angina"), show personality without stating it, and give facts only when asked.

## Hard parts (named by Avelios)
1. **Latency.** Every stage adds delay, and long pauses break the illusion.
2. **Selective disclosure.** The patient knows everything but reveals a fact only when asked, in lay language.
3. **Consistency.** No invented symptoms and no contradictions, even 15 minutes in.
4. **Turn-taking.** Students interrupt, pause, think aloud, and change topic mid-sentence.
5. **Evaluation.** Show that the patient behaves correctly beyond one lucky demo run.

## Avelios tips
- Speak like a patient.
- Fix the patient's facts up front.
- Measure latency end to end from the first prototype.
- API keys are capped, so test cheaply and cache.
- Plan for a loud room: headset mic, backup video, text fallback.
- Cut scope on day one.

## Requirements
**Must have**
- Believable medical background story
- English (speaks and understands)
- Distinct personality with emotion in the voice
- Flowing conversation that reveals facts only when asked
- A working demo (recording or live)

**Nice to have:** structured patient-history extraction · feedback for the student · a tool for teachers to create patients · avatar or facial expressions

**Not needed:** login/user management/polished UI · every medical specialty · business plan or pitch slides

## Judging
- **Naturalness:** fast, stays in character
- **Medical consistency:** no invented or contradictory facts
- **Personality:** two patients with the same disease feel different
- **A demo that works**

## Resources
- Avelios can provide an OpenAI API key with capped usage. Request it via Discord with team name, members and contact person.
- Mentors are on site all weekend.
