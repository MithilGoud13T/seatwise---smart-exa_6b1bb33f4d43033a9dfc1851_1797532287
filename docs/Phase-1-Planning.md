# Phase 1 — Planning and design

Milestones 1 and 2 cover the requirements, access rules and data design. This report follows the project brief. An institutional reporting template was unavailable.

## Problem and scope

Manual assignment can give one student overlapping exams, reserve one hall twice or seat two classmates together. SeatWise maintains one campus schedule. Staff choose subjects, candidates and halls, review the generated layout, then publish a version that students can trust.

## Software requirements specification

| ID | Required behaviour | Acceptance check |
|---|---|---|
| F1 | The Super Admin registers and revokes officer and student accounts. | A student has one linked record. Officers cannot create accounts. |
| F2 | Both staff roles maintain academic records and the building, floor and hall hierarchy. | Missing parents, invalid blocked positions, duplicate identifiers and removal of referenced records fail. |
| F3 | Each exam has a subject, time range, explicit candidate roster and halls. | Overlapping intervals sharing a student or hall fail. Back-to-back intervals pass. |
| F4 | Every candidate gets one physical seat. | No duplicates, missing candidates, ineligible assignments or adjacent equal departments. |
| F5 | Staff review, search, filter, swap, discard or publish a draft. | A stale revision, invalid swap or change after publication fails. |
| F6 | A student sees their own timetable and downloads the published ticket and timetable CSV. | Draft seats never reach the student. |
| F7 | An exact public roll search returns published locations, exam times and subjects. | Responses contain no student name, email, roll or internal IDs. |
| F8 | Staff review totals, audit changes and download charts. | PDF, CSV and Excel reflect the selected plan and status. |

## Quality requirements

- The screen must remain navigable on mobile. Wide tables and seat grids scroll within their panels. Department codes remain visible alongside colour.
- The server must check permissions, input shape and relationships. Only a password hash is stored. Changing a password or revoking access must invalidate the old session.
- Schedule checks, seat updates and their audit events commit together. Rejected requests must leave existing plans intact.
- Display local exam times in IST, store timestamps in UTC and use a single seat label convention across every output.

## Relationships and interface flow

A building contains floors and a floor contains halls. An exam refers to one subject, many students and many halls. Each exam has at most one allocation plan. Slots include blocked desks. Publication creates a separate indexed record for each occupied position. Logged changes identify the staff member and target. See server/models.js for the schema and docs/screens for the interfaces.

Public lookup starts at the home screen. Sign-in routes staff to the dashboard and students to their own timetable. Only the Super Admin sees Accounts. The exam form leads to the planner. Publishing makes the final locations available in the student and public views.

## Decisions for the institution

Confirm whether the public lookup needs a second factor, whether diagonal adjacency is acceptable, and who may authorise a correction after publication. A correction process is outside this version.
