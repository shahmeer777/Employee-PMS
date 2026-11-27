# Engro performance and compensation workspace

A Next.js App Router application for managing employee performance, review approvals and compensation. The React interface uses Tailwind CSS, Recharts, React Hook Form and Zod. Reports export to Excel and PDF.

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

```sh
npm run typecheck
npm run build
node --disable-warning=ExperimentalWarning --experimental-transform-types lib/server/qa.mjs
npm start
```

The backend regression script uses a disposable database to exercise authorization, calculations, workflow transitions, CRUD and cross-process persistence. The Supabase connection and hosting deployment require your own project credentials.

