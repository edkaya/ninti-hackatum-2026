# AgentClinic MedQA Extended snapshot

The first ten records are pinned to revision `b6fbe22300e99a267a7ac94eaa465ab552eef741`. The Case Engine validates and converts this snapshot into draft CaseSheets at startup. The source record remains on the server.

- [Pinned dataset](https://github.com/SamuelSchmidgall/AgentClinic/blob/b6fbe22300e99a267a7ac94eaa465ab552eef741/agentclinic_medqa_extended.jsonl)
- [Upstream license](https://github.com/SamuelSchmidgall/AgentClinic/blob/b6fbe22300e99a267a7ac94eaa465ab552eef741/LICENSE.txt)

## Planned interview sheets (`planned/`)
`planned/<caseId>.json` is the interview sheet a reasoning model produced from each seed case (spike 001; `npm run plan:cases -w @ninti/api`). The Case Engine serves it instead of the source facts when present. Every fact quotes its source verbatim; facts that don't, or that name the diagnosis, were dropped by validation. Review a sheet before relying on it in a demo, and re-plan a case by naming it: `npm run plan:cases -w @ninti/api -- avelios-fatigue`.
