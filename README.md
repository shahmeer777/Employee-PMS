# Employee Performance Management System

An HR course project that follows an employee from setting a goal to receiving a final review. The workspace uses fictional records to show how work results, attendance and feedback contribute to a rating.

## Features

- **Employee directory** — Find a person’s department, job title, reporting manager and review history.
- **Attendance and leave** — Record full days, half days, late arrivals and absences. Check sick and casual leave balances.
- **Goals and targets** — Set a measurable target, enter the actual result and track progress over time.
- **Check-ins and improvement plans** — Record feedback, agree on a follow-up and give it an owner and due date.
- **Dashboard and reports** — Compare departments, find pending reviews and export results to Excel or PDF.
- **Pay reviews** — Record proposed salary changes or bonuses and track their approval separately.

## Who uses it

- **Employee** — Updates personal results, provides evidence and submits a self-assessment.
- **Line manager** — Checks direct reports’ work, discusses progress and recommends a rating.
- **Department head** — Sets department targets and checks that team ratings follow the same criteria.
- **HR administrator** — Maintains attendance, sets review weights and signs off the final review.
- **Super administrator** — Manages accounts, access roles, departments and job titles.

## How the review works

1. The department head sets a target. The manager and employee agree on how to measure it.
2. The employee records the result and explains what helped or delayed the work.
3. The manager checks the evidence. The department head reviews the recommended rating.
4. HR records the final decision and its reason. The approved monthly review keeps the figures used at sign-off.

## What the project demonstrates

- **Measuring work** — Sending 18 of 20 proposals on time gives an on-time delivery rate of 90%.
- **Calculating a KPI** — With job targets at 80 and attendance at 90, the combined KPI is 81 out of 100: `(80 × 0.90) + (90 × 0.10)`.
- **Explaining the final rating** — With monthly weights of 50% KPI, 30% goals and 20% work habits, scores of 81, 70 and 90 give **79.5 out of 100**. The review shows the weights used.

## Technology

### Languages and tools

- **TypeScript, JavaScript, SQL and CSS** for application code, tests, database migrations and styling.
- **Next.js and React** for the web app, running on Node.js.
- **SQLite** for local development and **Supabase PostgreSQL** for hosted storage.
- **ExcelJS and jsPDF** for downloadable reports.

## Possible improvements

- Compare two review periods side by side for the same employee.
- Add a one-page printable summary with goals, attendance, evidence and approval notes.

## Start locally

1. Install Node.js 24 and run `npm ci` in the project folder.
2. Copy `.env.example` to `.env.local`. Before first startup, set `PMS_DEMO_PASSWORD` to a private value of your choice.
3. Run `npm run dev` and open `http://localhost:3110`. The local database starts with fictional employee records.

## Workflows

- **Attendance corrections** — HR can correct the register and check the effect on an open review.
- **Review queue** — Follow a draft through manager review, department approval and HR sign-off.
- **Activity history** — Authorized administrators can check who changed a record and when.

## Supabase and Vercel

- For hosted storage, configure `PMS_STORAGE=supabase` and the Supabase server settings listed in `.env.example`.
- Database changes are stored in `supabase/migrations`. Keep private configuration in the hosting environment.
- GitHub Actions checks changes pushed to `main`, builds the app, applies pending migrations and promotes the verified deployment.

## Verification

- Run `npm run typecheck` and `npm run build` to check the code and production build.
- The release workflow also tests access rules, review approvals, attendance and score calculations.

### Present attendance and scoring from the HR account

- Open **Attendance**, choose a month and select an employee to see daily entries and leave balances.
- Open **Overview → Employee score explorer** for the same employee and month. Expand the calculation to see how attendance affects the score.
- A late full day earns 0.9 attendance points and an absence earns zero. Approved leave is excluded from the average.

### Office scorecard classroom walkthrough

- Open **Goals and check-ins** and select a commercial desk scorecard.
- Follow one measure from the agreed target to the actual result and its source.
- On a completed case, compare the manager’s recommendation, the department decision and HR’s final rating.
