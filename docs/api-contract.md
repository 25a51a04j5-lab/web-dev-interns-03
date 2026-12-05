# Week 3 API Contract

This document defines the planned API shapes for interviews, offers, notifications,
and activity history. These endpoints are a contract for upcoming implementation;
they are not all available in the backend yet. The Week 2 routes remain documented
in [api-contract-week2.md](./api-contract-week2.md).

## Conventions

- API prefix: `/api`
- Protected routes require `Authorization: Bearer <token>`.
- Dates and times use ISO 8601 timestamps with a timezone offset or `Z`.
- Responses use JSON. IDs are positive integers.
- HR and Admin access is restricted to records belonging to their company.
- Candidates can only read interviews, offers, notifications, and activity related
  to their own account and applications.
- Invalid input returns `400`; missing/invalid authentication returns `401`;
  authenticated but unauthorized requests return `403`; inaccessible records
  return `404`; invalid lifecycle changes return `409`.

## Candidate applications

### List the authenticated candidate's applications

`GET /api/applications/mine`

Access: Candidate only. The candidate ID is taken from the authenticated session;
clients cannot request another candidate's applications.

Response: `200` with `{ "applications": [ ... ] }`.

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

Response: `{ "success": true, "count": 1, "data": [ ... ] }`. The payload includes
the workflow message and delivery mode/status. Notification events are in-app
records; SMTP is optional and is not required for the workspace timeline.

### List system activity history

`GET /api/activity-logs?limit=200`

Access: Administrator only. The optional limit is capped by the server, and the
response includes action, actor, entity, metadata, and timestamp.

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

## Notifications

Notification events are created by backend workflows; clients do not create or
edit delivery records directly. Email delivery may be mocked or disabled in a
development environment and must be identified as such.

### List notifications for the signed-in user

`GET /api/notifications?page=1&limit=20`

Access: any authenticated user; results are restricted to that user's recipient
ID. `page` defaults to 1 and `limit` defaults to 20 with a maximum of 100.

Response: `200`

```json
{
  "notifications": [
    {
      "id": 52,
      "eventType": "OFFER_ISSUED",
      "payload": { "applicationId": 18, "offerId": 9 },
      "deliveryStatus": "PENDING",
      "attemptedAt": null,
      "createdAt": "2026-11-24T10:00:00Z"
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 1,
    "totalPages": 1
  }
}
```

Possible event types include `APPLICATION_RECEIVED`, `INTERVIEW_SCHEDULED`,
`INTERVIEW_RESCHEDULED`, `INTERVIEW_CANCELLED`, and `OFFER_ISSUED`.
`deliveryStatus` is `PENDING`, `SENT`, or `FAILED`.

## Activity history

### List activity for an entity

`GET /api/activity?entityType=APPLICATION&entityId=18&page=1&limit=20`

Access: HR/Admin for entities in their company; Candidates only for their own
application and related entities. The API must apply entity-level authorization
before returning records.

Response: `200`

```json
{
  "activities": [
    {
      "id": 87,
      "actorId": 4,
      "action": "OFFER_ISSUED",
      "entityType": "APPLICATION",
      "entityId": 18,
      "details": { "offerId": 9 },
      "createdAt": "2026-11-24T10:00:00Z"
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 1,
    "totalPages": 1
  }
}
```

Activity is append-only. Interview schedule/reschedule/cancel, offer draft/issue/
response, and application-stage changes should write activity records through the
shared activity service.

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

`GET /api/analytics/overview?range=30d`

Access: authenticated Admin or HR users. Every metric is scoped to the authenticated
user's company. Candidates and unauthenticated users are denied.

`range` accepts `30d`, `90d`, or `12m` and defaults to `30d`. Unsupported values return
`400`.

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
    "pipeline": [
      { "stage": "APPLIED", "count": 16 },
      { "stage": "SCREENING", "count": 8 },
      { "stage": "INTERVIEW", "count": 5 },
      { "stage": "SELECTED", "count": 2 },
      { "stage": "OFFERED", "count": 1 },
      { "stage": "REJECTED", "count": 1 },
      { "stage": "WITHDRAWN", "count": 1 }
    ],
    "applicationTrend": [
      { "period": "2026-11-06", "applications": 0 },
      { "period": "2026-11-07", "applications": 2 }
    ],
    "topJobs": [
      { "jobId": 18, "title": "Product Engineer", "applications": 12 }
    ]
  }
}
```

The KPI calculations, date boundaries, and empty-range behavior are defined in
[analytics-kpis.md](./analytics-kpis.md).
