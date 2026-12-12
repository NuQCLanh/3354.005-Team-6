# Part 3 report contribution

Prepared against the P3 template's headings. Statuses reflect the 11 December 2026 integration run; revise them if the code changes again.

## 3.3 Deviation from P2 (add to the team's table)

| P2 says | What we built | Why |
|---|---|---|
| FR-08: register and sign in with a UTD email | Register and sign in with **any email address whose ownership Firebase has verified** | Team decision during P3. Verification (CON-01) still proves the student owns the address, and every review/report request still requires a verified, signed-in identity. The UTD-only restriction is listed as future work in Section 6. |

## 4.7 Known defects and limitations

| ID | What is wrong or incomplete | Effect on the user | Why it is still here |
|---|---|---|---|
| SEC-01 | Accounts are not limited to @utdallas.edu (FR-08 deviation, Section 3.3). | Anyone with a verified email can post reviews, so ratings are not guaranteed to come from UTD students. | Deliberate scope change; see 3.3. |
| SEC-02 | The redesigned sign-in/home page has not yet been re-tested with a real Firebase account. Real sign-in was tested on the earlier page. | A configuration or browser problem in the new page could block sign-in during the demo. | The redesign was completed on the submission day; automated tests mock Firebase. |
| SEC-03 | The strong-password rule (12–128 characters, upper, lower, number, symbol) is enforced in the sign-in page. It is enforced by Firebase only if the same password policy is enabled in the Firebase console. | Without the console setting, someone calling Firebase directly could create a weaker password. | Firebase password policy is a project setting, not code. |
| SEC-04 | Basic Firebase verification does not check immediate token revocation. | A revoked account's token may stay usable until it expires (up to one hour). | Follows ADR-03 and the guide's basic verification call. |

Development test tokens are disabled by default, refused in production, and were off for the QAS-03 run.

## 6 Limitations, risks, and what we would do next

| Limitation | Risk it creates | First thing we would do next with two more weeks |
|---|---|---|
| Any verified email may post reviews. | Non-students can influence dish ratings. | Restore the @utdallas.edu rule (one check in C5 plus a Firebase blocking function) or add UTD SSO if CON-01 is lifted. |
| QAS-03 passed 20/20 against the real Part 1 skeleton with Part 4's routes overlaid, before Part 4 was merged into the skeleton. | The final merged app could differ from what was tested. | Re-run QAS-03 on the final merged `main` and attach the result. |
| Revocation and provider-side password policy are not enforced in code. | Revoked sessions linger until expiry; weak passwords are possible through direct API calls. | Enable the Firebase password policy and call `verifyIdToken(token, true)` for revocation checks. |
| Hosting is the local-demo fallback. | Closing the laptop stops the app and import timer; QR-02 availability cannot be claimed. | Deploy with persistent storage, HTTPS and an always-running scheduler. |
| Firebase email delivery has provider quotas. | Students may be unable to verify an address during throttling. | Document the plan's limits and test retry messages. |
