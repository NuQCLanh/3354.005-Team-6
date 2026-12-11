# Part 3 test results

Executed directly in `/Users/emilia/IdeaProjects/3354.005-Team-6` on branch `part-3-sign-in`, 11 December 2026.

Command from the repository root:

```sh
npm --prefix tools/part3 run coverage -- --json --outputFile=docs/part3/evidence/auth-tests.json
```

- Authentication: **51 passed, 0 failed, 0 skipped**.
- C5 line coverage: **100%**; branch coverage: **97.18%**.
- Coverage applies only to `src/auth-gateway/tokenCheck.js`, not the entire app.
- Tests use real Express and an in-memory SQLite student table; Firebase verification is mocked.
- QAS-03: 20 full-app cases written, **not run**, because the app/database/seed/review components are not yet present.
- Actual Firebase sign-in: **not tested**, pending a real-account acceptance test; public config and local test server are ready.

The JSON results, coverage summary and source hashes in this directory are evidence from this repository run. No passing integration or live-provider result is claimed.


Hardening checks additionally cover explicit development/test mode, oversized tokens,
provider outages, authentication response headers, invalid timeout settings, and late
verification after a timeout. Firebase billing/settings were not changed. These checks
use an injected verifier and do not prove a real Firebase account is configured.

Local smoke check: page, client script and pinned Firebase CDN modules returned HTTP 200; POST /api/auth/check without authorization returned 401. No account was created and no verification email was sent by these automated checks.
