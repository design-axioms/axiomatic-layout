import assert from "node:assert/strict";
import { test } from "node:test";
import { scrollableAxes } from "../packages/layout/internal/scroll-reachability.ts";
import { registerScrollable } from "../packages/layout/internal/scrollable.ts";

for (const excess of [0, 1, 2, 3, 40]) {
  test(`scroll permission and ${excess}px excess must coincide on the same axis`, () => {
    const box = {
      clientWidth: 100,
      clientHeight: 80,
      scrollWidth: 100 + excess,
      scrollHeight: 120,
    };
    const horizontal = { overflowX: "auto", overflowY: "hidden" };
    assert.deepEqual(scrollableAxes(box, horizontal), {
      x: excess > 2,
      y: false,
    });
    const vertical = { overflowX: "clip", overflowY: "scroll" };
    assert.deepEqual(
      scrollableAxes(
        { ...box, scrollWidth: 140, scrollHeight: 80 + excess },
        vertical,
      ),
      { x: false, y: excess > 2 },
    );
    assert.deepEqual(
      scrollableAxes(box, { overflowX: "scroll", overflowY: "auto" }),
      { x: excess > 2, y: true },
    );
  });
}

test("registerScrollable safely no-ops without ResizeObserver (jsdom-like DOM)", () => {
  const fakeElement = {
    ownerDocument: {
      defaultView: {
        MutationObserver: class {},
      },
    },
  } as unknown as HTMLElement;
  const registration = registerScrollable(fakeElement);
  assert.doesNotThrow(() => {
    registration.refresh();
    registration.dispose();
  });
});

test("registerScrollable tolerates missing document.fonts (happy-dom-like DOM)", () => {
  let scheduled: (() => void) | undefined;
  let disconnected = false;
  const fakeView = {
    MutationObserver: class {
      observe() {}
      takeRecords() {
        return [];
      }
      disconnect() {
        disconnected = true;
      }
    },
    ResizeObserver: class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
    requestAnimationFrame(fn: () => void) {
      scheduled = fn;
      return 1;
    },
    cancelAnimationFrame() {
      scheduled = undefined;
    },
  };
  const fakeDocument = {
    defaultView: fakeView,
    fonts: undefined,
  };
  const fakeElement = {
    ownerDocument: fakeDocument,
    addEventListener() {},
    removeEventListener() {},
    hasAttribute() {
      return false;
    },
    getAttribute() {
      return null;
    },
    removeAttribute() {},
    querySelectorAll() {
      return [];
    },
    parentElement: null,
    getRootNode() {
      return fakeDocument;
    },
  } as unknown as HTMLElement;
  const registration = registerScrollable(fakeElement);
  assert.equal(typeof scheduled, "function");
  assert.doesNotThrow(() => {
    registration.refresh();
    registration.dispose();
  });
  assert.equal(disconnected, true);
});
