
# Qveto ATS Permission Matrix

Legend: ✅ Allowed | ❌ Denied | 👤 Own records only | 🔓 Public access

## 1. Authentication and Accounts

| Action | ADMIN | HR | CANDIDATE | Notes |
|---|---|---|---|---|
| Register account | 🔓 | 🔓 | 🔓 | Public registration creates Candidate accounts only |
| Log in | ✅ | ✅ | ✅ | |
| View own profile | ✅ | ✅ | ✅ | |
| Create HR/Admin accounts | ✅ | ❌ | ❌ | Staff accounts cannot self-register |
| List staff users | ✅ | ❌ | ❌ | Company-scoped |
| Change role/deactivate user | ✅ | ❌ | ❌ | |

## 2. Company and Jobs

| Action | ADMIN | HR | CANDIDATE | Notes |
|---|---|---|---|---|
| Configure company settings | ✅ | ❌ | ❌ | |
| View published jobs | 🔓 | 🔓 | 🔓 | |
| View unpublished jobs | ✅ | ✅ | ❌ | |
| Create/edit jobs | ✅ | ✅ | ❌ | |
| Publish/close/archive jobs | ✅ | ✅ | ❌ | |

## 3. Applications and Candidate Pipeline

| Action | ADMIN | HR | CANDIDATE | Notes |
|---|---|---|---|---|
| Submit application | ❌ | ❌ | ✅ | |
| View own applications | ❌ | ❌ | 👤 | |
| View all applications | ✅ | ✅ | ❌ | HR company-scoped |
| Search candidates | ✅ | ✅ | ❌ | HR company-scoped |
| Change application stage | ✅ | ✅ | ❌ | |
| View application history | ✅ | ✅ | ❌ | HR company-scoped |

## 4. Resumes

| Action | ADMIN | HR | CANDIDATE | Notes |
|---|---|---|---|---|
| Upload own resume | ❌ | ❌ | 👤 | File type and size validated |
| Download own resume | ❌ | ❌ | 👤 | |
| Download application resume | ✅ | ✅ | ❌ | HR company-scoped; access should be logged |

## 5. Interviews

| Action | ADMIN | HR | CANDIDATE | Notes |
|---|---|---|---|---|
| Schedule/reschedule/cancel interviews | ✅ | ✅ | ❌ | |
| View all interviews | ✅ | ✅ | ❌ | HR company-scoped |
| View own interviews | ❌ | ❌ | 👤 | |
| Submit interview feedback | ✅ | ✅ | ❌ | |

## 6. Offers and Onboarding

| Action | ADMIN | HR | CANDIDATE | Notes |
|---|---|---|---|---|
| Generate/issue offers | ✅ | ✅ | ❌ | |
| View own offers | ❌ | ❌ | 👤 | |
| Accept/decline own offers | ❌ | ❌ | 👤 | |
| Manage onboarding checklists | ✅ | ✅ | ❌ | HR company-scoped |

## 7. Notifications, Analytics and Activity

| Action | ADMIN | HR | CANDIDATE | Notes |
|---|---|---|---|---|
| View own notifications | 👤 | 👤 | 👤 | Recipient determined by authenticated account |
| View hiring analytics | ✅ | ✅ | ❌ | HR company-scoped |
| View system activity log | ✅ | ❌ | ❌ | Admin-only |

## Enforcement Rules

1. Protected routes must authenticate users first. Missing or invalid authentication returns HTTP 401.
2. Authenticated users without the required permission receive HTTP 403.
3. HR access to company-owned records must be restricted to the assigned company.
4. Candidate access to private records must be restricted to records belonging to the authenticated candidate.
5. Route-level permissions and service/data-layer ownership checks must work together.
6. User roles must be verified against the current user record so deactivated or demoted users lose access.
7. Public registration must never allow users to choose an Admin or HR role.
8. Sensitive file access and administrative actions should be logged where supported.

## Verification Notes

This matrix documents intended access rules. Automated tests cover important authorization paths, but company-level isolation should also be verified against a real MySQL integration test environment.
