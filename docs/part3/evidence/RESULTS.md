# Part 3 test results

Run on branch `part-3-sign-in` after merging `origin/main` (commit 0a9c984), 11 December 2026, Node 22.

## C5 unit and local-server tests

```sh
npm --prefix tools/part3 ci
npm --prefix tools/part3 run coverage -- --json --outputFile=docs/part3/evidence/auth-tests.json
```

- **56 passed, 0 failed.** `tokenCheck.js` coverage: 100% lines, 97.18% branches (C5 only; Firebase verification is mocked).
- Tests were updated for the any-verified-domain rule (report 3.3): T-A4 now expects a verified Gmail account to be accepted, T-A4b rejects an unverified one, T-A9 covers malformed email claims, T-A14 rejects a malformed development token.

## QAS-03 (20 crafted requests through the full app)

Run against Avneet's Part 1 skeleton (`P3/part1`) with Part 4's files (`P3/part4/part4`) copied over the placeholders and the real C5 middleware; Firebase verification mocked, test tokens off.

- **20 passed, 0 failed.** Every request was rejected with the expected status, and the review and review_report tables were unchanged (case 20: first review stored, duplicate rejected with 409).
- Cases 5 and 6 were changed because external domains are now allowed: 5 is a malformed email claim, 6 is a verification claim sent as the text "true". Both must return 403.
- Caveat: Part 4 was not yet merged into the skeleton on `main`, so re-run after the final merge.

## Not shown by these tests

- Real Firebase sign-in on the redesigned page (needs a manual check with a real account).
- Firebase console password policy.
