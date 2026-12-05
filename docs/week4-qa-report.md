# Week 4 QA Report

Date: 5 December 2026
Project: Qveto Smart Recruitment ATS
QA owner: Krithiha

## 1. Backend test execution

Command:
npm test -- --runInBand

Result:
- Test suites passed: 23
- Test suites failed: 0
- Tests passed: 123
- Tests failed: 0
- Snapshots: 0
- Execution time: 55.605 seconds

## 2. Areas covered
- Authentication and login
- Role-based authorization
- Job creation, publishing and visibility
- Candidate operations
- Application management
- Resume upload and download
- Interview authorization and service operations
- Offer authorization and service operations
- Notifications
- Activity logging
- Analytics API, service and repository

## 3. Resume security verification
Targeted command:
npm test -- --runInBand tests/resumes.test.js tests/applications.test.js

Result:
- 2 test suites passed
- 7 tests passed

Verified scenarios:
- Candidate can upload and download their own PDF resume.
- Missing and invalid resume uploads are rejected.
- Candidate cannot download another application's resume.
- HR can download a resume belonging to an application under the HR user's company in the isolated test fixture.

## 4. Analytics
Analytics endpoint:
GET /api/analytics

Supported filters:
- from
- to
- jobId
- status

Metrics include application totals, stage distribution, interview statistics, offer statistics and average time to hire.

HR analytics are scoped by company ID in the repository query.

Stage distribution represents current application stages, not stage-to-stage conversion. Date filters use application creation dates as the cohort.

## 5. Test environment
Jest uses isolated in-memory repositories instead of the configured development database. This prevents test fixtures from modifying persistent development records.

## 6. Outstanding verification
- Run browser-based candidate, HR and Admin end-to-end workflows.
- Verify HR cross-company isolation against MySQL integration fixtures.
- Verify frontend test results separately.
- Capture screenshots of the deployed or locally running application.
- Complete dependency vulnerability review before production deployment.

## 7. Conclusion
The backend automated test suite passed all 123 tests across 23 suites. Authentication, authorization, analytics, resume protection and core recruitment workflows have automated test coverage.

Browser-based end-to-end testing, production database verification and deployment security checks remain outstanding.
