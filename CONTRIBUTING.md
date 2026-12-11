# Contributing to Axiomatic

Read [the CSS-first axioms](research/CSS-FIRST-AXIOMS.md) before changing layout,
primitives, examples, or inspection. The current public site is an exploration;
the library API and general spacing algebra remain open.

## Make changes through a pull request

Create a branch from the latest `main` (Codex branches use `wycats/`), make a
focused change, and open a ready pull request. Explain why it matters and what
evidence supports the resulting behavior. The PR template provides that shape.

Give the pull request one of the labels `breaking`, `enhancement`, `bug`,
`documentation` or `internal`, and a title that reads well in a changelog.
release-plan writes the package's changelog from the labels and titles of
merged pull requests, and cannot propose a release while one has no label.

Use the Node version in `.node-version` and pnpm version in `package.json`:

```sh
pnpm install --frozen-lockfile
pnpm check
pnpm format:check
pnpm test
pnpm more:build
pnpm docs:build
pnpm exec playwright install chromium firefox webkit
pnpm test:consumer
pnpm test:browser
```

`test:consumer` packs the library, installs it in a temporary project outside
the repository, and exercises the public exports in Chromium, Firefox and
WebKit. `test:browser` runs the sizing study's browser tests in the same three
engines. CI installs the browser system dependencies as well. A passing
`test:consumer` run removes its temporary project; a failing run keeps it for
inspection. Set `AXIOMATIC_CONSUMER_KEEP=1` to retain a successful run too. A
directory supplied through `AXIOMATIC_CONSUMER` always remains caller-owned and
is never removed.

To try the standalone example against a locally packed archive of your
checkout, run `pnpm example:kit /tmp/axiomatic-native-actions` and follow the
commands it prints. Choose an empty directory outside this repository and any other pnpm
workspace. [Action bars with Switcher](documentation/onboarding/native-actions.md)
leads with the normal `@design-axioms/layout@alpha` install path, and
[Developing the guide](documentation/README.md#testing-an-unreleased-checkout-from-a-local-archive)
documents the local-archive workflow.

The `CI` workflow runs these checks on every PR, including documentation-only
changes. Its `Validate` check is required by the active `main` ruleset. The PR
must be up to date with `main`, and review conversations must be resolved.
Direct pushes, branch deletion, and force pushes are blocked; no actors have a
bypass. GitHub Actions is the required check's source.

Request Codex review and address its findings before merging. Agent-authored
review threads may be resolved after the issue is conclusively fixed. Obtain
Yehuda's approval before merging. The ruleset requires a PR but does not impose
an approving-review count: the owner cannot approve a PR they authored, and
Codex's comment review is not a GitHub approval. Codex review and the owner's
merge approval are explicit workflow obligations in addition to enforced CI.

## Preserve local material and hosted data

Original conversations in `history/`, private review records, and `.local/`
evidence remain outside the repository. The guide builds with the pinned
`typebook-docs` package from npm (configured in `documentation/typebook.json`).
Missing source-view links to local history/review records are known
build warnings; guide and playground routes must still work. `pnpm docs:build`
adds the standalone sizing study at `.docs-site/studies/sizing/index.html` after
the reader's pass. Open that file directly locally; the static host serves it
at `/studies/sizing/`, outside the reader server's routes.

Production deployment remains an explicit action using the
[static deployment procedure](README.md#publish-the-static-site). PR checks do
not have deployment credentials or publish the site.

release-plan proposes each `@design-axioms/layout` release as a pull request,
and merging it publishes the package from `main` through the `Publish`
workflow. [RELEASING.md](RELEASING.md) has the maintainers' checklist. Deploy
documentation that describes a new package version after that version's
publication has been verified. Validate existing hosted drafts, older snapshot links, and the guide
handoff after playground releases.
