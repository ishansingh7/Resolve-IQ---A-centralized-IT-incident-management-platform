# Code0 AI-Assisted Development Experience

**Project** ResolveIQ – Intelligent IT Incident & SLA Management System  
**Developer named in the brief** Ishan Bahadur Singh  
**Stack** MongoDB, Express, React, Node.js

This record preserves the five activities in the project brief and reports the results from the implemented application. Codex performed the work and verification recorded here. The CodeZero AI IDE extension was present in the local VS Code installation. Code0 prompts, responses, interaction screenshots, and Git commit references are pending source evidence.

## 1. Application architecture and database design

The brief identified MVC structure, MongoDB relationships, validation, indexes, and connection setup as areas for Code0 assistance. ResolveIQ uses Express routing and controllers, service functions for authentication and lifecycle rules, Mongoose models, and React views. Both the frontend and backend use the same SLA rules from `shared/sla.js`.

MongoDB stores users, incidents, and comments. Incidents reference the reporter and engineer. Their embedded activity records preserve lifecycle changes and supply notification entries, so an incident change and its activity entry are written together. SLA targets come from a shared policy table and are stored with each incident as target hours and an immutable deadline.

**Verification.** A local MongoDB ping returned `{ ok: 1 }`. The integration run connected to a disposable database, initialized indexes, verified duplicate email rejection, and directly read the persisted incident and comment records. `.gitignore` excludes `.env` files and the checked-in template contains blank secret and password values. No Git commit references were available. [Automated verification output](test-results/automated-results.txt)

## 2. Automatic priority calculation and SLA management

The brief identified priority scoring, SLA deadlines, status changes, and edge-case tests as areas for Code0 assistance. ResolveIQ calculates `impact × urgency` and classifies scores of 1–4 as Low, 5–9 as Medium, 10–16 as High, and 17–25 as Critical. It marks active incidents At Risk in the final quarter of the SLA window and Breached at the deadline. Resolution by the deadline produces Met. Reopening resumes SLA tracking against the original deadline.

Using December 11, 2026 at 09:00 UTC as the start time, the manual calculations are as follows.

| Impact | Urgency | Score | Priority | Target | Expected deadline (UTC) |
|---:|---:|---:|---|---:|---|
| 1 | 2 | 2 | Low | 72 hours | December 14 at 09:00 |
| 2 | 3 | 6 | Medium | 24 hours | December 12 at 09:00 |
| 3 | 4 | 12 | High | 8 hours | December 11 at 17:00 |
| 5 | 5 | 25 | Critical | 2 hours | December 11 at 11:00 |
| 0 | 5 | — | Rejected | — | — |

**Verification.** Four SLA tests passed. They cover all 25 valid input pairs, invalid inputs, elapsed-hour date arithmetic, and exact risk, breach, and resolution boundaries. The integration and Postman runs confirmed the deadline stayed fixed through engineering assignment, status changes, and reopening. [Automated verification output](test-results/automated-results.txt) · [Postman results](test-results/postman-results.txt)

## 3. REST API, authentication, and authorization

The brief identified Express routing, JWT authentication, bcrypt hashing, and access control as areas for Code0 assistance. ResolveIQ supports employee registration, sign-in, incident assignment, status changes, commenting, and assignment and status notifications. Public registration always creates an employee. Employees see their own incidents, engineers see their assigned incidents, and administrators can work across the queue.

**Verification.** The Postman collection ran through Newman against local MongoDB. It passed 19 requests and 29 assertions. The run verified `201` on creation, `400` on invalid incident input, `401` on invalid login and unauthenticated requests, `403` on restricted administrator access, `404` for cross-employee access, and `409` for a disallowed status transition. The integration test independently queried MongoDB after reopening and checked that the status, original deadline, activity records, and comment persisted. [Postman collection](postman/ResolveIQ.postman_collection.json) · [Postman results](test-results/postman-results.txt) · [Automated verification output](test-results/automated-results.txt)

## 4. React frontend and API integration

The brief identified React component structure, role-specific dashboards, Axios integration, and SLA previews as areas for Code0 assistance. ResolveIQ provides a role-scoped dashboard, searchable and filterable incident queues, live SLA countdowns, and incident forms and detail panels. The frontend uses Axios for API calls and React Context for session state.

**Verification.** Chrome completed employee registration and incident reporting, administrator assignment, engineer resolution, and employee confirmation. The check also covered priority previews, notifications, search, priority and SLA filters, responsive navigation, and session restoration after reload. The run used viewports of 1440 × 960 and 390 × 844. Browser console and page-error collection reported zero errors in the final run. [Browser network results](test-results/browser-results.txt) · [Sign-in](screenshots/sign-in.png) · [Desktop dashboard](screenshots/dashboard.png) · [Engineer assignment](screenshots/assignment.png) · [Mobile dashboard](screenshots/mobile.png)

## 5. Testing, debugging, and code quality

The brief identified test suggestions, debugging, and validation review as areas for Code0 assistance. The first browser run found that the Impact field could not be found by its exact accessible name. The enclosing label included the select options in its computed name. Explicitly associating the visible label text with each affected select fixed the issue, and the rerun reached the end of the incident workflow. A later run flagged a missing favicon request. Adding and linking the project favicon cleared the browser console error.

**Verification.** The final suite passed seven checks, including the MongoDB integration test and its two subtests. ESLint and the production build passed. The Postman and Chrome runs used disposable local test data. Code0 suggestions and Code0 debugging screenshots remain pending source evidence. [Automated verification output](test-results/automated-results.txt) · [Browser network results](test-results/browser-results.txt) · [Postman results](test-results/postman-results.txt)

## Development responsibility

AI-assisted code still requires the developer to review business rules, account permissions, data handling, and test evidence. The results here cover the local environment and the listed scenarios. Deployment and production-load verification remain outside this record.
