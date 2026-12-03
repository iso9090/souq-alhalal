# MELKAK featured requests hotfix — local candidate, NOT DEPLOYED

Project/worktree: C:/Users/asus/Documents/GitHub/melkak-marketplace
Branch retained: codex/melkak-account-deletion
Baseline HEAD: cb15cbc5951e6082aafc04a8d1f499393fab74ef (fix is uncommitted).
Firebase: souq-al-halal-9e3e8. Web and configured Android WebView URL: https://iso9090.github.io/souq-alhalal/.

## Confirmed causes
- Featured requests were joined against a bounded/filterable listing page; valid requests outside that page disappeared, and their pending count became zero.
- Request reads ran on authentication or mutation, not when another advertiser submitted. Existing open owner sessions had no live request feed.
- Notification UI only included admin pending requests/reports, never advertiser approval/rejection decisions.
- Request creation used random IDs without a transactional pending lock.
- The published JS matched the pre-fix source after normalizing line endings. Failures were reproduced in isolated tests before changes.

## Candidate behavior
- Request visibility no longer requires the parent to be in the listing page. A bounded live pending feed hydrates parent/profile details and keeps records across refreshes. An exact global pending count is fetched; country counts remain loaded-record counts.
- Existing request documents are durable in-app notification sources. Decisions notify only their advertiser. This is not FCM, email, or OS background push.
- Pending featured requests use a parent transaction lock enforced by Rules; concurrent and direct duplicate attempts are denied. Existing legacy pending requests are checked before creating a new request.
- Approval remains registered Super Admin only, audited and atomic with listing activation. Required/unconfirmed payment blocks activation. Users cannot set payment fields.
- Current free service and 7/15/30/custom duration semantics are preserved. No payment service or pricing was introduced.
- Cards show request ID, linked title/image, advertiser, date, duration, price/payment state and decision actions. Missing parent information is explicit rather than fabricated.

## Production read-only evidence
ADC read only, no secrets printed. At inspection: 2 featured requests, both approved; 0 pending, 0 duplicate pending groups, 0 pending orphan parents. No pending request required recovery. This cannot reconstruct requests never written. No production data was changed.
Production Rules are the transition baseline PLUS the existing account-deletion block. Raw transition rules alone must NOT be deployed: that would remove a live namespace.
Candidate Rules must be composed using addAccountDeletionRules from scripts/build-account-deletion-rules.mjs; both hotfix emulator and browser tests test that composition. Existing deletion namespace security also passes.

## Release requirements (not executed)
- Three candidate marketplaceRequests composite indexes: ownerUid ASC + createdAt DESC; ownerUid ASC + listingId ASC + type ASC + status ASC; type ASC + status ASC + createdAt DESC. Exact candidate definitions were not READY in the production index read. Emulator does not validate index availability.
- After separate deployment approval, provision needed indexes and wait for READY, use the composed Rules artifact, and coordinate UI/Rules cutover. Old UI does not write the new pending lock; new UI with old Rules also cannot write it. Use a controlled request-maintenance window/refresh plan; neither mismatched pair is a supported release.
- Recheck legacy pending records immediately before cutover. If any exist without locks, review an explicit scoped backfill/decision plan; this hotfix does not migrate or fabricate production requests.
- Test the candidate on a real Android device. ADB found no connected device. Chromium mobile viewport testing is NOT Android certification.
- Keep original production Rules snapshot and site revision for rollback. Do not blindly roll back security while new requests are being accepted; pause request writes and assess new lock records first.

## Verification
- npm test: 227/227 checks.
- npm run test:melkak-production: 41/41 checks (includes mocked-SDK UI/artifact checks; not live authentication).
- Previous production-services/proposed-Rules suite: 136/136 checks.
- Account-deletion security against composed candidate: 15/15.
- Hotfix unit/emulator: 9/9 tests.
- Chrome, actual UI + Firestore Emulator + separate advertiser/owner contexts: 12/12 checks, 0 JavaScript page errors. No real payments.
- Requested E2E 01–13 and 15 covered by Chrome/emulator checks; 14 real Android NOT TESTED.
- Existing privacy.html and delete-account.html edits preserved; they are not part of this fix.
- No commit, push, merge, deploy, production write, price change, or deletion.

Run focused tests only against local emulator:
$env:FIRESTORE_EMULATOR_HOST='127.0.0.1:8080'
node --test tests/melkak-featured-hotfix.test.mjs tests/melkak-featured-hotfix-emulator.test.mjs
node tests/melkak-featured-hotfix-browser.test.cjs
The browser harness permits loopback only and adds the emulator endpoint to its served test HTML CSP; production CSP is unchanged.

Final status: PARTIAL — locally verified fix; real Android and approved coordinated production release remain outstanding.

