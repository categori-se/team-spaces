# Build-tool dependency overrides

The December 31, 2026 release audit found high and critical advisories in the
existing build/test dependency graph. Compatible lockfile refreshes update
cross-spawn, js-yaml, markdown-it and ws. Generated dependency licenses and web
notices must accompany the refreshed lockfile.

The compatible audit refresh also updates the CDK assembly schema within its
existing major range, rimraf and its glob dependency chain, linkify-it and
semver. These updates are retained as one audited lockfile refresh. Infrastructure
tests synthesize and assert the actual CDK templates, alongside the complete
application tests, build, license and vulnerability checks.

Two scoped overrides retain the current Framework and JSDOM versions while
selecting patched transitive packages:

- Framework uses tar 8.2.1. Its existing tar 7 range has no release outside the
  current affected range. tar 8 accepts an `input` stream instead of returning
  the old writable extractor. The root postinstall runs
  `scripts/prepare-framework-tooling.mjs`, which adapts that one Framework JSR
  call, pinning both original and resulting file hashes. An unknown version or
  file fails installation for review. The compatibility test exercises the real
  JSR resolver with a local package fixture. tar 8 requires Node 22 or later;
  this project already requires Node 24 or later.
- JSDOM uses parse5 8.1.1, the patched version for
  [GHSA-wp8c-jm64-5g84](https://github.com/advisories/GHSA-wp8c-jm64-5g84).
  This crosses JSDOM's declared parser major range. Node 24 can load the parser's
  ESM exports from JSDOM's CommonJS adapter. Document/fragment parsing,
  serialization, the application DOM tests and the Framework build validate
  the consumed behavior. This is not a JSDOM major upgrade.

The overrides are deliberate compatibility exceptions, not a reason to skip
audits. Remove them when the parent packages declare patched compatible
dependencies and the same tests/build pass without the overrides. Keep the
existing high/critical audit threshold; lower-severity findings remain visible
and do not establish that the complete dependency graph is vulnerability-free.
When installing with `--ignore-scripts`, run `npm run prepare:tooling` explicitly
before testing or building. The patch does not change public application code.
