# Smart Recruitment & Applicant Tracking System (ATS)

Northstar ATS is a team-built recruitment platform prototype for administrators, HR staff,
and candidates. It brings core recruitment workflows together, including job listings,
applications, pipeline transitions, resumes, interviews, and offers.

## Project status

Northstar ATS is a full-stack prototype with a MySQL-backed Express API and a React frontend.
Authenticated workspaces cover candidates, HR staff, and administrators. Implemented workflows
include:

- Authentication, role-based access, company settings, and company-scoped staff administration
- Public job listings, HR job management, candidate applications, pipeline transitions, and
  application history
- Private PDF resume uploads and protected resume access
- Company-scoped hiring analytics and candidate search
- Analytics job/status filters, historical stage-conversion chart, offer outcomes, and metric definitions
- Interview scheduling, rescheduling, cancellation, and internal feedback
- Offer creation and candidate acceptance or decline
- Candidate onboarding checklists, in-app notifications, and an Admin-only activity history
- Local containerized demo configuration using Docker Compose

The feature set has backend tests and frontend component/integration tests. It has not yet been
verified as a live browser-to-MySQL deployment in this environment; see [Known gaps](#known-gaps).

## Technology

- Backend: Node.js, Express, MySQL, JSON Web Tokens, and bcryptjs
- Frontend: React and Vite
- Tests: Jest and Supertest for the backend; Vitest and Testing Library for the frontend
- Resume storage: private local storage for development

## Repository structure

```text
backend/
  src/
    config/          Environment, database, and storage configuration
    controllers/     HTTP request handlers
    middleware/      Authentication, authorization, and error handling
    repositories/    Persistence adapters
    routes/          Express route definitions
    services/        Business rules and workflows
    validators/      Request validation
  tests/             Backend tests
database/
  migrations/        MySQL schema
  seed/              Synthetic development data
docs/                Requirements, architecture, API contracts, and QA notes
frontend/
  src/
    api/             Frontend API client
    pages/           Candidate, HR, and public screens
uploads/             Ignored private local file storage
```

## Getting started

Requirements:

- Node.js 18 or newer
- MySQL 8 or newer

### Configure the backend

From the repository root, install the backend dependencies and create a local environment file:

```bash
cd backend
npm install
cp .env.example .env
cd ..
```

Edit `backend/.env` with your local MySQL connection details and a long, random `JWT_SECRET`.
Do not commit `.env` or use development credentials in production.

Create the database and load the schema and synthetic development data:

```bash
mysql -u root -p -e "CREATE DATABASE IF NOT EXISTS ats"
mysql -u root -p ats < database/migrations/001_initial_schema.sql
mysql -u root -p ats < database/migrations/002_week3_workflows.sql
mysql -u root -p ats < database/migrations/003_workflow_foreign_key_types.sql
mysql -u root -p ats < database/seed/001_demo_seed.sql
```

For additional synthetic workflow records during local QA, set `DEMO_SEED_PASSWORD`
in `backend/.env` and run `node scripts/seedDemoData.js` from the `backend/` directory.
The script refuses to run when `NODE_ENV=production` and never prints the password.

Start the API:

```bash
cd backend
npm start
```

The health endpoint is available at `http://localhost:5000/api/health`.

### Run the frontend

In another terminal:

```bash
cd frontend
npm install
npm run dev
```

Vite prints the local development URL. The frontend API client uses `/api` by default; set
`VITE_API_BASE_URL` when the API is hosted at a different base URL.

### Run the containerized demo

Docker Compose starts MySQL, applies the checked-in migrations and synthetic demo seed on a
new database volume, starts the API, and serves the production frontend through Nginx.

```bash
cp .env.example .env
```

Set unique `MYSQL_ROOT_PASSWORD`, `MYSQL_PASSWORD`, and a strong random `JWT_SECRET` in `.env`,
then run:

```bash
docker compose up --build -d
docker compose ps
curl http://localhost:8080/api/health
```

Open `http://localhost:8080` for the frontend. The default web port is `8080`; set `WEB_PORT`
to change it. The API and database are not published directly to the host. Resume uploads and
MySQL data use named Docker volumes. SMTP settings are optional; without them, workflow
notifications are recorded in mock-delivery mode. Demo seed data and fixed demo credentials are
for local demonstration only, not for a publicly exposed deployment.

To stop the stack, run `docker compose down`. To preserve demo data, keep the named volumes.
Removing persistent volumes destroys the stored database and resumes.

## Tests and build

Run backend tests:

```bash
cd backend
npm test
```

Run frontend tests and create a production build:

```bash
cd frontend
npm test
npm run build
```

The backend tests cover authentication, authorization, jobs, applications, resumes, interviews,
offers, onboarding, company administration, analytics, notifications, activity history, CORS,
database TLS configuration, and initial-admin bootstrap. The frontend tests cover the
corresponding workspaces and candidate navigation across interviews and onboarding. Automated
tests do not replace a live browser-to-database smoke test.

Latest validation results and remaining checks are recorded in [the final report](docs/final-report.md),
[the QA checklist](docs/qa-checklist.md), and [the deployment guide](docs/deployment-guide.md).

## Project documentation

- [Requirements and user journeys](docs/requirements.md)
- [Architecture](docs/architecture.md)
- [API contract](docs/api-contract.md)
- [Permission matrix](docs/permission-matrix.md)
- [Application status transition rules](docs/status-transition-rules.md)
- [Validation specification](docs/validation-spec.md)
- [Analytics KPI definitions](docs/analytics-kpis.md)
- [Manual QA checklist](docs/qa-checklist.md)
- [Deployment guide](docs/deployment-guide.md)
- [Final project report](docs/final-report.md)
- [Technical presentation](docs/technical-presentation.html)
- [Backend authentication notes](docs/auth-README.md)

## Security and data handling

- Never commit `.env` files, credentials, real resumes, or personal data.
- Public registration creates Candidate accounts; privileged roles are enforced on protected
  routes.
- Resume files are stored outside public static assets using generated storage names.
- Seed data uses synthetic records and `.example.test` email addresses.
- Email delivery and external integrations are not claimed to be production-ready.

## Known gaps

- Docker images have not been built or run here, and the Compose stack has not been smoke-tested
  against a live MySQL instance.
- No real-browser end-to-end run has been completed; current frontend validation uses Vitest and
  Testing Library.
- Resume storage is local or volume-backed for this prototype; production object storage,
  backups, monitoring, and operational hardening are outside the current scope.
- SMTP is optional and external email delivery has not been verified.
- Seed users and fixed demo credentials are for local demonstration only.

## Deployed Link
https://qveto-frontend.onrender.com/
