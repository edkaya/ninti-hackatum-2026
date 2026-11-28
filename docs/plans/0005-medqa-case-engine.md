# 0005: MedQA Case Engine and consultation routes

The browser opens one of the first ten pinned MedQA records and the existing Patient Engine recalls only that case's permitted facts.

1. Validate the source snapshot and convert the records to the existing CaseSheet contract. Author a small set of lay facts and question triggers per record. Keep the original source server-side.
2. Make CaseEngineService serve the existing fixture and the ten imports. Resolve the case for each voice session through EngineService and preserve configured default calls.
3. Restore the case library and case-specific consultation links. Verify the imported cases, browser projections, routing and existing gate behaviour without opening a paid call.

This uses local seeds until the storage decision. The core gate and sideband design stay in place.

Implemented and verified with API type checking, API unit and integration tests, frontend route tests, and a production web build. Live Realtime audio was not exercised.
