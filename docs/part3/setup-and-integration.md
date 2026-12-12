# Part 3 setup and integration

## Q4: sign-in provider

Use Firebase Authentication Email/Password, as specified by the final team guide. The user supplied the public web configuration for `cometeatss-team6`. It is now saved in `public/firebase-config.js`; the local ignored `.env` sets that project ID and disables test tokens. Provider settings and a real-account acceptance test still need confirmation. The steps below remain a setup checklist, not a claim that each console step was performed.

1. In the Firebase console, create the team project without enabling paid billing. Record its actual project ID.
2. Enable Authentication → Email/Password.
3. Register a Web app and copy its public `apiKey`, `authDomain`, `projectId` and `appId` into `public/firebase-config.js`. Copy any other required fields from Firebase's web configuration if supplied. These values identify the web app; do not put service-account private keys here.
4. Check Authorized domains and add `localhost` for the local demonstration. Add the final deployed domain only if the team deploys.
5. Ask Part 1 to add the following variable names to `.env.example`. In the uncommitted `.env`, supply the real project ID:

```dotenv
FIREBASE_PROJECT_ID=
ALLOW_TEST_TOKENS=false
```

6. Part 6's page must register with `createUserWithEmailAndPassword`, send verification email, and refresh the user's ID token after verification (`getIdToken(true)`) so the updated verification claim reaches the backend. Passwords stay with Firebase; our database stores only the verified email/flag.
7. Demonstrate an actual verified UTD sign-in, a successful review, an unverified UTD rejection and a non-UTD rejection. Until then, record real-provider integration as **not tested**.

Firebase's published Spark limits checked for this task list 1,000 address-verification emails/day, 150 password-reset emails/day and 100 new accounts/hour per IP. Identity Platform upgrades have additional daily-active-user limits; confirm the selected project's configuration rather than promising unlimited use. Limits can change. Sources: [Firebase Authentication limits](https://firebase.google.com/docs/auth/limits), [password-based authentication](https://firebase.google.com/docs/auth/web/password-auth).

## Backend wiring for Parts 1 and 4

The production interface is exactly `makeTokenCheck(db)`. The optional second argument allows tests to inject a verifier; it must never come from request data.

```js
const makeTokenCheck = require('./auth-gateway/tokenCheck');
const reviewActions = require('./review-moderation/reviewActions');

// Inside Part 1's app factory:
const tokenCheck = options.tokenCheck || makeTokenCheck(db);
app.use('/api', reviewActions(db, { tokenCheck }));
```

Ask Part 1 to expose `createApp(db, options = {})` (or adapt the one test helper to the actual signature). The factory returns the full Express app without listening or starting the import timer; `server.js` does those things. Public GET routes stay public. Both review/report POST routes must use `tokenCheck` before their handlers. C4 takes identity only from `req.student.email`, never from a body field or `x-test-email`.

Part 1 should merge `firebase-admin` into runtime dependencies and ensure Express, better-sqlite3, Jest and Supertest are available. The lockfile under `tools/part3` records versions used here; it must not replace the team's lockfile. Ask Part 1 to include JSON error handling so malformed JSON returns `400 { error: ... }`, as the shared API contract requires.

## Security decisions

- Invalid/missing Bearer header or failed verification returns 401. Invalid domain or unverified email returns 403. Only literal boolean `true` counts as verified.
- Emails are lowercased and must have exactly the `utdallas.edu` domain. Signed claims provide identity; request bodies cannot override it.
- A verified identity is inserted with SQL parameters. An existing unverified student row is updated to verified, instead of leaving a stale flag after `INSERT OR IGNORE`.
- A database failure goes to the app error handler and does not call the protected handler. Do not expose raw errors or tokens in responses/logs.
- Development `test:` tokens require both `ALLOW_TEST_TOKENS=true` and `NODE_ENV=development` or `test`. Startup refuses this mode in production, staging, or an unspecified environment. The demo and QAS-03 use false. The gateway also refuses a configured Auth emulator, since that mode can accept unsigned tokens; this package tests with an injected verifier instead.
- Basic ID-token verification does **not** check immediate token revocation. This implementation follows the guide's `verifyIdToken(token)` behavior and records revocation as a limitation. Firebase documents verification and that distinction in [Verify ID tokens](https://firebase.google.com/docs/auth/admin/verify-id-tokens).
- The explicit project ID initializes the verification client, as the guide requests. No private key is bundled. If adding privileged account-management or revocation operations later, configure appropriate server credentials; never put them in `public/`.

## Q6: host decision for this delivery

Use the guide's **local-demo fallback**: Express and SQLite on one laptop, Firebase as the external sign-in provider. No cloud app host has been provisioned and no public URL is claimed. This keeps SQLite persistent on the laptop and avoids claiming that an unprovisioned free host meets 99% availability or runs a six-hour timer while asleep.

Record this as a P2 deployment deviation in Section 3.3: the separate application/database-host diagram is not implemented. The local choice is sufficient to demonstrate the flow, not to prove online availability. If the team requires a shared live URL, choose a host with HTTPS, persistent SQLite storage and a continuously running scheduler, then test it before changing this status.

## QAS-03 interpretation and handoff

The guide's first 19 rejected requests must leave `review` and `review_report` empty. Case 20 first creates one valid review; its rejected duplicate must leave that existing row unchanged and create no report. The tests compare full before/after table contents, not just status codes.

Cases T-Q01–T-Q08 target C5; T-Q09–T-Q20 exercise C4, JSON handling and database integration. A failure in those later cases needs the relevant owner's fix. Preserve the case table and execution output; do not label 20/20 until the full app has actually passed.

The guide changes Makeda's assignment from the earlier P2 accessibility check to C5/security. Record that ownership change in Section 0.4. Draft AI-use wording: “Codex drafted C5 middleware, authentication/security tests and setup/report notes; automated checks are saved with the package. Makeda's personal review and rerun are to be recorded after completion.”


## Sign-in hardening update

These code changes need no new packages, paid Firebase features, billing changes or cloud functions. Keep the Spark plan.

- Firebase verification has a five-second deadline. A timeout returns 503 and saves no student; a late verification result cannot reach the protected route. The deadline stops waiting, but does not cancel the SDK's underlying request.
- Recognized provider/network/configuration failures return `503` with `code: AUTH_UNAVAILABLE` and `Retry-After: 5`. The frontend should show a retry message rather than telling the student their password is wrong. No raw provider error or token is returned.
- Invalid credentials still return 401; wrong domain or unverified email still return 403. Errors keep the existing `error` message and add a stable `code`, so current clients can keep using `error`.
- Protected responses use `Cache-Control: no-store`. A 401 includes a Bearer authentication challenge.
- Tokens over 8,192 characters are rejected before calling Firebase. This is an application resource limit, not a Firebase quota.
- Test-token bypass requires an explicitly named development/test environment in addition to the opt-in flag.

The default interface remains `makeTokenCheck(db)`. Tests can use `verificationTimeoutMs` in its options (integer 1–30000); the default is 5000. Parts 1/4 do not need interface changes. Live Firebase and full-app acceptance checks are still pending.
