# Phase 2 — Development and integration

Milestones 3 and 4 connect the database and API to the browser.

## Request trace

1. The React exam editor collects an existing subject, IST start and end times, hall IDs and student IDs. It converts times to UTC and sends JSON to POST /api/exams.
2. Express checks the configured origin, cookie and current user role. Zod checks the shape, dates and unique IDs. Mongoose resolves every selected record.
3. The scheduling service checks intersecting intervals. Existing start must be before the proposed end and existing end after the proposed start. A shared room or student makes the overlap a clash.
4. The server subtracts blocked desks and verifies usable capacity and per-department limits. It records the scheduled exam and audit entry together.
5. The officer generates a plan. React receives an updated revision, fetches the grid, and displays one hall at a time. Seat indices remain global across the plan for cross-hall swaps.
6. Publication validates the entire layout, inserts indexed seat assignments and locks the exam in one transaction. The personal and public routes select only the relevant student's seat. Reports aggregate the number of occupied and vacant seats.

## Allocation example

A 2 × 3 hall has six positions. The rows below use department codes. Two positions are adjacent only if they share an edge.

| Row | 1 | 2 | 3 |
|---|---|---|---|
| A | CSE | ECE | CSE |
| B | ECE | CSE | ECE |

Swapping A1 and B2 preserves the layout because both students are from CSE. Swapping A1 and A2 creates a vertical conflict with B1. A fourth student from CSE cannot be added even if a non-CSE seat is empty.

The single-department ceiling in a complete grid is half the seats rounded up. With blocked seats the grid is still bipartite. A maximum matching pairs adjacent desks. By the bipartite matching theorem the maximum independent set has as many seats as the usable count minus the number of matched pairs. This ceiling applies per department. The tests compare it with exhaustive enumeration of every nonempty 3 × 3 mask.

The greedy algorithm selects a largest remaining eligible department at each step. A checkerboard fallback tries to place large batches on independent cells. The independent validator checks roster coverage, coordinate order, uniqueness and the neighbours to the left and above each cell. Checking each edge once covers the full room. The search is bounded, so it can report failure for some feasible rosters. For S seats and D departments, the main pass takes O(S × D) time after sorting. Checking a finished grid takes linear time with maps and sets.

## Persistence and permissions

A transaction obtains a shared write gate before evaluating conflicts. A competing writer retries against updated data. The revision field adds protection against browser tabs holding old plans. The gate trades throughput for simpler correctness at campus scale. Published exams have no unlock endpoint.

Passwords use bcryptjs with cost 12. JWTs expire after four hours and include a server-checked version. Registration is admin-controlled. Helmet, restricted origins, HTTP-only same-site cookies, validation and request limits support the role checks. Review these choices with institutional IT before any live use.

## Supporting material

The route matrix is in API.md. The Postman collection checks read access, login, forbidden actions, clashes, capacity, generated grids, swaps, stale revisions, publication locks, downloads and logout against a fresh demo. The report screen uses the MongoDB aggregation framework to group student records by department and count occupied plan seats.
