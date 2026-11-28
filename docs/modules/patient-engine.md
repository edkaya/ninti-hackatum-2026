# Patient Engine

**Owner:** Ege Dogu Kaya · **Code:** `apps/api/src/engine/`

Owns the session state. It holds the case, tracks trust and mood, briefs the voice model on each turn, and checks what was said.

## Responsibilities
1. **Load the case** from the Case Engine and keep it server-side as the single source of truth. It never goes to the client or, in full, to the voice model.
2. **Set up the persona.** Write the voice model's starting instructions: who the patient is, how they talk, and only the facts they would volunteer.
3. **Read each question** and pass the transcript to the [Gate Engine](gate-engine.md).
4. **Update trust and mood.** Empathy raises trust. Jargon, rushing and interruptions lower it.
5. **Decide what to reveal** by calling the gate.
6. **Brief the reply.** The **prompt composer** is plain code with no LLM call. It turns the gate decision into per-turn instructions: newly allowed facts in lay wording, the ledger, mood, delivery notes, and the length rule (1–3 sentences).
7. **Check the answer.** The **verifier** runs off the critical path. It confirms which facts were said and heard, and flags invented claims.
8. **Keep the ledger:** revealed facts plus harmless improvised details ("I blame the steering wheel"), so the patient stays consistent.
9. **Share results:**
   - `MoodEvent` → Avatar
   - `CoverageEvent` → Live Coach panel
   - every turn → session log (`SessionEvent`) → Feedback Engine

## Critical path vs off path
| Critical path (adds to latency) | Off path |
|---|---|
| trust/mood update, gate call, prompt composer | verifier, logging, coverage events |

## Open questions
- Trust/mood model (scales, update amounts): TBD
- Verifier model and method: TBD
