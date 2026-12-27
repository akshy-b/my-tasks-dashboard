# TaskFlow — Project & Task Manager

A responsive personal productivity workspace built by **Akshy B** using Next.js, TypeScript, React, Firebase and Recharts. TaskFlow helps users organize projects, create and track tasks, visualize completion, and manage deadlines.

**Existing deployment:** [my-tasks-dashboard-indol.vercel.app](https://my-tasks-dashboard-indol.vercel.app)  
Use **Try the interactive demo** on the sign-in screen to explore the app without creating an account. Demo changes stay in browser storage; they never write to Firestore.

## Screenshots

![TaskFlow dashboard in interactive demo mode](docs/dashboard.jpg)

![TaskFlow Kanban task board](docs/kanban.jpg)

![TaskFlow sign-in and demo entry](docs/sign-in.jpg)

## Features

- Dashboard with task totals, completion rate, overdue tasks, seven-day activity chart and project progress.
- Project and task CRUD with description, status, priority, due dates and validation.
- Task list and draggable Kanban board, including accessible status controls.
- Search, multi-criteria filters and sorting.
- Monthly deadline calendar with day-by-day agenda.
- Analytics for status, priority and project completion.
- Firebase email/password sign-up and login, name and profile editing, password confirmation, choice of persistent or session-only login, password reset, email verification and logout.
- Real-time owner-scoped Firestore subscriptions with server-synced, pending-write, cached and error states; isolated local demo mode.
- Per-task checklists with progress, search, completion tracking, and CSV counts.
- Light/dark mode, mobile-responsive sidebar, deletion confirmations, CSV export, and loading/error/empty states.
- Legacy Firestore data compatibility, without a migration.

## Tech stack

| Layer | Technology |
|---|---|
| Framework | Next.js 16 App Router, React 19 |
| Language | TypeScript |
| UI | CSS, Tailwind CSS, React Icons |
| Authentication | Firebase Authentication |
| Data | Cloud Firestore + local demo storage |
| Charts | Recharts |
| Validation and tests | TypeScript, ESLint, Node test runner |

## Getting started

Use Node.js 22.6+ (Node.js 24 recommended).

```bash
git clone https://github.com/akshy-b/my-tasks-dashboard.git
cd my-tasks-dashboard
npm ci
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Choose the interactive demo to try all task-management workflows locally.

### Optional Firebase setup

The existing project's public Firebase web configuration is preserved so existing deployments and user data can continue using the same project. For a separate development environment:

1. Create a Firebase project, add a web app, enable **Authentication → Email/Password**, and create a Firestore database.
2. Copy `.env.example` to `.env.local` and fill in the six Firebase public web configuration values from your console. Do not put service-account keys or other secrets in public Next.js variables.
3. Add the development and deployment domains under Firebase Authentication's authorized domains if needed.
4. Deploy the supplied Firestore rules to the intended Firebase project, after reviewing them and testing in a non-production project. Never leave a production Firestore database with unrestricted test-mode rules.

```bash
firebase login
firebase deploy --only firestore:rules --project YOUR_FIREBASE_PROJECT_ID
```

Alternatively, copy `firestore.rules` into Firestore → Rules in the Firebase Console and publish after reviewing. The rules file in GitHub does **not** automatically change Firebase's live rules; test them before using real user data. The app's existing project uses the `projects/{projectId}/tasks/{taskId}` data model. The new optional fields are backwards-compatible.

**Security note:** The old README contained a shared demonstration login. Demo mode no longer needs a shared account. If that old account exists, disable or reset it in Firebase Authentication; removing credentials from the README does not remove them from Git history.

## Data architecture

```
src/app/                    App Router pages and application layout
src/components/             Dashboard, project cards, tasks, board, calendar, dialogs and account settings
src/context/AuthContext.tsx Firebase Auth + local demo session
src/context/WorkspaceContext.tsx Cloud listeners and demo/cloud CRUD
src/lib/domain.ts           Types, validation, analytics, filtering and export
src/lib/firebase.js         Firebase browser initialization
firestore.rules             Owner-scoped access and field validation
tests/domain.test.mjs       Automated core logic tests
tests/firebase-emulator.mjs Local Auth/Firestore integration and access-rule tests
```

Projects retain the existing `userId` owner field, plus optional description/color/timestamps. Tasks retain title, status, priority and due date, plus optional description, checklist items and completion/update timestamps. Task collection reads are scoped through the parent project. Project deletion marks the project as deleting, removes its tasks in batches, then removes the parent document. If interrupted, retry deletion from Projects.

Due dates use local calendar dates, rather than UTC midnight, so a task due today is not marked overdue until tomorrow. Reopening a completed task clears its completion timestamp. Dashboard and analytics are calculated from actual workspace records.

## Quality checks

```bash
npm test
npm run typecheck
npm run lint
npm run build
```

An optional end-to-end browser smoke test is included in `tests/browser_smoke.py`. Install Python Playwright and run `playwright install chromium`, then start the app on port 3100 and run `python tests/browser_smoke.py`. It uses the local demo and does not modify real Firebase data.

The automated tests cover deadline boundaries, impossible dates, demo and analytics consistency, combined filters and sorting, completion timestamps, legacy normalization, checklist validation and CSV escaping.

### Auth and Firestore integration tests

For isolated tests using actual Firebase SDKs, install the Firebase CLI and run the local Emulator Suite (Java is required for Firestore):

```bash
firebase emulators:exec --only auth,firestore --project demo-taskflow "node tests/firebase-emulator.mjs"
```

The test creates two disposable local accounts and validates login, owner-only data access, invalid write rejection and cross-session realtime updates. The `demo-taskflow` project ID and loopback endpoints ensure these tests do not write to the production Firebase project. Do not substitute the production project. To test the real account UI against these same isolated emulators, start the suite with `firebase emulators:start --only auth,firestore --project demo-taskflow` and run the development server with `NEXT_PUBLIC_FIREBASE_EMULATORS=true npm run dev -- --port 3100` (or set the option in `.env.local`). With the local emulator label visible on the sign-in page, run `NEXT_PUBLIC_FIREBASE_EMULATORS=true python tests/browser_cloud_smoke.py` to exercise account signup, sign-in, verification request, profile editing, separate browser sessions and live task updates in a local environment. The option is ignored in a production build. A successful local test is not a substitute for publishing and checking the real database rules.

### Real account onboarding

Open the deployed app, choose **Sign up**, enter your own name and email, and create a password of at least eight characters. In Settings → Account & security, request a verification email and refresh the status after opening its link. Email verification confirms ownership; authorization is based on the account UID. The top workspace badge reports whether data is synced to Firestore, pending, cached or experiencing an error. If necessary, review the Firebase Authentication providers and Firestore rules in the console before inviting users.

### Production checklist

- Review and deploy the provided security rules to the correct Firebase project; verify with two test accounts that each can access only its own records.
- Confirm sign-up, password reset, cloud synchronization and deletion using a separate test account.
- Keep the existing Vercel project/domain linked to the repository. Deploy only after successful build.
- Verify the live demo in desktop and mobile view.

## Resume summary

**TaskFlow — Project & Task Management Web Application**  
Developed a responsive productivity web app using Next.js, TypeScript, Firebase Authentication, Firestore and Recharts. Implemented project/task CRUD, live data synchronization and sync-status feedback, per-task checklists, Kanban and calendar views, search and filters, progress analytics, and CSV export; added isolated demo mode, input validation and automated logic tests.

