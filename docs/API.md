# SeatWise REST API

The base URL for the local demo is `http://127.0.0.1:4000/api`. Send JSON bodies with Content-Type application/json, including an empty object for actions that take no values. Use the session cookie set during sign-in. All identifiers are UUID strings supplied by the service. Errors contain an error string. The client uses Indian local time and transmits UTC ISO timestamps.

## Authentication and access

| Method and route | Role | Body or result |
|---|---|---|
| GET /session | Anyone | Current user or null plus a demo flag |
| POST /lookup | Anyone | Send roll. Receive published subject, time, hall, floor, building and seat. Unknown rolls return an empty list. |
| POST /auth/login | Anyone | Send email and password. Receive user and a four-hour HTTP-only session cookie. |
| POST /auth/logout | Anyone | Send {}. Revoke all sessions for the signed-in user. |
| POST /auth/password | Signed in | Send current and password. Revokes existing sessions. |
| POST /auth/register | Super Admin | Send name, email, password and role. Student role requires studentId. The student record supplies the final name. |
| GET /users | Super Admin | Accounts without password hashes |
| DELETE /users/:id | Super Admin | Send {}. Revoke a non-admin account, retaining the student record. |
| GET /student/timetable | Student | Student and exam entries. Unpublished assignments omit seat and room. |
| GET /student/timetable.csv | Student | Full timetable, including pending entries |
| GET /student/ticket.pdf | Student | Only published assignments. Returns 404 if none exist. |

## Staff records

Both staff roles have GET /resource, GET /resource/:id, POST /resource, PUT /resource/:id and DELETE /resource/:id. POST returns 201 with the new _id. PUT expects all editable fields. Send {} on DELETE except for exams. On exam changes and deletion, include the current revision.

| Resource | Write fields |
|---|---|
| students | roll, name, department, semester (integer 1–12) |
| subjects | code, name |
| buildings | name |
| floors | name, buildingId |
| halls | name, floorId, rows, cols, blocked (optional list of seat labels such as ["A2"]) |
| exams | subjectId, start, end, studentIds, hallIds |

Hall dimensions must be between 1 and 26. Each blocked seat must be unique, lie inside the hall and leave at least one usable position. Full PUT requests should preserve the existing blocked list or explicitly reset it.

Roll, department and subject codes are uppercased. Allowed characters are letters, digits, underscores and hyphens. Replace sample identifiers with IDs from the corresponding list requests.

```json
{
  "subjectId": "c817af80-43b3-48d9-8a78-9062fafc034d",
  "start": "2026-12-26T04:30:00.000Z",
  "end": "2026-12-26T07:30:00.000Z",
  "studentIds": ["60e8e66b-da5b-42d3-bfa2-89d86fb8a6cf"],
  "hallIds": ["b622ec0f-d028-43d7-b234-e1503744d7f7"]
}
```

## Staff planning and reporting

Read the current exam revision before each write. All plan actions use POST and return updated status and revision. Indices are zero-based offsets in the entire plan's seats array, including empty and blocked positions. The same A1 label can appear in several halls.

| Route | Parameters and result |
|---|---|
| POST /exams/:id/allocate | Send revision. Create a Draft from Scheduled. |
| GET /exams/:id/plan | Get physical slots including hallId, row, col, blocked and nullable studentId. |
| POST /exams/:id/swap | Send revision, first and second. Swap seats or move to a vacancy. A blocked position returns 422. |
| POST /exams/:id/discard | Send revision. Remove Draft and return to Scheduled. |
| POST /exams/:id/publish | Send revision. Recheck the grid, write indexed assignments and lock it. |
| GET /exams/:id/export/:format | Download pdf, csv or xlsx for a draft or a published plan. |
| GET /reports | MongoDB department counts and occupancy by generated plan |
| GET /audit | Latest 200 changes, newest first |

## Handling failures

| HTTP | Meaning and action |
|---|---|
| 400 | A required value, ID, date or payload is invalid. Correct the form. |
| 401 | Sign in again. |
| 403 | Check the role and application origin. |
| 404 | The target, plan or published ticket does not exist. |
| 409 | Check the explanation for a clash, protected record, duplicate or stale revision. Refresh before retrying. |
| 415 | Set the JSON content type and send a JSON body. |
| 422 | Fix invalid dates, selection or layout constraints. |
| 429 | Wait for the per-minute limit to reset. |
