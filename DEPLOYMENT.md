# QuickSkill Release Preparation

## Scope

This guide records provider-neutral release and operations requirements
for the current frontend and backend. No hosting provider has been
selected, and this document does not deploy the application or change
runtime configuration.

## Current runtime

- The frontend is a Vite application. Build it from `frontend/`; the
  production static assets are written to `frontend/dist/`.
- The backend is an Express application. Start it from `backend/` with
  `npm start`.
- The backend reads `PORT`, `MONGODB_URI`, `MONGODB_DATABASE`, `JWT_SECRET`,
  `JWT_EXPIRES_IN`, `CORS_ORIGIN`, `UPLOAD_DIR`, `UPLOAD_PUBLIC_URL`,
  `CALL_RING_TIMEOUT_SECONDS`, `LIVEKIT_URL`, `LIVEKIT_API_KEY`, and
  `LIVEKIT_API_SECRET`.
- The frontend reads `VITE_API_BASE_URL` at build time. Variables with
  the `VITE_` prefix are included in browser-delivered code and must not
  contain secrets.
- The database connection selects `MONGODB_DATABASE` (default
  `quickskill`) and verifies its collections and indexes during startup.
  The HTTP server starts only after the database connection and
  collection initialization succeed.
- Startup creates missing collections and initializes model indexes, so
  the database identity needs those permissions unless collections and
  indexes are provisioned in advance.
- `GET /health` returns `200` when the database is connected and `503`
  otherwise. Use it as the backend readiness check.
- Browser requests are restricted to the exact comma-separated origins
  configured in `CORS_ORIGIN`. Replace the local origins in
  `backend/.env.example` with the approved frontend origin(s).
- The backend Socket.IO server uses the same approved origins. Include the
  exact Vercel production origin (and any approved preview origins) in
  Railway's `CORS_ORIGIN`; the API and Socket.IO handshake both require it.
- Vercel must build the frontend with `VITE_API_BASE_URL` set to the Railway
  HTTPS API base ending in `/api`. The Vercel catch-all rewrite serves the SPA
  for unknown paths and is not an API proxy, so the frontend's `/api` fallback
  must not be used in production.
- LiveKit's `LIVEKIT_URL`, `LIVEKIT_API_KEY`, and `LIVEKIT_API_SECRET` are
  backend-only Railway variables. Configure LiveKit to send signed webhooks to
  `https://<railway-domain>/api/calls/livekit-webhook`; call duration and
  unexpected disconnects depend on the `participant_joined`, `participant_left`,
  `participant_connection_aborted`, and `room_finished` events reaching this
  endpoint.

## Required environment configuration

Configure these values through the selected hosting platform's secret
and environment-variable facility. Do not commit production values.

### Backend

| Variable | Release requirement |
| --- | --- |
| `PORT` | Use the port supplied by the hosting platform; the app defaults to `5000`. |
| `MONGODB_URI` | Use a production database connection string. Keep credentials private and restrict database network access to the backend. |
| `MONGODB_DATABASE` | Use the approved production database name. Defaults to `quickskill`; use a separate disposable database for tests. |
| `JWT_SECRET` | Provide a strong, unique production secret. Never reuse a test or development value. |
| `JWT_EXPIRES_IN` | Choose and document the approved token lifetime. |
| `CORS_ORIGIN` | List only the approved production frontend origin(s), without local development origins. |
| `CALL_RING_TIMEOUT_SECONDS` | Positive integer ringing timeout; defaults to 30 seconds. |
| `LIVEKIT_URL` | LiveKit WebSocket URL (`wss://` in production). |
| `LIVEKIT_API_KEY` | Backend-only LiveKit API key. |
| `LIVEKIT_API_SECRET` | Backend-only LiveKit API secret. |
| `UPLOAD_DIR` | Persistent writable profile-photo storage directory. Use a persistent volume in hosted environments. |
| `UPLOAD_PUBLIC_URL` | Public origin/base used to construct uploaded-photo URLs. Leave blank for same-origin `/uploads` URLs. |

### Frontend

| Variable | Release requirement |
| --- | --- |
| `VITE_API_BASE_URL` | Set the HTTPS API base URL before building the frontend. This value is public in the generated bundle. |

## Release checks

Run commands from the indicated package directory:

1. Use a disposable, isolated, non-production MongoDB database for
   backend tests. Set `MONGODB_DATABASE` to that database name; the
   suites create temporary records, so never point them at production or
   a database containing user data.
2. In `backend/`, run the existing scripts: `npm test`,
   `npm run test:phase6`, `npm run test:phase7`,
   `npm run test:phase8`, `npm run test:phase9`, and
   `npm run test:phase10`.
3. In `frontend/`, run `npm run lint` and `npm run build`.
4. Configure the production `VITE_API_BASE_URL`, build the frontend, and
   confirm the generated app calls the intended HTTPS API.
5. Start the backend with the production environment and confirm
   `GET /health` reports a connected database.
6. Verify registration/login, an authenticated API request, CORS from
   the approved frontend origin, and expected rejection of an
   unapproved browser origin.
7. Confirm that backend errors do not return stack traces or secrets.

## Security and operations

- Serve the frontend and API over HTTPS.
- Keep database credentials and JWT secrets in backend-only secret
  storage. Do not place them in frontend variables, source files, logs,
  or deployment artifacts.
- Restrict database network access and database privileges to what the
  backend requires. Configure backups and verify a restore procedure
  before launch.
- Use the health endpoint for readiness monitoring. Alert on repeated
  unhealthy responses, API errors, and database connection failures.
- Retain application logs only as needed for operations; do not log
  passwords, bearer tokens, or private message content.
- Document who can rotate secrets, review logs, restore backups, and
  roll back a release before production launch.
- The current browser client stores bearer tokens in `localStorage`.
  Logout revokes the current token server-side, retaining only its
  SHA-256 fingerprint until token expiry, and disconnects sockets using
  that token. `localStorage` remains exposed to same-origin script
  execution; review whether cookie-based sessions or additional XSS
  defenses are required before production use.
- Confirm abuse protection for authentication endpoints before launch.
  Rate-limiting middleware is not currently configured.
- Keep test suites pointed at an isolated test database. They are not a
  production health check.

## Decisions and work still pending

- Select and approve frontend, backend, and database hosting.
- Approve production domains, CORS origins, database access policy,
  secret-management method, backup retention, and rollback procedure.
- Review the current token-storage approach and any required production
  security controls.
- Add provider-specific configuration only after those choices are
  approved.
- Perform the deployment and production smoke tests only after the
  deployment target and production settings are approved.

No hosting provider or deployment configuration is implied by this
guide.
