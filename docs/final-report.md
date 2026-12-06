# Northstar ATS — Project 1 Final Report

## Executive summary

Northstar ATS is a full-stack recruitment workflow prototype for candidates, HR staff,
and company administrators. It combines a React/Vite frontend with an Express API,
MySQL persistence, JWT authentication, private resume handling, and role/company-scoped
workflows.

The main workflow feature slices are merged into `main` through
[PR #34](https://github.com/25a51a04j5-lab/web-dev-interns-03/pull/34). This report
also documents follow-up analytics and release-readiness changes on the current local
completion branch; those follow-up commits are not yet pushed or merged. A public
deployment and a live browser-to-MySQL hiring journey have not been completed.

## Product scope and architecture

The product supports a hiring journey from job publication through application review,
interviews, offers, and onboarding. The browser communicates with JSON API routes; route
middleware authenticates the user, permission checks gate actions, services validate
ownership and business transitions, and repositories persist data.

Core components:

- **Frontend:** React and Vite role workspaces for Candidates, HR, and Admin.
- **API:** Node.js and Express with JWT authentication and permission-aware routes.
- **Database:** MySQL schema and ordered migrations for companies, staff, jobs,
  applications, interviews, offers, onboarding tasks, notifications, and audit history.
- **Resume handling:** private PDF storage and authenticated downloads.
- **Delivery:** local Docker Compose demo; separate frontend/API hosting can use explicit
  CORS origins and verified MySQL TLS.

See [architecture.md](./architecture.md) and [api-contract.md](./api-contract.md) for
the system overview and implemented route contract.

## Implemented workflows

- Candidate registration, login, profile management, public job browsing, applications,
  resume upload/download, interview schedule visibility, offer response, and onboarding
  task completion.
- HR job publishing, application search and stage progression, interview management and
  feedback, offer drafting/issuing, onboarding assignment, and hiring analytics.
- Admin company settings, staff account creation/status management, analytics, and
  activity history.
- Recipient-only in-app notification history with clear simulated-email labeling when
  SMTP is not configured.
- Analytics reporting-period, job, and job-status filters; application trend, current
  pipeline distribution, stage-history conversion, offer outcomes, top roles, and metric
  definitions.

## Security and data handling

- Public registration always creates a Candidate; privileged accounts require Admin
  controls or the one-time initial-Admin bootstrap on an empty database.
- Authenticated routes re-check the account and role. Company workflows are scoped to
  the signed-in user's company; Candidate records are owner-scoped.
- Interview responses omit internal details from Candidate views. Feedback, activity
  history, and staff administration have role restrictions.
- Resume files are private, type/size checked, and streamed through authenticated routes.
- Resume files currently use the API host's local filesystem. A durable hosted setup
  must attach persistent storage or implement object storage; an ephemeral service
  filesystem can lose uploaded files during restarts or deploys.
- API origins are allow-listed through `FRONTEND_ORIGINS`; managed MySQL can verify a
  configured CA through `DATABASE_SSL_CA`.
- Secrets and production seed data must not be committed or exposed. The demo seed
  includes fixed test accounts and is for local use only.

## Validation evidence

Latest validation for this completion branch:

- Backend: 28 suites / 140 tests passed.
- Frontend: 11 test files / 44 tests passed.
- Frontend production build passed.
- Docker Compose configuration parsed successfully.

The full suites verify service/API behavior and component workflows, but do not prove a
live cloud integration. The image build, hosted environment, browser screenshot capture,
and full register → apply → interview → offer → acceptance → analytics journey still
require provider access and manual execution.

## Deployment and demonstration

The repository contains:

- Docker Compose for a local MySQL/API/frontend demo with persistent volumes.
- A production deployment guide covering managed MySQL, TLS, API CORS, static frontend
  hosting, and an initial administrator setup.
- A one-time bootstrap script that refuses to initialize a database containing users or
  companies and hashes the administrator password.

Render + Oracle MySQL HeatWave has been selected as the target, but no hosting account,
production database, or public deployment is attached to the project. Free-tier
policies, resume persistence, and network allow-lists must be confirmed before
deployment. Render free compute may sleep while idle; it is appropriate for a demo,
not a production availability commitment.

## Remaining release work

1. Review and resolve the outstanding [Week 4 backend PR #33](https://github.com/25a51a04j5-lab/web-dev-interns-03/pull/33)
   before declaring all shared work merged.
2. Provision provider accounts and decide between a paid Render persistent disk or an
   object-storage implementation; configure environment/secrets and narrow database
   network rules without sharing secrets in chat or source control.
3. Apply migrations to a fresh managed database, bootstrap the first Admin, and verify
   startup and CORS.
4. Run the complete multi-role workflow against the deployment, including resume upload
   persistence across a redeploy.
5. Capture sanitized Candidate, HR, and Admin screenshots and attach final submission
   materials.

The detailed execution checklist is [qa-checklist.md](./qa-checklist.md); deployment
steps are in [deployment-guide.md](./deployment-guide.md).

## Future improvements

- Add browser-driven end-to-end tests against a reproducible seeded environment.
- Add operational monitoring, backup/restore drills, rate limiting, and production-grade
  object storage.
- Add richer stage-conversion analysis and configurable reporting dimensions while
  maintaining clear cohort definitions.
- Validate real SMTP delivery and provider-specific database networking.
