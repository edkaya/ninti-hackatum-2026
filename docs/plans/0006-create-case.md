# 0006: Create a practice case

Add a case form to the library. Validate the request, persist a draft as a local case file, return a safe summary, and use the existing Patient Engine to run it. The author supplies the patient's answer and matching prompts for each symptom. The diagnosis remains in server-only metadata.

This basic authoring flow uses local JSON storage while the database decision is pending. It adds no generated content or publication workflow.

Implemented. API validation, catalog integration, Patient Engine recall, and the frontend creation flow are covered by tests. The web production build passes.
