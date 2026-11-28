# 0004: AgentClinic Case Engine starter

Status: implemented. Owner: Burak Ayaz.

## Goal

Import the first three MedQA Extended records as draft cases and serve their summary and door note through the Case Engine.

## Implementation

1. Pin the source revision and store the three source rows locally. Parse JSONL, validate the input shape and preserve the source row and clinical evidence.
2. Register the Nest module and expose explicit summary and door-note projections. Keep the diagnosis, exam, tests and candidate facts inside the backend.
3. Verify malformed input, stable IDs, unknown history, infant demographics and safe public projections. Provide a CLI that emits structured draft cases.

The database, publication workflow and voice integration follow the shared Case contract and storage decisions. This starter reads a fixed local snapshot. Draft facts need review before they can drive disclosure or scoring.

Verification: API type check, 74 unit tests and 5 end-to-end tests passed. The CLI parsed all 215 records at the pinned source revision. The initial API loaded three cases. The consultation preview was later expanded to the first ten.
