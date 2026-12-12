# Part 3 — sign-in and security (C5)

Implementation is in this repository on the existing `part-3-sign-in` branch.

## Files

- `src/auth-gateway/tokenCheck.js`: Firebase verification, well-formed email and verified-email checks (any domain, see report 3.3); sets `req.student.email` and saves the student using parameterized SQL.
- `public/firebase-config.js`: public configuration export; configured for the supplied cometeatss-team6 Firebase project.
- `tests/auth-gateway/tokenCheck.test.js`: authentication tests with real Express/SQLite and mocked Firebase.
- `tests/security/qas03.test.js`: all 20 crafted requests through the full application; passed 20/20 against the Part 1 skeleton with Part 4 overlaid (see evidence/RESULTS.md).
- `tests/security/createSecurityApp.js`: one integration adapter to confirm against Part 1's app factory.
- `docs/part3/setup-and-integration.md`: Firebase setup, teammate wiring and host decision.
- `docs/part3/report-sections.md`: report Sections 4.7 and 6.

## Run authentication tests from the repository root

```sh
npm --prefix tools/part3 ci
npm --prefix tools/part3 run coverage -- --json --outputFile=docs/part3/evidence/auth-tests.json
```

The temporary component test tooling lives under `tools/part3` because the team package and application skeleton are not present. It does not replace Avneet's future package.json. After the skeleton arrives, merge dependencies into the team package and run these tests with its Jest configuration. The current tool config intentionally includes only the authentication tests; its coverage is C5-only.

## Full-app security suite

After Parts 1 and 4 arrive, confirm `createApp(db, { tokenCheck })` in the integration adapter, then run using the team's installed Jest:

```sh
npx --no-install jest tests/security/qas03.test.js --runInBand --json --outputFile=qas03-results.json
```

Do not substitute fake review handlers. Cases 1–19 must reject the request and leave reviews/reports empty. Case 20 creates a valid review first, then rejects its duplicate while preserving the original row. The suite checks response status, JSON errors and unchanged database contents.

## Remaining external dependencies

The supplied Firebase web configuration and local project ID are saved. Real sign-in on the redesigned page, the Firebase console password policy, and a QAS-03 re-run on the final merged main remain pending. No deployment, commit, push or PR review is claimed. Keep test tokens disabled for the demo and QAS-03. See the setup document for exact handoffs.


## Latest verification

56 authentication/local-server tests pass after the any-domain and redesign update. Gateway coverage is 100% lines and 97.18% branches. QAS-03 passed 20/20 in the integration run. These are C5-only results with mocked Firebase verification. See `evidence/RESULTS.md` and the setup document's hardening notes.


## Test a real Firebase account now

```sh
npm --prefix tools/part3 run signin
```

Open http://localhost:3003. Choose Create account, register with any email and a strong password, open the verification link in that inbox, then return and choose **I’ve verified my email**. A successful check opens the home screen, which has Sign out at the top right. Before verification, the gateway must return 403. This local diagnostic page is separate from Part 6's production screens and does not create reviews. Its student table exists only in memory.

In Firebase, enable Authentication → Sign-in method → Email/Password and add `localhost` under Authentication → Settings → Authorized domains if missing. Stay on Spark; no billing upgrade is needed. Local `.env` contains the project ID and disables test tokens; it is ignored by Git. Passwords are entered only into the local page and sent directly to Firebase, never to this Express server.

The page uses Firebase Web SDK 13.4.0 via the official CDN, as documented in [Firebase web setup](https://firebase.google.com/docs/web/alt-setup). Email verification and refresh follow [Firebase user management](https://firebase.google.com/docs/auth/web/manage-users).

## Integrated copy for the team app

`P3/part1/src/auth-gateway/tokenCheck.js` (replacing Part 1's placeholder) and `P3/part1/tests/auth-gateway/tokenCheck.test.js` are copies of the root files. The root copies stay for `tools/part3`. Change both together until the team settles on one layout. `tests/security/qas03.test.js` is not copied into `P3/part1` yet, because it fails against the placeholder `reviewActions.js`. Copy `tests/security/` into `P3/part1/tests/` when Part 4 merges into the skeleton, then run it.

Strong passwords: the page enforces 12–128 characters with upper, lower, number and symbol. To enforce the same rule in Firebase, open Authentication → Settings → Password policy and require the same rules.
