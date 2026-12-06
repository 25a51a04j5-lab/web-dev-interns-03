# Week 4 QA Report

Date: 5 December 2026
Project: Qveto Smart Recruitment ATS
QA owner: Krithiha

This report was updated after merging the Week 4 work with the later Project 1
analytics implementation. It reflects the current API contract and latest local
backend test run; deployment and live MySQL verification remain outstanding.

## 1. Backend test execution

Command:
npm test -- --runInBand

Result:
- Test suites passed: 28
- Test suites failed: 0
- Tests passed: 140
- Tests failed: 0
- Snapshots: 0
- Execution time: 25.102 seconds in the current environment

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
GET /api/analytics/overview

Supported filters:
- range (`30d`, `90d`, or `12m`)
- jobId
- jobStatus (`ALL`, `DRAFT`, `PUBLISHED`, `CLOSED`, or `ARCHIVED`)

Metrics include application totals, current pipeline distribution, stage-history
conversion, offer outcomes, interview counts, and average time to hire.

HR analytics are scoped by company ID in the repository query.

Application-related analytics use applications submitted within the selected period
as the cohort. Stage conversion uses stage-history records within that cohort.

## 5. Test environment
Jest uses isolated in-memory repositories instead of the configured development database. This prevents test fixtures from modifying persistent development records.

## 6. Outstanding verification
- Run browser-based candidate, HR and Admin end-to-end workflows.
- Verify HR cross-company isolation against MySQL integration fixtures.
- Verify frontend test results separately.
- Capture screenshots of the deployed or locally running application.
- Complete dependency vulnerability review before production deployment.

## 7. Conclusion
The backend automated test suite passed all 140 tests across 28 suites.
Authentication, authorization, analytics, resume protection and core recruitment
workflows have automated test coverage.

Browser-based end-to-end testing, production database verification and deployment security checks remain outstanding.
