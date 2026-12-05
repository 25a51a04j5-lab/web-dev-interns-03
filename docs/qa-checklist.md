
# Manual QA Checklist

## 1. Authentication and Authorization

- [ ] Login with valid credentials.
- [ ] Reject invalid credentials.
- [ ] Reject protected requests without a token.
- [ ] Reject expired tokens.
- [ ] Verify HR permissions.
- [ ] Verify ADMIN permissions.
- [ ] Verify CANDIDATE permissions.

## 2. Candidate Profile

- [ ] Retrieve candidate profile.
- [ ] Update candidate profile.
- [ ] Reject invalid phone numbers.
- [ ] Reject unsupported fields.
- [ ] Reject empty updates.
- [ ] Ensure candidates cannot modify another candidate's profile.

## 3. Resume Upload

- [ ] Upload valid PDF.
- [ ] Reject DOC, DOCX, and other unsupported file types.
- [ ] Reject files larger than 5 MB.
- [ ] Reject unauthenticated uploads.
- [ ] Verify protected resume downloads.

## 4. Job Management

- [ ] Create a job.
- [ ] Edit a job.
- [ ] Publish a job.
- [ ] Close a job.
- [ ] Archive a job.
- [ ] Reject invalid job data.
- [ ] Ensure public users cannot view drafts.
- [ ] Ensure HR can view drafts.

## 5. Pipeline

- [ ] Perform a valid transition.
- [ ] Reject an invalid transition.
- [ ] Reject changes to final statuses.
- [ ] Reject candidate attempts to change stages.
- [ ] Verify audit record creation.
- [ ] Verify failed transitions do not create successful audit records.

## 6. Search and Pagination

- [ ] Search by job.
- [ ] Search by stage.
- [ ] Search by candidate name.
- [ ] Search by email.
- [ ] Filter by date.
- [ ] Navigate between pages.
- [ ] Verify total result count.
- [ ] Verify empty search results.
- [ ] Reject invalid filter values.
- [ ] Reject invalid pagination parameters.

## 7. Frontend

- [ ] Verify loading states.
- [ ] Verify empty states.
- [ ] Verify error states.
- [ ] Verify 401 handling.
- [ ] Verify 403 handling.
- [ ] Verify form validation.
- [ ] Verify pagination.
- [ ] Verify resume upload feedback.
- [ ] Verify application submission feedback.

## 8. Interviews and Offers

- [ ] Schedule, reschedule, and cancel an interview as HR/Admin.
- [ ] Verify candidates see their own interview schedule but not internal notes or feedback.
- [ ] Submit and review internal interview feedback as HR/Admin.
- [ ] Create and issue an offer; accept or decline it as the candidate.
- [ ] Verify candidates cannot view or respond to another candidate's offer.

## 9. Onboarding, Administration, and Notifications

- [ ] Create onboarding tasks for a candidate with an accepted offer.
- [ ] Verify candidates can complete only their own onboarding tasks.
- [ ] Update company settings and manage staff as the company Admin.
- [ ] Verify staff and activity history are scoped to the Admin's company and role.
- [ ] Verify users see only their own notifications.
- [ ] Confirm mock email notifications are visibly labeled as simulated and not emailed.

## 10. Analytics and Release

- [ ] Review and merge outstanding approved Week 4 PRs; rerun checks on `main`.
- [ ] Keep `main` runnable after merges.
- [ ] Run backend tests.
- [ ] Run frontend tests and production build.
- [ ] Review analytics date ranges, job/status filters, company scoping, and metric tooltips.
- [ ] Verify application trend, stage conversion, offer outcomes, and pipeline distribution.
- [ ] Check analytics cards and charts at desktop and mobile widths.
- [ ] Apply migrations 001, 002, and 003 to a clean MySQL database, then load the demo seed.
- [ ] Verify database connection.
- [ ] Verify seeded workflows through the frontend and API.
- [ ] Build and start the Docker Compose stack; check API health and frontend routing.
- [ ] Verify all protected routes and role boundaries against the permission matrix.
- [ ] Follow the production deployment guide and record provider-specific limits/secrets setup.
- [ ] Confirm uploaded resumes survive an API restart/redeploy; use a persistent disk or object storage.
- [ ] Restrict the managed MySQL ingress to the selected API egress addresses and require verified TLS.
- [ ] Run the full register → apply → schedule interview → issue offer → accept offer → analytics journey.
- [ ] Capture sanitized screenshots of the Candidate, HR, and Admin primary pages after deployment.
- [ ] Confirm final report, technical presentation, and submission materials are complete.
