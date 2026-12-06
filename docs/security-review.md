# Week 4 Security Review

Date: 5 December 2026
Project: Qveto Smart Recruitment ATS

## 1. Authentication
- Passwords are hashed using bcryptjs.
- Login uses a generic invalid-credentials response.
- A dummy password hash is used when an email is not found.
- JWT tokens are signed using HS256 and have a configurable expiry.
- Authentication verifies the token and reloads the user from the database.
- Disabled or missing accounts are rejected.
- Production configuration requires JWT_SECRET to contain at least 32 characters.

## 2. Authorization
- Role permissions are centrally defined for ADMIN, HR and CANDIDATE.
- Protected routes use authentication and permission middleware.
- Candidate access is restricted to permitted candidate operations.
- HR resume access is scoped to the HR user's company.
- Admin access is governed by the central permission configuration.

## 3. Resume upload and download
- Resume uploads are limited to 5 MB.
- Only PDF MIME types and .pdf filenames are accepted.
- PDF file signatures are checked.
- Resume files are stored using generated filenames.
- Original filenames are sanitized before download.
- Candidate and HR download permissions are enforced through protected routes.

## 4. Security headers and configuration
- Helmet middleware is enabled in the Express application.
- Environment configuration is loaded through dotenv.
- Production JWT secret length is validated.
- Database credentials and secrets must remain outside source control.

## 5. Verification
- Authentication tests passed.
- Authorization tests passed.
- Resume upload/download and access-control tests passed.
- HR company-scope test passed using synthetic in-memory fixtures.
- Full backend test suite after conflict resolution: 28 suites and 140 tests passed.

## 6. Remaining security recommendations
- Verify HR company isolation against a real MySQL test database.
- Add upload malware scanning if required by deployment policy.
- Configure production rate limiting and HTTPS.
- Review CORS origins and production error logging.
- Run dependency vulnerability remediation and review before deployment.
- Ensure uploaded resume storage is not publicly accessible.

## 7. Limitations
The automated tests use isolated in-memory repositories. Passing tests do not independently establish production database isolation or deployment security.
