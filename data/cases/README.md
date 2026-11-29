# AgentClinic MedQA Extended snapshot

`agentclinic-medqa-extended.selected.jsonl` holds the six dataset rows the seed library uses (1, 5, 6, 9, 10 and 131), pinned to revision `b6fbe22300e99a267a7ac94eaa465ab552eef741`. The planner (`npm run plan:cases -w @ninti/api`) reads them with their draft profiles; the API serves only the planned sheets. The source record remains on the server.

- [Pinned dataset](https://github.com/SamuelSchmidgall/AgentClinic/blob/b6fbe22300e99a267a7ac94eaa465ab552eef741/agentclinic_medqa_extended.jsonl)
- [Upstream license](https://github.com/SamuelSchmidgall/AgentClinic/blob/b6fbe22300e99a267a7ac94eaa465ab552eef741/LICENSE.txt)

## Planned interview sheets (`planned/`)
`planned/<caseId>.json` is the interview sheet a reasoning model produced from each seed case (spike 001; `npm run plan:cases -w @ninti/api`). These 7 files are the seed library: the API inserts any missing one into Postgres at startup. Each has its own avatar. Every fact quotes its source verbatim; facts that don't, or that name the diagnosis, were dropped by validation. Review a sheet before relying on it in a demo, and re-plan a case by naming it: `npm run plan:cases -w @ninti/api -- avelios-fatigue`.
