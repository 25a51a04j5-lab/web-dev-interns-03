# Smart Recruitment ATS API Contract

This document describes the implemented `/api` endpoints across the project weeks.
The API is the security boundary: company scope and record ownership are enforced on
the server, not by frontend visibility.

## Conventions

- API prefix: `/api`
- Protected routes require `Authorization: Bearer <token>`.
- Dates and times use ISO 8601 timestamps with a timezone offset or `Z`.
- Responses use JSON. IDs are positive integers.
- HR and Admin access is restricted to records belonging to their company.
- Candidates can only read their own applications, interview schedules, offers,
  onboarding tasks, and notifications. Activity history is Admin-only.
- Invalid input returns `400`; missing/invalid authentication returns `401`;
  authenticated but unauthorized requests return `403`; inaccessible records
  return `404`; invalid lifecycle changes return `409`.

## Endpoint inventory

| Method | Path | Access | Purpose |
|---|---|---|---|
| `GET` | `/api/health` | Public | Service health |
| `POST` | `/api/auth/register` | Public | Register a Candidate |
| `POST` | `/api/auth/login` | Public | Create a session |
| `GET` | `/api/auth/me` | Authenticated | Read signed-in account |
| `GET`, `PATCH` | `/api/candidates/me` | Candidate | Read or update own profile |
| `GET`, `POST` | `/api/jobs` | Public read; HR/Admin write | List jobs or create a draft |
| `GET`, `PATCH` | `/api/jobs/:id` | Public visibility; HR/Admin management | Read or update a visible job |
| `POST` | `/api/jobs/:id/status` | HR/Admin | Change job status |
| `POST` | `/api/jobs/:jobId/applications` | Candidate | Apply to a published job |
| `GET` | `/api/applications/mine` | Candidate | List own applications |
| `GET` | `/api/applications` | HR/Admin | List company applications |
| `GET` | `/api/applications/search` | HR/Admin | Search company applications |
| `GET` | `/api/applications/:id`, `/history` | Owner Candidate or company HR/Admin | Read application and stage history |
| `PATCH` | `/api/applications/:id/stage` | HR/Admin | Change stage |
| `POST`, `GET` | `/api/candidates/me/resume` | Candidate | Upload or download own PDF resume |
| `GET` | `/api/applications/:id/resume` | HR/Admin | Download resume attached to a company application |
| `GET`, `POST` | `/api/applications/:applicationId/interviews` | Owner Candidate read; HR/Admin manage | List or schedule interviews |
| `GET` | `/api/interviews/:id`, `/history` | Owner Candidate read is sanitized; HR/Admin read | Read interview or history |
| `GET` | `/api/interviews/:id/feedback` | HR/Admin | Read internal feedback |
| `PATCH` | `/api/interviews/:id/reschedule`, `/cancel` | HR/Admin | Update interview schedule or cancel |
| `POST` | `/api/interviews/:id/feedback` | HR/Admin | Submit internal feedback |
| `GET`, `POST` | `/api/applications/:applicationId/offers` | Candidate sees own issued responses; HR/Admin manage | List or draft offers |
| `GET`, `PATCH` | `/api/offers/:id`, `/issue`, `/respond` | Owner Candidate response; HR/Admin manage | Read, issue, or respond to an offer |
| `GET`, `POST` | `/api/applications/:applicationId/onboarding-tasks` | Owner Candidate read; HR/Admin manage | List or assign checklist tasks |
| `PATCH` | `/api/onboarding-tasks/:id`, `/complete` | HR/Admin edit; owner Candidate complete | Update or complete a task |
| `GET`, `PATCH` | `/api/company/me` | Company Admin | Read or update own company |
| `GET`, `POST` | `/api/auth/users` | Company Admin | List or create company staff |
| `PATCH` | `/api/auth/users/:id/status` | Company Admin | Activate/deactivate company staff |
| `GET` | `/api/notifications/mine` | Authenticated | List notifications addressed to self |
| `GET` | `/api/activity-logs` | Admin | Read activity history |
| `GET` | `/api/analytics/overview` | HR/Admin | Read company analytics |

## Authentication and candidate profile

### Register and log in

`POST /api/auth/register` accepts `{ "name", "email", "password" }`. Names are
2–100 characters; email is normalized to lowercase; passwords are 8–72 characters
and must contain uppercase, lowercase, and numeric characters. Registration always
creates a Candidate, even if a `role` field is submitted. Success returns `201` with
`{ "user", "token" }`.

`POST /api/auth/login` accepts `{ "email", "password" }` and returns
`{ "user", "token" }`. Invalid credentials and inactive users receive the same
`401` response.

`GET /api/auth/me` returns the authenticated user. Public user objects never include
password hashes.

### Read or update the candidate profile

`GET /api/candidates/me` and `PATCH /api/candidates/me` are Candidate-only. Updates
accept supported profile fields such as `headline`, `summary`, `phone`, `location`,
`skills`, `education`, `experienceYears`, and HTTP(S) portfolio/profile URLs.
Unknown fields and empty updates return `400`.

## Jobs and resumes

Jobs are created as `DRAFT`. `POST /api/jobs` and `PATCH /api/jobs/:id` are HR/Admin
operations scoped to the signed-in company. Job status changes use
`POST /api/jobs/:id/status` with `{ "status": "PUBLISHED" }`; allowed statuses are
`DRAFT`, `PUBLISHED`, `CLOSED`, and `ARCHIVED`. Public listing/detail calls only
return published jobs. Staff may view company jobs in other states.

Candidates submit applications through
`POST /api/jobs/:jobId/applications` with an optional `coverLetter` of at most
10,000 characters. The job must be published/open and the candidate may apply only
once per job. HR/Admin change a stage through
`PATCH /api/applications/:id/stage` with `{ "stage": "SCREENING" }`; transitions
are validated and recorded in stage history.

Resume upload uses `POST /api/candidates/me/resume` as multipart form data with a
`resume` PDF field, up to 5 MB. A Candidate can download their own resume from
`GET /api/candidates/me/resume`; HR/Admin download through
`GET /api/applications/:id/resume`. Files are private and are not served from a
public static directory.

## Candidate applications

### List the authenticated candidate's applications

`GET /api/applications/mine`

Access: Candidate only. The candidate ID is taken from the authenticated session;
clients cannot request another candidate's applications.

Response: `200` with `{ "applications": [ ... ] }`.

HR/Admin list endpoints are company-scoped. The search endpoint is
`GET /api/applications/search` and accepts the implemented text, job, stage, date,
and pagination filters; invalid filter values return `400`.

Application stage history is available at
`GET /api/applications/:id/history`. Candidates can read history only for their own
application; HR/Admin access is limited to their company.

## Company and staff administration

### Get or update the administrator's company

`GET /api/company/me` and `PATCH /api/company/me`

Access: Administrator whose account belongs to the company being managed. The
company ID comes from the authenticated account and cannot be selected by the
client.

Update request:

```json
{
  "name": "Northstar Labs",
  "website": "https://northstar.example.test",
  "description": "Recruitment workspace"
}
```

The name is 2-160 characters, the optional website must use HTTP or HTTPS, and the
optional description is limited to 10000 characters. Responses use
`{ "company": { ... } }`.

### List and create company staff

`GET /api/auth/users` and `POST /api/auth/users`

Access: Administrator for staff accounts in their company. Public registration
continues to create Candidate accounts only. Staff creation accepts `ADMIN` or
`HR` roles and assigns the authenticated administrator's company.

### Activate or deactivate staff

`PATCH /api/auth/users/:id/status`

Access: Administrator for staff accounts in their company. The request is
`{ "isActive": true }` or `{ "isActive": false }`. Administrators cannot
deactivate themselves or modify another company's staff.

## Notifications and activity history

### List my workflow notifications

`GET /api/notifications/mine`

Access: any authenticated user. The server filters by the authenticated user ID;
clients cannot request notifications for another recipient.

Response: `{ "success": true, "count": 1, "data": [ ... ] }`. Each row includes
database fields such as `event_type`, `delivery_status`, and a JSON `payload`. The
payload's `deliveryMode` is `mock` when no SMTP transport is configured and `smtp`
when SMTP delivery is configured. Mock-mode events are retained for the in-app
timeline but are not emailed.

### List system activity history

`GET /api/activity-logs?actorId=4&action=OFFER_ISSUED&entity=APPLICATION&limit=100`

Access: Administrator only. Optional filters are `actorId`, `action`, `entity`, and
`limit`; the server caps the limit. Response:
`{ "success": true, "count": 1, "data": [ ... ] }`.

## Onboarding

Onboarding tasks become available after an offer is accepted. Task responses use
`{ "success": true, "data": [ ... ] }` for lists and
`{ "success": true, "data": { ... } }` for a single task.

### List tasks for an application

`GET /api/applications/:applicationId/onboarding-tasks`

Access: HR/Admin for applications in their company; the owning Candidate may view
their own tasks.

### Assign a task

`POST /api/applications/:applicationId/onboarding-tasks`

Access: HR/Admin for an application with an accepted offer.

```json
{
  "title": "Verify identity",
  "description": "Upload identification documents.",
  "dueAt": "2027-01-20T23:59:59Z"
}
```

`title` is required (2-180 characters); `description` is optional (up to 5000
characters) and `dueAt` is an optional valid timestamp. Response: `201`.

### Update an incomplete task

`PATCH /api/onboarding-tasks/:id`

Access: HR/Admin for the task's company. Completed tasks cannot be edited.
Request fields match task assignment. Response: `200`.

### Complete a task

`PATCH /api/onboarding-tasks/:id/complete`

Access: the Candidate who owns the associated application. Completion is recorded
once with the acting candidate and timestamp. Response: `200`.

## Interviews

### List interviews for an application

`GET /api/applications/:applicationId/interviews`

Access: HR/Admin for applications in their company; the owning Candidate may view
their interviews. Candidate responses omit internal interviewer and note fields.

Response: `200` with `{ "success": true, "data": [ ... ] }`.

```json
{
  "success": true,
  "data": []
}
```

### Schedule an interview

`POST /api/applications/:applicationId/interviews`

Access: HR/Admin for applications in their company.

Request:

```json
{
  "scheduledAt": "2026-12-01T10:00:00Z",
  "interviewerId": 12,
  "durationMinutes": 45,
  "meetingUrl": "https://meet.example.test/...",
  "notes": "Technical interview"
}
```

`interviewerId` must identify an HR user. `durationMinutes` must be an integer
between 15 and 480. The schedule must be in the future and must not overlap another
interview assigned to that interviewer. Scheduling an application in `SCREENING`
advances it to `INTERVIEW`. Response: `201` with
`{ "success": true, "data": { ... } }`.

### Reschedule an interview

`PATCH /api/interviews/:id/reschedule`

Access: HR/Admin for the interview's company. Only scheduled interviews may be
rescheduled.

Request: the same scheduling fields as above. The resulting status is
`RESCHEDULED`. Response: `200` with `{ "success": true, "data": { ... } }`.

### Cancel an interview

`PATCH /api/interviews/:id/cancel`

Access: HR/Admin for the interview's company. Only scheduled or rescheduled
interviews may be cancelled.

Request:

```json
{ "reason": "Candidate requested a different time" }
```

Response: `200` with `{ "success": true, "data": { ... } }`.

### Submit interview feedback

`POST /api/interviews/:id/feedback`

Access: HR/Admin for the interview's company. Candidates cannot read or submit
internal panel feedback.

Request:

```json
{
  "rating": 4,
  "comments": "Strong problem-solving skills."
}
```

`rating` is optional and, when provided, is an integer from 1 through 5.
Response: `201` with `{ "success": true, "data": { ... } }`.

`GET /api/interviews/:id/feedback` lists feedback to HR/Admin only.

## Offers

Offer statuses are `DRAFT`, `ISSUED`, `ACCEPTED`, and `DECLINED`. `ACCEPTED` and
`DECLINED` are terminal. An offer may be issued only once from `DRAFT`; only its
owning Candidate may respond to an issued offer.

### List offers for an application

`GET /api/applications/:applicationId/offers`

Access: HR/Admin for applications in their company; the owning Candidate may view
only offers whose status is `ISSUED`, `ACCEPTED`, or `DECLINED`.

Response: `200` with `{ "success": true, "data": [ ... ] }`. Offer records use
database field names, including `application_id`, `salary_currency`, `start_date`,
`expiry_date`, `template_snapshot`, `issued_at`, and `responded_at`.

### Create an offer draft

`POST /api/applications/:applicationId/offers`

Access: HR/Admin for applications in their company. The application must be in
`SELECTED` stage and may have only one offer.

Request:

```json
{
  "salary": 50000,
  "currency": "INR",
  "joiningDate": "2027-01-15",
  "expiresAt": "2027-01-05"
}
```

The server derives company, job, and candidate details from the application and
stores them in `template_snapshot`. Response: `201` with
`{ "success": true, "data": { ... } }`.

### Issue a drafted offer

`PATCH /api/offers/:id/issue`

Access: HR/Admin for the offer's company. The application must still be in
`SELECTED` stage. A successful issue changes the offer to `ISSUED` and the
application to `OFFERED`. Response: `200` with
`{ "success": true, "data": { ... } }`.

### Accept or decline an offer

`PATCH /api/offers/:id/respond`

Access: the Candidate who owns the associated application.

Request:

```json
{
  "status": "ACCEPTED",
  "responseNote": "Thank you. I accept the offer."
}
```

`status` must be `ACCEPTED` or `DECLINED`. `responseNote` is optional and limited
to 2000 characters. A response is allowed only while the offer is `ISSUED` and can
be submitted once. Response: `200` with
`{ "success": true, "data": { ... } }`.

## Error response

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid request",
    "details": []
  }
}
```

For authorization failures, use `UNAUTHORIZED` (`401`) or `FORBIDDEN` (`403`).
Use `404` for inaccessible records where revealing their existence would expose
another company's or candidate's data.

## Hiring analytics

### Read the analytics overview

`GET /api/analytics/overview?range=30d&jobId=18&jobStatus=PUBLISHED`

Access: authenticated Admin or HR users. Every metric is scoped to the authenticated
user's company. Candidates and unauthenticated users are denied.

`range` accepts `30d`, `90d`, or `12m` and defaults to `30d`. Optional `jobId` must
be a positive integer belonging to the authenticated user's company. `jobStatus`
accepts `ALL`, `DRAFT`, `PUBLISHED`, `CLOSED`, or `ARCHIVED` and defaults to `ALL`.
Unsupported values return `400`. Every metric remains company-scoped.

Response: `200`

```json
{
  "analytics": {
    "range": "30d",
    "startAt": "2026-11-06",
    "summary": {
      "activeJobs": 8,
      "applications": 34,
      "interviews": 9,
      "pendingOffers": 3,
      "offerAcceptanceRate": 67,
      "averageTimeToHireDays": 18.5
    },
    "filters": { "jobId": 18, "jobStatus": "PUBLISHED" },
    "offerOutcomes": {
      "draft": 1,
      "issued": 3,
      "accepted": 2,
      "declined": 1
    },
    "pipeline": [
      { "stage": "APPLIED", "count": 16 },
      { "stage": "SCREENING", "count": 8 },
      { "stage": "INTERVIEW", "count": 5 },
      { "stage": "SELECTED", "count": 2 },
      { "stage": "OFFERED", "count": 1 },
      { "stage": "REJECTED", "count": 1 },
      { "stage": "WITHDRAWN", "count": 1 }
    ],
    "stageConversion": [
      { "stage": "APPLIED", "reached": 34, "conversionRate": 100 },
      { "stage": "SCREENING", "reached": 18, "conversionRate": 53 },
      { "stage": "INTERVIEW", "reached": 9, "conversionRate": 50 },
      { "stage": "SELECTED", "reached": 4, "conversionRate": 44 },
      { "stage": "OFFERED", "reached": 3, "conversionRate": 75 }
    ],
    "applicationTrend": [
      { "period": "2026-11-06", "applications": 0 },
      { "period": "2026-11-07", "applications": 2 }
    ],
    "topJobs": [
      { "jobId": 18, "title": "Product Engineer", "applications": 12 }
    ],
    "jobOptions": [
      { "jobId": 18, "title": "Product Engineer", "status": "PUBLISHED" }
    ]
  }
}
```

The KPI calculations, date boundaries, filters, and empty-range behavior are
defined in [analytics-kpis.md](./analytics-kpis.md).
