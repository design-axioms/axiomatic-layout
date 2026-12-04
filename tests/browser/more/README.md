# More native browser checks

This bare page uses the actual internal More modules/CSS and public authored
registration/CSS together. It loads no guide or teaching runtime and creates no
new package export. The source typechecks with the repository's strict settings.

From the repository root with the pinned Node and installed dependencies:

```sh
node tests/browser/more/build.ts . /tmp/axiomatic-more-browser
python3 -m http.server 8080 --directory /tmp/axiomatic-more-browser
```

Open `http://localhost:8080/` and choose **Run checks**, or run
`await window.moreChecks.run()` in the console. The result contains individual
assertions, native errors and geometry reads occurring during observation. The
builder records source hashes and an esbuild input manifest. Its optional first
argument selects the project root; the second selects an output directory.

This durable smoke test covers all three focus-continuation destinations,
application focus overrides, nested group retention and release, fixed group
sizes on all three surfaces, native callback/public-refresh reentrancy, disposal
following an application's changed focus choice, one shared observer and full
observation cleanup. It also replaces all children of empty and hidden groups,
checking focus and intermediate movement as the internal signal is repaired.
These checks assess focus, not screen-reader output.

It also covers `whenDecided`: a row with nothing reported and its first
decision, a decided row and a decision that moves nothing, a held press with
and without a new mark, an aborted wait, a disposed row, and continuations that mark,
refresh or move focus inside the browser's own delivery. The press there is made from `PointerEvent`s the page dispatches, so it shows
what the row does with a press and not how a browser turns one into a click.
Real pointer and keyboard activation is exercised separately in the external
qualification checks.

The independent external qualification also covers keyboard and pointer input,
Space-release activation and detachment, all four fixed Shelf/Stack nestings,
hidden and empty groups, exact ownership conflicts and installation rollback.
Those browser-specific drivers and detailed results remain separate evidence;
they do not add a new browser dependency to this repository.

Structural edits inside a ResizeObserver delivery remain a native platform
boundary. An application connection reaction that removes an observed member
must not have that member resurrected, but can produce one native undelivered
notification warning. The independent native-only control reproduces that
warning without Axiomatic. It is recorded separately from clean callback checks;
this page does not hide it or add a timer/geometry workaround.
