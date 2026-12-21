import { test } from "node:test";
import assert from "node:assert/strict";
import {
  SwitcherCoordinator,
  arrangementAttribute,
  arrangementFor,
  fitTolerance,
  switcherCoordinator,
  type SwitcherDecision,
} from "../documentation/components/source/switcher-coordinator.ts";
import {
  SwitcherCoordinator as PackageCoordinator,
  switcherCoordinator as packageCoordinator,
} from "../packages/layout/internal/switcher-coordinator.ts";

/** Stands in for a box: records attribute writes so tests can count them. */
class Box {
  readonly writes: string[] = [];
  #arrangement: string | null = null;
  getAttribute(name: string) {
    return name === arrangementAttribute ? this.#arrangement : null;
  }
  setAttribute(name: string, value: string) {
    assert.equal(name, arrangementAttribute);
    this.#arrangement = value;
    this.writes.push(value);
  }
  get arrangement() {
    return this.#arrangement;
  }
}

/** A native attribute write can synchronously invoke application code. */
class ReactiveBox extends Box {
  react: ((value: string) => void) | undefined;
  override setAttribute(name: string, value: string) {
    super.setAttribute(name, value);
    this.react?.(value);
  }
}

/** A ResizeObserver whose deliveries the test controls. */
class Deliveries {
  static created: Deliveries[] = [];
  readonly targets = new Set<object>();
  readonly #callback: ResizeObserverCallback;
  constructor(callback: ResizeObserverCallback) {
    this.#callback = callback;
    Deliveries.created.push(this);
  }
  observe(target: object) {
    this.targets.add(target);
  }
  unobserve(target: object) {
    this.targets.delete(target);
  }
  disconnect() {
    this.targets.clear();
  }
  /** Each report is `[target, inline size, block size]`. */
  deliver(...reports: (readonly [object, number, number])[]) {
    const entries = reports.map(([target, inlineSize, blockSize]) => ({
      target,
      contentBoxSize: [{ inlineSize, blockSize }],
    }));
    this.#callback(
      entries as unknown as ResizeObserverEntry[],
      this as unknown as ResizeObserver,
    );
  }
}
const Observer = Deliveries as unknown as typeof ResizeObserver;

test("the guide path and package internals share their observer and coordinator", () => {
  const document = {
    defaultView: { ResizeObserver: Observer },
  } as unknown as Document;
  const before = Deliveries.created.length;
  assert.equal(SwitcherCoordinator, PackageCoordinator);
  const guide = switcherCoordinator(document);
  const internal = packageCoordinator(document);
  assert.equal(guide, internal);
  assert.equal(Deliveries.created.length, before + 1);
});

function setup() {
  const coordinator = new SwitcherCoordinator(Observer);
  const observer = Deliveries.created.at(-1)!;
  const add = () => {
    const switcher = new Box(),
      slot = new Box(),
      requirement = new Box();
    const unregister = coordinator.register({
      switcher,
      slot,
      requirement,
    } as unknown as Parameters<SwitcherCoordinator["register"]>[0]);
    return { switcher, slot, requirement, unregister };
  };
  return { coordinator, observer, add };
}

test("a row that exactly fits is a row, with only sub-pixel slack", () => {
  assert.equal(arrangementFor(414.58334, 414.58334), "row");
  assert.equal(arrangementFor(414.58334, 600), "row");
  // One fixed-point layout unit of disagreement between two boxes is noise.
  assert.equal(arrangementFor(414.59375, 414.578125), "row");
  assert.equal(arrangementFor(415, 414), "column");
  assert.equal(arrangementFor(100 + 2 * fitTolerance, 100), "column");
});

test("a Switcher is decided from its two reported sizes, whichever arrives first", () => {
  for (const order of ["slot first", "requirement first", "together"]) {
    const { observer, add } = setup();
    const { switcher, slot, requirement } = add();
    const wide = [slot, 500, 0] as const,
      needs = [requirement, 400, 21] as const;
    if (order === "together") observer.deliver(needs, wide);
    else if (order === "slot first") {
      observer.deliver(wide);
      assert.equal(switcher.arrangement, null, "no requirement yet");
      observer.deliver(needs);
    } else {
      // An unreported slot is zero wide, as it is to the browser's observer.
      observer.deliver(needs);
      assert.equal(switcher.arrangement, "column");
      observer.deliver(wide);
    }
    assert.equal(switcher.arrangement, "row", order);
  }
});

test("the arrangement is written only when it changes", () => {
  const { observer, add } = setup();
  const { switcher, slot, requirement } = add();
  observer.deliver([slot, 500, 0], [requirement, 400, 21]);
  for (const width of [480, 460, 440, 401, 400])
    observer.deliver([slot, width, 0]);
  assert.deepEqual(switcher.writes, ["row"]);
  observer.deliver([slot, 399, 0]);
  observer.deliver([slot, 380, 0]);
  observer.deliver([slot, 400, 0]);
  assert.deepEqual(switcher.writes, ["row", "column", "row"]);
});

test("a changed requirement reaches the decision at a fixed slot width", () => {
  const { observer, add } = setup();
  const { switcher, slot, requirement } = add();
  observer.deliver([slot, 454.573, 0], [requirement, 414.58334, 21]);
  assert.equal(switcher.arrangement, "row");
  // A longer label, a late font, or a larger gap resizes only the copy.
  observer.deliver([requirement, 791.44794, 21]);
  assert.equal(switcher.arrangement, "column");
  observer.deliver([requirement, 414.58334, 21]);
  assert.equal(switcher.arrangement, "row");
});

test("the same sizes give the same arrangement by any route", () => {
  const reach = (...widths: number[]) => {
    const { observer, add } = setup();
    const outer = add(),
      inner = add();
    observer.deliver(
      [outer.requirement, 544, 21],
      [inner.requirement, 414, 21],
    );
    for (const width of widths)
      observer.deliver([inner.slot, width, 0], [outer.slot, width, 0]);
    return [outer.switcher.arrangement, inner.switcher.arrangement];
  };
  const mounted = reach(900);
  assert.deepEqual(mounted, ["row", "row"]);
  assert.deepEqual(reach(160, 900), mounted);
  assert.deepEqual(reach(160, 300, 440, 580, 720, 900), mounted);
  assert.deepEqual(reach(900, 160, 480), ["column", "row"]);
  assert.deepEqual(reach(480), ["column", "row"]);
});

test("a hidden Switcher keeps its arrangement and is decided afresh when shown", () => {
  const { observer, add } = setup();
  const { switcher, slot, requirement } = add();
  observer.deliver([slot, 500, 0], [requirement, 400, 21]);
  // display: none reports both boxes as 0×0.
  observer.deliver([slot, 0, 0], [requirement, 0, 0]);
  assert.deepEqual(switcher.writes, ["row"], "hiding is not a failure to fit");
  // Shown again in a narrower slot with longer content.
  observer.deliver([requirement, 450, 21], [slot, 420, 0]);
  assert.deepEqual(switcher.writes, ["row", "column"]);
  // A Switcher that mounts hidden publishes nothing until it is rendered.
  const late = add();
  observer.deliver([late.slot, 0, 0], [late.requirement, 0, 0]);
  assert.equal(late.switcher.arrangement, null);
});

test("a rendered copy with nothing in it is a requirement of zero", () => {
  const { observer, add } = setup();
  const { switcher, slot, requirement } = add();
  observer.deliver([slot, 0, 0], [requirement, 0, 1]);
  assert.equal(switcher.arrangement, "row");
});

test("unregistering stops observation and ignores entries already queued", () => {
  const { coordinator, observer, add } = setup();
  const first = add(),
    second = add();
  assert.equal(coordinator.size, 2);
  assert.equal(observer.targets.size, 4);
  first.unregister();
  first.unregister();
  assert.equal(coordinator.size, 1);
  assert.deepEqual(
    [...observer.targets],
    [second.slot, second.requirement],
    "only the remaining Switcher is observed",
  );
  observer.deliver([first.slot, 500, 0], [first.requirement, 400, 21]);
  assert.equal(first.switcher.arrangement, null);
  second.unregister();
  assert.equal(coordinator.size, 0);
  assert.equal(observer.targets.size, 0);
});

test("one Switcher cannot be registered twice, and can be registered again after cleanup", () => {
  const { coordinator, add } = setup();
  const { switcher, slot, requirement, unregister } = add();
  const again = () =>
    coordinator.register({
      switcher,
      slot,
      requirement,
    } as unknown as Parameters<SwitcherCoordinator["register"]>[0]);
  assert.throws(again, /already registered/);
  unregister();
  again()();
  assert.equal(coordinator.size, 0);
});

test("the trace reports each delivery, including decisions that wrote nothing", () => {
  const { coordinator, observer, add } = setup();
  const { switcher, slot, requirement } = add();
  const seen: SwitcherDecision[][] = [];
  coordinator.trace = (decisions) => seen.push([...decisions]);
  observer.deliver([slot, 500, 0], [requirement, 400, 21]);
  observer.deliver([slot, 450, 0]);
  observer.deliver([slot, 0, 0], [requirement, 0, 0]);
  assert.deepEqual(
    seen.map(([decision]) => decision),
    [
      {
        switcher,
        slot: 500,
        requirement: 400,
        arrangement: "row",
        written: true,
      },
      {
        switcher,
        slot: 450,
        requirement: 400,
        arrangement: "row",
        written: false,
      },
      {
        switcher,
        slot: 0,
        requirement: undefined,
        arrangement: undefined,
        written: false,
      },
    ],
  );
});

test("a document has one coordinator and one observer, however many roots use it", () => {
  const before = Deliveries.created.length;
  const page = {
    defaultView: { ResizeObserver: Observer },
  } as unknown as Document;
  const other = {
    defaultView: { ResizeObserver: Observer },
  } as unknown as Document;
  assert.equal(switcherCoordinator(page), switcherCoordinator(page));
  assert.notEqual(switcherCoordinator(page), switcherCoordinator(other));
  assert.equal(Deliveries.created.length, before + 2);
  assert.throws(
    () => switcherCoordinator({ defaultView: null } as unknown as Document),
    /window/,
  );
});

/** A Switcher whose requirement is the sum of two measured boxes. */
function derived() {
  const { coordinator, observer } = setup();
  const switcher = new Box(),
    slot = new Box(),
    first = new Box(),
    second = new Box();
  const parts = new Map<Box, number>();
  let asked = 0;
  const registration = coordinator.registerDerived({
    switcher: switcher as unknown as Element,
    slot: slot as unknown as Element,
    requirement() {
      asked++;
      if (parts.size === 0) return undefined;
      return [...parts.values()].reduce((sum, size) => sum + size, 0);
    },
  });
  const stops = [first, second].map((part) =>
    coordinator.measure(part as unknown as Element, (entry) => {
      parts.set(part, entry.contentBoxSize[0]!.inlineSize);
      registration.invalidate();
    }),
  );
  return {
    coordinator,
    observer,
    switcher,
    slot,
    first,
    second,
    parts,
    registration,
    stops,
    asked: () => asked,
  };
}

test("a derived requirement is asked for once the whole delivery is in", () => {
  for (const order of ["parts first", "slot first", "slot between"]) {
    const { observer, switcher, slot, first, second, asked } = derived();
    const reports = {
      "parts first": [first, second, slot],
      "slot first": [slot, first, second],
      "slot between": [first, slot, second],
    }[order]!.map((box) => [box, box === slot ? 300 : 150, 20] as const);
    observer.deliver(...reports);
    assert.equal(asked(), 1, order);
    assert.deepEqual(switcher.writes, ["row"], order);
  }
  const { observer, switcher, slot, first, second } = derived();
  observer.deliver([slot, 300, 0], [first, 150, 20], [second, 151, 20]);
  assert.deepEqual(switcher.writes, ["column"]);
  observer.deliver([second, 150, 20]);
  assert.deepEqual(switcher.writes, ["column", "row"]);
});

test("invalidating between deliveries decides at once from the sizes held", () => {
  const { coordinator, observer, switcher, slot, first, second, ...held } =
    derived();
  const seen: SwitcherDecision[][] = [];
  coordinator.trace = (decisions) => seen.push([...decisions]);
  observer.deliver([slot, 300, 0], [first, 150, 20], [second, 200, 20]);
  assert.deepEqual(switcher.writes, ["column"]);

  // The registrant stops counting a part: no box reports that.
  held.parts.delete(second);
  held.registration.invalidate();
  assert.deepEqual(switcher.writes, ["column", "row"]);
  assert.deepEqual(seen.at(-1), [
    {
      switcher,
      slot: 300,
      requirement: 150,
      arrangement: "row",
      written: true,
    },
  ]);

  // Nothing to compare: the arrangement is kept.
  held.parts.clear();
  held.registration.invalidate();
  assert.deepEqual(switcher.writes, ["column", "row"]);
});

test("an arrangement reaction can refresh a derived requirement synchronously", () => {
  const { coordinator, observer } = setup();
  const switcher = new ReactiveBox();
  const slot = new Box();
  let required = 310;
  const registration = coordinator.registerDerived({
    switcher: switcher as unknown as Element,
    slot: slot as unknown as Element,
    requirement: () => required,
  });
  observer.deliver([slot, 400, 0]);
  let seenAfterRefresh: string | null | undefined;
  switcher.react = (value) => {
    if (value !== "column") return;
    switcher.react = undefined;
    // Removing a member changes the held requirement without a size report.
    // A custom element's arrangement reaction can call public refresh here.
    required = 210;
    registration.invalidate();
    seenAfterRefresh = switcher.arrangement;
  };

  observer.deliver([slot, 250, 0]);
  assert.equal(seenAfterRefresh, "row", "settled before refresh returned");
  assert.deepEqual(switcher.writes, ["row", "column", "row"]);
  registration.unregister();
});

test("a reaction refreshes a pending or earlier Switcher before returning", () => {
  for (const secondFirst of [false, true]) {
    const { coordinator, observer } = setup();
    const first = new ReactiveBox();
    const second = new Box();
    const firstSlot = new Box();
    const secondSlot = new Box();
    let secondRequirement = 310;
    const a = coordinator.registerDerived({
      switcher: first as unknown as Element,
      slot: firstSlot as unknown as Element,
      requirement: () => 310,
    });
    const b = coordinator.registerDerived({
      switcher: second as unknown as Element,
      slot: secondSlot as unknown as Element,
      requirement: () => secondRequirement,
    });
    observer.deliver([firstSlot, 400, 0], [secondSlot, 250, 0]);
    const traces: SwitcherDecision[][] = [];
    coordinator.trace = (decisions) => traces.push([...decisions]);
    let seenAfterRefresh: string | null | undefined;
    first.react = (value) => {
      if (value !== "column") return;
      first.react = undefined;
      secondRequirement = 210;
      b.invalidate();
      seenAfterRefresh = second.arrangement;
    };
    let tailConclusions = 0;
    const tail = coordinator.decide(() => tailConclusions++);
    const input = new Box();
    const stop = coordinator.measure(input as unknown as Element, () =>
      tail.invalidate(),
    );

    const reports = [
      [firstSlot, 250, 0],
      [secondSlot, 260, 0],
    ] as const;
    observer.deliver(...(secondFirst ? [...reports].reverse() : reports), [
      input,
      1,
      1,
    ]);
    assert.equal(seenAfterRefresh, "row", "pending work is synchronous too");
    assert.deepEqual(second.writes, ["column", "row"]);
    assert.equal(tailConclusions, 1, "unrelated outer work still concludes");
    assert.deepEqual(
      traces.map((round) => round.map((decision) => decision.switcher)),
      [[second], secondFirst ? [second, first] : [first, second]],
      "the nested pass completes first without consuming the outer trace",
    );
    a.unregister();
    b.unregister();
    tail.stop();
    stop();
  }
});

test("a caught reaction error preserves pending work and its reentrancy guard", () => {
  const { coordinator, observer } = setup();
  const switcher = new ReactiveBox();
  const slot = new Box();
  const registration = coordinator.registerDerived({
    switcher: switcher as unknown as Element,
    slot: slot as unknown as Element,
    requirement: () => 310,
  });
  const failure = new Error("application callback failed");
  const broken = coordinator.decide(() => {
    throw failure;
  });
  let caught = 0;
  switcher.react = () => {
    assert.throws(
      () => broken.invalidate(),
      (error) => error === failure,
    );
    caught++;
  };
  let conclusions = 0;
  const tail = coordinator.decide(() => {
    conclusions++;
    assert.throws(() => tail.invalidate(), /after it concluded/);
  });
  const input = new Box();
  const stop = coordinator.measure(input as unknown as Element, () =>
    tail.invalidate(),
  );

  observer.deliver([slot, 250, 0], [input, 1, 1]);
  assert.equal(caught, 1);
  assert.equal(conclusions, 1);
  assert.equal(switcher.arrangement, "column");
  registration.unregister();
  broken.stop();
  tail.stop();
  stop();
});

test("a propagating publication error aborts its pass and leaves later passes usable", () => {
  const { coordinator, observer } = setup();
  const switcher = new ReactiveBox();
  const slot = new Box();
  const registration = coordinator.registerDerived({
    switcher: switcher as unknown as Element,
    slot: slot as unknown as Element,
    requirement: () => 310,
  });
  const failure = new Error("native write failed");
  switcher.react = () => {
    throw failure;
  };
  const traces: SwitcherDecision[][] = [];
  coordinator.trace = (decisions) => traces.push([...decisions]);
  assert.throws(
    () => observer.deliver([slot, 250, 0]),
    (e) => e === failure,
  );
  assert.deepEqual(traces, [], "the aborted outer pass is not traced");
  assert.equal(switcher.arrangement, "column", "earlier writes are not undone");

  switcher.react = undefined;
  registration.invalidate();
  observer.deliver([slot, 400, 0]);
  assert.equal(switcher.arrangement, "row");
  assert.equal(traces.length, 2, "both new passes complete normally");
  registration.unregister();
});

test("computing a requirement is not a native publication boundary", () => {
  const { coordinator, observer } = setup();
  const switcher = new Box();
  const slot = new Box();
  let reenter = true;
  const registration = coordinator.registerDerived({
    switcher: switcher as unknown as Element,
    slot: slot as unknown as Element,
    requirement() {
      if (reenter) registration.invalidate();
      return 100;
    },
  });
  assert.throws(() => observer.deliver([slot, 120, 0]), /after it concluded/);
  assert.equal(switcher.arrangement, null);
  reenter = false;
  registration.invalidate();
  assert.equal(switcher.arrangement, "row");
  registration.unregister();
});

test("native reactions can run another decision in a separate pass", () => {
  for (const decisionFirst of [false, true]) {
    const { coordinator, observer } = setup();
    const switcher = new ReactiveBox();
    const slot = new Box();
    const registration = coordinator.registerDerived({
      switcher: switcher as unknown as Element,
      slot: slot as unknown as Element,
      requirement: () => 100,
    });
    let conclusions = 0;
    const decision = coordinator.decide(() => conclusions++);
    const input = new Box();
    const stop = coordinator.measure(input as unknown as Element, () =>
      decision.invalidate(),
    );
    let seenInsideReaction = 0;
    switcher.react = () => {
      decision.invalidate();
      seenInsideReaction = conclusions;
    };
    const reports = [
      [slot, 120, 0],
      [input, 1, 1],
    ] as const;
    observer.deliver(...(decisionFirst ? [...reports].reverse() : reports));

    assert.equal(seenInsideReaction, decisionFirst ? 2 : 1);
    assert.equal(
      conclusions,
      2,
      "once in each pass, including pending outer work",
    );
    registration.unregister();
    decision.stop();
    stop();
  }
});

test("a generic conclusion cannot refresh an already-concluded Switcher in its pass", () => {
  const { coordinator, observer } = setup();
  const switcher = new Box();
  const slot = new Box();
  let requirement = 100;
  const registration = coordinator.registerDerived({
    switcher: switcher as unknown as Element,
    slot: slot as unknown as Element,
    requirement: () => requirement,
  });
  observer.deliver([slot, 120, 0]);
  const handler = coordinator.decide(() => {
    requirement = 200;
    registration.invalidate();
  });
  const input = new Box();
  const stop = coordinator.measure(input as unknown as Element, () => {
    registration.invalidate();
    handler.invalidate();
  });

  assert.throws(() => observer.deliver([input, 1, 1]), /after it concluded/);
  assert.equal(switcher.arrangement, "row");
  // This is a future behavior-integration boundary, not a deferred queue.
  // Once that pass has ended, an explicit new invalidation can run normally.
  registration.invalidate();
  assert.equal(switcher.arrangement, "column");
  registration.unregister();
  handler.stop();
  stop();
});

test("another decision's native write is a publication boundary too", () => {
  const { coordinator, observer } = setup();
  const switcher = new Box();
  const slot = new Box();
  let requirement = 100;
  const registration = coordinator.registerDerived({
    switcher: switcher as unknown as Element,
    slot: slot as unknown as Element,
    requirement: () => requirement,
  });
  observer.deliver([slot, 120, 0]);
  // The decision's native call runs an application handler, which changes
  // membership and refreshes the Switcher that concluded before it.
  let seenAfterRefresh: string | null | undefined;
  const native = () => {
    requirement = 200;
    registration.invalidate();
    seenAfterRefresh = switcher.arrangement;
  };
  let conclusions = 0;
  const handler = coordinator.decide(() => {
    conclusions++;
    coordinator.publish(native);
    // Outside the write, the pass and its guard are as they were.
    assert.throws(() => registration.invalidate(), /after it concluded/);
    assert.throws(() => handler.invalidate(), /after it concluded/);
  });
  let later = 0;
  const tail = coordinator.decide(() => later++);
  const input = new Box();
  const stop = coordinator.measure(input as unknown as Element, () => {
    registration.invalidate();
    handler.invalidate();
    tail.invalidate();
  });

  observer.deliver([input, 1, 1]);
  assert.equal(seenAfterRefresh, "column", "settled before refresh returned");
  assert.equal(conclusions, 1);
  assert.equal(later, 1, "work still due in the pass is concluded");
  registration.unregister();
  handler.stop();
  tail.stop();
  stop();
});

test("a handler in a decision's native write can make that decision conclude again", () => {
  const { coordinator } = setup();
  const seen: string[] = [];
  let reenter = true;
  const decision = coordinator.decide(() => {
    seen.push("begin");
    coordinator.publish(() => {
      if (!reenter) return;
      reenter = false;
      // As an application's focus handler would, through a public method.
      decision.invalidate();
    });
    seen.push("end");
  });
  decision.invalidate();
  // The newer conclusion runs whole, inside the write that caused it.
  assert.deepEqual(seen, ["begin", "begin", "end", "end"]);
  decision.stop();
});

test("a publication outside a pass only makes the write, and its error is the caller's", () => {
  const { coordinator, observer } = setup();
  let written = 0;
  coordinator.publish(() => written++);
  assert.equal(written, 1);

  const failure = new Error("native write failed");
  let concluded = 0;
  const decision = coordinator.decide(() => {
    concluded++;
    assert.throws(
      () =>
        coordinator.publish(() => {
          throw failure;
        }),
      (error) => error === failure,
    );
    // The pass was restored: this decision is still the one concluding.
    assert.throws(() => decision.invalidate(), /after it concluded/);
  });
  const input = new Box();
  const stop = coordinator.measure(input as unknown as Element, () =>
    decision.invalidate(),
  );
  observer.deliver([input, 1, 1]);
  assert.equal(concluded, 1);
  decision.stop();
  stop();
});

test("a finite application reaction chain can revisit decisions across native writes", () => {
  const { coordinator, observer } = setup();
  const switcher = new ReactiveBox();
  const slot = new Box();
  let requirement = 100;
  const registration = coordinator.registerDerived({
    switcher: switcher as unknown as Element,
    slot: slot as unknown as Element,
    requirement: () => requirement,
  });
  observer.deliver([slot, 120, 0]);
  let conclusions = 0;
  const decision = coordinator.decide(() => {
    conclusions++;
    // The application's finite chain ends itself. The coordinator neither
    // schedules iterations nor imposes a cap across these native reactions.
    if (conclusions === 4) return;
    requirement = requirement === 100 ? 200 : 100;
    registration.invalidate();
  });
  switcher.react = () => decision.invalidate();

  decision.invalidate();
  assert.equal(conclusions, 4);
  assert.deepEqual(switcher.writes, ["row", "column", "row", "column"]);
  registration.unregister();
  decision.stop();
});

test("a derived Switcher and its measured boxes are released separately", () => {
  const { coordinator, observer, switcher, slot, first, second, ...held } =
    derived();
  assert.equal(coordinator.size, 1);
  assert.deepEqual([...observer.targets], [slot, first, second]);
  assert.throws(
    () => coordinator.measure(first as unknown as Element, () => {}),
    /already observed/,
  );
  assert.throws(
    () =>
      coordinator.registerDerived({
        switcher: switcher as unknown as Element,
        slot: slot as unknown as Element,
        requirement: () => 0,
      }),
    /already registered/,
  );

  held.registration.unregister();
  held.registration.unregister();
  assert.equal(coordinator.size, 0);
  assert.deepEqual([...observer.targets], [first, second]);
  observer.deliver([slot, 300, 0], [first, 100, 20]);
  held.registration.invalidate();
  assert.equal(switcher.arrangement, null, "no longer decided");

  for (const stop of held.stops) stop();
  for (const stop of held.stops) stop();
  assert.equal(observer.targets.size, 0);
  observer.deliver([first, 120, 20]);
  assert.equal(held.parts.get(first), 100, "no longer received");
});

// ---- Decisions of another kind, in the same flow --------------------------

test("a failed observation releases its receiver and target so the same box can be retried", () => {
  for (const observedBeforeThrow of [false, true]) {
    const coordinator = new SwitcherCoordinator(Observer);
    const observer = Deliveries.created.at(-1)!;
    const target = new Box();
    const other = new Box();
    const stopOther = coordinator.measure(
      other as unknown as Element,
      () => {},
    );
    const observe = observer.observe.bind(observer);
    observer.observe = (box) => {
      if (observedBeforeThrow) observe(box);
      throw new Error("refused observation");
    };
    assert.throws(
      () =>
        coordinator.measure(target as unknown as Element, () =>
          assert.fail("old receiver survived"),
        ),
      /refused observation/,
    );
    assert.deepEqual([...observer.targets], [other]);
    observer.observe = observe;
    let received = false;
    const stop = coordinator.measure(target as unknown as Element, () => {
      received = true;
    });
    observer.deliver([target, 100, 20]);
    assert.equal(received, true);
    stop();
    stopOther();
    assert.equal(observer.targets.size, 0);
  }
});

/** A decision of another kind: what it had received each time it concluded. */
function another(coordinator: SwitcherCoordinator, inputs: readonly Box[]) {
  const received = new Map<Box, number>();
  const concluded: number[][] = [];
  const decision = coordinator.decide(() => {
    concluded.push([...received.values()]);
  });
  const stops = inputs.map((input) =>
    coordinator.measure(input as unknown as Element, (entry) => {
      received.set(input, entry.contentBoxSize[0]!.inlineSize);
      decision.invalidate();
    }),
  );
  return { decision, stops, received, concluded };
}

test("a decision of another kind concludes once per delivery, after every report in it", () => {
  const { coordinator, observer } = setup();
  const [a, b, unrelated] = [new Box(), new Box(), new Box()];
  const { concluded } = another(coordinator, [a, b]);
  coordinator.measure(unrelated as unknown as Element, () => {});

  observer.deliver([a, 10, 1], [b, 20, 1]);
  assert.deepEqual(concluded, [[10, 20]], "once, with both reports");
  observer.deliver([unrelated, 5, 1]);
  assert.equal(concluded.length, 1, "none of its inputs was reported");
  observer.deliver([b, 30, 1]);
  assert.deepEqual(concluded.at(-1), [10, 30]);
});

test("invalidating a decision between deliveries concludes it at once, and once", () => {
  const { coordinator } = setup();
  let conclusions = 0;
  const decision = coordinator.decide(() => conclusions++);
  decision.invalidate();
  assert.equal(conclusions, 1);
  decision.invalidate();
  assert.equal(conclusions, 2);
});

test("what another decision's callback returns never enters the Switcher trace", () => {
  const { coordinator, observer } = setup();
  const input = new Box();
  const seen: SwitcherDecision[][] = [];
  coordinator.trace = (decisions) => seen.push([...decisions]);
  // A callback typed `() => void` may still return a value.
  const decision = coordinator.decide(() => 42);
  coordinator.measure(input as unknown as Element, () => decision.invalidate());
  decision.invalidate();
  observer.deliver([input, 1, 1]);
  assert.deepEqual(seen, [[], []]);
});

test("Switchers and other decisions share one delivery: every report is received before either concludes", () => {
  const { coordinator, observer, switcher, slot, first, second, ...held } =
    derived();
  const input = new Box();
  const order: string[] = [];
  const traced: number[] = [];
  coordinator.trace = (decisions) => {
    order.push("trace");
    traced.push(decisions.length);
  };
  let seen: { parts: number; asked: number; written: string | null }[] = [];
  const decision = coordinator.decide(() => {
    order.push("other");
    seen.push({
      parts: held.parts.size,
      asked: held.asked(),
      written: switcher.arrangement,
    });
  });
  coordinator.measure(input as unknown as Element, () => decision.invalidate());
  assert.equal(coordinator.size, 1, "only Switchers are counted");

  // The other decision is invalidated first, so it concludes first. Every
  // report was received by then, and the Switcher had not been decided.
  observer.deliver(
    [input, 5, 1],
    [first, 150, 20],
    [slot, 300, 0],
    [second, 100, 20],
  );
  assert.deepEqual(seen, [{ parts: 2, asked: 0, written: null }]);
  assert.deepEqual(switcher.writes, ["row"]);
  assert.equal(held.asked(), 1);
  assert.deepEqual(order, ["other", "trace"]);
  assert.deepEqual(traced, [1], "the trace lists Switchers only");

  // Invalidated last, it concludes last: kinds are not phased.
  seen = [];
  observer.deliver([second, 200, 20], [input, 6, 1]);
  assert.deepEqual(seen, [{ parts: 2, asked: 2, written: "column" }]);
});

test("a decision stopped during a delivery does not conclude, whoever stopped it", () => {
  const { coordinator, observer } = setup();
  const [mine, later, earlier] = [new Box(), new Box(), new Box()];
  const { decision, concluded } = another(coordinator, [mine]);

  // Stopped by a receiver that runs after the decision became due.
  const stopLater = coordinator.measure(later as unknown as Element, () =>
    decision.stop(),
  );
  observer.deliver([mine, 1, 1], [later, 1, 1]);
  assert.deepEqual(concluded, []);
  stopLater();

  // Stopped by another decision's conclusion, earlier in the same pass.
  let victimConcluded = 0;
  const victim = coordinator.decide(() => victimConcluded++);
  const killer = coordinator.decide(() => victim.stop());
  coordinator.measure(earlier as unknown as Element, () => {
    killer.invalidate();
    victim.invalidate();
  });
  observer.deliver([earlier, 1, 1]);
  assert.equal(victimConcluded, 0, "due, then stopped, never concluded");

  // Stopping again, and invalidating afterwards, do nothing.
  decision.stop();
  decision.invalidate();
  victim.invalidate();
  assert.deepEqual(concluded, []);
  assert.equal(victimConcluded, 0);
});

test("a Switcher unregistered during a delivery is not written or traced", () => {
  const { coordinator, observer, add } = setup();
  const plain = add();
  const trigger = new Box();
  const seen: SwitcherDecision[][] = [];
  coordinator.trace = (decisions) => seen.push([...decisions]);

  // By a receiver, after both of the Switcher's sizes arrived.
  const stop = coordinator.measure(trigger as unknown as Element, () =>
    plain.unregister(),
  );
  observer.deliver(
    [plain.slot, 500, 0],
    [plain.requirement, 400, 21],
    [trigger, 1, 1],
  );
  assert.equal(plain.switcher.arrangement, null);
  assert.deepEqual(seen, [[]]);
  assert.equal(coordinator.size, 0);
  stop();

  // By another decision's conclusion, for a derived Switcher.
  const { switcher, slot, first, ...held } = derived();
  const other = held.coordinator.decide(() => held.registration.unregister());
  const input = new Box();
  held.coordinator.measure(input as unknown as Element, () =>
    other.invalidate(),
  );
  held.observer.deliver([input, 1, 1], [slot, 300, 0], [first, 100, 20]);
  assert.equal(switcher.arrangement, null);
  assert.equal(held.asked(), 0, "its requirement was never asked for");
  assert.equal(held.coordinator.size, 0);
});

test("stopping a decision releases none of its measured boxes, and each is released once", () => {
  const { coordinator, observer } = setup();
  const [a, b] = [new Box(), new Box()];
  const { decision, stops, received } = another(coordinator, [a, b]);
  decision.stop();
  decision.stop();
  assert.deepEqual([...observer.targets], [a, b], "still observed");
  observer.deliver([a, 7, 1]);
  assert.equal(received.get(a), 7, "still received");

  stops[0]!();
  stops[0]!();
  assert.deepEqual([...observer.targets], [b]);
  stops[1]!();
  assert.equal(observer.targets.size, 0);
  assert.equal(coordinator.size, 0, "a decision was never a Switcher");
});

test("a decision invalidated by a conclusion joins the pass, and conclusions never nest", () => {
  const { coordinator, observer } = setup();
  const input = new Box();
  const order: string[] = [];
  let depth = 0;
  let deepest = 0;
  const conclude = (name: string, then?: () => void) => () => {
    deepest = Math.max(deepest, ++depth);
    order.push(name);
    then?.();
    order.push(`${name} done`);
    depth--;
  };
  const second = coordinator.decide(conclude("second"));
  const first = coordinator.decide(
    conclude("first", () => {
      second.invalidate();
      second.invalidate();
    }),
  );
  coordinator.measure(input as unknown as Element, () => first.invalidate());

  observer.deliver([input, 1, 1]);
  assert.deepEqual(order, ["first", "first done", "second", "second done"]);
  assert.equal(deepest, 1);

  // The same holds for a pass that an invalidation outside a delivery starts.
  order.length = 0;
  first.invalidate();
  assert.deepEqual(order, ["first", "first done", "second", "second done"]);
  assert.equal(deepest, 1);
});

test("a decision cannot be invalidated again once it has concluded in a pass", () => {
  const { coordinator, observer } = setup();
  const input = new Box();
  let again = true;
  let conclusions = 0;
  const repeating = coordinator.decide(() => {
    conclusions++;
    if (again) repeating.invalidate();
  });
  let bystander = 0;
  const due = coordinator.decide(() => bystander++);
  coordinator.measure(input as unknown as Element, () => {
    repeating.invalidate();
    due.invalidate();
  });

  // Invalidating itself would conclude it again with no bound: refused.
  assert.throws(() => observer.deliver([input, 1, 1]), /after it concluded/);
  assert.equal(conclusions, 1, "it did not conclude a second time");
  assert.equal(bystander, 0, "the error ended that pass");
  assert.throws(() => repeating.invalidate(), /after it concluded/);
  assert.equal(conclusions, 2);

  // The coordinator is unharmed: later passes run in full.
  again = false;
  observer.deliver([input, 2, 1]);
  assert.equal(conclusions, 3);
  assert.equal(bystander, 1);

  // One conclusion invalidating another that has already concluded is the
  // same prohibited dependency.
  const earlier = coordinator.decide(() => {});
  const later = coordinator.decide(() => earlier.invalidate());
  const both = new Box();
  coordinator.measure(both as unknown as Element, () => {
    earlier.invalidate();
    later.invalidate();
  });
  assert.throws(() => observer.deliver([both, 1, 1]), /after it concluded/);
});

test("a throwing receiver aborts its delivery without trapping later invalidations", () => {
  const { coordinator, observer } = setup();
  const input = new Box();
  const broken = new Box();
  const failure = new Error("receiver failed");
  let fail = true;
  let conclusions = 0;
  const traced: SwitcherDecision[][] = [];
  coordinator.trace = (decisions) => traced.push([...decisions]);
  const decision = coordinator.decide(() => conclusions++);
  const stopInput = coordinator.measure(input as unknown as Element, () =>
    decision.invalidate(),
  );
  const stopBroken = coordinator.measure(broken as unknown as Element, () => {
    if (fail) throw failure;
    decision.invalidate();
  });

  assert.throws(
    () => observer.deliver([input, 10, 1], [broken, 20, 1]),
    (error) => error === failure,
  );
  assert.equal(conclusions, 0, "no conclusion from the aborted delivery");
  assert.deepEqual(traced, [], "no trace of a completed pass");
  decision.invalidate();
  assert.equal(conclusions, 1, "outside invalidation starts a fresh pass");
  fail = false;
  observer.deliver([input, 11, 1], [broken, 21, 1]);
  assert.equal(conclusions, 2, "a later full delivery also works");
  assert.deepEqual(traced, [[], []]);
  decision.stop();
  stopInput();
  stopBroken();
  assert.equal(observer.targets.size, 0);
});

test("a throwing conclusion ends its pass and later passes run in full", () => {
  const { coordinator, observer } = setup();
  const input = new Box();
  const failure = new Error("conclusion failed");
  let fail = true;
  let attempts = 0;
  let bystanders = 0;
  const traced: SwitcherDecision[][] = [];
  coordinator.trace = (decisions) => traced.push([...decisions]);
  const first = coordinator.decide(() => {
    attempts++;
    if (fail) throw failure;
  });
  const second = coordinator.decide(() => bystanders++);
  const stop = coordinator.measure(input as unknown as Element, () => {
    first.invalidate();
    second.invalidate();
  });

  assert.throws(
    () => observer.deliver([input, 10, 1]),
    (error) => error === failure,
  );
  assert.equal(attempts, 1);
  assert.equal(bystanders, 0, "the aborted pass does not continue or retry");
  assert.deepEqual(traced, []);
  fail = false;
  first.invalidate();
  observer.deliver([input, 11, 1]);
  assert.equal(attempts, 3);
  assert.equal(bystanders, 1);
  assert.deepEqual(traced, [[], []]);
  first.stop();
  second.stop();
  stop();
  assert.equal(observer.targets.size, 0);
});

test("a throwing derived requirement preserves the last mode and recovers", () => {
  const { coordinator, observer } = setup();
  const switcher = new Box();
  const slot = new Box();
  const failure = new Error("requirement failed");
  let fail = false;
  const traced: SwitcherDecision[][] = [];
  coordinator.trace = (decisions) => traced.push([...decisions]);
  const registration = coordinator.registerDerived({
    switcher: switcher as unknown as Element,
    slot: slot as unknown as Element,
    requirement() {
      if (fail) throw failure;
      return 100;
    },
  });

  observer.deliver([slot, 120, 0]);
  assert.equal(switcher.arrangement, "row");
  fail = true;
  assert.throws(
    () => observer.deliver([slot, 80, 0]),
    (error) => error === failure,
  );
  assert.equal(
    switcher.arrangement,
    "row",
    "no mode from a failed requirement",
  );
  assert.equal(traced.length, 1, "failed pass is not traced");
  fail = false;
  registration.invalidate();
  assert.equal(switcher.arrangement, "column", "uses the reported slot");
  observer.deliver([slot, 120, 0]);
  assert.equal(switcher.arrangement, "row");
  assert.equal(traced.length, 3);
  registration.unregister();
  assert.equal(coordinator.size, 0);
  assert.equal(observer.targets.size, 0);
});

test("passive subscriptions share a box across promotion and release without weakening exclusive measurement", () => {
  const { coordinator, observer } = setup();
  const box = {} as Element;
  const reports: string[] = [];
  const first = coordinator.watchSize(box, () => reports.push("first"));
  observer.deliver([box, 10, 10]);
  const measure = coordinator.measure(box, () => reports.push("measure"), {
    box: "border-box",
  });
  const second = coordinator.watchSize(box, () => reports.push("second"));
  assert.throws(() => coordinator.measure(box, () => {}), /already observed/);
  observer.deliver([box, 12, 10]);
  first();
  first();
  assert.ok(observer.targets.has(box));
  measure();
  assert.ok(observer.targets.has(box));
  observer.deliver([box, 14, 10]);
  second();
  assert.deepEqual(reports, ["first", "measure", "first", "second", "second"]);
  assert.equal(observer.targets.size, 0);
  assert.equal(coordinator.size, 0);
});

test("publication pauses only passive-only boxes and resumes current subscriptions after the delivery", () => {
  const { coordinator, observer } = setup();
  const frames: (() => void)[] = [];
  const ownerDocument = {
    defaultView: { requestAnimationFrame: (fn: () => void) => frames.push(fn) },
  };
  const box = () => ({ ownerDocument }) as unknown as Element;
  const active = box(),
    passive = box(),
    removed = box(),
    promoted = box();
  let invalidated = false;
  coordinator.watchSize(passive, () => {
    invalidated = true;
  });
  const stop = coordinator.watchSize(removed, () => {});
  coordinator.watchSize(promoted, () => {});
  const decision = coordinator.decide(() =>
    coordinator.publish(() => {
      assert.deepEqual([...observer.targets], [active]);
      assert.ok(invalidated);
      stop();
      coordinator.measure(promoted, () => {}, { box: "border-box" });
    }),
  );
  coordinator.measure(active, () => decision.invalidate());
  coordinator.watchSize(active, () => {})();
  coordinator.watchSize(active, () => {});
  observer.deliver([active, 1, 1]);
  assert.deepEqual([...observer.targets], [active, promoted]);
  assert.equal(frames.length, 1);
  frames[0]!();
  assert.deepEqual([...observer.targets], [active, promoted, passive]);
});
