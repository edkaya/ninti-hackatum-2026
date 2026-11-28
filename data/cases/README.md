# AgentClinic MedQA Extended seed snapshot

This directory contains the first ten rows of AgentClinic's MedQA Extended dataset, pinned to revision `b6fbe22300e99a267a7ac94eaa465ab552eef741`. They are imported as drafts. See the upstream dataset and repository license.

- [Pinned dataset](https://github.com/SamuelSchmidgall/AgentClinic/blob/b6fbe22300e99a267a7ac94eaa465ab552eef741/agentclinic_medqa_extended.jsonl)
- [Upstream license](https://github.com/SamuelSchmidgall/AgentClinic/blob/b6fbe22300e99a267a7ac94eaa465ab552eef741/LICENSE.txt)

Run the importer from the repository root with Node 26.

```text
node scripts/import-medqa.mjs data/cases/agentclinic-medqa-extended.first-ten.jsonl b6fbe22300e99a267a7ac94eaa465ab552eef741
```
