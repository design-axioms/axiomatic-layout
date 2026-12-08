# Releasing `@design-axioms/layout`

A release publishes the next alpha of the package, such as `0.1.0-alpha.1`,
to npm under the dist-tag `alpha`. It is installed with
`pnpm add @design-axioms/layout@alpha`.

There is one way to release, and it has three parts:

- **[release-plan](https://github.com/release-plan/release-plan) proposes the
  release.** While `main` has labeled changes to the package that are not yet
  released, the [Plan Release workflow](.github/workflows/plan-release.yml)
  keeps one pull request open, `Prepare Release v<version>`.
- **Merging that pull request is the decision to publish.** The
  [Publish workflow](.github/workflows/publish.yml) repeats the repository's
  checks on the merged commit, publishes through npm's trusted publishing,
  and verifies what the registry then serves. The workflow uses no npm
  token secret, and a release needs no maintainer to sign in to npm.
- **The install-first documentation follows the registry.** The guide is
  deployed after the publication has been verified.

The first alpha, `0.1.0-alpha.0`, was published by a maintainer on
2 December 2026, before the package could have a trusted publisher. Every
later version comes through this page.

The tools are pinned: release-plan 0.20.1 from the lockfile, pnpm 10.26.2
and the Node version in `.node-version`. The page describes what those
versions were read and observed to do.

## Release checklist

### 1. Label what merged

release-plan reads the pull requests merged since the last release's tag.

- [ ] Each has one of the labels `breaking`, `enhancement`, `bug`,
      `documentation` or `internal`. The label chooses the section of the
      changelog. It does not choose the version: every release is the next
      `alpha.N`.
- [ ] Each title reads well as a changelog line.

A pull request that changes nothing under `packages/layout` is not a change
to the package, and a release is proposed only when at least one is.

If a merged pull request has no label, the Plan Release run fails and lists
it. Label it, then:

```sh
gh workflow run plan-release.yml
```

The same command applies a changed label or title to an open release pull
request.

### 2. Review the release pull request

`Prepare Release v<version>`, from the branch `release-preview`, carries
exactly four files:

- `packages/layout/package.json`, with the new version;
- `CHANGELOG.md`, with the release's entry;
- `.release-plan.json`, which is what the publication reads;
- `examples/native-actions/package.json`, naming the new version's archive.

Before it is proposed, `pnpm release:plan` has refused any plan other than
this package's next alpha, from `packages/layout/package.json`, for the
dist-tag `alpha`.

- [ ] The version and the changelog entry are right. To change the entry,
      change the labels and titles and run Plan Release again: a commit
      pushed to `release-preview` is replaced by the next plan.
- [ ] `packages/layout/README.md` on `main` is ready. It is inside the
      archive and becomes the package's page on npm.
- [ ] `Validate` passed. A pull request opened by a workflow does not start
      CI by itself, so Plan Release starts it on the branch. If the check is
      missing: `gh workflow run ci.yml --ref release-preview`.
- [ ] The branch is up to date with `main`. Each push to `main` plans again
      and updates it.
- [ ] Merge through the usual review and approval, as in
      [CONTRIBUTING.md](CONTRIBUTING.md).

### 3. Watch the publication

The merge starts Publish on the merged commit.

```sh
gh run list --workflow publish.yml --limit 1
gh run watch <run-id> --exit-status
```

- **Validate** repeats every check of CI, including the three-browser
  consumer suite.
- **Publish to npm** then runs, on `main` only:
  1. `pnpm release:candidate` checks the plan again, refuses a tag or a
     registry version that is already something else, and makes the
     candidate. It rehearses the publication with a dry run and requires
     that archive to have the candidate's bytes. The run keeps the candidate
     as its `candidate` artifact and prints its `sha256`, `shasum` and
     `sha512` integrity.
  2. `release-plan publish` creates the tag `v<version>`, publishes, and
     creates a GitHub prerelease with the changelog entry.
  3. `pnpm release:published --trusted` requires that the registry serves
     the candidate's bytes under `alpha`, from a trusted publisher and with
     provenance, and that `pnpm add @design-axioms/layout@alpha` in an empty
     project installs them.

- [ ] The run passed. Keep its link, the commit, and the candidate's
      `sha256` as the release's record.

If it did not pass, see [when something is wrong](#when-something-is-wrong).
A tag or a GitHub release is not evidence of a publication: release-plan
creates the tag before it publishes.

### 4. Only then: the documentation

- [ ] Record what `latest` names. npm gave `latest` to `0.1.0-alpha.0` on
      the first publication, and a release moves only `alpha`. Nothing here
      relies on `latest`: every install command names `@alpha`. Moving it is
      a maintainer's `npm dist-tag` decision.
- [ ] Ensure the live documentation on
      [`layout.axioms.design`](README.md#publish-the-static-site) reflects the
      published version once `Publish` finishes (Vercel Git deploys rebuild
      `.docs-site` automatically on `main`).

Plan Release runs once more when Publish finishes, so changes merged
meanwhile are proposed as the next release.

## What a publication uploads

release-plan is not given an archive. In the Publish job it runs
`pnpm publish --access=public --tag=alpha` in `packages/layout`. pnpm
requires a clean checkout of `main`, **packs the package again** into a
temporary directory, has the runner's npm publish that archive, and deletes
it. The bytes that are uploaded are made inside that step, and nothing keeps
them. The candidate is not uploaded.

The candidate is packed in the same job, from the same checkout, just
before. What connects the two:

- **Before a publication**, `pnpm release:candidate` rehearses the same
  `pnpm publish` command with `--dry-run`, on the runner that then
  publishes, and requires that npm reads the candidate's hash from the
  archive pnpm hands it. `pnpm test` makes the same rehearsal on every pull
  request, and a real `pnpm publish` of `3a9d031` with npm intercepted gave
  the same result. This shows that the two packs agree on that runner. It
  does not show what a registry receives.
- **After a publication**, the registry's own `sha512` for the version must
  equal the candidate's. This is the check that decides. When it passes, the
  run's `candidate` artifact is a copy of the published archive.

Archive bytes are not portable. Packs of `3a9d031` on macOS and on the Linux
runner held the same eight files with identical contents, in archives with
different hashes. Compare a publication with its own run's candidate, not
with a local pack.

Validate's browser suite packs its own archive on its own runner. A run
validates the commit; it does not exercise the published archive in a
browser.

## The trusted publisher

npm's trusted publishing lets the Publish workflow authenticate to npm as
itself, through OpenID Connect. The package's setting was saved on
2 December 2026:

| Field                | Value              |
| -------------------- | ------------------ |
| Organization or user | `design-axioms`    |
| Repository           | `axiomatic-layout` |
| Workflow filename    | `publish.yml`      |
| Environment name     | _(blank)_          |
| Allowed actions      | publish            |

A maintainer signed in to npm can read it with
`npm trust list @design-axioms/layout`.

- **It has not published anything yet.** The first release through this page
  is its first use, and shows whether the exchange works through pnpm and
  the runner's npm.
- **It expires unless a publication succeeds through it within two days** of
  being saved, according to npm's documentation as read on 2 December 2026.
  If the first release is later than that, the workflow fails to
  authenticate. A maintainer then revokes the expired setting and makes it
  again. Saving a second one does not replace the first:

  ```sh
  npm trust list @design-axioms/layout
  npm trust revoke @design-axioms/layout --id=<the listed id>
  npm trust github @design-axioms/layout \
    --repository design-axioms/axiomatic-layout \
    --file publish.yml \
    --allow-publish
  npm trust list @design-axioms/layout
  ```

- npm matches the repository and the workflow's file name exactly. Renaming
  `publish.yml` ends the trust until the setting names the new file.
  `package.json`'s `repository.url` must also name this repository, which
  `pnpm test` checks.
- The setting does not restrict the branch. The workflow does: its
  publishing job fails on any ref but `main`, and `main` accepts changes
  only through reviewed pull requests.
- Once a release has come through the trusted publisher, npm recommends
  setting the package's **Publishing access** to "Require two-factor
  authentication and disallow tokens".

## What each check shows

- **`pnpm test`** — The pinned release-plan, run for real in a disposable
  copy of this repository's release configuration, prepares the next alpha
  for every kind of change, and the example follows it. A plan for anything
  else is refused. A repeat pack in the same environment has matching bytes,
  and so has the archive `pnpm publish` hands to npm. The tested archive
  holds the two public entries and both licenses, and installs in a project
  of its own. _Leaves open:_ browsers, other build environments, GitHub and
  the registry.
- **`pnpm test:consumer`** — The archive, installed from a frozen lockfile in
  an isolated project, arranges native actions in Chromium, Firefox and
  WebKit. _Leaves open:_ the registry.
- **`pnpm release:candidate`** — The plan in the checkout is one this path
  publishes. The release's tag does not yet exist, or names this commit.
  Which bytes this checkout packs here, and that a dry run of the
  publication packs the same. The registry does not have the version, or has
  it with the candidate's bytes. _Leaves open:_ whether the registry accepts
  the publication.
- **`pnpm release:published <archive>`** — The registry serves the archive's
  bytes under its dist-tag to anyone, and pnpm installs them in an empty
  project. It prints every dist-tag and who published the version. With
  `--trusted`, the version must name a trusted publisher and carry
  provenance, as the workflow requires of its own publication. Without it,
  the same check serves a version a maintainer published, such as
  `0.1.0-alpha.0`. _Leaves open:_ other package managers and browser
  behavior of that exact archive.

`npm publish --dry-run` reports success without an account, a permission or
a free name. A dry run is evidence about the archive only.

## When something is wrong

- **Plan Release failed.** Its log lists merged pull requests without a
  label. Label them and run it again.
- **Plan Release says the release before has not finished.** The version
  `main` declares is not yet its last tag, or the registry does not have it.
  That is expected between a release pull request's merge and the end of its
  Publish run. Afterwards it means that run did not finish: see below.
- **Validate failed in Publish.** Nothing was tagged or published. For a
  failure that is not the commit's, re-run the failed jobs:
  `gh run rerun <run-id> --failed`. Otherwise fix `main` through a pull
  request, then publish the version from the fixed commit with
  `gh workflow run publish.yml --ref main`.
- **The publishing step failed.** Read its log, then ask the registry what
  it has: `npm view @design-axioms/layout versions dist-tags`. The tag and
  the GitHub release can exist while the registry does not have the version,
  and the reverse.
  - _Whatever the registry has_, re-run the failed jobs first:
    `gh run rerun <run-id> --failed`. A re-run publishes the same commit, and
    release-plan skips the tag, the version or the GitHub release that
    already exists. This finishes a release whose publication succeeded and
    whose GitHub release did not.
  - _The registry has the version._ It is published, and its tag stays where
    it is. A fix is the next alpha. Never delete or move the tag of a
    published version.
  - _The registry does not have the version, and the commit needs a fix
    before it can be published._ Only then, a maintainer deletes the
    premature tag `v<version>` and its GitHub release, merges the fix, and
    runs `gh workflow run publish.yml --ref main`. Confirm the registry
    still does not have the version immediately before deleting. A manual
    run is refused while the tag names another commit.
- **The workflow cannot authenticate.** Compare the trusted publisher's
  fields with the table above, and check whether the setting expired. An
  expired or mistaken one cannot be edited: revoke it and make it again, as
  under [the trusted publisher](#the-trusted-publisher). Then re-run the
  failed jobs.
- **Verification says the registry does not have the version.** It asked for
  about five minutes. If the publishing step succeeded, the registry is slow:
  re-run the failed jobs, which publishes nothing twice.
- **Candidate or verification says the version is not this archive.** The
  version is published and cannot be replaced. On a re-run, first compare with the
  candidate of the attempt that published: download that attempt's
  `candidate` artifact and run
  `pnpm release:published <archive> --trusted`. If it passes, the
  publication is right, and only what the re-run would have finished is
  missing: create the GitHub release by hand. If no candidate matches, treat
  the version as wrong.
- **A published version is wrong.** Publish the fix as the next release, and
  mark the earlier one with
  `npm deprecate @design-axioms/layout@<version> "<why>"`.
- **The version is published and `@alpha` names another.** A maintainer moves
  the tag: `npm dist-tag add @design-axioms/layout@<version> alpha`. Verify
  again.

Publish runs one at a time, and a run in progress is never cancelled. GitHub
keeps one waiting run for the workflow, so a third run started while one is
publishing and another waits replaces the one that waits.
