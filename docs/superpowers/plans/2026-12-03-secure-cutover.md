# Secure production cutover implementation plan

> Execute natively with the executing-plans workflow; user authorized implementation and gated release.

**Goal:** Block sponsored creation during cutover without blocking decisions or unrelated services.
**Architecture:** Generate maintenance and active variants of the same composed, secure Rules. A compile-time Rules gate affects featured request creation only. Rollback always uses maintenance Rules with the pending lock and account deletion protections retained.
**Spec:** User Phase 11 request in this conversation.
**Constraints:** No weaker Rules, no historical-pointer substitute, no prices/user-data edits, no Play upload, production advertising off. Physical Samsung acceptance is a release gate.

- [ ] Add emulator rehearsal that fails before the maintenance gate exists: old/new direct writes denied, existing decisions allowed, free ads/Jobs available, active lock/concurrency enforced, rollback blocks without removing records.
- [ ] Add a narrowly scoped Rules predicate and strict artifact generator modes. Validate emitted artifacts and reject unknown modes.
- [ ] Add bilingual promotion-denial update/reload UI; preserve draft until explicit reload. Test in Chromium. Existing already-loaded legacy JavaScript cannot be retroactively changed.
- [ ] Check cache/module and service-worker behavior; establish reliable release refresh before activation.
- [ ] Run relevant security suites, full regression, secret scan, physical Samsung; record actual results.
- [ ] Before production: confirm indexes, owner session, repository/Pages, backup and exact rollback artifact. No production change if a gate remains unverified.
- [ ] Deploy maintenance Rules, verify denial, re-audit pending records; deploy frontend and verify its version; owner activates Jobs; activate secure Rules only after live checks.

**Review focus:** stale tabs, concurrent requests, unpaid existing requests during maintenance, rollback with pending locks, module caches in Android WebView.
