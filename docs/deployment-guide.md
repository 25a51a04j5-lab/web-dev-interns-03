# Project 1 deployment guide

This guide is tailored to the selected Render frontend/API + Oracle MySQL HeatWave
path. No provider resources have been created yet. Free-tier availability, outbound
IP rules, and account requirements vary; confirm current terms before creating
resources.

## Suggested demo topology

```text
Browser
  -> Render Static Site (React build)
  -> HTTPS API origin (Render Node web service)
  -> TLS connection to managed MySQL 8
```

The static site and API have different origins, so the API must allow only the
published frontend origin through `FRONTEND_ORIGINS`. The database must accept
connections from the API host over verified TLS. Do not expose MySQL broadly to
the public internet.

Render's free web services sleep after 15 minutes without traffic and can take
about a minute to wake. This is suitable for a demonstration, not production
availability. See the [Render free plan documentation](https://render.com/docs/free).

### Important persistence and networking constraints

- The API stores uploaded resumes on its local filesystem. Render filesystems are
  ephemeral unless a persistent disk is attached. Persistent disks require a paid
  web service, preserve only files under the mount path, and prevent scaling that
  service to multiple instances. For this implementation, mount a disk at
  `/var/data`, set `UPLOAD_DIRECTORY=/var/data/resumes`, and keep the API at one
  instance. Without that disk, uploaded resumes can disappear after a restart or
  deploy. See [Render disk limitations](https://render.com/docs/disks).
- Render's default outbound IP ranges are shared by services in a region. Oracle
  recommends restricting public database access to a single IP or small range.
  Prefer a Render dedicated outbound IP set and allow only those exact addresses
  to reach MySQL port 3306 in the Oracle VCN rules; dedicated IPs have an
  additional cost and must be in the API service's region. Do not allow
  `0.0.0.0/0`. If using shared Render egress ranges for a temporary demo, review
  the full current range list and understand that this is a broader trust boundary.
  See [Render outbound IPs](https://render.com/docs/outbound-ip-addresses),
  [Render dedicated IPs](https://render.com/docs/dedicated-ips), and
  [Oracle MySQL security best practices](https://docs.oracle.com/en-us/iaas/mysql-database/doc/security-best-practices.html).

## 1. Create a managed MySQL database

1. Create an Oracle MySQL HeatWave DB system in the closest practical region to the
   Render service. Oracle documents an Always Free DB system, but availability,
   quotas, home-region restrictions, and account requirements must be confirmed in
   its [Always Free setup guide](https://docs.oracle.com/en-us/iaas/mysql-database/doc/creating-always-free-db-system.html).
2. Create an isolated application database and user. Configure the Oracle VCN
   ingress rules to permit only the selected Render egress addresses on TCP port
   3306. Do not expose MySQL broadly to the public internet.
3. Require TLS for database connections and download the provider CA certificate
   from its official console/docs.
4. Keep the CA certificate private. Supply its PEM contents as `DATABASE_SSL_CA`
   to the API service; this project enables certificate verification when that
   variable is configured. Do not set `rejectUnauthorized` to `false`.
5. Apply the schema to an empty database, in order:

   ```bash
   mysql --host="$DATABASE_HOST" --port="$DATABASE_PORT" \
     --user="$DATABASE_USER" --password \
     --ssl-mode=VERIFY_IDENTITY --ssl-ca=/secure/path/mysql-ca.pem \
     "$DATABASE_NAME" < database/migrations/001_initial_schema.sql
   mysql --host="$DATABASE_HOST" --port="$DATABASE_PORT" \
     --user="$DATABASE_USER" --password \
     --ssl-mode=VERIFY_IDENTITY --ssl-ca=/secure/path/mysql-ca.pem \
     "$DATABASE_NAME" < database/migrations/002_week3_workflows.sql
   mysql --host="$DATABASE_HOST" --port="$DATABASE_PORT" \
     --user="$DATABASE_USER" --password \
     --ssl-mode=VERIFY_IDENTITY --ssl-ca=/secure/path/mysql-ca.pem \
     "$DATABASE_NAME" < database/migrations/003_workflow_foreign_key_types.sql
   ```

   Use the provider's recommended TLS options if its CA or client requires a
   different connection command. Never place passwords directly in shell history.
6. Do **not** load `database/seed/001_demo_seed.sql` into a public production
   database. It contains fixed demo users and is intended only for local demos.
7. Configure the API's host-based database variables:
   `DATABASE_HOST`, `DATABASE_PORT`, `DATABASE_NAME`, `DATABASE_USER`,
   `DATABASE_PASSWORD`, and `DATABASE_SSL_CA`. Leave `DATABASE_URL` blank when
   using `DATABASE_SSL_CA`; this repository intentionally rejects a URL+CA
   combination rather than silently skipping TLS verification.

## 2. Create the initial company administrator

Public registration intentionally creates Candidate accounts only. After schema
migrations, use the guarded bootstrap script exactly once against the empty
production database:

1. In a trusted one-off shell or provider console, set database variables and:
   `BOOTSTRAP_COMPANY_NAME`, `BOOTSTRAP_ADMIN_NAME`, `BOOTSTRAP_ADMIN_EMAIL`, and
   `BOOTSTRAP_ADMIN_PASSWORD`.
2. Use a unique password with at least 12 characters. Keep it out of command-line
   arguments, source control, and logs.
3. From the `backend/` directory, run:

   ```bash
   npm ci
   npm run bootstrap:admin
   ```

4. Confirm the administrator can log in, then remove all `BOOTSTRAP_ADMIN_*`
   variables from the execution environment. The script refuses to run if users
   or companies already exist and stores only a bcrypt password hash.

## 3. Deploy the API

For a Render Node web service:

1. Connect the repository and create a Web Service with root directory `backend/`.
2. Set build command `npm ci` and start command `npm start`.
3. Add these values in the host's secret/environment settings, not in Git:
   - `NODE_ENV=production`
   - `JWT_SECRET`: generate a long random secret; the API refuses the development fallback in production.
   - `DATABASE_HOST`, `DATABASE_PORT`, `DATABASE_NAME`, `DATABASE_USER`,
     `DATABASE_PASSWORD`, and `DATABASE_SSL_CA`
   - `UPLOAD_DIRECTORY=/var/data/resumes` after attaching a persistent disk mounted
     at `/var/data`; otherwise resume files are not durable across restarts/deploys.
   - `FRONTEND_ORIGINS`: leave empty until the static site's exact HTTPS origin is known.
   - Optional SMTP settings: `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`,
     `SMTP_FROM`, and `SMTP_SECURE`
4. Let the host provide `PORT`; the server uses it when present.
5. Wait for the service to become healthy and check `https://<api-host>/api/health`.
   A healthy response proves process availability only; it is not a full database
   or workflow test.

If SMTP is not configured, notification events are still available in-app but are
recorded as simulated, not emailed. The Notifications workspace labels this mode.

## 4. Deploy the frontend

For a Render Static Site:

1. Create a Static Site from the same repository with root directory `frontend/`.
2. Set build command `npm ci && npm run build` and publish directory `dist`.
3. Set `VITE_API_BASE_URL` to `https://<api-host>/api` before the build. Vite embeds
   this public API base URL into the static bundle; never put secrets in `VITE_*`
   variables.
4. Add a rewrite rule `/*` → `/index.html` with status `200` for client-side routes.
5. Copy the static site's exact HTTPS origin, then set the API's
   `FRONTEND_ORIGINS` to that origin. Multiple allowed origins are comma-separated;
   do not use `*`.
6. Redeploy the API and frontend after setting the final origins and build-time API URL.

The API handles CORS preflight only for origins listed in `FRONTEND_ORIGINS`.
`Authorization` and `Content-Type` headers are permitted; cookies are not used.

## 5. Verify the deployed workflow

Use synthetic accounts and non-sensitive data. Complete these checks in order:

1. Open the frontend and verify the API health endpoint.
2. Register a Candidate, log in, and update the profile.
3. Log in as the bootstrapped Admin and create an HR account.
4. As HR, create and publish a job; as Candidate, apply and upload a synthetic PDF.
5. As HR, advance the application, schedule an interview, and issue an offer.
6. As Candidate, verify own interview details, accept the offer, and complete onboarding.
7. As HR/Admin, confirm analytics counts, job/status filters, conversion, and offer outcomes.
8. Verify cross-company and cross-candidate records remain inaccessible.
9. Verify allowed CORS origin succeeds and an unlisted origin is not granted access.
10. Capture sanitized Candidate, HR, and Admin page screenshots only after the complete
    journey succeeds; do not include tokens, real resumes, or personal data.

For local container validation instead, use the Docker Compose instructions in the
[README](../README.md). A successful configuration parse does not count as a built
or smoke-tested deployment.

## Current deployment status

The team selected Render + Oracle MySQL HeatWave, but has not provisioned provider
accounts, a production database, or a public environment. A durable deployment also
requires deciding whether to pay for a Render persistent disk and dedicated egress
IP, or to fund a separate object-storage implementation. Deployment and full
integration checks remain pending until accounts, network access, and that
persistence choice are configured.
