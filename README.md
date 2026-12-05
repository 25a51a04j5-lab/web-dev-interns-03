# Smart Recruitment & Applicant Tracking System (ATS)

Northstar ATS is a team-built recruitment platform prototype for administrators, HR staff,
and candidates. It brings core recruitment workflows together, including job listings,
applications, pipeline transitions, resumes, interviews, and offers.

## Project status

The repository contains a working backend foundation and a growing React frontend. The backend
uses MySQL-backed repositories, JWT authentication, and role-based authorization. Frontend
screens cover public jobs, candidate workflows, HR job and application management, search, and
offer workflows.

Implemented backend capabilities include:

- Candidate registration and login, plus protected routes for Admin, HR, and Candidate roles
- Job creation and status changes, public job visibility, and job search
- Candidate applications, controlled application-stage transitions, and stage history
- Private PDF resume uploads and protected resume access
- Interview scheduling, feedback, and authorization checks
- Offer workflows for HR and candidate responses
- Activity logging and notification-event integration

The database schema and synthetic seed data also include onboarding tasks and notification
events. A complete onboarding workflow, analytics dashboard, deployment setup, and browser-based
end-to-end suite are not currently documented as complete. Frontend integration is partial;
refer to the implemented screens and tests rather than treating every backend workflow as a
finished end-to-end user experience.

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
```

Edit `backend/.env` with your local MySQL connection details and a long, random `JWT_SECRET`.
Do not commit `.env` or use development credentials in production.

Create the database and load the schema and synthetic development data:

```bash
mysql -u root -p -e "CREATE DATABASE IF NOT EXISTS ats"
mysql -u root -p ats < database/migrations/001_initial_schema.sql
mysql -u root -p ats < database/seed/001_demo_seed.sql
```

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

The test suites cover backend authentication, authorization, jobs, applications, resumes,
interviews, offers, activity logs, and notification services, along with frontend HR and
candidate offer screens. These tests do not replace browser-based end-to-end testing.

## Project documentation

- [Requirements and user journeys](docs/requirements.md)
- [Architecture](docs/architecture.md)
- [API contract](docs/api-contract.md)
- [Permission matrix](docs/permission-matrix.md)
- [Application status transition rules](docs/status-transition-rules.md)
- [Validation specification](docs/validation-spec.md)
- [Backend authentication notes](docs/auth-README.md)

## Security and data handling

- Never commit `.env` files, credentials, real resumes, or personal data.
- Public registration creates Candidate accounts; privileged roles are enforced on protected
  routes.
- Resume files are stored outside public static assets using generated storage names.
- Seed data uses synthetic records and `.example.test` email addresses.
- Email delivery and external integrations are not claimed to be production-ready.

## Known gaps

- Frontend coverage is incomplete; not every backend workflow has a complete connected UI.
- Analytics definitions, backend queries, and dashboard are not present as a completed feature.
- Onboarding task tables and seed data exist, but the complete workflow is not implemented.
- Browser-based end-to-end verification and deployment configuration remain to be completed.
- Local file storage is for development and is not a production storage solution.
