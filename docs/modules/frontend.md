# Frontend

The Angular shell has a light breadcrumb header and a collapsible left sidebar. The sidebar links to **Cases** and shows the current session step. A chevron opens or closes the sidebar. On narrow screens it opens as a drawer. The Ninti logo appears in the shell and the browser tab.

| Route | Behaviour |
|---|---|
| `/cases` | Lists the catalog from `GET /api/cases`, with a case creation dialog and deletion in each case’s settings. The home route redirects here. |
| `/consultation/:caseId` | Shows the selected case’s public door note, a **Personality** choice (7, case default preselected, `?personality=` preselects another) and an **Avatar** choice (only avatars that fit the case), with a portrait that follows the avatar. The bare `/consultation` route opens the configured patient. |
| `/interview/:caseId` | Shows the live avatar, microphone controls, notes, checklist and optional general prompts. The notes and help rail becomes a drawer on smaller screens. The configured patient uses `/interview`. |
| `/feedback` | Shows the finished attempt's notes, topics the student marked, and questions to try next time. An attempt lives in memory until the next attempt or browser refresh. Automated assessment awaits the Feedback Engine. |

`core/attempt/` owns the in-memory attempt. The voice flow stays in `core/realtime/` and the avatar viewer stays in `core/avatar/`. The chosen case, personality and avatar travel from the door note into the attempt and the call offer. Feedback shows the personality played and offers **Try again as…** for the others. The frontend displays only the public `PatientSummary`.

PrimeNG 22 uses the local Aura preset in `ninti-preset.ts`. Without a configured vendor license, PrimeUI reports a notice. The vendor accepts a license through `providePrimeNG`, and this repo currently keeps keys server-side. The deployment setup for a team license is pending. [PrimeNG license setup](https://blog.primeui.dev/blog/setting-up-a-primeui-license-key/)
