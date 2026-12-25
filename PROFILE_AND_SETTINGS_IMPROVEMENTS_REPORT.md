# Profile and Settings Improvements Report

## Profile photo upload

- Implemented authenticated multipart `POST /api/users/me/photo`.
- Implemented `DELETE /api/users/me/photo`.
- Frontend provides gallery and camera file inputs, preview, Save, Cancel,
  and Remove Photo actions.
- Upload limit is 5 MB.
- Allowed MIME types are JPG/JPEG, PNG, and WebP.
- Backend checks file signatures as well as MIME/extension handling.
- Files are assigned random names and stored in configurable persistent disk
  storage.
- MongoDB stores the resulting `/uploads/...` or configured public URL.
- Replacement removes the prior local upload when identifiable.

Disk storage is suitable for a local deployment or a host with a persistent
writable volume. Object storage/CDN is not configured, and production
persistence through ephemeral hosting requires external object storage or a
persistent mount.

## Sidebar

- Removed My Skills from desktop and mobile sidebar navigation.
- Profile remains the skill-management location.

## Password change

- Implemented authenticated `PATCH /api/auth/password`.
- Frontend provides current/new/confirm fields, visibility controls,
  validation, loading/error/success states, and clears fields on success.
- Backend verifies bcrypt hash, validates strength, prevents identical
  password, hashes with bcrypt work factor 12, and revokes the current token.

## Files

Main files modified/created include profile/settings UI, AppShell, auth and
user routes/controllers/services, upload middleware/storage configuration,
tests, environment examples, and deployment documentation.

## Tests

- Frontend lint: PASS with one existing `store.jsx` set-state-in-effect
  warning.
- Frontend production build: PASS.
- Authentication suite: PASS, including password-change test.
- Profile-photo suite: PASS.
- Existing backend suites: PASS in the final sequential run.

## Remaining

- Browser/E2E/responsive and camera behavior could not be verified without a
  shared browser.
- Object-storage credentials/provider selection are external and unconfigured.
- Temporary test cleanup and exact Atlas stability require further
  environment/database verification.
