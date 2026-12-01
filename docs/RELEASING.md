# Releasing

form-guard uses **[Semantic Versioning](https://semver.org)**, a hand-written **[CHANGELOG](../CHANGELOG.md)**, **git tags**, and a **versioned ZIP** attached to every GitHub release.

## Which version number?

| Change | Bump | Example |
|---|---|---|
| Bug fix, docs, internal refactor — no API change | **patch** | 1.0.0 → 1.0.1 |
| New option, method, event or adapter — fully backwards compatible | **minor** | 1.0.1 → 1.1.0 |
| Removed/renamed API, changed default, changed behaviour users rely on | **major** | 1.1.0 → 2.0.0 |

A bug fix that changes behaviour people depend on (e.g. `reset()` no longer emitting `clean` when already clean) is technically a fix, but call it out under **Changed** in the changelog.

Pre-releases: `npm version prerelease --preid=beta` → `1.1.0-beta.0`, published with `npm publish --tag beta`.

## Day-to-day

Every PR that users would notice adds a line under `## [Unreleased]` in `CHANGELOG.md`, in one of: **Added · Changed · Deprecated · Removed · Fixed · Security**.

## Cutting a release

```bash
# 1. Start clean and up to date
git checkout main && git pull

# 2. In CHANGELOG.md, add "## [1.1.0] - YYYY-MM-DD" under "## [Unreleased]",
#    moving the unreleased notes into it, and update the compare links at the bottom.
#    Commit it: npm version refuses to run on a dirty working tree.
git commit -am "docs: changelog for 1.1.0"

# 3. Bump the version. This runs, in order:
#      preversion  → npm run build && npm test
#      version     → npm run build && npm run size
#    then commits "release: v1.1.0" and creates tag v1.1.0.
npm version minor -m "release: v%s"     # or patch / major

# 4. Push commit + tag. The Release workflow takes over.
git push --follow-tags
```

The [Release workflow](../.github/workflows/release.yml), triggered by the `v*.*.*` tag:

1. installs, tests and builds,
2. runs `npm run release:zip`,
3. copies the matching CHANGELOG section into the release notes (fails if the section is missing),
4. creates the GitHub release with `form-guard-vX.Y.Z.zip` and its `.sha256` attached.

npm publishing is in the workflow but commented out until an `NPM_TOKEN` secret is added. Until then publish manually: `npm publish --access public` (`prepublishOnly` runs tests + build first).

## The release ZIP

`npm run build && npm run release:zip` produces:

```
releases/
├── form-guard-v1.0.0.zip
└── form-guard-v1.0.0.zip.sha256
```

Contents (everything under a top-level `form-guard-v1.0.0/` folder):

| Path | Purpose |
|---|---|
| `dist/` | ESM, CJS and IIFE (CDN) bundles + sourcemaps |
| `types/` | TypeScript declarations |
| `src/styles.css` | Standalone modal stylesheet |
| `examples/` | Vanilla, React and Vue examples |
| `README.md`, `CHANGELOG.md`, `LICENSE`, `package.json` | Docs and metadata |

Built for people who don't use npm (WordPress themes, Laravel Blade, plain HTML hosting): unzip and use `dist/index.iife.js`.

- **Reproducible:** file order and timestamps are fixed, so the same source gives the same ZIP and the same checksum.
- **Verify a download:** `sha256sum -c form-guard-v1.0.0.zip.sha256`
- `releases/` is git-ignored — ZIPs live on GitHub Releases, not in the repo.
- Script: [`scripts/release-zip.js`](../scripts/release-zip.js), zero dependencies, needs Node ≥ 20.15.

## Hotfix for an older major

```bash
git checkout -b release/1.x v1.4.2
# fix, add CHANGELOG entry, then:
npm version patch && git push --follow-tags origin release/1.x
npm publish --tag v1-latest   # so `latest` keeps pointing at 2.x
```

## Checklist

- [ ] `CHANGELOG.md` has a dated section for this version
- [ ] `npm test` green, `npm run size` within budget
- [ ] Manual QA checklist in [TESTING.md](TESTING.md#manual-qa-checklist-before-a-release) done for minor/major
- [ ] README updated for any new option or method
- [ ] `types/*.d.ts` updated for any API change
- [ ] Tag pushed; GitHub release has the ZIP + `.sha256`
- [ ] Published to npm
