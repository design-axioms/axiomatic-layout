import assert from "node:assert/strict";
import { test } from "node:test";
import { scrollableAxes } from "../packages/layout/internal/scroll-reachability.ts";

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
