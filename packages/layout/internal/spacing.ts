/**
 * Pure, DOM-light spacing-algebra resolution (Laws 1 & 4).
 *
 * Computes axis-split effective boundary strength:
 * - `effInline` (0..4): static at registration time (every Switcher treated as
 *   `row`, exact under `primitives.css`'s "under a row, a row" contract) so
 *   `column-gap` and Switcher `ruler` measurements remain 100% fit-invariant.
 * - `effBlock` (0..4): updated on registration and on Switcher arrangement
 *   flips, walking up to the nearest `[data-axm-enclosure]` boundary.
 *
 * Enclosure absorption: any group with `data-axm-enclosure` (which carries a
 * Forced-Colors-surviving CSS border) returns `-Infinity` (`NONE`) to its
 * parent so internal grouping pressure never inflates enclosing gaps.
 *
 * Empty (`0` visible members) and singleton (`1` visible member) open groups
 * render zero internal gaps: empty returns `NONE`, and a singleton forwards
 * its sole visible member's manifested strength.
 */

export type SpacingTier = 0 | 1 | 2 | 3 | 4;
export type SpacingAxis = "inline" | "block";

export const attachmentAttribute = "data-axm-attachment";
export const enclosureAttribute = "data-axm-enclosure";
export const framingAttribute = "data-axm-framing";
export const effectiveInlineAttribute = "data-axm-eff-inline";
export const effectiveBlockAttribute = "data-axm-eff-block";

const NONE = -Infinity;

const ATTACHMENT_TO_TIER: Readonly<Record<string, SpacingTier>> = {
  fused: 0,
  tight: 1,
  related: 2,
  distinct: 3,
  section: 4,
};

/** Parses `data-axm-attachment` into a discrete boundary strength (0..4), or `undefined`. */
export function parseAttachmentTier(element: Element): SpacingTier | undefined {
  const raw = element.getAttribute(attachmentAttribute)?.trim().toLowerCase();
  return raw ? ATTACHMENT_TO_TIER[raw] : undefined;
}

/** True when the group declares a Forced-Colors-surviving enclosure boundary. */
export function isEnclosed(element: Element): boolean {
  const raw = element.getAttribute(enclosureAttribute);
  return (
    raw !== null && raw.trim() !== "" && raw.trim().toLowerCase() !== "none"
  );
}

export interface SpacingGroupNode {
  readonly element: Element;
  readonly kind: "Stack" | "Shelf" | "Switcher" | "PairList";
  readonly parent: SpacingGroupNode | undefined;
  readonly members: readonly (
    SpacingGroupNode | { readonly element: Element }
  )[];
}

function isGroupNode(
  member: SpacingGroupNode | { readonly element: Element },
): member is SpacingGroupNode {
  return "members" in member;
}

function isVisibleElement(element: Element): boolean {
  return !element.hasAttribute("hidden");
}

function isForcedRow(group: SpacingGroupNode): boolean {
  let cursor = group.parent;
  while (cursor) {
    if (cursor.kind === "Shelf") return true;
    if (
      cursor.kind === "Switcher" &&
      cursor.element.getAttribute("data-axm-arrangement") === "row"
    ) {
      return true;
    }
    cursor = cursor.parent;
  }
  return false;
}

/**
 * Active axis for a group under the requested evaluation mode:
 * - `"inline"` (static, registration-time): Switchers are evaluated as `row`.
 * - `"block"` (live, flip-time): Switchers are `inline` when in `row` or under
 *   a `Shelf`/row-`Switcher` ancestor, otherwise `block`.
 */
export function activeAxisOf(
  group: SpacingGroupNode,
  axis: SpacingAxis,
): SpacingAxis {
  if (group.kind === "Stack" || group.kind === "PairList") return "block";
  if (group.kind === "Shelf") return "inline";
  if (axis === "inline") return "inline";
  if (
    group.element.getAttribute("data-axm-arrangement") === "row" ||
    isForcedRow(group)
  ) {
    return "inline";
  }
  return "block";
}

function declaredTier(group: SpacingGroupNode): SpacingTier {
  return parseAttachmentTier(group.element) ?? 2;
}

function visibleMembers(
  group: SpacingGroupNode,
): readonly (SpacingGroupNode | { readonly element: Element })[] {
  return group.members.filter((m) => isVisibleElement(m.element));
}

function computeEffective(
  group: SpacingGroupNode,
  axis: SpacingAxis,
  cache: Map<SpacingGroupNode, SpacingTier>,
): SpacingTier {
  const existing = cache.get(group);
  if (existing !== undefined) return existing;

  const base = declaredTier(group);
  let maxChild = NONE;
  for (const member of visibleMembers(group)) {
    const manifested = manifestedStrength(member, axis, cache);
    if (manifested > maxChild) maxChild = manifested;
  }
  const effective = (
    maxChild === NONE ? base : Math.min(4, Math.max(base, maxChild + 1))
  ) as SpacingTier;
  cache.set(group, effective);
  return effective;
}

function manifestedStrength(
  member: SpacingGroupNode | { readonly element: Element },
  axis: SpacingAxis,
  cache: Map<SpacingGroupNode, SpacingTier>,
): number {
  if (!isGroupNode(member)) return NONE;
  if (isEnclosed(member.element)) return NONE;
  const visible = visibleMembers(member);
  if (visible.length === 0) return NONE;
  if (visible.length === 1) {
    return manifestedStrength(visible[0]!, axis, cache);
  }
  if (activeAxisOf(member, axis) !== axis) return NONE;
  return computeEffective(member, axis, cache);
}

function syncAttribute(element: Element, name: string, value: string): void {
  if (element.getAttribute(name) !== value) {
    element.setAttribute(name, value);
  }
}

/**
 * Computes and publishes `data-axm-eff-inline` (static) and `data-axm-eff-block`
 * (live) across an entire registered composition tree.
 */
export function syncTreeSpacing(root: SpacingGroupNode): void {
  const inlineCache = new Map<SpacingGroupNode, SpacingTier>();
  const blockCache = new Map<SpacingGroupNode, SpacingTier>();

  function visit(node: SpacingGroupNode): void {
    for (const member of node.members) {
      if (isGroupNode(member)) visit(member);
    }
    const effInline = computeEffective(node, "inline", inlineCache);
    const effBlock = computeEffective(node, "block", blockCache);
    syncAttribute(node.element, effectiveInlineAttribute, String(effInline));
    syncAttribute(node.element, effectiveBlockAttribute, String(effBlock));
  }

  visit(root);
}

/**
 * Flip-time block-axis update (Law 4): recomputes `data-axm-eff-block` from the
 * flipped Switcher up to the nearest `[data-axm-enclosure]` boundary or root.
 * Touches ONLY `data-axm-eff-block` (never inline geometry).
 */
export function syncBlockSpacingAncestors(flipped: SpacingGroupNode): void {
  const blockCache = new Map<SpacingGroupNode, SpacingTier>();
  let cursor: SpacingGroupNode | undefined = flipped;
  while (cursor) {
    const effBlock = computeEffective(cursor, "block", blockCache);
    syncAttribute(cursor.element, effectiveBlockAttribute, String(effBlock));
    if (isEnclosed(cursor.element)) break;
    cursor = cursor.parent;
  }
}

export function clearSpacingAttributes(element: Element): void {
  element.removeAttribute(effectiveInlineAttribute);
  element.removeAttribute(effectiveBlockAttribute);
}
