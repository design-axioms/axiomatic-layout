import assert from "node:assert/strict";
import test from "node:test";
import {
  clearSpacingAttributes,
  effectiveBlockAttribute,
  effectiveInlineAttribute,
  syncBlockSpacingAncestors,
  syncTreeSpacing,
  type SpacingGroupNode,
} from "../packages/layout/internal/spacing.ts";

class FakeElement {
  readonly #attrs = new Map<string, string>();
  getAttribute(name: string): string | null {
    return this.#attrs.get(name) ?? null;
  }
  setAttribute(name: string, value: string): void {
    this.#attrs.set(name, value);
  }
  removeAttribute(name: string): void {
    this.#attrs.delete(name);
  }
  hasAttribute(name: string): boolean {
    return this.#attrs.has(name);
  }
}

function el(attrs: Record<string, string> = {}): Element {
  const node = new FakeElement();
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  return node as unknown as Element;
}

function atom(attrs: Record<string, string> = {}) {
  return { element: el(attrs) };
}

function group(
  kind: SpacingGroupNode["kind"],
  attrs: Record<string, string>,
  children: (SpacingGroupNode | { readonly element: Element })[],
): SpacingGroupNode {
  const node: {
    element: Element;
    kind: SpacingGroupNode["kind"];
    parent: SpacingGroupNode | undefined;
    members: (SpacingGroupNode | { readonly element: Element })[];
  } = {
    element: el(attrs),
    kind,
    parent: undefined,
    members: children,
  };
  for (const child of children) {
    if ("members" in child) {
      (child as { parent: SpacingGroupNode | undefined }).parent = node;
    }
  }
  return node;
}

test("Law 1: open same-axis nesting promotes parent; enclosure absorbs promotion", () => {
  const innerOpen = group("Stack", { "data-axm-attachment": "related" }, [
    atom(),
    atom(),
  ]);
  const outerOpen = group("Stack", { "data-axm-attachment": "related" }, [
    innerOpen,
    atom(),
  ]);

  syncTreeSpacing(outerOpen);
  assert.equal(innerOpen.element.getAttribute(effectiveBlockAttribute), "2");
  // Open related(2) inside related(2) promotes outer to distinct(3).
  assert.equal(outerOpen.element.getAttribute(effectiveBlockAttribute), "3");

  // Enclosing the inner group absorbs grouping pressure: outer stays at related(2).
  innerOpen.element.setAttribute("data-axm-enclosure", "card");
  syncTreeSpacing(outerOpen);
  assert.equal(outerOpen.element.getAttribute(effectiveBlockAttribute), "2");
});

test("Law 1: empty and singleton open children do not falsely promote parent, and singletons forward inner groups", () => {
  const emptyChild = group("Stack", { "data-axm-attachment": "distinct" }, []);
  const hiddenError = atom({ hidden: "" });
  const singletonField = group("Stack", { "data-axm-attachment": "related" }, [
    atom(),
    hiddenError,
  ]);
  const outer = group("Stack", { "data-axm-attachment": "related" }, [
    emptyChild,
    singletonField,
    atom(),
  ]);

  syncTreeSpacing(outer);
  // Neither empty nor 1-visible-member child manifests an internal gap -> outer stays related(2).
  assert.equal(outer.element.getAttribute(effectiveBlockAttribute), "2");

  // Showing the hidden error turns singletonField into a 2-member open Stack(related) -> promotes outer to distinct(3).
  hiddenError.element.removeAttribute("hidden");
  syncTreeSpacing(outer);
  assert.equal(outer.element.getAttribute(effectiveBlockAttribute), "3");

  // Singleton open wrapper forwards its sole visible multi-member child's manifested strength.
  const deep = group("Stack", { "data-axm-attachment": "tight" }, [
    atom(),
    atom(),
  ]);
  const wrapper = group("Stack", { "data-axm-attachment": "distinct" }, [deep]);
  const top = group("Stack", { "data-axm-attachment": "tight" }, [
    wrapper,
    atom(),
  ]);
  syncTreeSpacing(top);
  // Wrapper has only 1 child, so it forwards `deep`'s tight(1), promoting `top` from tight(1) to related(2) (not section(4)!).
  assert.equal(top.element.getAttribute(effectiveBlockAttribute), "2");
});

test("Law 1: closure properties (idempotence & ceiling saturation at section=4)", () => {
  const leaf = group("Stack", { "data-axm-attachment": "fused" }, [
    atom(),
    atom(),
  ]);
  const mid = group("Stack", { "data-axm-attachment": "related" }, [
    leaf,
    atom(),
  ]);
  const high = group("Stack", { "data-axm-attachment": "section" }, [
    mid,
    atom(),
  ]);
  const top = group("Stack", { "data-axm-attachment": "section" }, [
    high,
    atom(),
  ]);

  syncTreeSpacing(top);
  assert.equal(leaf.element.getAttribute(effectiveBlockAttribute), "0");
  assert.equal(mid.element.getAttribute(effectiveBlockAttribute), "2");
  assert.equal(high.element.getAttribute(effectiveBlockAttribute), "4");
  assert.equal(top.element.getAttribute(effectiveBlockAttribute), "4");

  // Running again is strictly idempotent.
  syncTreeSpacing(top);
  assert.equal(top.element.getAttribute(effectiveBlockAttribute), "4");
});

test("Law 4: axis-split eff-inline stays static while eff-block promotes on Switcher flip and stops at enclosure", () => {
  const links = group(
    "Switcher",
    {
      "data-axm-attachment": "related",
      "data-axm-arrangement": "row",
    },
    [atom(), atom()],
  );
  const card = group(
    "Stack",
    {
      "data-axm-attachment": "related",
      "data-axm-enclosure": "card",
    },
    [atom(), links],
  );
  const page = group("Stack", { "data-axm-attachment": "related" }, [
    card,
    atom(),
  ]);

  syncTreeSpacing(page);
  // While `links` is in `row`, it is orthogonal to `card` Stack -> card stays related(2).
  assert.equal(links.element.getAttribute(effectiveInlineAttribute), "2");
  assert.equal(card.element.getAttribute(effectiveBlockAttribute), "2");
  assert.equal(page.element.getAttribute(effectiveBlockAttribute), "2");

  // Flip `links` to `column`: card's eff-block promotes to distinct(3), inline stays untouched, and page stops at card's enclosure!
  links.element.setAttribute("data-axm-arrangement", "column");
  syncBlockSpacingAncestors(links);
  assert.equal(links.element.getAttribute(effectiveInlineAttribute), "2");
  assert.equal(card.element.getAttribute(effectiveBlockAttribute), "3");
  assert.equal(page.element.getAttribute(effectiveBlockAttribute), "2");

  // Flip back to `row`: card returns cleanly to related(2).
  links.element.setAttribute("data-axm-arrangement", "row");
  syncBlockSpacingAncestors(links);
  assert.equal(card.element.getAttribute(effectiveBlockAttribute), "2");

  // Cleanup removes both attributes.
  clearSpacingAttributes(links.element);
  assert.equal(links.element.hasAttribute(effectiveInlineAttribute), false);
  assert.equal(links.element.hasAttribute(effectiveBlockAttribute), false);
});
