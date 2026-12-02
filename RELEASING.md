# Releasing `@design-axioms/layout`

A release publishes one archive, called the candidate, to npm under a
dist-tag. For the alpha that is `0.1.0-alpha.0` under `alpha`, installed with
`pnpm add @design-axioms/layout@alpha`.

This alpha release path has three parts:

- **The candidate is made once, from `main`, by the [Release workflow](.github/workflows/release.yml).**
  It is identified by its hash from then on. What is staged, approved and
  later installed is checked against that hash.
- **A maintainer makes it public, with two-factor authentication.** The
  workflow can stage a candidate on npm. It cannot publish one, and neither
  can any script here.
- **The install-first documentation follows the registry.** The guide is
  deployed after an install from the registry has been verified. Until then,
  the repository and guide source identify the release as awaiting publication.

There is no release tool beyond this page, [`scripts/release.ts`](scripts/release.ts)
and the workflow.

## Release checklist

Publication and trusted-publisher setup require an authenticated npm
maintainer with permission to publish this package. Candidate preparation
and public registry verification do not require npm sign-in.

### 1. Prepare the version in a pull request

- [ ] `packages/layout/package.json`: an alpha `version`, such as
      `0.1.0-alpha.1`, with `publishConfig.tag` set explicitly to `alpha`.
      This release path rejects stable versions and other prerelease channels.
- [ ] `examples/native-actions/package.json`: the archive's name in the
      `@design-axioms/layout` dependency. `pnpm test` fails until it follows
      the version.
- [ ] The documentation that names the version:
      `rg -n '0\.1\.0-alpha\.0' README.md packages/layout/README.md documentation`.
      `packages/layout/README.md` is inside the archive and becomes the
      package's page on npm, so it is final before the candidate is made.
- [ ] The repository's checks, as in [CONTRIBUTING.md](CONTRIBUTING.md),
      including `pnpm test:consumer`.
- [ ] Merge through the usual review. `Validate` passes on `main`.

### 2. Make the candidate

```sh
gh workflow run release.yml --ref main
gh run list --workflow release.yml --limit 1
gh run watch <run-id> --exit-status
gh run download <run-id> --name candidate --dir <an empty directory>
```

The run repeats every check of `Validate`, then makes the candidate and keeps
it as the run's `candidate` artifact. Its **Candidate** job prints the
archive's `sha256`, `shasum` and `sha512` integrity, the files inside it, how
npm reads it, and whether the registry already has its version.

Validate's browser suite and Candidate pack separate archives on separate
runners. The run validates the source and rehearses the candidate; it does
not establish browser acceptance of that exact candidate archive. Keep that
distinction in the release record and validate the downloaded archive before
publication. A local archive's hash may differ from the Linux candidate's.

Once the package has a [trusted publisher](#the-trusted-publisher), add
`-f stage=true` to the first command. The same run then stages its candidate
on npm, which is not yet a publication.

- [ ] The run passed, on the commit of `main` being released.
- [ ] `shasum -a 256 <archive>` on the downloaded archive is the `sha256` the
      Candidate job printed. Record the commit and that hash: they are the
      release.

### 3. Publish the candidate — maintainer

**The first publication.** Before a trusted publisher is configured, an
authenticated maintainer publishes the downloaded candidate:

```sh
npm whoami
shasum -a 256 design-axioms-layout-0.1.0-alpha.0.tgz    # the candidate's sha256
npm publish ./design-axioms-layout-0.1.0-alpha.0.tgz --tag alpha --access public --registry=https://registry.npmjs.org/
```

Name the tag, access and public registry in the command. In a dry run, npm 11.19.1 and
npm 12.2.3 each reported `latest` for this archive when given no tag, whatever
the archive's own `publishConfig.tag` says.

**Every later one.** The run staged the candidate. Signed in to npm, the
maintainer inspects and approves it:

```sh
npm stage list @design-axioms/layout
npm stage download <stage-id>     # compare its sha256 with the candidate's
npm stage approve <stage-id>      # asks for the second factor: this is the publication
```

npmjs.com's **Staged Packages** tab does the same, and shows the staged
archive's SHASUM to compare with the candidate's `shasum`.

- [ ] The archive published is the one whose hash step 2 recorded.

### 4. Verify the registry

From a checkout of this repository:

```sh
pnpm release:published <the downloaded archive>
```

It reads the registry and installs from it as someone with no npm account,
and passes only when:

- the registry has the candidate's version, with the candidate's bytes;
- the candidate's dist-tag names that version, so `@alpha` installs it;
- `pnpm add @design-axioms/layout@alpha` in an empty project installs those
  bytes, downloaded there, and both public entries resolve.

It also prints every dist-tag the registry holds and who published the
version, with or without provenance.

- [ ] It passed. Keep its output with the release's record.
- [ ] Record what `latest` names. Nothing here relies on it: every install
      command in the documentation names `@alpha`.

If it fails, stop here. See [when something is wrong](#when-something-is-wrong).

### 5. Only then: the tag and the documentation

- [ ] Tag the released commit:
      `git tag -a v0.1.0-alpha.0 <commit> -m "@design-axioms/layout 0.1.0-alpha.0"`,
      then `git push origin v0.1.0-alpha.0`.
- [ ] Update the documentation that describes the package as awaiting
      publication, through a pull request.
- [ ] Deploy the guide with the
      [static deployment procedure](README.md#publish-the-static-site).

## Before the first publication

These are needed once, outside this repository. None of them has been done or
verified by the release preparation.

- [ ] **An npm account that can publish to the `@design-axioms` scope, with
      two-factor authentication.** `npm whoami` names the account, and
      `npm org ls design-axioms` shows its role.
- [ ] **The package name.** On 2 December 2026 the registry showed no public
      `@design-axioms/layout`. That is not proof the name is free: a package
      with restricted access is shown only to its owners. The publication
      itself is the test.

The first version is published from the maintainer's machine, so it carries
no provenance attestation. Later versions come through the trusted publisher.

After the first publication, this section and the first-publication part of
step 3 have done their work and can be removed.

## The trusted publisher

npm's trusted publishing lets this repository's Release workflow authenticate
to npm as itself, through OpenID Connect, with no token stored anywhere. A
package's trusted publisher is part of the package's settings, so it is
configured after the first publication.

Signed in as a maintainer with two-factor authentication, either:

```sh
npm trust github @design-axioms/layout \
  --repository design-axioms/axiomatic-layout \
  --file release.yml \
  --allow-stage-publish
npm trust list @design-axioms/layout
```

or on npmjs.com, in the package's **Settings → Trusted Publisher**:

| Field                | Value              |
| -------------------- | ------------------ |
| Organization or user | `design-axioms`    |
| Repository           | `axiomatic-layout` |
| Workflow filename    | `release.yml`      |
| Environment name     | _(blank)_          |
| Allowed actions      | staging only       |

Allow `npm stage publish` and nothing more. A staged candidate still needs a
maintainer's approval, whoever started the run.

Configure it **when the next release is ready to stage**. npm's
documentation (read 2 December 2026) says a new configuration expires unless
a publication succeeds through it within two days.

npm matches the repository and the workflow's file name exactly, and does
not check them when the configuration is saved. A mistake
shows as an authentication error when the workflow stages. `package.json`'s
`repository.url` must also name this repository, which `pnpm test` checks.

Once a release has come through the trusted publisher, npm recommends setting
the package's **Publishing access** to "Require two-factor authentication and
disallow tokens".

## What each check shows

- **`pnpm test`** — A repeat pack in the same environment has matching bytes.
  The tested archive holds the two public entries and both licenses, and
  installs in a project of its own. Its manifest names this repository,
  public access and the explicit `alpha` tag. npm reads the same package,
  files and hash from it. _Leaves open:_ browsers and other build environments.
- **`pnpm test:consumer`** — The archive, installed from a frozen lockfile in
  an isolated project, arranges native actions in Chromium, Firefox and
  WebKit. _Leaves open:_ the registry.
- **`pnpm release:candidate`, and the workflow's Candidate job** — Which
  bytes the release is, with npm's own reading of the package, version, files
  and hash, bound for the public registry. The dist-tag and access npm
  reports there are the ones the command names: that they are the archive's
  own is the manifest check above. The registry showed no such public version
  at that moment. _Leaves open:_ whether the registry accepts the
  publication. The rehearsal uses `--dry-run` and cannot stage or publish.
  With the tested npm 11.19.1 and 12.2.3 versions, `--offline` also prevented
  registry reads. Common npm authentication and workflow identity variables
  are removed for the rehearsal. The separate availability check reads the
  public registry.
- **`pnpm release:published`** — The registry serves the candidate's bytes
  under its dist-tag to anyone, and pnpm installs them in an empty project.
  _Leaves open:_ other package managers and browser behavior of that exact
  archive. `pnpm test:consumer` separately validates an archive it packs from
  its checkout; it does not consume this downloaded candidate.

`npm publish --dry-run` and `npm stage publish --dry-run` report success
without an account, a permission or a free name, and did so here even when
the registry they were pointed at answered every request with an error. A dry
run is evidence about the archive only.

## When something is wrong

- **A staged candidate is wrong.** `npm stage reject <stage-id>`. Nothing was
  published.
- **A published version is wrong.** A version is published once and cannot be
  replaced. Publish the fix as the next prerelease, and mark the earlier one
  with `npm deprecate @design-axioms/layout@<version> "<why>"`.
- **The version is published and `@alpha` names another.** A maintainer moves
  the tag: `npm dist-tag add @design-axioms/layout@<version> alpha`. Run
  `pnpm release:published` again.
- **The workflow cannot authenticate when it stages.** Compare the trusted
  publisher's fields with the table above, and check whether the
  configuration expired. An expired or mistaken one is deleted and made
  again: it cannot be edited.
