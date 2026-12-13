# ResolveIQ

ResolveIQ is a MERN application for reporting IT incidents, assigning engineers, tracking resolution deadlines, and confirming fixes.

## Screenshots

![ResolveIQ incident dashboard](docs/screenshots/dashboard.png)

<details>
<summary>Assigning an incident to an engineer</summary>

![Incident assignment screen](docs/screenshots/assignment.png)

</details>

<details>
<summary>Sign-in screen</summary>

![ResolveIQ sign-in screen](docs/screenshots/sign-in.png)

</details>

<details>
<summary>Mobile view</summary>

<img src="docs/screenshots/mobile.png" alt="ResolveIQ on a phone" width="320">

</details>

## Project structure

| Directory | Responsibility |
|---|---|
| `frontend/src/` | React screens grouped by feature, shared components, hooks, and the API client. |
| `backend/src/` | Express routes, controllers, database configuration, and Mongoose models. |
| `backend/scripts/` | Account setup for administrators and engineers. |
| `shared/` | Roles, incident categories, status values, and SLA rules used by both apps. |
| `docs/` | [Development notes](docs/development.md), screenshots, Postman collection, and test results. |

The packages use npm workspaces and one lockfile. Install dependencies and run commands from the repository root.

## Run locally

Use Node.js 22 or later and a running MongoDB instance. In PowerShell, run the following commands from this directory.

```powershell
npm ci
Copy-Item backend/.env.example backend/.env
node -e "console.log(require('node:crypto').randomBytes(48).toString('base64url'))"
```

Set `JWT_SECRET` in `backend/.env` to the generated value and set `MONGODB_URI` if your database differs from the example. To provision the administrator and engineer, set their seed emails and passwords in `backend/.env`, then run `npm run seed`. Seed passwords must contain at least eight characters and fit within bcrypt’s 72-byte limit. Running the seed again preserves existing accounts with the expected roles.

Run `npm run dev` and open `http://localhost:5173`. To start each side in its own terminal, run `npm run dev:api` for Express and `npm run dev:web` for Vite. Vite proxies `/api` to Express using `PORT` from `backend/.env`. Employees register on the sign-in screen. To sign in, select Employee, IT Engineer, or Administrator and enter the credentials for that role. Administrators and engineers use their seeded credentials.

For a production build, run `npm run build` to write the frontend to `frontend/dist/`. Then run `npm start` to serve the built frontend and API from Express at `http://localhost:3001` with the default `PORT`.

## Incident lifecycle

- Employees report incidents, track their own tickets, add comments, and confirm or reopen resolutions.
- Administrators see the full queue, assign engineers, and can advance the lifecycle.
- Engineers see their assigned tickets, start work, comment, and submit resolution notes.
- The normal progression is `Open → In Progress → Resolved → Closed`. A reopened ticket can return to `In Progress` when assigned. Assignment, updates, and reopening preserve the original SLA deadline.

## Role dashboards

- **Employee** can report incidents, track their status, see the assigned engineer and deadline, comment, confirm a resolution or reopen the ticket, read notifications, and update their profile.
- **IT Engineer** can open pending and completed assignments, start investigations, post comments, submit resolution notes, and review workload, resolution times, and SLA attainment. Performance metrics use completed incidents currently assigned to the engineer.
- **Administrator** can open the organization-wide queue, assign or reassign an engineer, monitor critical and overdue incidents, review engineer workload and analytics, and export the incident queue as CSV. In **Users → Add account**, an administrator can create an employee or IT engineer with an initial password. Administrators can also edit names, change between those two roles, and activate or deactivate staff accounts. Role and access changes invalidate existing sessions. Existing administrator accounts are protected from account changes in this directory.

**Audit log** shows the latest 100 incident, account, and SLA policy events. Assignment, status, and comment notifications are available to participants who can access the incident.

## Engineer recommendations

Open an active incident as an administrator to compare engineers. The list recommends the active engineer with the fewest workload points. Open, In Progress, and Reopened incidents contribute 1 point for Low, 2 for Medium, 3 for High, and 5 for Critical. Resolved and Closed incidents contribute zero.

Ties favor fewer active incidents, then alphabetical order. The list refreshes every 30 seconds and after assignment. Check availability and expertise before selecting an engineer and clicking **Assign** or **Reassign**.

## Priority and SLA

Impact and urgency are integers from 1 through 5. The score is their product. Targets are elapsed hours from creation.

| Score | Priority | Target |
|---:|---|---:|
| 1–4 | Low | 72 hours |
| 5–9 | Medium | 24 hours |
| 10–16 | High | 8 hours |
| 17–25 | Critical | 2 hours |

Active incidents become **At Risk** during the final quarter of their SLA window and **Breached** at the deadline. Resolution by the deadline records **Met**. Later resolution records **Breached**. Reopening resumes evaluation against the original deadline.

Administrators can set resolution targets between 1 and 720 hours for each priority under **SLA policies**. Changes apply to newly reported incidents. The priority preview reads the configured targets from the API.

## API and verification

Use the token returned by login or registration as `Authorization: Bearer <token>` on protected routes.

| Method | Route | Purpose |
|---|---|---|
| GET | `/api/health` | Check the API |
| POST | `/api/auth/register` | Register an employee with `name`, `email`, and `password` |
| POST | `/api/auth/login` | Sign in with `email` and `password`. If supplied, `role` must match the account (`employee`, `engineer`, or `administrator`). |
| GET / PATCH | `/api/auth/me` | Read or update the signed-in user. Send `name` and optionally `currentPassword` and `newPassword`. A successful update returns the user and a session token. |
| GET / POST | `/api/incidents` | List accessible incidents or create one with `title`, `description`, `category`, `impact`, and `urgency` |
| GET | `/api/incidents/:id` | Read incident details and activity |
| PATCH | `/api/incidents/:id/assignment` | Assign an engineer by `assignee` ID |
| PATCH | `/api/incidents/:id/status` | Change `status` and include `resolution` when resolving |
| GET / POST | `/api/incidents/:id/comments` | Read comments or add one with `body` |
| GET | `/api/engineers` | List active engineers by workload with counts, points, and a recommendation (administrators only) |
| GET | `/api/notifications` | Read assignment, status, and comment updates |
| GET | `/api/sla-policies` | Read effective priority targets |
| GET / POST | `/api/admin/users` | List users or add an employee or engineer as an administrator |
| PATCH | `/api/admin/users/:id` | Update a managed account's `name`, `role`, or `active` status |
| PUT | `/api/admin/sla-policies` | Update resolution hours for all four priorities in `targets` |
| GET | `/api/admin/audit` | Read recent incident, account, and SLA policy audit events |

```powershell
npm run lint
$env:TEST_MONGODB_URI = 'mongodb://127.0.0.1:27017'
npm test
npm run build
```

Without `TEST_MONGODB_URI`, `npm test` runs the SLA unit tests and skips the API integration test. The integration test creates and drops a uniquely named disposable database, so the test connection needs privileges for that database. Use a local test instance.

To run the [Postman collection](docs/postman/ResolveIQ.postman_collection.json), import it and set `baseUrl`, `adminEmail`, `adminPassword`, `engineerEmail`, and `engineerPassword` for a local test instance. Run the collection in order. It registers two disposable-domain employee accounts and creates one incident. The [recorded Newman run](docs/test-results/postman-results.txt) used an isolated local database.
