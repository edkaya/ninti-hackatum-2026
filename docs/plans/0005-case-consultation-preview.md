# 0005: Case cards and consultation preview

Status: implemented.

- Show draft case cards and the selected door note in the consultation room. Lock selection during connection and consultation.
- Send the case ID with the audio offer. Use the assigned avatar and voice, and disclose a small set of curated lay answers through transcript-triggered replies.
- Add an opt-in local debug endpoint and panel for the full selected record. Verify that ordinary case APIs and voice prompts exclude private source evidence.

The draft consultation uses simple question matching while the Patient Engine and Gate Engine are pending.

The preview loads the first ten records from the pinned dataset, each with an assigned avatar and curated replies.
