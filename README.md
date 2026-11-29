# 📊 Employee Performance Management System

- An HR course project that uses fictional staff records to show how an employee’s work is reviewed and scored.

## 📋 Features

- **Directory** — Find an employee’s team, manager and past reviews.
- **Attendance** — Record late arrivals, absences and half days. Check leave balances.
- **Targets** — Compare the work someone planned with what they finished.
- **Check-ins** — Record feedback and agree on the next action and due date.
- **Reports** — Compare teams, find pending reviews and export to Excel or PDF.
- **Pay reviews** — Track proposed raises and bonuses through approval.

## 👥 Who uses it

- **Employees** update their results and submit a self-assessment.
- **Line managers** review their team’s work and recommend ratings.
- **Department heads** set targets and check ratings across teams.
- **HR administrators** maintain attendance, set scoring rules and approve final reviews.
- **Super administrators** manage accounts, permissions, departments and job titles.

## 🔄 How the review works

- The manager and employee agree on a target and how to measure it.
- The employee submits results and supporting evidence.
- The manager recommends a rating. The department head checks it.
- HR signs off. The monthly review keeps the figures used for that decision.

## 🧮 What the project demonstrates

- A **key performance indicator (KPI)** measures part of a job. Sending 18 of 20 proposals on time gives a 90% on-time rate.
- **Example KPI score** — Job targets (80) count for 90% and attendance (90) for 10%. The result is **81 out of 100**.
- **Example final rating** — KPI (81) counts for half, goals (70) for 30% and work habits (90) for 20%. That gives **79.5 out of 100**.

## 💻 Technology

### 🧰 Languages and tools

- **TypeScript and JavaScript** power the app and its tests. **CSS** styles the screens.
- **Next.js and React** build the interface. **Node.js** runs the server.
- **SQLite** stores local data. The hosted app uses **Supabase PostgreSQL**. **SQL** defines database changes.
- **ExcelJS and jsPDF** create downloadable reports.

## 💡 Possible improvements

- Compare two review periods for the same employee.
- Print goals, attendance and approval notes on one page.

## 🚀 Start locally

- Install Node.js 24 and run `npm ci` in the project folder.
- Copy `.env.example` to `.env.local`. Set your own `PMS_DEMO_PASSWORD` before the first run.
- Run `npm run dev` and open `http://localhost:3110`.

## 🗂️ Workflows

- **Correct attendance** — Update an entry and check its effect on an open review.
- **Track approvals** — See whose decision is due next.
- **Check the history** — See who changed a record and when.

## ☁️ Supabase and Vercel

- For hosted storage, set `PMS_STORAGE=supabase` and the server settings listed in `.env.example`.
- Keep database changes in `supabase/migrations` and private settings in the hosting environment.
- On a push to `main`, GitHub Actions checks the app, builds it, applies database updates and releases it on Vercel.

## ✅ Verification

- Run `npm run typecheck` and `npm run build` to check the code and build the app.
- Automated checks cover permissions, approvals, attendance and scoring.

### 📅 Present attendance and scoring from the HR account

- In **Attendance**, select an employee and month to see daily entries and leave balances.
- In **Overview → Employee score explorer**, select the same person and month to see the calculation.
- A late full day earns 0.9 points. An absence earns zero. Approved leave is excluded from the average.

### 📝 Office scorecard classroom walkthrough

- Open **Goals and check-ins** and choose a commercial desk scorecard.
- Compare one target with the actual result and check its source.
- Open a completed case to see what the manager recommended and what HR approved.
