# Qveto ATS Permission Matrix

Legend:
- Allowed: Access permitted
- Denied: Access prohibited
- Own records only: Access limited to the authenticated user's records
- Public: Available without authentication

## 1. Authentication and Accounts

| Action | ADMIN | HR | CANDIDATE | Notes |
|---|---|---|---|---|
| Register account | Public | Public | Public | Public registration always creates Candidate accounts |
| Log in | Allowed | Allowed | Allowed | |
| View own profile | Allowed | Allowed | Allowed | |
| Create HR/Admin accounts | Allowed | Denied | Denied | Staff accounts cannot self-register |
| List staff users | Allowed | Denied | Denied | Company-scoped |
| Change role/deactivate user | Allowed | Denied | Denied | |

## 2. Company and Jobs

| Action | ADMIN | HR | CANDIDATE | Notes |
|---|---|---|---|---|
| Configure company settings | Allowed | Denied | Denied | |
| View published jobs | Public | Public | Public | |
| View unpublished jobs | Allowed | Allowed | Denied | |
| Create/edit jobs | Allowed | Allowed | Denied | |
| Publish/close/archive jobs | Allowed | Allowed | Denied | |

## 3. Applications and Candidate Pipeline

| Action | ADMIN | HR | CANDIDATE | Notes |
|---|---|---|---|---|
| Submit application | Denied | Denied | Allowed | |
| View own applications and status | Denied | Denied | Own records only | Candidates cannot see other candidates |
| View all applications | Allowed | Allowed | Denied | HR company-scoped |
| Search candidates | Allowed | Allowed | Denied | HR company-scoped |
| Change application stage | Allowed | Allowed | Denied | Applied → Screening → Interview → Selected → Offered |
| View application history | Allowed | Allowed | Denied | HR company-scoped |

## 4. Resumes

| Action | ADMIN | HR | CANDIDATE | Notes |
|---|---|---|---|---|
| Upload own resume | Denied | Denied | Own records only | File type and size validated |
| Download own resume | Denied | Denied | Own records only | |
| Download application resume | Allowed | Allowed | Denied | HR company-scoped; access should be logged |

## 5. Interviews

| Action | ADMIN | HR | CANDIDATE | Notes |
|---|---|---|---|---|
| Schedule/reschedule/cancel interviews | Allowed | Allowed | Denied | |
| View all interviews | Allowed | Allowed | Denied | HR company-scoped |
| View own interviews | Denied | Denied | Own records only | |
| Submit interview feedback | Allowed | Allowed | Denied | |

## 6. Offers and Onboarding

| Action | ADMIN | HR | CANDIDATE | Notes |
|---|---|---|---|---|
| Generate/issue offers | Allowed | Allowed | Denied | |
| View own offers | Denied | Denied | Own records only | |
| Accept/decline own offers | Denied | Denied | Own records only | |
| Manage onboarding checklists | Allowed | Allowed | Denied | HR company-scoped |

## 7. Notifications, Analytics and Activity

| Action | ADMIN | HR | CANDIDATE | Notes |
|---|---|---|---|---|
| View own notifications | Own records only | Own records only | Own records only | Recipient determined by authenticated account |
| View hiring analytics | Allowed | Allowed | Denied | HR company-scoped |
| View system activity log | Allowed | Denied | Denied | Admin-only |

## Enforcement Rules

1. Protected routes must authenticate users first. Missing or invalid authentication returns HTTP 401.
2. Authenticated users without the required permission receive HTTP 403.
3. HR access to company-owned records must be restricted to the assigned company.
4. Candidate access to private records must be restricted to records belonging to the authenticated candidate.
5. Route-level permissions and service/data-layer ownership checks must work together.
6. User roles must be re-checked against the current user record so deactivated or demoted users lose access.
7. Public registration must never allow users to choose an Admin or HR role.
8. Sensitive file access and administrative actions should be logged where supported.

## Verification Notes

This matrix documents intended access rules. Automated tests cover important authorization paths, but company-level isolation should also be verified against a real MySQL integration test environment.
