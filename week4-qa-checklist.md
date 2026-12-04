# Week 4 QA Checklist

**Owner:** Krithiha  
**Scope:** End-to-end testing, access control, data integrity and QA evidence

Use this checklist during the Week 4 validation. Mark an item complete only after executing it and recording evidence.

## 1. Candidate workflow

- [ ] Register a candidate with valid details.
- [ ] Verify that invalid or duplicate registration is rejected.
- [ ] Log in as the candidate.
- [ ] View available jobs.
- [ ] Apply to a job with the required details.
- [ ] Upload a test resume using synthetic data.
- [ ] Verify that the application and resume are associated with the correct candidate and job.
- [ ] Verify that the candidate can view their own application status.

## 2. HR workflow

- [ ] Log in as an HR user.
- [ ] View applications belonging to the HR user's permitted company scope.
- [ ] Move an application through the permitted recruitment stages.
- [ ] Schedule an interview for the application.
- [ ] Verify that the interview is visible to the intended candidate and authorized HR user.
- [ ] Create and issue an offer.
- [ ] Verify that the issued offer is visible to the intended candidate.

## 3. Candidate offer workflow

- [ ] Log in as the candidate who received the offer.
- [ ] View the candidate's own issued offer.
- [ ] Accept the offer.
- [ ] Verify that the offer status is updated and remains consistent when viewed again.
- [ ] Confirm that another candidate cannot view or act on this offer.

## 4. Admin and analytics

- [ ] Log in with an authorized Admin or HR account.
- [ ] Open the analytics dashboard.
- [ ] Verify that displayed metrics correspond to the available synthetic records.
- [ ] Check filters and date-range behavior.
- [ ] Check empty-state behavior when no matching records exist.
- [ ] Verify that HR users cannot view data outside their permitted company scope.

## 5. Access-control checks

- [ ] Unauthenticated requests are rejected with the expected 401 response.
- [ ] Authenticated users with the wrong role are rejected with the expected 403 response.
- [ ] Candidates cannot schedule interviews or issue offers.
- [ ] Candidates cannot read another candidate's interview or offer.
- [ ] HR users cannot access Admin-only routes.
- [ ] Protected records cannot be accessed by changing an ID in the request URL.

Refer to `docs/permission-matrix.md` as the source of truth for expected role permissions.

## 6. Data-integrity checks

- [ ] Applications reference existing candidates and jobs.
- [ ] Interviews reference valid applications and participants.
- [ ] Offers reference valid applications and candidates.
- [ ] Status values are restricted to the statuses supported by the application.
- [ ] Created and updated timestamps are present and consistent.
- [ ] Sample records use synthetic names, email addresses and documents only.

## 7. Evidence to record

For each executed test, record:

| Field | What to capture |
|---|---|
| Test ID | Unique test-case identifier |
| Scenario | Action or workflow tested |
| Expected result | Intended application behavior |
| Actual result | Observed behavior |
| Status | Pass, fail or blocked |
| Evidence | Screenshot, API response or test log |
| Notes | Defect details or reason for blocking |

## 8. Completion note

This checklist is a test plan, not evidence that the scenarios have passed. Record actual outcomes after execution and include unresolved failures in the final QA report.
