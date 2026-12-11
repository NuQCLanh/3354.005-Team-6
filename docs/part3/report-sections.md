# Part 3 report contribution

Prepared against the P3 template's actual headings. These sections describe the current delivery; revise outstanding statuses after integration rather than submitting them as completed work.

## 4.7 Known defects and limitations

| ID | What is wrong or incomplete | Effect on the user | Why it is still here |
|---|---|---|---|
| SEC-01 | Firebase web configuration has been supplied and saved. Real sign-in has not yet been demonstrated. | Students cannot yet complete the real registration/verification/review flow using this package alone. | The local diagnostic page is ready, but Email/Password settings and a real UTD-account verification test still require confirmation. |
| SEC-02 | The 20-request QAS-03 suite is written but has not run against the full app. | Rejection and persistence behavior across C5, C4 and C6 is not yet established. | The inspected repository contains no application skeleton, shared seed/database code or review routes. Isolated C5 tests do not substitute for this evidence. |
| SEC-03 | Basic Firebase verification does not check immediate token revocation. | A previously issued token may remain usable until it expires after an account is revoked. | The implementation follows ADR-03 and the guide's basic verification call; revocation checking and its credentials/network dependency are not implemented. |
| SEC-04 | Firebase account creation is not restricted at the provider boundary by this middleware. | A caller bypassing the sign-up page could create a non-UTD Firebase account, although C5 rejects its protected CometEats requests. | This part enforces app access; Part 6 supplies the UI domain check. Provider-side registration enforcement is not implemented, so strict registration-only-to-UTD compliance is not claimed. |

Development test tokens are an intentional local aid, disabled by default and prohibited in production. They must remain disabled in the demo and security run. No defect-free or production-ready claim is made.

## 6 Limitations, risks, and what we would do next

| Limitation | Risk it creates | First thing we would do next with two more weeks |
|---|---|---|
| Real Firebase registration, email delivery and verified sign-in remain untested. | Mocked tests may pass while configuration or the real sign-in flow fails. | Confirm provider settings, complete the verified UTD flow on the local test page and later Part 6, and record real-provider acceptance results. |
| The full-app security tests await the other components. | A route may omit TokenCheck or accept invalid input even when C5 works correctly in isolation. | Integrate the actual app and run all 20 requests, checking exact rejection status and unchanged review/report data. |
| Registration restrictions and immediate revocation are not enforced at the provider boundary. | Unwanted Firebase accounts may be created, and revoked sessions may remain usable until token expiry. | Decide whether strict provider-side restrictions are required under FR-08, then implement and test them together with revocation handling. |
| Hosting is the local-demo fallback, not a deployed always-on service. | Closing or suspending the laptop stops the app and import timer; QR-02 availability cannot be claimed. | Deploy with persistent storage, HTTPS and an always-running scheduler, then collect availability and scheduled-import evidence. |
| Firebase email delivery is subject to provider quotas and availability. | Students may be unable to verify an address or reset a password during throttling/outages. | Test delivery failures and retry messages, document the configured plan's limits and monitor actual use. |

These are C5-related contributions. Combine other owners' findings into the final report instead of presenting this as a complete inventory of all system limitations.
