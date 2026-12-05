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

Note: This matrix documents intended access rules. Company-level isolation should also be verified against a real MySQL integration test environment.
