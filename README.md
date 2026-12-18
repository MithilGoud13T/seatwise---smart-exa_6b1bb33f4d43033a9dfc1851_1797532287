# SeatWise

SeatWise is a MERN examination seating project for one campus. Start with the demo, try one swap, then trace the request from React to MongoDB. All included identities and exam records are fictional.

## 1. Start the demo in VS Code

1. Extract the ZIP completely. Open the **SeatWise** folder containing `package.json` using **File → Open Folder**.
2. Open **Terminal → New Terminal**. On Windows select **Command Prompt** if PowerShell blocks npm.ps1.
3. Use Node.js 22.13 or newer. This project was tested with Node 24. Run these commands one at a time.

```sh
node --version
npm --version
npm ci
npm run demo
```

Wait for the line saying **SeatWise demo ready**. Open [http://127.0.0.1:4000](http://127.0.0.1:4000) exactly as printed. The app checks the browser origin, so keep the same host and port. Leave the terminal running. Stop it with Ctrl+C.

The first run needs internet to install dependencies and download a MongoDB server binary for your OS. The demo starts a temporary one-member replica set on the loopback interface and builds React. It does not connect to a shared database. All demo changes disappear on shutdown. If MongoDB downloads are blocked, use an installed compatible mongod via the MONGOMS_SYSTEM_BINARY environment variable or follow section 4.

| Access | Demo sign-in or lookup | Try this |
|---|---|---|
| Public | 23CSE001 | Check the published Operating Systems seat. |
| Super Admin | admin@seatwise.test | Open Accounts and link a student to a roll number. |
| Officer | officer@seatwise.test | Review the Software Engineering draft. |
| Student | student@seatwise.test | Check assignments and download a ticket or timetable. |

All three demo accounts use `SeatWise!26`. **Sign in** also has buttons that fill the sample credentials. Never reuse these passwords. Local demo mode is for fictional data only.

## 2. Your first exercise

1. Look up **23CSE001**. At the start you should see only Operating Systems.
2. Sign in as **Officer**. Open **Seat planner**. The Software Engineering draft is selected automatically.
3. In hall S-101 choose **A1** and **A3**, then **Swap seats → Confirm swap**. The proposed change would put two EEE students beside each other vertically. Read the rejection, cancel and clear your selection.
4. Select **A1** and **A5**. Both belong to CSE. Confirm this valid swap. Check that 23CSE001 moved to A5.
5. Select **Publish plan** and confirm. Swaps are now disabled. Sign out and search for **23CSE001** again. Verify the new Software Engineering entry.
6. Sign in as the student. Compare the hall ticket with the public result. Now explain why a published plan must be protected by the server even if the browser disables its buttons.

The accompanying video takes a different path. It creates a new Data Structures exam with W-101 and M-201 and demonstrates both clash detection and publication.

## 3. Develop and test

| Command | Purpose |
|---|---|
| `npm run dev` | Temporary demo database with Vite at http://127.0.0.1:5173 and the Express API on port 4000. React edits refresh in the browser. Restart after changing server code. |
| `npm test` | Run algorithm and HTTP integration tests in a separate temporary database. |
| `node --test tests/allocation.test.js` | Run only the seat rules, without a database. |
| `npm run build` | Compile the browser app into client/dist. |
| `npm run setup` | Create the first administrator in the configured database. Run once. |
| `npm start` | Serve the built client and API against the configured database. |

Run one app mode at a time. To check the API manually, start a fresh demo and import **docs/SeatWise.postman_collection.json** in Postman. Run the requests in order with cookies enabled. The checks expect the original seed data and publish the seeded Database Management Systems exam. Use a fresh temporary demo for each run. With the server running, the equivalent command is `npx newman run docs/SeatWise.postman_collection.json`.

### Where to start reading the code

| Question | File and function |
|---|---|
| How does React decide what to show? | client/src/main.jsx, App and Workspace |
| How do forms send JSON? | client/src/Records.jsx, Editor and client/src/common.jsx, api |
| How are exams checked? | server/scheduling.js, validateSchedule |
| How does the seat grid work? | server/allocation.js, grid, allocate and validate |
| What happens when I click a seat? | client/src/Planner.jsx, select and confirm |
| Who is permitted to publish? | server/app.js, roles and the exam action routes |
| How are updates saved together? | server/models.js, transaction and server/scheduling.js, changePlan |
| How is a ticket generated? | server/scheduling.js, timetable and server/exports.js, ticket |

### A simple first code change

In client/src/Planner.jsx, find the text that displays the hall count and total seats. Add a vacant count using `total - exam.studentIds.length`. Run the dev server, then verify the draft's 56 candidates in 60 seats give four vacancies. Verify a full exam gives zero. Keep capacity enforcement on the server.

## 4. Keep your data between runs

Use MongoDB Atlas with an application database user, or a local replica set. Multi-document transactions require replica-set support. A standalone mongod is insufficient. Back up existing data first and give this project a dedicated empty database.

1. Copy `.env.example` to `.env` in this folder. Example in PowerShell: `Copy-Item .env.example .env`.
2. Set MONGODB_URI with the database name, ADMIN_EMAIL and an initial ADMIN_PASSWORD of 10–72 bytes. Choose a unique password and quote values containing #. Never commit .env.
3. Generate a JWT secret with the command below and paste its output into JWT_SECRET. The value must remain secret.

```sh
node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"
```

4. Run `npm run setup` once. Remove ADMIN_PASSWORD from .env after successful setup. Then run `npm run build` and `npm start`.
5. Open http://127.0.0.1:4000 and sign in with your administrator credentials. Add a building, a floor and a hall in that order. Create students and subjects. Register student accounts against existing records. Create an exam with a roster and one or more halls.
6. When restarting later, run `npm start`. Rebuild first if React changed. This mode has no demo accounts.

The project binds to loopback. A hosted deployment needs an HTTPS reverse proxy, an exact HTTPS APP_ORIGIN and NODE_ENV=production. Review privacy, retention, shared rate limits, proxy trust, backups, account recovery, audit access and dependency updates before using real student data. Roll numbers can be guessed. Disable public lookup or add institution-approved verification if required.

## 5. Blocked desks and publication

On **Campus & halls → Halls**, add a hall. For a 1 × 3 room enter A2 under **Blocked seats**. Two desks remain. Schedule two CSE students in this hall. A1 and A3 can both be occupied because the blocked desk lies between them. The planner keeps A2 visible, disables selection and marks the position as Blocked on exports. Use comma-separated labels such as A1, B3 in a larger room. Correct the hall before booking it. Referenced halls cannot be edited.

During publication, MongoDB writes one indexed assignment per occupied position along with the locked plan, exam revision and audit record. Existing published plans from the previous release can be read from their embedded seats.

## 6. Project material

- [API reference](docs/API.md) explains routes, requests and responses.
- [Seven-day team plan](docs/Team-plan.md) divides work between four to six contributors.
- [Phase 1](docs/Phase-1-Planning.md), [Phase 2](docs/Phase-2-Development.md) and [Phase 3](docs/Phase-3-Testing.md) are editable Markdown reports. Transfer them to institutional templates if your college supplies those later.
- **docs/screens** contains desktop and mobile screenshots. **docs/sample-exports** contains real downloads from the fictional demonstration.
- The project report and captioned video are separate deliverables. The verification folder contains the output of the local checks. The 21 automated tests and 32 Postman requests ran on fictional data.

## Scope and constraints

An exam has one subject, an explicit student roster and exclusive use of the selected halls for the chosen time. The officer chooses eligible candidates. The program does not infer course registrations from a college ERP. It supports rectangular rooms with optional blocked desks and checks immediate horizontal and vertical neighbours. Diagonals are allowed. Times are entered and displayed in India Standard Time.

The planner tries a greedy layout and checkerboard alternatives. It validates every saved layout, but it can miss a feasible arrangement. Unsuccessful attempts do not write partial plans. Change the hall selection or roster and try again. Limits are 3,000 candidates, 50 halls and 10,000 selected seats per exam. Halls have 1–26 rows and columns. These are input limits, not load-test results.

Records used by an exam are protected from edits and removal. A scheduled exam can be edited or deleted. Discarding a draft keeps its reservation. Published assignments cannot be unlocked through the app. A future version should support audited corrections, enrolment imports, accessible placement preferences and historical snapshots. The PDF generator uses standard Latin fonts. Check names in other scripts and add embedded fonts before deploying for multilingual records.
