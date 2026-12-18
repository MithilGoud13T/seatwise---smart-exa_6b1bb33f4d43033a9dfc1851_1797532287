# Seven-day development and review plan

The brief mentions one week and also places six milestones across three weeks. This is a proposed seven-day team sprint using the supplied implementation. If your college follows the longer schedule, use the three phase reports in order, one per week. Record actual contributors and dates in your own submission.

| Day | Owner and activity | Evidence before moving on |
|---|---|---|
| 1 | Everyone runs the demo. Agree on roles, allowed neighbours and what the public can see. Read Phase 1. | Explain why three CSE students cannot sit in a single 2 × 2 room. |
| 2 | Members 1 and 2 trace the models and sign-in. Members 3 and 4 inspect the React records and planner. | Create one building, floor, hall, student and account. Show a student receives 403 for the staff roster. |
| 3 | Members 1 and 3 create exams and check time boundaries. Member 2 tests the seat algorithm. Member 4 reviews student data visibility. | Reproduce a student clash and a hall clash separately. Save a session exactly when another ends. |
| 4 | Members 2 and 3 connect the roster, seat selection and revision handling. | Show an invalid swap leaves the plan unchanged. Prove two browser sessions cannot overwrite a newer plan. |
| 5 | Members 1 and 4 check downloads, publication and the public lookup. | Compare one roll and seat in the planner, student view, public result, ticket and export. |
| 6 | Everyone runs tests and fixes one issue or adds a regression test. Capture fresh screenshots. | Show test output, one rejected action, the expected reason and a successful retry. |
| 7 | Everyone rehearses the demo, explains their own code and reviews the report. | Start from a fresh checkout, reproduce the result and list known limits honestly. |

## Suggested responsibilities

| Contributor | Main responsibility | Explain during evaluation |
|---|---|---|
| 1 | API, authentication, MongoDB, access control | Why a role check belongs on the server |
| 2 | Scheduling and allocation | Why a count of free chairs can still be misleading |
| 3 | Staff React UI and forms | How selected halls and student IDs reach the API |
| 4 | Student portal, lookup, exports and testing | How pending and published assignments differ |
| 5, if available | Integration and Postman tests | How to reproduce a stale revision |
| 6, if available | Accessibility, documentation and recording | How to repeat the demonstration from a clean install |

For a four-person team, share integration tests and presentation work. Review each other's changes before merging. Do not place real credentials or institutional records in the repository or demonstration.

## Evaluation checklist

- **Backend and database, 30%**. Trace an exam write from Zod validation through the transaction to MongoDB. Explain how the two time-range indexes support conflict queries.
- **React and usability, 25%**. Demonstrate a department filter, a cross-hall search and mobile navigation.
- **Authentication and permissions, 20%**. Show the different roles, an API denial and account revocation.
- **Integration and advanced features, 15%**. Verify the final seat in every view and explain the aggregation pipeline.
- **Code quality and problem solving, 10%**. Run the test suite. Explain one corrected test assumption and one remaining limitation.
