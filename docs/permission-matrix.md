# Qveto ATS Permission Matrix

| Feature | ADMIN | HR | CANDIDATE |
|---|---|---|---|
| Create staff users | Allow | Deny | Deny |
| List users | Allow | Deny | Deny |
| Configure companies | Allow | Deny | Deny |
| Manage jobs | Allow | Allow | Deny |
| View unpublished jobs | Allow | Allow | Deny |
| Submit applications | Deny | Deny | Allow |
| View all applications | Allow | Allow | Deny |
| View own applications | Deny | Deny | Allow |
| Change application stage | Allow | Allow | Deny |
| Upload own resume | Deny | Deny | Allow |
| Download own resume | Deny | Deny | Allow |
| Download application resume | Allow | Company-scoped | Deny |
| Manage interviews | Allow | Allow | Deny |
| View own interviews | Deny | Deny | Allow |
| Provide interview feedback | Allow | Allow | Deny |
| Issue offers | Allow | Allow | Deny |
| View own offers | Deny | Deny | Allow |
| Respond to own offers | Deny | Deny | Allow |
| View analytics | Allow | Company-scoped | Deny |
| View system activity log | Allow | Deny | Deny |

## Enforcement
- Unauthenticated requests should receive HTTP 401.
- Authenticated users without permission should receive HTTP 403.
- HR access to company-owned records must be restricted to the assigned company.
- Candidate access to private records must be restricted to their own records.
- Route permissions and service-level ownership checks work together.

## 1. Authentication and Account

| Action | Admin | HR | Candidate | Notes |
|---|---|---|---|---|
| Register an account | 🔓 | 🔓 | 🔓 | Public registration always creates a **Candidate** |
| Log in | 🔓 | 🔓 | 🔓 | |
| View own profile (`/me`) | ✅ | ✅ | ✅ | |
| Create HR / Admin accounts | ✅ | ❌ | ❌ | Staff accounts are never self-registered |
| List company staff | ✅ | ❌ | ❌ | Limited to the administrator's company |
| Change a user's role / deactivate | ✅ | ❌ | ❌ | |

## 2. Company and Jobs

| Action | Admin | HR | Candidate | Notes |
|---|---|---|---|---|
| Configure company settings | ✅ | ❌ | ❌ | |
| View published jobs | 🔓 | 🔓 | 🔓 | |
| View draft / closed / archived jobs | ✅ | ✅ | ❌ | |
| Create / edit job | ✅ | ✅ | ❌ | |
| Publish / close / archive job | ✅ | ✅ | ❌ | |

## 3. Applications and Pipeline

| Action | Admin | HR | Candidate | Notes |
|---|---|---|---|---|
| Submit application | ❌ | ❌ | ✅ | |
| View own applications and status | ❌ | ❌ | 👤 | Never sees other candidates |
| View all applications / search candidates | ✅ | ✅ | ❌ | |
| Move candidate between stages | ✅ | ✅ | ❌ | Applied → Screening → Interview → Selected → Offered |
| View stage-change history (audit trail) | ✅ | ✅ | ❌ | |

## 4. Resumes

| Action | Admin | HR | Candidate | Notes |
|---|---|---|---|---|
| Upload resume | ❌ | ❌ | 👤 | Type and size validated |
| Download own resume | ❌ | ❌ | 👤 | |
| Download any resume | ✅ | ✅ | ❌ | Access should be logged |

## 5. Interviews

| Action | Admin | HR | Candidate | Notes |
|---|---|---|---|---|
| Schedule / reschedule / cancel interview | ✅ | ✅ | ❌ | |
| View all interviews | ✅ | ✅ | ❌ | |
| View own interviews | ❌ | ❌ | 👤 | |
| Submit interview feedback | ✅ | ✅ | ❌ | |

## 6. Offers and Onboarding

| Action | Admin | HR | Candidate | Notes |
|---|---|---|---|---|
| Generate / issue offer letter | ✅ | ✅ | ❌ | From approved template only |
| View own offer | ❌ | ❌ | 👤 | |
| Accept / decline own offer | ❌ | ❌ | 👤 | |
| Manage onboarding checklist | ✅ | ✅ | ❌ | |

## 7. Analytics and System

| Action | Admin | HR | Candidate | Notes |
|---|---|---|---|---|
| View hiring analytics | ✅ | ✅ | ❌ | |
| View system activity log | ✅ | ❌ | ❌ | Admin-only endpoint and workspace |
| View own workflow notifications | ✅ | ✅ | 👤 | Recipient is always taken from the authenticated account |

## Enforcement Rules

1. Every protected route runs `authenticate` first (no valid token → **401**).
2. Then `requireRole(...)` or `requirePermission(action)` runs (wrong role → **403**).
3. "Own records only" (👤) is checked in the service/data layer by comparing the record owner to `req.user.id`. Role alone is not enough.
4. Role comes from the signed token and is re-checked against the user record, so a deactivated or demoted user loses access immediately.
5. A client can never choose its own role at registration.
Note: This matrix documents intended access rules. Company-level isolation should also be verified against a real MySQL integration test environment.
