# Employee Performance Management System

A web app for tracking employee goals, attendance and performance reviews. It brings an employee’s work results and feedback into one place so each review has a clear record.

## Features

- **Employee directory** — Find employees by department, job title or reporting manager.
- **Goals and targets** — Set a target, enter the actual result and see how much of the target was met.
- **Attendance and leave** — Record full days, half days, late arrivals and absences. Check remaining sick and casual leave.
- **Check-ins** — Record feedback, agree on a follow-up and set a due date.
- **Performance reviews** — Track a review from self-assessment through final approval. See how work results, attendance, goals and work habits contribute to the score.
- **Dashboard and reports** — Compare results by department or period, find pending reviews and export reports to Excel or PDF.
- **Improvement plans and pay reviews** — Track agreed actions and record pay recommendations and approvals.

## Languages and tools

| Area | Technology |
| --- | --- |
| Languages | TypeScript for the app, JavaScript for tests and scripts, SQL for database migrations, and CSS for styling |
| Web app | Next.js and React on Node.js |
| Database | SQLite for local development and PostgreSQL through Supabase for the hosted app |
| Reports | ExcelJS for Excel files and jsPDF for PDFs |
| Build and deployment | GitHub Actions runs checks and deploys to Vercel |

## Run locally

Use Node.js 24. Copy `.env.example` to `.env.local` and set `PMS_DEMO_PASSWORD` to your own private value before the first local run. Local development uses SQLite and fictional sample records.

```sh
npm ci
npm run dev
```

Open `http://localhost:3110`.
