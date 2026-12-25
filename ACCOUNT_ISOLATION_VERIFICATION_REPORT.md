# Account Isolation Verification Report

## Scope

Step 1 verification for the QuickSkill project. This pass inspected authentication,
frontend account-state handling, backend private-data routes/controllers, and ran
the available isolation and ownership regression suites. No database reset,
existing-data deletion, prd.md/ARCHITECTURE.md change, or unrelated feature/UI
change was performed.

Additional investigation for the reported Megha/Shriraj live-data issue was
performed in this pass. Existing records were inspected read-only and no reset,
account recreation, or destructive cleanup was performed.

## Files Inspected

- `frontend/src/auth.jsx`
- `frontend/src/authContext.js`
- `frontend/src/useAuth.js`
- `frontend/src/App.jsx`
- `frontend/src/store.jsx`
- `frontend/src/services/apiClient.js`
- `frontend/src/services/authService.js`
- `frontend/src/pages/Profile.jsx`
- `frontend/src/pages/Dashboard.jsx`
- `backend/src/middleware/authenticate.js`
- `backend/src/routes/userRoutes.js`
- `backend/src/controllers/userController.js`
- `backend/test/accountIsolationApi.test.js`
- Backend private-data controllers/routes for favorites, notifications, exchange
  requests, exchanges, messages, sessions, and reviews.

## Automated Backend Results

The following suites passed:

| Suite | Result |
| --- | --- |
| `npm run test:auth` | PASS |
| `npm test` | PASS |
| `npm run test:phase6` | PASS |
| `npm run test:phase7` | PASS |
| `npm run test:phase8` | PASS |
| `npm run test:phase9` | PASS |
| `npm run test:phase10` | PASS |
| `npm run test:profile` | PASS |
| `npm run test:isolation` | PASS |

The isolation suite verified that two generated accounts retain separate private
skills and that one account receives `404` for cross-account skill update/delete
attempts.

Existing Mongoose `findOneAndUpdate`/`findOneAndReplace` deprecation warnings
were emitted. They are not account-isolation failures.

## Backend Audit

- Authentication derives `request.userId` from the verified JWT subject and loads
  the corresponding user; private routes use that identity rather than a
  frontend-supplied user ID.
- Profile, photo, and private skill operations are scoped to `request.userId`.
  Private skill update/delete queries include both the record ID and owner
  `request.userId`.
- Favorites and notifications use the authenticated user ID and ownership checks.
- Exchange requests, exchanges, messages, sessions, and reviews contain
  authenticated participation/ownership checks in their controllers.
- The inspected private controllers do not appear to trust frontend-supplied
  authenticated identity in place of `request.userId`.

No concrete backend account-isolation defect was established in this pass.

## Live Database Ownership Check

A read-only check of the named accounts found separate correctly associated
ownership records:

- Megha: 1 `user_skills` document owned by Megha's user ObjectId.
- Shriraj: 5 `user_skills` documents owned by Shriraj's user ObjectId.

No Megha/Shriraj skill document was found with the wrong owner reference in the
checked records. This does not prove that every historical record is correct,
but it rules out the obvious shared/cross-owner defect for the currently checked
Megha/Shriraj records.

## Frontend Account-State Audit

- Successful login/register set the authenticated user and auth token.
- Logout clears the token and authenticated user.
- Auth session restoration derives the current account from the backend using
  the stored token.
- `AppStateProvider` clears account-specific favorites and notifications when
  unauthenticated and reloads them based on the authenticated identity.
- `AppStateProvider` and realtime/socket setup depend on the current user ID.
- Profile state is cleared and reloaded when the public profile ID or
  authenticated user ID changes.
- Credential-operation 401 responses are excluded from generic session
  expiration handling, preventing login/register/password failures from
  clearing a valid session.

A concrete account-keying weakness was found in `Dashboard.jsx`: its private
skills loader did not include the authenticated user ID as an account identity
or guard returned skills against the account that initiated the request. The
Dashboard could therefore retain or display account-sensitive skills if account
state changed while the page remained mounted or a request belonged to a prior
account. This is a frontend stale-account risk, not proof that this was the
only source of the reported live symptom.

## Browser Verification

Browser access was available through the integrated browser. The frontend was
started and the landing page and login route loaded successfully. Actual
Megha/Shriraj account verification could not be performed:

- Credentials for the real Megha and Shriraj accounts were not provided.
- No password was inferred or recovered.
- No existing account was reset or modified.
- Temporary test accounts were not substituted because the requested verification
  is for the actual accounts.

The browser-only account-switch, refresh, profile-photo, and private-data journey
is therefore not complete.

## Issues Discovered

- No established application code defect was found by the backend suites or
  inspected frontend/backend ownership paths.
- Automated tests do not constitute browser verification of the real Megha and
  Shriraj accounts.
- Browser verification is blocked by missing real-account credentials.

## Root Cause

The backend ownership model and the currently inspected named-account database
records are consistent. No backend cross-owner root cause was established.

The frontend root risk established in code was the Dashboard private-skills
state not being explicitly account-keyed. Dashboard skills are now treated as
valid only for the authenticated user ID that loaded them. The live browser
switch symptom affecting Profile itself remains unconfirmed without the
Shriraj-side credentials/session.

## Changes Made

- Updated `frontend/src/pages/Dashboard.jsx` so private skills are associated
  with the authenticated user ID and are hidden unless the loaded skills belong
  to the current account.
- Strengthened `backend/test/accountIsolationApi.test.js` to verify separate
  private skills for both accounts and separation in public profiles.
- Allowed an ignored `userId` request field in the skill-create route so a
  forged client owner ID is accepted and ignored; ownership remains derived
  from authenticated `request.userId`.
- Added account-keyed private-profile rendering in `frontend/src/pages/Profile.jsx`
  so private skills are hidden until they belong to the current authenticated
  account.
- Created/updated this verification report.

## Remaining Limitations

- Controlled browser login/logout/account-switch tests for the actual Megha and
  Shriraj accounts.
- Browser refresh and stale-state verification.
- Browser verification of account-specific profile photos and private skills.
- Confirmation of all private areas in live account behavior:
  profile, teaching skills, learning skills, favorites, notifications,
  exchange requests, messages, sessions, and reviews.

## Final Status: BLOCKED FOR LIVE REAL-ACCOUNT CONFIRMATION

Backend isolation/ownership suites pass, the named-account database records
checked are correctly owner-scoped, and an account-keying frontend risk was
hardened. Real two-account browser verification remains blocked without usable
Megha/Shriraj credentials or a controlled account session for Shriraj.

An exact live root cause is not established by the available evidence. The
backend and current database ownership checks do not reproduce cross-owner
sharing. The established frontend stale-account risk was hardened but cannot
be identified as the sole live symptom without controlled real-account browser
testing.
