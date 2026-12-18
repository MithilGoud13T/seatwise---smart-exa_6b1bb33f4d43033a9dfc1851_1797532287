# Phase 3 — Testing and demonstration

Milestones 5 and 6 cover validation, review, reporting and demonstration. The results below refer to the supplied development build with synthetic data.

| Area | Check and result |
|---|---|
| Automated tests | 21 passed using node:test and Supertest, including 7 seating tests and 14 integration tests. |
| API collection | Newman ran 32 Postman requests with 59 passing assertions on a fresh demo. |
| Race conditions | Two simultaneous requests for the same free slot returned one success and one conflict. A stale publication revision was rejected. |
| Browser workflow | Chromium completed the public, admin, officer and student flows. Desktop and 390-pixel mobile layouts were inspected. |
| Persistence | An empty test replica set accepted the first administrator. A building created through the API retained its ID after restarting Express against the same database. |
| Downloads | The sample CSV, Excel workbook and PDF chart were downloaded. The ticket and public view placed the sample roll in W-101, A5 after the valid swap. |

## Blocked seats and final assignments

A 1 × 3 test room with A2 blocked retained its labels and seated two CSE students in A1 and A3. An attempt to swap into A2 returned 422. The report counted two usable positions. For all 511 nonempty arrangements of a 3 × 3 room, an independent enumeration agreed with the per-department limit. The publication check matched each indexed record against the final embedded slot and revision.

## Issues resolved

The first negative swap test assumed any swap between adjacent seats must fail. A valid layout disproved this assumption. The revised test deliberately selects a student from the same department as the target's remaining neighbour and verifies that the rejected request preserves the original database state.

The department selector clipped its text and matching seats could fall outside the mobile viewport. The selector now keeps its width. Search scrolls the active match into view.

## Demonstration sequence

1. Start a fresh demo. Look up 23CSE001 and sign in as Super Admin.
2. Search the student, add CS305 Data Structures and create West Block, First floor and W-101 with six rows and eight columns. Review the account form.
3. Sign out and sign in as Officer. Select W-101 first, then M-201. Choose all 96 students. Try the Operating Systems slot to trigger a student clash.
4. Choose a free date, save and generate the draft. Filter by ECE and search for 23CSE023 across halls. Clear the filter and return to W-101.
5. Demonstrate the rejected A1/A6 swap. Cancel and clear. Swap A1/A5 and confirm. Publish. Verify that seats can no longer be changed.
6. Download the chart in three formats. Open Reports and Audit log. Sign in as Student and download the hall ticket. Confirm A5 in the ticket and the public lookup.

## Further validation

No college database, production network or external hosting was used. Load tests, separate browser engines, a full accessibility audit, recovery drills and independent security review remain open. The video uses captions without narration. The video includes both the student timetable CSV and the ticket download.
