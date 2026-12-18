# Release and iteration history

## Release 1.1 and the submitted Sprint 2 baseline

Luminate records two historical sprint submissions. Iteration 1 was due October 25, 2026. Iteration 2 was due November 29, 2026. The November 21 Progress Report preceded the Sprint 2 submission and recorded **32 active User Stories implemented and 150 acceptance-criteria groups passed** based on team validation. The later repository review identified US-018 AC3 as a known gap. That finding does not change the historical report. The November 29 source ZIP has a separate, byte-verified [Sprint 2 baseline](release-2.1.md#verified-snapshots).

| Historical iteration | Tasks | Estimated person-hours | Recorded actual person-hours |
| --- | ---: | ---: | ---: |
| Iteration 1 | 175 | 210.65 | 165.449 |
| Iteration 2 | 120 | 88.50 | 75.320 |
| Total | 295 | 299.15 | 240.769 |

The submitted report reconciled these totals to the task-tracking workbook with no missing actual hours. The [task register](../05_sprint_1_%262/task_disaggregation.md) separates the historical planning snapshot from current results. The [final Excel workbook](../05_sprint_1_%262/task_disaggregation_final.xlsx) is authoritative for recorded actual effort.

The Sprint 2 Complexity Features submission recorded web and mobile browser access, cloud-hosted data and computation, and implementation challenges in matching, filtering, MFA and realtime collaboration. The application is a responsive website. Native mobile apps are outside the original scope.

## Release 2.1 plans and recorded work

The Final Technical Report was submitted December 13, 2026. The rubric requested plans for Iterations 3 and 4 even though the course listed two sprint submissions. Week 13 guidance allowed fixes and reliability improvements after Iteration 2 and allowed the demonstration build to follow the report deadline. The submitted plan proposed **December 14** for Iteration 3 and **December 15 before 12:30 PM EST** for Iteration 4, based on the demonstration booking then in effect. The later booking was **December 18, 2026 at 10:00 AM EST**. December 18 also remained the official Luminate submission date. Dates below are EST.

| Submitted plan | Proposed person-hours | Release record | Recorded date | Recorded actual person-hours |
| --- | ---: | --- | --- | ---: |
| 3.1 Atomic application quota | 3.0 | Implemented under [#459](https://github.com/comp313-g1/HackMatch/issues/459). | Dec 14 | 0.42 |
| 3.2 Focused quota regression | 2.0 | PostgreSQL concurrency and quota verification under [#460](https://github.com/comp313-g1/HackMatch/issues/460). | Dec 14 | 0.47 |
| 3.3 Conditional recommendation fallback | 1.5 | Implemented under [#461](https://github.com/comp313-g1/HackMatch/issues/461). | Dec 14 | 0.50 |
| Added after the report | No original estimate | Password sign-in recovery under [#462](https://github.com/comp313-g1/HackMatch/issues/462). Issue estimate 1.0 h. | Dec 14 | 1.00 |
| 4.1 Recruitment and roster validation | 1.5 | Manual validation under [#463](https://github.com/comp313-g1/HackMatch/issues/463). | Dec 14 | 1.47 |
| 4.2 Accessibility and mobile web | 1.0 | Browser verification and corrections under [#464](https://github.com/comp313-g1/HackMatch/issues/464). | Dec 17 | 0.92 |
| 4.3 Deployment verification | 1.0 | [#465](https://github.com/comp313-g1/HackMatch/issues/465) cancelled as a standalone task. Checks moved to final integration. | Dec 17 cancellation | 0.00 |
| 4.4 Sprint 2 comparison | 1.0 | Baseline and candidate verified under [#466](https://github.com/comp313-g1/HackMatch/issues/466). | Dec 17 | 0.35 |
| 4.5 Demonstration preparation | 0.5 | Demonstration sequence and visual evidence delivered under #466. Standalone rehearsal completion is unverified. | Dec 17 evidence | Unrecorded separately |
| Added documentation task | No original estimate | Nine report diagrams indexed under [#467](https://github.com/comp313-g1/HackMatch/issues/467). Issue estimate 0.5 h. | Dec 17 | 0.30 |
| Added documentation task | No original estimate | Repository documentation synchronized under [#468](https://github.com/comp313-g1/HackMatch/issues/468). Issue estimate 1.0 h. | Dec 17 | 0.33 |
| Added documentation task | No original estimate | Workbook and Markdown task register finalized under [#469](https://github.com/comp313-g1/HackMatch/issues/469). Issue estimate 0.5 h. | 2026-12-17 | 0.300 |

The submitted estimates were 5.0 core hours for Iteration 3 and 5.0 core hours for Iteration 4, or 11.5 hours across both if the conditional recommendation task was included. Individual proposed assignments were unconfirmed at the report cutoff. The table uses workbook actuals, including 1.47 hours recorded for #463. Iteration 4 retains #465’s original estimate and zero actual effort. Release 2.1 totals 14.00 original estimated hours, 13.00 after cancellation and 6.060 recorded actual hours. See the [reconciled task totals](../05_sprint_1_%262/task_disaggregation.md#current-workbook-totals). Optional identity verification remained deferred unless availability was confirmed. See the [release traceability table](release-2.1.md#completed-changes-and-verification) for contributor and commit evidence.

The release branch records product work on December 14 and December 17. December 14 also has recruitment validation evidence. December 17 has report-diagram publishing, accessibility verification, and the snapshot comparison. No additional release-line development was verified for November 24–December 13 or December 15–16 in the reviewed evidence. The November 29 and December 13 submissions are dated academic milestones. [Comparison evidence and chronology](https://github.com/comp313-g1/HackMatch/issues/466#issuecomment-7825222597)
