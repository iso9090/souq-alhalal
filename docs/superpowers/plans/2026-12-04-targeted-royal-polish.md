# Targeted Royal visual polish implementation plan

Goal: Apply owner-specified Jobs, mobile header, wizard and native system-bar refinements locally.
Architecture: Reuse existing Jobs schema and validator; conditionally render category-specific filters and search. Keep all approval, pricing, payment and Firebase logic unchanged.

- Add failing Jobs filter/search and mobile progress browser tests plus stale price-filter unit regression.
- Adjust existing app renderers and responsive stylesheet; preserve add/jobs and seven-step validation.
- Reduce native banner spacer to 12dp and explicitly set system-bar icon appearance against a light/dark inset surface. Preserve content insets.
- Run affected model/browser and Android unit/lint checks; verify production packaging excludes QA controls.
- Attempt bounded physical screenshots. No production deployment, live ads or commercial AAB rebuild. Preserve all pre-existing modifications.
