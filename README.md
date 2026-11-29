# Engro Employee Performance Management System

An HR course project that follows an employee from setting a work target to receiving a final review. HR can open a score, see how much came from work results and attendance, and trace who approved it. The workspace uses fictional employee records in an Engro company setting.

[Open the live workspace](https://engro-performance-workspace.vercel.app/)

## Features

- **Performance dashboard.** Filter by department and review period to see KPI achievement, rating trends and reviews waiting for approval.
- **Employee directory.** Find an employee’s job title, department, manager, goals and review history.
- **Attendance and leave.** Record attendance, late arrivals and half days. Check how much sick and casual leave an employee has left.
- **Goals and check-ins.** Agree on a target, record the actual result and attach a reason or source. Managers can assign a follow-up and set a due date.
- **Reviews and pay.** Track work habits, improvement plans and review decisions. HR can record and approve a separate pay recommendation.
- **Reports and activity history.** Export results to Excel or PDF and check who changed a record.

## Who uses it

| Role | Responsibility |
| --- | --- |
| Employee | Updates personal results, provides evidence and submits a self-assessment. |
| Line manager | Checks the work of direct reports and recommends a rating. |
| Department head | Sets department targets, checks team ratings and sends reviews to HR. |
| HR administrator | Maintains attendance, sets review weights and signs off the final review. |
| Super administrator | Manages user accounts, access roles, departments and job titles. |

## How the review works

At the commercial desk, delivering 18 of 20 proposals on time gives an actual result of 90%. The employee records the figures, the line manager checks the evidence, the department head reviews the rating and HR signs off. The classroom walkthrough below follows this case through all four roles.

## What the project demonstrates

- **A score should be easy to explain.** Job targets worth 80 points and attendance worth 90 produce a combined KPI of 81 when the weights are 90% and 10%. The review then combines that KPI with goals and work habits.
- **Different roles need different records.** A manager can review a direct report’s work while salary details stay with the people who handle pay.
- **A past rating needs a record.** New monthly approvals save the figures used at sign-off, so HR can explain an earlier decision after an attendance correction.

## Technology

Next.js, React and TypeScript power the web app. SQLite stores local development data. The hosted app uses Supabase and runs on Vercel. GitHub Actions checks changes before promoting a production release.

## Possible improvements

Add a side-by-side comparison of two review cycles for one employee and a printable summary that brings the employee’s evidence, attendance and approval notes onto one page.

## Start locally

Use **Node.js 24**. From the project directory:

```sh
npm install
npm run dev
```

Open http://localhost:3110 and sign in. HR uses `danish@engro.com`. Other local accounts are `sana.iqbal@engro.example` (administrator), `farhan.qureshi@engro.example` (department head), `shahzaib.mir@engro.example` (line manager), and `mehwish.ali@engro.example` (employee). The initial local password is `NexoraDemo!2026` unless PMS_DEMO_PASSWORD was configured before initialization.

The local database is initialized on first access. SQLite persists records and sessions in `.data/nexora.sqlite`. Set `PMS_DATA_DIR` to change its location. The seed includes 100 fictional employee profiles, eight departments and linked performance records. Demo account changes persist between sessions.

## Workflows

- Use the employee directory for profile details, reporting relationships, searches, exports and authorized edits.
- Record responsibilities under Key result areas and measurable targets under Performance indicators. Update actuals to recalculate achievements. Objectives track completion using their individual key results.
- Review component weights in Settings, then use Performance reviews to advance evaluations from Draft through Manager Review, Department Approval and HR Approval to Finalized. Required component scores must exist before final approval.
- Open Compensation to manage recommendations and approvals. Salary access and mutations are enforced by the API. Use Reports for scoped analytics, print, Excel and PDF exports.
- The local administrator can manage users in Settings. An employee sees their own records. Department and line managers see the team scope derived from the reporting structure.
- The audit log records authorized changes. Sign out from the profile menu at the bottom of the sidebar.

## Supabase and Vercel

1. Create a Supabase project. Apply the SQL files in `supabase/migrations` in numeric order through the Supabase SQL Editor. The Next.js server validates authentication and scope before accessing the database. Database grants and RLS prevent direct anonymous or authenticated access to workspace records.
2. Copy `.env.example` to `.env.local`. Set `PMS_STORAGE=supabase`, `SUPABASE_URL`, and `SUPABASE_SERVICE_ROLE_KEY`. Keep the service role key on the server. Disable public signup in Supabase Auth for this internal application.
3. For a new demonstration project set `NEXORA_ADMIN_EMAIL` and a unique `NEXORA_ADMIN_PASSWORD` of at least 12 characters. Run `node --env-file=.env.local --import tsx scripts/seed-cloud.ts`. This initializes fictional example records and a single administrator. Remove the bootstrap password from the environment after initialization. A populated project is protected from re-seeding.
4. Import this repository into Vercel as a **Next.js** project with Node.js **24.x**. Set the three runtime variables from step 2 in the intended environment. Build with `npm run build`. The local SQLite mode requires a persistent writable disk and is for local development.
5. Sign in using the administrator account created in step 3. Add other accounts through Settings. Cloud passwords are managed by Supabase Auth. Keep workspace and Auth email addresses aligned when administering credentials.

## Verification

### Present attendance and scoring from the HR account

1. Sign in as Danish Ali. Open **Attendance**, choose November 2026 and select an employee to show the daily register and annual sick and casual leave balances. Each allowance starts at 10 days per calendar year. A half day counts as half a day worked.
2. On **Overview**, open **Employee score explorer** and choose Mehwish Ali in November. Expand **How this estimate is calculated**. Work targets supply 90% of the combined KPI and attendance supplies 10%. For a typical monthly review the KPI supplies 50% of the overall score, goals 30%, and work habits 20%. The screen shows the weights attached to the selected review.
3. Show a late arrival. Under this classroom policy, arrivals through 09:10 Karachi time receive full arrival credit. A late full day earns 0.90, a late half day 0.45, and an absence zero. Approved leave and missing records are omitted. Coverage shows how much of the register has been filled in.
4. Explain the roles while staying signed in as HR. Employees can see their own attendance and submit their progress. Line managers see their team and review job results. Department heads review department ratings. HR maintains the register and signs off the monthly review. New monthly approvals keep the numbers used at approval, so later corrections do not rewrite past ratings.

### Office scorecard classroom walkthrough

Open **Office scorecards** in the sidebar. The fictional employee records include recruitment, month-end close, and commercial desk examples. The dashboard action queue opens the relevant person and measure. For a read-only demonstration, inspect the Finance scorecard for **Saad Javed** in October and compare the manager recommendation, department rationale and final HR rating. For an open evidence dispute, inspect **Mahnoor Tariq** in November.

To follow one November case through all four working roles, use **Commercial desk service** for **Mehwish Ali**:

1. As Mehwish (Employee), agree to the proposed goals. Record proposal delivery as **90%** using **18 of 20** proposals delivered by their agreed dates, and quote accuracy as **95%** using **38 of 40** quotations accepted on first review. Enter the source register and period with each result.
2. As Shahzaib Mir (Line Manager), record a check-in with an owner and a due date. One example action is to verify the price-list revision before releasing the next quotation batch. Record the outcome after completing the follow-up and open self-assessment.
3. As Mehwish, submit the self-assessment with the results and context. As Shahzaib, review the evidence and submit a recommended score with the reason.
4. As Farhan Qureshi (Department Manager), compare the recommendation with the agreed targets and record a calibration decision.
5. As Danish Ali (HR Administrator), review the original recommendation and department decision, record a final score and rationale, then inspect the finalized history. The finalized case is locked.

These are ordinary database records. To repeat the exercise after finalization, start another employee/cycle combination.

```sh
npm run typecheck
npm run build
node --disable-warning=ExperimentalWarning --experimental-transform-types lib/server/qa.mjs
npm start
```

The backend regression script uses a disposable database to exercise authorization, calculations, workflow transitions, CRUD and cross-process persistence. The Supabase connection and hosting deployment require your own project credentials.

