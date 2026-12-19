import assert from "node:assert/strict";
import { test } from "node:test";
import {
  AxiomaticLayout as SsrAxiomaticLayout,
  defineAxiomaticLayout as ssrDefineAxiomaticLayout,
} from "../packages/layout/index.ts";
import {
  Deliveries,
  FakeDocument,
  FakeElement,
  FakeEvent,
} from "./more-dom.ts";

test("importing and calling defineAxiomaticLayout in Node/SSR never throws when HTMLElement and customElements are undefined", () => {
  assert.equal(typeof globalThis.HTMLElement, "undefined");
  assert.equal(typeof globalThis.customElements, "undefined");
  assert.equal(typeof SsrAxiomaticLayout, "function");
  assert.equal(ssrDefineAxiomaticLayout(), false);
});

test("AxiomaticLayout registers on connect, disposes on disconnect, handles swaps/containers, and enforces single-root contract", async () => {
  let activeDocument = new FakeDocument();
  const registryMap = new Map<string, CustomElementConstructor>();
  const fakeRegistry = {
    get(name: string) {
      return registryMap.get(name);
    },
    define(name: string, ctor: CustomElementConstructor) {
      if (registryMap.has(name)) {
        throw new Error(`Duplicate custom element definition: ${name}`);
      }
      registryMap.set(name, ctor);
    },
  };

  class MockHTMLElement extends FakeElement {
    disconnected: (() => void) | undefined;
    readonly extraNodes: unknown[] = [];
    constructor() {
      super("axiomatic-layout", activeDocument);
    }
    override get childNodes() {
      return [...this.children, ...(this.extraNodes as FakeElement[])];
    }
    override remove() {
      const wasConnected = this.isConnected;
      super.remove();
      if (wasConnected && !this.isConnected) {
        for (const each of [this, ...this.querySelectorAll("*")]) {
          (each as Partial<MockHTMLElement>).disconnected?.();
        }
      }
    }
    override insertBefore(node: FakeElement, before: FakeElement | null) {
      const result = super.insertBefore(node, before);
      return result;
    }
  }

  // Upgrade fake elements that match defined custom elements.
  class CustomFakeDocument extends FakeDocument {
    readyState: DocumentReadyState = "complete";
    override createElement(tagName: string): FakeElement {
      const ctor = registryMap.get(tagName.toLowerCase());
      if (ctor) {
        const instance = new ctor() as unknown as MockHTMLElement & {
          connectedCallback?: () => void;
          disconnectedCallback?: () => void;
        };
        instance.connected = () => instance.connectedCallback?.();
        instance.disconnected = () => instance.disconnectedCallback?.();
        return instance;
      }
      return super.createElement(tagName);
    }
  }

  const prevHTMLElement = (globalThis as { HTMLElement?: unknown }).HTMLElement;
  const prevCustomElements = (globalThis as { customElements?: unknown })
    .customElements;
  try {
    (globalThis as { HTMLElement: unknown }).HTMLElement = MockHTMLElement;
    (globalThis as { customElements: unknown }).customElements = fakeRegistry;

    const mod = (await import(
      `../packages/layout/index.ts?mocked=${Date.now()}`
    )) as typeof import("../packages/layout/index.ts");

    assert.equal(registryMap.get("axiomatic-layout"), mod.AxiomaticLayout);
    // Calling defineAxiomaticLayout() again is idempotent.
    assert.equal(mod.defineAxiomaticLayout(), true);
    assert.equal(mod.defineAxiomaticLayout(), true);

    const doc = new CustomFakeDocument();
    activeDocument = doc;

    const makeAtom = (tag = "button") => {
      const el = doc.createElement(tag);
      el.setAttribute("data-axm-atom", "");
      return el;
    };
    const makeGroup = (kind: string, ...children: FakeElement[]) => {
      const el = doc.createElement("div");
      el.setAttribute("data-axm", kind);
      el.append(...children);
      return el;
    };

    // 1. Single root child registers on connect and disposes cleanly on disconnect.
    const boundary = doc.createElement(
      "axiomatic-layout",
    ) as unknown as InstanceType<typeof mod.AxiomaticLayout> & MockHTMLElement;
    const switcher = makeGroup("Switcher", makeAtom("a"), makeAtom("button"));
    boundary.append(switcher as unknown as FakeElement);
    assert.equal(switcher.hasAttribute("data-axm-level"), false);

    doc.body.append(boundary);
    const observer = Deliveries.created.at(-1)!;
    assert.equal(switcher.getAttribute("data-axm-level"), "1");
    assert.ok(observer.targets.size > 0);

    // Imperative registration of the same child throws while boundary owns it.
    assert.throws(
      () => mod.registerAuthoredComposition(switcher as unknown as HTMLElement),
      /already belongs to another authored composition/,
    );

    // Disconnect disposes everything cleanly.
    boundary.remove();
    assert.equal(switcher.hasAttribute("data-axm-level"), false);
    assert.equal(
      switcher.children.some((c) => c.hasAttribute("data-axm-mechanical")),
      false,
    );
    assert.equal(observer.targets.size, 0);

    // 2. Detached refresh() does not leak observers.
    boundary.refresh();
    assert.equal(switcher.hasAttribute("data-axm-level"), false);
    assert.equal(observer.targets.size, 0);

    // 3. Reconnecting re-registers cleanly.
    doc.body.append(boundary);
    assert.equal(switcher.getAttribute("data-axm-level"), "1");
    assert.ok(observer.targets.size > 0);

    // 4. Replacing the root child (even reusing an atom from the old root) + refresh().
    const reusedAtom = switcher.children[0]!;
    const replacement = makeGroup("Stack", reusedAtom, makeAtom("a"));
    switcher.remove();
    boundary.append(replacement as unknown as FakeElement);
    boundary.refresh();
    assert.equal(switcher.hasAttribute("data-axm-level"), false);
    assert.equal(replacement.getAttribute("data-axm-level"), "1");

    // 5. Empty boundary is idle on connect, then activates when populated + refresh().
    const empty = doc.createElement(
      "axiomatic-layout",
    ) as unknown as InstanceType<typeof mod.AxiomaticLayout> & MockHTMLElement;
    doc.body.append(empty);
    const lazyRoot = makeGroup("Shelf", makeAtom("a"), makeAtom("a"));
    empty.append(lazyRoot as unknown as FakeElement);
    assert.equal(lazyRoot.hasAttribute("data-axm-level"), false);
    empty.refresh();
    assert.equal(lazyRoot.getAttribute("data-axm-level"), "1");
    lazyRoot.remove();
    empty.refresh();
    assert.equal(lazyRoot.hasAttribute("data-axm-level"), false);
    empty.remove();

    // 6. Contract validation errors throw before mutating the DOM:
    // 6a. Multiple element children rejected.
    const multi = doc.createElement(
      "axiomatic-layout",
    ) as unknown as InstanceType<typeof mod.AxiomaticLayout> & MockHTMLElement;
    const g1 = makeGroup("Stack", makeAtom());
    const g2 = makeGroup("Stack", makeAtom());
    multi.append(g1, g2);
    assert.throws(
      () => doc.body.append(multi),
      /takes a single root group.*found 2 child elements/,
    );
    assert.equal(g1.hasAttribute("data-axm-level"), false);
    assert.equal(g2.hasAttribute("data-axm-level"), false);
    multi.remove();

    // 6b. Non-group single child rejected.
    const nonGroup = doc.createElement(
      "axiomatic-layout",
    ) as unknown as InstanceType<typeof mod.AxiomaticLayout> & MockHTMLElement;
    const plain = doc.createElement("div");
    nonGroup.append(plain);
    assert.throws(
      () => doc.body.append(nonGroup),
      /root child must be a group/,
    );
    nonGroup.remove();

    // 6c. Non-whitespace bare text rejected; whitespace and comments allowed.
    const withWhitespaceAndComment = doc.createElement(
      "axiomatic-layout",
    ) as unknown as InstanceType<typeof mod.AxiomaticLayout> & MockHTMLElement;
    const validForText = makeGroup("Stack", makeAtom());
    withWhitespaceAndComment.append(validForText);
    withWhitespaceAndComment.extraNodes.push(
      { nodeType: 3, nodeValue: "  \n\t " },
      { nodeType: 8, nodeValue: "comment" },
    );
    doc.body.append(withWhitespaceAndComment);
    assert.equal(validForText.getAttribute("data-axm-level"), "1");
    withWhitespaceAndComment.remove();

    const withText = doc.createElement(
      "axiomatic-layout",
    ) as unknown as InstanceType<typeof mod.AxiomaticLayout> & MockHTMLElement;
    const validGroup = makeGroup("Stack", makeAtom());
    withText.append(validGroup);
    withText.extraNodes.push({
      nodeType: 3,
      nodeValue: "stray text",
    });
    assert.throws(() => doc.body.append(withText), /not text of its own/);
    assert.equal(validGroup.hasAttribute("data-axm-level"), false);
    withText.remove();

    // 6d. data-axm on <axiomatic-layout> itself rejected.
    const selfGroup = doc.createElement(
      "axiomatic-layout",
    ) as unknown as InstanceType<typeof mod.AxiomaticLayout> & MockHTMLElement;
    selfGroup.setAttribute("data-axm", "Switcher");
    assert.throws(
      () => doc.body.append(selfGroup),
      /container boundary, not a group/,
    );
    selfGroup.remove();

    // 7. Nested <axiomatic-layout> inside data-axm-atom="container" maintains depth order.
    const outerContainer = doc.createElement("div");
    outerContainer.setAttribute("data-axm-atom", "container");
    const innerBoundary = doc.createElement(
      "axiomatic-layout",
    ) as unknown as InstanceType<typeof mod.AxiomaticLayout> & MockHTMLElement;
    const innerSwitcher = makeGroup("Switcher", makeAtom(), makeAtom());
    innerBoundary.append(innerSwitcher);
    outerContainer.append(innerBoundary);
    const outerSwitcher = makeGroup("Switcher", makeAtom(), outerContainer);
    const outerBoundary = doc.createElement(
      "axiomatic-layout",
    ) as unknown as InstanceType<typeof mod.AxiomaticLayout> & MockHTMLElement;
    outerBoundary.append(outerSwitcher);
    doc.body.append(outerBoundary);

    const domDepth = (el: FakeElement) => {
      let d = 0;
      for (let p = el.parentElement; p; p = p.parentElement) d++;
      return d;
    };
    const slotHolder = (el: FakeElement) =>
      el.children.find(
        (c) => c.getAttribute("data-axm-mechanical") === "slot",
      )!;
    const deepestTarget = (el: FakeElement): FakeElement =>
      el.children.length ? deepestTarget(el.children.at(-1)!) : el;

    const outerSlotTarget = deepestTarget(slotHolder(outerSwitcher));
    const innerSlotTarget = deepestTarget(slotHolder(innerSwitcher));
    assert.ok(
      domDepth(innerSlotTarget) > domDepth(outerSlotTarget),
      "nested <axiomatic-layout> slot must sit strictly deeper than outer Switcher slot",
    );

    outerBoundary.remove();
    boundary.remove();
    assert.equal(observer.targets.size, 0);

    // 8. Parser-order streaming: empty on connectedCallback while readyState === "loading"
    // retries on DOMContentLoaded, and aborts cleanly if disconnected first.
    doc.readyState = "loading";
    const streamed = doc.createElement(
      "axiomatic-layout",
    ) as unknown as InstanceType<typeof mod.AxiomaticLayout> & MockHTMLElement;
    const abandoned = doc.createElement(
      "axiomatic-layout",
    ) as unknown as InstanceType<typeof mod.AxiomaticLayout> & MockHTMLElement;
    doc.body.append(streamed, abandoned);
    assert.equal(doc.listening, 2);

    const streamedSwitcher = makeGroup("Switcher", makeAtom(), makeAtom());
    streamed.append(streamedSwitcher);
    const abandonedSwitcher = makeGroup("Switcher", makeAtom(), makeAtom());
    abandoned.append(abandonedSwitcher);
    abandoned.remove();
    assert.equal(doc.listening, 1);

    doc.readyState = "interactive";
    doc.run(new FakeEvent("DOMContentLoaded"), false, (err) => {
      throw err;
    });
    assert.equal(doc.listening, 0);
    assert.equal(streamedSwitcher.getAttribute("data-axm-level"), "1");
    assert.equal(abandonedSwitcher.hasAttribute("data-axm-level"), false);

    streamed.remove();
    assert.equal(observer.targets.size, 0);

    // 9. <axiomatic-layout> supports PairList as a root composition, live swap, and container nesting.
    const pairBoundary = doc.createElement(
      "axiomatic-layout",
    ) as unknown as InstanceType<typeof mod.AxiomaticLayout> & MockHTMLElement;
    const row = doc.createElement("div");
    row.setAttribute("data-axm-pair-row", "");
    row.append(doc.createElement("dt"), doc.createElement("dd"));
    const pairList = doc.createElement("dl");
    pairList.setAttribute("data-axm", "PairList");
    pairList.append(row);
    pairBoundary.append(pairList as unknown as FakeElement);
    doc.body.append(pairBoundary);
    assert.equal(pairList.getAttribute("data-axm-level"), "1");
    assert.ok(observer.targets.size > 0);
    assert.throws(
      () => mod.registerAuthoredComposition(pairList as unknown as HTMLElement),
      /already belongs to another authored composition/,
    );
    pairBoundary.remove();
    assert.equal(pairList.hasAttribute("data-axm-level"), false);
    assert.equal(pairList.hasAttribute("data-axm-pairs-layout"), false);
    assert.equal(
      pairList.children.some((c) => c.hasAttribute("data-axm-mechanical")),
      false,
    );
    assert.equal(observer.targets.size, 0);

    // 10. Structural MutationObserver auto-refreshes (coalesced to one microtask),
    // ignores mechanical/nested-boundary/atom-interior edits, and disconnects cleanly.
    const prevMO = (globalThis as { MutationObserver?: unknown })
      .MutationObserver;
    const observers: Array<{
      cb: (records: unknown[]) => void;
      target: unknown;
      options: MutationObserverInit | undefined;
      disconnected: boolean;
      pending: unknown[];
    }> = [];
    try {
      (globalThis as { MutationObserver: unknown }).MutationObserver = class {
        readonly state: (typeof observers)[number];
        constructor(cb: (records: unknown[]) => void) {
          this.state = {
            cb,
            target: null,
            options: undefined,
            disconnected: false,
            pending: [],
          };
          observers.push(this.state);
        }
        observe(target: unknown, options?: MutationObserverInit) {
          this.state.target = target;
          this.state.options = options;
        }
        disconnect() {
          this.state.disconnected = true;
        }
        takeRecords() {
          const out = this.state.pending;
          this.state.pending = [];
          return out;
        }
      };

      const autoBoundary = doc.createElement(
        "axiomatic-layout",
      ) as unknown as InstanceType<typeof mod.AxiomaticLayout> &
        MockHTMLElement;
      const autoStack = makeGroup("Stack", makeAtom("a"));
      autoBoundary.append(autoStack);
      doc.body.append(autoBoundary);

      const mo = observers.at(-1)!;
      assert.equal(mo.target, autoBoundary);
      assert.equal(mo.disconnected, false);
      assert.ok(mo.options?.attributeFilter?.includes("hidden"));
      assert.ok(mo.options?.attributeFilter?.includes("data-axm"));
      assert.equal(
        mo.options?.attributeFilter?.includes("data-axm-level"),
        false,
        "runtime-published attributes must not be observed",
      );

      // Spy on refresh() to verify coalescing and ownership filtering.
      let refreshCalls = 0;
      const origRefresh = autoBoundary.refresh.bind(autoBoundary);
      autoBoundary.refresh = () => {
        refreshCalls++;
        origRefresh();
      };

      // Ignore interior mutations inside an atom and mechanical elements.
      const atomSpan = doc.createElement("span");
      const firstAtom = autoStack.children[0]!;
      firstAtom.append(atomSpan);
      mo.cb([
        {
          type: "childList",
          target: firstAtom,
          addedNodes: [atomSpan],
          removedNodes: [],
        },
        {
          type: "childList",
          target: autoStack,
          addedNodes: [{ nodeType: 8, nodeValue: "comment" }],
          removedNodes: [],
        },
      ]);
      await Promise.resolve();
      assert.equal(refreshCalls, 0);

      // Multiple structural childList/attribute mutations coalesce to a single microtask refresh.
      const addedGroup = makeGroup("Shelf", makeAtom("button"));
      autoStack.append(addedGroup);
      mo.cb([
        {
          type: "childList",
          target: autoStack,
          addedNodes: [addedGroup],
          removedNodes: [],
        },
        {
          type: "attributes",
          target: addedGroup,
          attributeName: "hidden",
          addedNodes: [],
          removedNodes: [],
        },
      ]);
      assert.equal(
        refreshCalls,
        0,
        "refresh should run asynchronously on microtask",
      );
      await Promise.resolve();
      assert.equal(
        refreshCalls,
        1,
        "burst mutations must coalesce to one refresh()",
      );
      assert.equal(addedGroup.getAttribute("data-axm-level"), "1");
      assert.equal(autoStack.getAttribute("data-axm-level"), "2");

      autoBoundary.remove();
      assert.equal(mo.disconnected, true);
    } finally {
      if (prevMO === undefined) {
        delete (globalThis as { MutationObserver?: unknown }).MutationObserver;
      } else {
        (globalThis as { MutationObserver: unknown }).MutationObserver = prevMO;
      }
    }
  } finally {
    if (prevHTMLElement === undefined) {
      delete (globalThis as { HTMLElement?: unknown }).HTMLElement;
    } else {
      (globalThis as { HTMLElement: unknown }).HTMLElement = prevHTMLElement;
    }
    if (prevCustomElements === undefined) {
      delete (globalThis as { customElements?: unknown }).customElements;
    } else {
      (globalThis as { customElements: unknown }).customElements =
        prevCustomElements;
    }
  }
});
