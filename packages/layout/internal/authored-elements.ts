/**
 * Arranges elements an application already owns.
 *
 * The application marks its own elements: a group with
 * `data-axm="Stack" | "Shelf" | "Cluster" | "Switcher" | "Grid" | "PairList"`
 * (optionally paired with `data-axm-allocation="equal" | "grow"`,
 * `data-axm-max-columns`, `data-axm-attachment`, `data-axm-framing`,
 * `data-axm-divider="row-only"`, and `data-axm-enclosure="card"`), and each
 * other member with `data-axm-atom` (`""` | `"wrap"` | `"container"`)—or
 * `data-axm-pair-row` inside a `PairList`. This
 * module adds what `primitives.css` needs to lay those groups out and what the
 * shared coordinator needs to decide each Switcher. It never creates, replaces,
 * clones, moves or reorders an authored element, so focus, state, values and
 * listeners are untouched by an arrangement change or a refresh.
 *
 * An atom keeps a mode-independent fit requirement (`authored-elements.css`):
 *
 * - default `data-axm-atom=""` never wraps, shrinks or stretches;
 * - `data-axm-atom="wrap"` takes its natural one-line width when room
 *   exists (`inline-size: max-content`) and wraps inside its slot
 *   (`max-inline-size: 100%; box-sizing: border-box`) when narrower in a column
 *   or Stack (keeping `max-inline-size: none` inside a Shelf);
 * - `data-axm-atom="container"` isolates its interior with
 *   `container-type: inline-size`, fills its parent's slot, and contributes the
 *   enclosing group's `--axm-start-measure` length (published in px as
 *   `--axm-start-measure-resolved` so font-relative units resolve in the group's
 *   typography without live box observation on the container itself).
 *
 * Nested groups inside a Stack or Switcher stay bounded by
 * `max-inline-size: 100%`, and measured nested groups report their inline padding
 * and border through an inert `enclosure` probe. Together these keep Switcher's
 * fit requirement faithful without cloning DOM:
 *
 * - a fixed or wrap atom requires its border-box inline size, and a `container`
 *   atom requires its parent group's resolved `--axm-start-measure`;
 * - a Stack requires its widest member plus its inline enclosure;
 * - a Switcher with `data-axm-allocation="equal"` requires every member at
 *   the largest member requirement plus row gaps; otherwise a Shelf or Switcher
 *   requires its members side by side with row gaps between them.
 *
 * CSS cannot add those up, so the sums are made here from sizes the shared
 * ResizeObserver reports. Nothing here reads a rectangle or a computed style,
 * and nothing is placed by script: the sum is one side of the coordinator's
 * comparison.
 *
 * What this adds to the application's elements, and removes on disposal:
 *
 * - `data-axm-level` on each group, the structural spacing level;
 * - the coordinator's arrangement attribute on each Switcher;
 * - a separate keyboard-reachability registration on each Shelf;
 * - appended children marked `data-axm-mechanical`, hidden from
 *   assistive technology and inert. A Switcher gets a `slot`. Every group at
 *   or below a Switcher gets a `ruler` (gap, plus resolved `--axm-start-measure`
 *   when it has a direct `container` child), and nested measured groups get an
 *   `enclosure` probe.
 *
 * Those names, and every other attribute beginning `data-axm-`, are
 * reserved: the application sets only `data-axm`, `data-axm-allocation`,
 * `data-axm-max-columns`, `data-axm-attachment`, `data-axm-framing`,
 * `data-axm-divider`, `data-axm-enclosure`, `data-axm-readable-box`,
 * `data-axm-atom`, `data-axm-pair-row`, `data-axm-key-wrap`,
 * `data-axm-shell-region`, `data-axm-shell-collapsed`, `data-axm-inline`,
 * `data-axm-inline-mode`, `data-axm-indent`, and `data-axm-group-label`.
 *
 * ## What the sums assume
 *
 * The requirement is right only while these hold. None is checked at run
 * time unless it says so; a composition outside them is unsupported, and
 * what it does is not specified.
 *
 * - Every child of a group is a group or an atom. Text placed directly in a
 *   group would be a member the sums cannot see, so it is refused (checked).
 * - An atom keeps the stylesheet's contract and zero member margin. Application
 *   CSS that overrides one of those declarations breaks the sum without any
 *   error.
 * - A rendered fixed/wrap atom has a nonzero size (`0x0` means not rendered).
 *   Toggling `hidden` on a direct `container` atom calls `refresh()`.
 * - A group inside a Switcher has zero inline margin and length-resolved
 *   padding, border, and `column-gap`. Percentage gaps or paddings, and
 *   content ceilings smaller than `--axm-start-measure`, are outside this.
 *
 * Still open, and neither supported nor ruled out: row-only one-line stops,
 * ceilings narrower than starting measure, vertical writing, and a composition
 * that crosses a shadow boundary.
 *
 * @internal The package entry (`index.ts`) exports
 * {@link registerAuthoredComposition} with the document's shared coordinator.
 * The coordinator parameter and the attribute names below are for the
 * package's own modules, the guide and their tests.
 */
import {
  claim,
  conflict,
  release as releaseClaim,
  unsealedAncestors,
  type Claimant,
  type Reliance,
} from "./claims.ts";
import {
  domDepth,
  subscribeContainerAncestors,
  updateContainerFloor,
} from "./container-depth.ts";
import {
  createPairList,
  pairRowAttribute,
  type PairListController,
} from "./pair-list.ts";
import {
  gridColumnsAttribute,
  gridColumnsFor,
  gridMaxColumnsAttribute,
  maxGridColumns,
  parseMaxColumns,
} from "./grid.ts";
import {
  bareTextPreview,
  createMechanical,
  mechanicalAttribute,
  padSlotTarget,
  renderedInlineSize,
  setStyleProperty,
} from "./probes.ts";
import {
  arrangementAttribute,
  switcherCoordinator,
  type Decision,
  type DerivedSwitcher,
  type SwitcherCoordinator,
} from "./switcher-coordinator.ts";
import { registerInline, validateInline } from "./inline.ts";
import type { ScrollableRegistration } from "../scroll.ts";
import { registerScrollable } from "./scrollable.ts";
import { registerShell, shellKind, validateShell } from "./shell.ts";

/** Marks a group, with the name of its primitive. */
export const groupAttribute = "data-axm";
/** Marks an inline-switcher root container. */
export const inlineKind = "InlineSwitcher";
/** Marks a Switcher's row-allocation relationship (`"equal"` or `"grow"`). */
export const allocationAttribute = "data-axm-allocation";
/** Marks a member that is not a group and meets the atom contract. */
export const atomAttribute = "data-axm-atom";
/** Marks the boxes this module adds. Skip them when listing members. */
export { mechanicalAttribute };
const levelAttribute = "data-axm-level";
const resolvedMeasureProperty = "--axm-start-measure-resolved";
const dividerInsetProperty = "--axm-divider-inset";

function setResolvedMeasure(element: Element, value: number | undefined) {
  setStyleProperty(
    element,
    resolvedMeasureProperty,
    value !== undefined ? `${value}px` : undefined,
  );
}

type Kind = "Stack" | "Shelf" | "Switcher" | "PairList" | "Grid" | "Cluster";
type Allocation = "equal" | "grow" | undefined;
type AtomKind = "fixed" | "wrap" | "container";

export function kindOf(element: Element): Kind | undefined {
  const value = element.getAttribute(groupAttribute)?.toLowerCase();
  if (value === "stack") return "Stack";
  if (value === "shelf") return "Shelf";
  if (value === "switcher") return "Switcher";
  if (value === "pairlist") return "PairList";
  if (value === "grid") return "Grid";
  if (value === "cluster") return "Cluster";
  return undefined;
}

export function isRootKind(element: Element): boolean {
  const value = element.getAttribute(groupAttribute)?.toLowerCase();
  return (
    kindOf(element) !== undefined ||
    value === shellKind.toLowerCase() ||
    value === inlineKind.toLowerCase()
  );
}

/** The marked structure as found, before anything is changed. */
type GroupOutline =
  | {
      readonly kind: "PairList";
      readonly element: Element;
      readonly rows: readonly Element[];
    }
  | {
      readonly kind: "Switcher";
      readonly allocation: Allocation;
      readonly element: Element;
      readonly members: readonly Outline[];
    }
  | {
      readonly kind: "Grid";
      readonly maxColumns: number | undefined;
      readonly element: Element;
      readonly members: readonly Outline[];
    }
  | {
      readonly kind: "Stack" | "Shelf" | "Cluster";
      readonly element: Element;
      readonly members: readonly Outline[];
    };

type Outline =
  | {
      readonly kind: "Atom";
      readonly atom: AtomKind;
      readonly element: Element;
    }
  | GroupOutline;

interface Atom {
  readonly element: Element;
  kind: AtomKind;
  parent: Group;
  /** Border-box inline size. `undefined` while it is not rendered or for `container` atoms. */
  inline: number | undefined;
  /** Present while a fixed/wrap atom is at or below a Switcher, and so measured. */
  stop: (() => void) | undefined;
}

const stale = Symbol("stale");

interface Group {
  readonly element: Element;
  kind: Kind;
  allocation: Allocation;
  maxColumns: number | undefined;
  parent: Group | undefined;
  members: readonly (Atom | Group)[];
  scroll?: ScrollableRegistration;
  ruler:
    | {
        readonly holder: Element;
        stop(): void;
        measure?: { readonly probe: Element; stop(): void } | undefined;
      }
    | undefined;
  enclosureProbe: { readonly holder: Element; stop(): void } | undefined;
  slot:
    | {
        readonly holder: Element;
        /** How many levels below the Switcher/Grid the observed target sits. */
        readonly below: number;
        readonly mode: "switcher" | "grid";
        readonly invalidate: () => void;
        readonly unregister: () => void;
      }
    | undefined;
  /** The separation between members of a row, as the ruler reports it.
   * `undefined` while the group is not rendered. */
  gap: number | undefined;
  /** The resolved `--axm-start-measure` length for direct `container` atoms,
   * or `undefined` while no `container` child is present / unrendered. */
  measure: number | undefined;
  /** The nested group's inline padding + border width (`enclosure` probe),
   * or `0` before delivered / on outermost groups. */
  enclosure: number;
  /** The row requirement of the group's content, cached until a size below
   * it changes. `undefined` while the group is not rendered. */
  requirement: number | undefined | typeof stale;
  pairList: PairListController | undefined;
}

export interface AuthoredComposition {
  /**
   * Reads the marked structure again. Call it after inserting or moving a
   * member, adding a group, or changing a `data-axm` attribute, and
   * after removing a member so that the element is released. Changes of
   * size, text, font, spacing and visibility need no call: the browser
   * reports them.
   *
   * Call it where the application changes its elements: an event handler,
   * a task or an animation frame. A member added here is counted when the
   * browser first reports it, which is before the next paint from any of
   * those. Inside an observer callback that report can come a frame late.
   *
   * Throws, before changing anything, on the conditions
   * {@link registerAuthoredComposition} names. The registration is then as
   * it was, and a later call can succeed.
   */
  refresh(): void;
  /** Stops deciding and removes everything this module added. */
  dispose(): void;
}

interface OwnedAuthoredComposition extends AuthoredComposition {
  /** @internal */
  readonly owner?: Claimant;
}

const validationGroupOwner: Claimant = {
  name: "another authored composition",
  remedy: "Refresh or dispose that one first",
};

/**
 * Each group and atom belongs to one registration at a time. An element that
 * moves between two compositions is released by refreshing or disposing the
 * one it left, and only then taken up by refreshing the one it joined.
 *
 * The claims are shared with the package's other behaviors (`claims.ts`), so
 * the same rule holds against them. What a composition relies on:
 *
 * - its outermost group's children, and not where that group sits. Another
 *   behavior may place the whole composition;
 * - a nested group's children and its place among its parent's members;
 * - an atom as one sealed unit. Nothing else may arrange an atom, its
 *   children, or anything inside it.
 */
const outermost: readonly Reliance[] = ["children"];
const nested: readonly Reliance[] = ["children", "place"];
const sealed: readonly Reliance[] = ["sealed"];
const placed: readonly Reliance[] = ["place"];
const beneath: readonly Reliance[] = ["within"];

/**
 * Starts arranging the authored composition whose outermost group is `root`.
 * The host decides the available inline size, as it does for a rendered
 * composition; nothing here observes or sets it.
 *
 * Throws, before changing anything, if `root` is not a group, if a group or
 * atom still belongs to another registration, or if a group has a child that
 * is neither a group nor an atom: another element, or text of its own.
 */
export function registerAuthoredComposition(
  root: HTMLElement,
  coordinator: SwitcherCoordinator = switcherCoordinator(root.ownerDocument),
): AuthoredComposition {
  type RootMode = "group" | "shell" | "inline";
  const modeOf = (el: Element): RootMode => {
    const attr = el.getAttribute(groupAttribute)?.toLowerCase();
    if (attr === shellKind.toLowerCase()) return "shell";
    if (attr === inlineKind.toLowerCase()) return "inline";
    return "group";
  };
  const registerMode = (mode: RootMode): OwnedAuthoredComposition =>
    mode === "shell"
      ? registerShell(root, coordinator)
      : mode === "inline"
        ? registerInline(root)
        : registerGroupComposition(root, coordinator);

  let currentMode = modeOf(root);
  let active: OwnedAuthoredComposition | undefined = registerMode(currentMode);
  let disposed = false;

  return {
    refresh() {
      if (disposed) return;
      const nextMode = modeOf(root);
      if (!active || nextMode !== currentMode) {
        const ignoreOwner = active?.owner;
        if (nextMode === "shell") validateShell(root, ignoreOwner);
        else if (nextMode === "inline") validateInline(root, ignoreOwner);
        else validateGroupComposition(root, ignoreOwner);
        active?.dispose();
        active = undefined;
        currentMode = nextMode;
        active = registerMode(currentMode);
        return;
      }
      active.refresh();
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      active?.dispose();
      active = undefined;
    },
  };
}

/** Validates that `root` can be registered as a non-Shell group without mutating DOM. */
function validateGroupComposition(
  root: HTMLElement,
  ignoreOwner?: Claimant,
): void {
  unsealedAncestors(root, validationGroupOwner, "group", ignoreOwner);
  readGroupOutline(root, validationGroupOwner, ignoreOwner);
}

/** Everything that can refuse a composition is found here, so that a
 * refusal leaves the elements and this registration untouched. */
function readGroupOutline(
  element: Element,
  owner: Claimant,
  ignoreOwner?: Claimant,
  wanted = outermost,
  insideGrid = false,
  insideAdaptive = false,
): GroupOutline {
  function refuse(
    target: Element,
    what: "group" | "atom" | "row",
    rel: readonly Reliance[],
  ) {
    const found = conflict(owner, target, rel);
    if (!found || found.holder === ignoreOwner) return;
    // Something registered beneath an atom keeps it from being sealed.
    const relation = found.held.includes("within")
      ? "contains"
      : "already belongs to";
    throw new Error(
      `This ${what} ${relation} ${found.holder.name}. ${found.holder.remedy}`,
    );
  }

  const kind = kindOf(element);
  if (!kind)
    throw new Error(
      `An authored composition starts at a group: ${groupAttribute}="Stack", "Shelf", "Switcher", "Grid", "Cluster" or "PairList"`,
    );
  const allocationAttr = element.getAttribute(allocationAttribute);
  let allocation: Allocation;
  if (allocationAttr !== null && allocationAttr !== "") {
    if (kind !== "Switcher")
      throw new Error(
        `A ${allocationAttribute} attribute is only supported on Switcher, not ${kind}`,
      );
    if (allocationAttr !== "equal" && allocationAttr !== "grow")
      throw new Error(
        `A ${allocationAttribute} attribute is "equal" or "grow", not "${allocationAttr}"`,
      );
    allocation = allocationAttr;
  }
  const maxColumnsAttr = element.getAttribute(gridMaxColumnsAttribute);
  let maxColumns: number | undefined;
  if (maxColumnsAttr !== null && maxColumnsAttr !== "") {
    if (kind !== "Grid")
      throw new Error(
        `A ${gridMaxColumnsAttribute} attribute is only supported on Grid, not ${kind}`,
      );
    maxColumns = parseMaxColumns(maxColumnsAttr);
  }
  refuse(element, "group", wanted);
  if (kind === "PairList") {
    const rows: Element[] = [];
    for (const node of Array.from(element.childNodes)) {
      const bare = bareTextPreview(node);
      if (bare !== undefined)
        throw new Error(
          `A member of an authored PairList is a row (${pairRowAttribute}), not text of its own: "${bare}"`,
        );
      if (node.nodeType !== 1) continue;
      const child = node as Element;
      if (child.hasAttribute(mechanicalAttribute)) continue;
      if (kindOf(child))
        throw new Error(
          `A member of an authored PairList must have ${pairRowAttribute}, not ${groupAttribute}: <${child.tagName.toLowerCase()}>`,
        );
      if (!child.hasAttribute(pairRowAttribute))
        throw new Error(
          `A member of an authored PairList must have ${pairRowAttribute}: <${child.tagName.toLowerCase()}>`,
        );
      refuse(child, "row", nested);
      rows.push(child);
    }
    return { kind, element, rows };
  }
  if (kind === "Cluster" && insideAdaptive) {
    throw new Error(
      `A Cluster cannot be nested directly inside a Switcher or Grid because its wrapping width depends on its slot; isolate it in ${atomAttribute}="container" with --axm-start-measure`,
    );
  }
  const members: Outline[] = [];
  for (const node of Array.from(element.childNodes)) {
    // Text in a flex container is a member of its own, unless it is only
    // the white space the browser leaves out.
    const bare = bareTextPreview(node);
    if (bare !== undefined)
      throw new Error(
        `A member of an authored ${kind} is a group or an atom (${atomAttribute}), not text of its own: "${bare}"`,
      );
    if (node.nodeType !== 1) continue;
    const child = node as Element;
    if (child.hasAttribute(mechanicalAttribute)) continue;
    if (kindOf(child)) {
      members.push(
        readGroupOutline(
          child,
          owner,
          ignoreOwner,
          nested,
          insideGrid || kind === "Grid",
          insideAdaptive || kind === "Switcher" || kind === "Grid",
        ),
      );
      continue;
    }
    if (!child.hasAttribute(atomAttribute))
      throw new Error(
        `A member of an authored ${kind} is a group or an atom (${atomAttribute}): <${child.tagName.toLowerCase()}>`,
      );
    const atomValue = child.getAttribute(atomAttribute);
    if (atomValue !== "" && atomValue !== "wrap" && atomValue !== "container")
      throw new Error(
        `A ${atomAttribute} attribute is empty, "wrap" or "container", not "${atomValue}"`,
      );
    const atom: AtomKind =
      atomValue === "wrap"
        ? "wrap"
        : atomValue === "container"
          ? "container"
          : "fixed";
    if ((kind === "Grid" || insideGrid) && atom === "wrap")
      throw new Error(
        `A member inside an authored Grid cannot use ${atomAttribute}="wrap" because its width depends on the Grid's column count; isolate it in ${atomAttribute}="container" with --axm-start-measure or use a fixed ${atomAttribute}=""`,
      );
    refuse(child, "atom", atom === "container" ? placed : sealed);
    members.push({ kind: "Atom", atom, element: child });
  }
  if (kind === "Switcher") return { kind, allocation, element, members };
  if (kind === "Grid") return { kind, maxColumns, element, members };
  return { kind, element, members };
}

function registerGroupComposition(
  root: HTMLElement,
  coordinator: SwitcherCoordinator,
): OwnedAuthoredComposition {
  const owner: Claimant = {
    name: "another authored composition",
    remedy: "Refresh or dispose that one first",
  };
  const document = root.ownerDocument;
  const atoms = new Map<Element, Atom>();
  const groups = new Map<Element, Group>();
  const dividerInsetOwners = new Map<Element, Group>();
  let disposed = false;

  function syncDividerInsets(group: Group) {
    if (
      group.kind !== "Switcher" ||
      group.gap === undefined ||
      group.element.getAttribute("data-axm-divider") !== "row-only"
    ) {
      for (const [el, holder] of dividerInsetOwners) {
        if (holder !== group) continue;
        setStyleProperty(el, dividerInsetProperty, undefined);
        dividerInsetOwners.delete(el);
      }
      return;
    }
    const inset = `${-0.5 * group.gap}px`;
    const currentMembers = new Set<Element>();
    for (const member of group.members) {
      currentMembers.add(member.element);
      setStyleProperty(member.element, dividerInsetProperty, inset);
      dividerInsetOwners.set(member.element, group);
    }
    for (const [el, holder] of dividerInsetOwners) {
      if (holder === group && !currentMembers.has(el)) {
        setStyleProperty(el, dividerInsetProperty, undefined);
        dividerInsetOwners.delete(el);
      }
    }
  }
  let lastSlotGroups: { group: Group; own: number; enclosing: number }[] = [];
  let lastDeepest = 0;
  let ownedContainers = new Map<
    Element,
    { readonly enclosing: number; readonly ancestors: readonly Group[] }
  >();
  let ownedPairRows = new Set<Element>();
  const claimedAncestors = new Set<Element>();
  const ancestors = subscribeContainerAncestors(root, () => {
    if (disposed) return;
    syncSlots();
  });

  function syncSlots(): Group[] {
    const kept: Group[] = [];
    const rootDepth = domDepth(root);
    const extFloor = ancestors.floor();
    const minSlotDepth = extFloor > 0 ? extFloor - rootDepth + 1 : 0;
    const slotDomDepth = new Map<Group, number>();
    for (const { group, own, enclosing } of lastSlotGroups) {
      const targetDepth =
        enclosing === 0
          ? Math.max(
              group.kind === "PairList" ? own + 3 : own + 1,
              minSlotDepth,
            )
          : Math.max(lastDeepest, minSlotDepth) + enclosing;
      const isNew =
        group.kind === "PairList"
          ? group.pairList!.placeSlot(own, targetDepth)
          : placeSlot(group, own, targetDepth);
      if (!isNew) kept.push(group);
      slotDomDepth.set(group, rootDepth + targetDepth);
    }
    for (const [containerEl, { enclosing, ancestors }] of ownedContainers) {
      let floor = extFloor;
      if (enclosing > 0) {
        floor = Math.max(floor, rootDepth + lastDeepest);
        for (const switcher of ancestors) {
          const depth = slotDomDepth.get(switcher);
          if (depth !== undefined && depth > floor) floor = depth;
        }
      }
      updateContainerFloor(containerEl, floor);
    }
    return kept;
  }

  /** Any size below `group` changed: it and every group above need new sums. */
  function invalidate(group: Group) {
    for (let each: Group | undefined = group; each; each = each.parent) {
      each.requirement = stale;
      each.slot?.invalidate();
    }
  }

  function memberRequirements(group: Group): number[] | undefined {
    if (group.gap === undefined) return undefined;
    // A member that is not rendered takes no room and no gap. An empty group
    // that is rendered takes a gap, as it does in the browser's row.
    const sizes: number[] = [];
    for (const member of group.members) {
      if ("members" in member) {
        const inner = requirementOf(member);
        if (inner !== undefined) sizes.push(inner + member.enclosure);
        else if (member.gap !== undefined) return undefined;
      } else if (member.kind === "container") {
        if (member.element.hasAttribute("hidden")) continue;
        if (group.measure === undefined) return undefined;
        sizes.push(group.measure);
      } else if (member.inline !== undefined) {
        sizes.push(member.inline);
      }
    }
    return sizes;
  }

  function requirementOf(group: Group): number | undefined {
    if (group.requirement === stale) group.requirement = required(group);
    return group.requirement;
  }

  function required(group: Group): number | undefined {
    if (group.kind === "PairList") return group.pairList?.requirement();
    const sizes = memberRequirements(group);
    if (sizes === undefined) return undefined;
    if (group.kind === "Stack") return Math.max(0, ...sizes);
    if (group.kind === "Grid") {
      if (sizes.length === 0) return 0;
      const n = Math.min(
        sizes.length,
        group.maxColumns ?? maxGridColumns,
        maxGridColumns,
      );
      const maxItem = Math.max(...sizes);
      return n * maxItem + group.gap! * Math.max(0, n - 1);
    }
    const between = group.gap! * Math.max(0, sizes.length - 1);
    if (group.kind === "Switcher" && group.allocation === "equal")
      return sizes.length === 0
        ? 0
        : sizes.length * Math.max(...sizes) + between;
    return sizes.reduce((sum, size) => sum + size, between);
  }

  function measureAtom(atom: Atom, measured: boolean) {
    if (!measured || atom.kind === "container") {
      atom.stop?.();
      atom.stop = undefined;
      atom.inline = undefined;
      return;
    }
    // The border box, because an atom's padding and border take room in the
    // row. Observing that box also reports a change of padding alone.
    atom.stop ??= coordinator.measure(
      atom.element,
      (entry) => {
        const size = entry.borderBoxSize[0];
        if (!size) return;
        const inline = renderedInlineSize(size);
        if (inline === atom.inline) return;
        atom.inline = inline;
        invalidate(atom.parent);
      },
      { box: "border-box" },
    );
  }

  /** The ruler holds the two-box gap probe (and, when a direct `container`
   * atom is present, a `--axm-start-measure` probe). Nested measured groups also
   * carry a `1px` `enclosure` probe reporting inherited inline padding + border. */
  function enclose(group: Group, hasEnclosure: boolean) {
    if (hasEnclosure) {
      if (!group.enclosureProbe) {
        const holder = createMechanical(document, "enclosure");
        const stop = coordinator.measure(
          holder,
          (entry) => {
            const size = entry.borderBoxSize[0];
            if (!size) return;
            const enclosure = renderedInlineSize(size) ?? 0;
            if (enclosure === group.enclosure) return;
            group.enclosure = enclosure;
            if (group.parent) invalidate(group.parent);
          },
          { box: "border-box" },
        );
        group.enclosureProbe = { holder, stop };
      }
      if (group.enclosureProbe.holder.parentElement !== group.element)
        group.element.append(group.enclosureProbe.holder);
    } else if (group.enclosureProbe) {
      group.enclosureProbe.stop();
      group.enclosureProbe.holder.remove();
      group.enclosureProbe = undefined;
      group.enclosure = 0;
    }
  }

  function rule(
    group: Group,
    measured: boolean,
    needsMeasure = false,
    hasEnclosure = false,
  ) {
    enclose(group, hasEnclosure);
    if (!measured) {
      group.ruler?.measure?.stop();
      group.ruler?.stop();
      group.ruler?.holder.remove();
      group.ruler = undefined;
      group.gap = undefined;
      syncDividerInsets(group);
      group.measure = undefined;
      setResolvedMeasure(group.element, undefined);
      return;
    }
    if (!group.ruler) {
      const holder = createMechanical(document, "ruler");
      const row = document.createElement("div");
      row.append(document.createElement("div"), document.createElement("div"));
      holder.append(row);
      const stop = coordinator.measure(row, (entry) => {
        const size = entry.contentBoxSize[0];
        if (!size) return;
        const gap = renderedInlineSize(size);
        if (gap === group.gap) return;
        group.gap = gap;
        group.scroll?.refresh();
        syncDividerInsets(group);
        invalidate(group);
      });
      group.ruler = { holder, stop };
    }
    if (needsMeasure) {
      if (!group.ruler.measure) {
        const probe = document.createElement("div");
        probe.setAttribute("data-axm-ruler", "measure");
        group.ruler.holder.append(probe);
        const stop = coordinator.measure(probe, (entry) => {
          const size = entry.contentBoxSize[0];
          if (!size) return;
          const next = renderedInlineSize(size);
          if (next === group.measure) return;
          group.measure = next;
          coordinator.suspendPassive();
          setResolvedMeasure(group.element, next);
          invalidate(group);
        });
        group.ruler.measure = { probe, stop };
      } else if (
        group.ruler.measure.probe.parentElement !== group.ruler.holder
      ) {
        group.ruler.holder.append(group.ruler.measure.probe);
      }
    } else if (group.ruler.measure) {
      group.ruler.measure.stop();
      group.ruler.measure.probe.remove();
      group.ruler.measure = undefined;
      group.measure = undefined;
      setResolvedMeasure(group.element, undefined);
    }
    // The application may have emptied the group since.
    if (group.ruler.holder.parentElement !== group.element)
      group.element.append(group.ruler.holder);
  }

  function removeSlot(group: Group) {
    group.slot?.unregister();
    group.slot?.holder.remove();
    group.slot = undefined;
  }

  /**
   * Gives a Switcher, itself `own` levels below the root, a slot whose
   * target is `depth` levels below the root. Reports whether the
   * registration is new.
   *
   * The slot is the Switcher's content-box inline size at zero height. Its
   * depth is the coordinator's dependency contract: the observer redelivers,
   * within a frame, only targets deeper than the shallowest one it just
   * delivered. An outermost Switcher (`enclosing === 0`) has no decision
   * above it in the composition, so its slot sits directly under it (`own +
   * 1`, `below = 1`), keeping it shallower than any independent observer or
   * `More` row inside a `container` atom; nested Switchers sit below every
   * measured box and below every enclosing Switcher's slot.
   *
   * A slot travels with its Switcher when the application moves it, so it
   * is kept only while it still reaches the depth wanted from where the
   * Switcher is now.
   */
  function placeSlot(group: Group, own: number, depth: number): boolean {
    const below = depth - own;
    const mode: "switcher" | "grid" =
      group.kind === "Grid" ? "grid" : "switcher";
    const kept = group.slot?.below === below && group.slot.mode === mode;
    if (!kept) {
      removeSlot(group);
      const holder = createMechanical(document, "slot");
      const { target } = padSlotTarget(document, holder, below);
      if (mode === "grid") {
        let slotInline = 0;
        const decision: Decision = coordinator.decide(() => {
          const sizes = memberRequirements(group);
          if (sizes === undefined || group.gap === undefined) return;
          const itemWidth = sizes.length > 0 ? Math.max(...sizes) : 0;
          const cols = gridColumnsFor(
            sizes.length,
            itemWidth,
            group.gap,
            slotInline,
            group.maxColumns,
          );
          const next = `${cols}`;
          if (group.element.getAttribute(gridColumnsAttribute) !== next) {
            coordinator.publish(() =>
              group.element.setAttribute(gridColumnsAttribute, next),
            );
          }
        });
        const stopMeasure = coordinator.measure(target, (entry) => {
          const size = entry.contentBoxSize[0];
          if (!size) return;
          if (size.inlineSize === slotInline) return;
          slotInline = size.inlineSize;
          decision.invalidate();
        });
        group.slot = {
          holder,
          below,
          mode,
          invalidate: () => decision.invalidate(),
          unregister: () => {
            decision.stop();
            stopMeasure();
          },
        };
      } else {
        const registration: DerivedSwitcher = coordinator.registerDerived({
          switcher: group.element,
          slot: target,
          requirement: () => requirementOf(group),
        });
        group.slot = {
          holder,
          below,
          mode,
          invalidate: () => registration.invalidate(),
          unregister: () => registration.unregister(),
        };
      }
    }
    const { holder } = group.slot!;
    if (holder.parentElement !== group.element) group.element.append(holder);
    return !kept;
  }

  function release(group: Group) {
    group.scroll?.dispose();
    group.pairList?.dispose();
    group.pairList = undefined;
    rule(group, false);
    removeSlot(group);
    group.element.removeAttribute(levelAttribute);
    group.element.removeAttribute(arrangementAttribute);
    group.element.removeAttribute(gridColumnsAttribute);
    releaseClaim(owner, group.element);
  }

  function refresh() {
    if (disposed) return;
    const nextAncestors = unsealedAncestors(root, owner, "group");
    const outline = readGroupOutline(root, owner);
    ancestors.resubscribe();
    const current = new Set<Atom | Group>();
    const slotGroups: { group: Group; own: number; enclosing: number }[] = [];
    const existingPairLists: PairListController[] = [];
    const nextContainers = new Map<
      Element,
      { readonly enclosing: number; readonly ancestors: readonly Group[] }
    >();
    const nextPairRows = new Set<Element>();
    // The depth, below the root, of the deepest measured atom or ruler.
    let deepest = 0;

    /** `enclosing` counts the Switchers around this group. Returns the
     * group with its structural spacing level. */
    function place(
      outline: GroupOutline,
      parent: Group | undefined,
      own: number,
      enclosing: number,
      ancestors: readonly Group[],
    ): { group: Group; level: number } {
      const { element, kind } = outline;
      const allocation =
        outline.kind === "Switcher" ? outline.allocation : undefined;
      const maxColumns =
        outline.kind === "Grid" ? outline.maxColumns : undefined;
      let group = groups.get(element);
      if (!group) {
        group = {
          element,
          kind,
          allocation,
          maxColumns,
          parent,
          members: [],
          ruler: undefined,
          enclosureProbe: undefined,
          slot: undefined,
          gap: undefined,
          measure: undefined,
          enclosure: 0,
          requirement: stale,
          pairList: undefined,
        };
        groups.set(element, group);
      }
      const placed = group;
      current.add(placed);
      placed.kind = kind;
      placed.allocation = allocation;
      placed.maxColumns = maxColumns;
      placed.parent = parent;
      const isAdaptive = kind === "Switcher" || kind === "Grid";
      const measured = enclosing > 0 || isAdaptive;
      const childEnclosing = enclosing + (isAdaptive ? 1 : 0);
      const childAncestors = isAdaptive ? [...ancestors, placed] : ancestors;
      let inner = 0;
      let needsMeasure = false;
      if (outline.kind === "PairList") {
        for (const rowEl of outline.rows) nextPairRows.add(rowEl);
        placed.members = [];
      } else {
        placed.members = outline.members.map((member) => {
          if (member.kind !== "Atom") {
            const below = place(
              member,
              placed,
              own + 1,
              childEnclosing,
              childAncestors,
            );
            inner = Math.max(inner, below.level);
            return below.group;
          }
          if (member.atom === "container") {
            needsMeasure = true;
            nextContainers.set(member.element, {
              enclosing: childEnclosing,
              ancestors: childAncestors,
            });
          }
          let atom = atoms.get(member.element);
          if (!atom) {
            atom = {
              element: member.element,
              kind: member.atom,
              parent: placed,
              inline: undefined,
              stop: undefined,
            };
            atoms.set(member.element, atom);
          }
          current.add(atom);
          atom.kind = member.atom;
          atom.parent = placed;
          measureAtom(atom, measured);
          if (measured && atom.kind !== "container")
            deepest = Math.max(deepest, own + 1);
          return atom;
        });
      }
      // The provisional teaching policy: one level above the most widely
      // spaced member, to a ceiling of three. `primitives.css` gives a level
      // its length. No boundary cue is drawn on authored elements.
      const level = Math.min(3, inner + 1);
      if (element.getAttribute(levelAttribute) !== `${level}`)
        element.setAttribute(levelAttribute, `${level}`);
      if (kind === "PairList") {
        rule(placed, false, false, measured && parent !== undefined);
        if (placed.slot) {
          removeSlot(placed);
          element.removeAttribute(arrangementAttribute);
          element.removeAttribute(gridColumnsAttribute);
        }
        if (placed.pairList) {
          existingPairLists.push(placed.pairList);
        } else {
          placed.pairList = createPairList({
            element: element as HTMLElement,
            coordinator,
            onRequirementChange: () => invalidate(placed),
          });
        }
        if (measured) deepest = Math.max(deepest, own + 2);
        slotGroups.push({ group: placed, own, enclosing });
      } else {
        if (placed.pairList) {
          placed.pairList.dispose();
          placed.pairList = undefined;
        }
        rule(placed, measured, needsMeasure, measured && parent !== undefined);
        syncDividerInsets(placed);
        if (measured) deepest = Math.max(deepest, own + 2);
        if (kind === "Switcher" || kind === "Grid") {
          if (kind === "Switcher")
            element.removeAttribute(gridColumnsAttribute);
          else element.removeAttribute(arrangementAttribute);
          slotGroups.push({ group: placed, own, enclosing });
        } else if (placed.slot) {
          removeSlot(placed);
          element.removeAttribute(arrangementAttribute);
          element.removeAttribute(gridColumnsAttribute);
        }
      }
      return { group: placed, level };
    }
    place(outline, undefined, 0, 0, []);

    for (const [element, atom] of atoms)
      if (!current.has(atom)) {
        measureAtom(atom, false);
        atoms.delete(element);
        releaseClaim(owner, element);
      }
    for (const [element, group] of groups)
      if (!current.has(group)) {
        release(group);
        groups.delete(element);
      }
    for (const rowEl of ownedPairRows)
      if (!nextPairRows.has(rowEl)) releaseClaim(owner, rowEl);
    ownedPairRows = nextPairRows;
    for (const containerEl of ownedContainers.keys())
      if (!nextContainers.has(containerEl))
        updateContainerFloor(containerEl, 0);
    ownedContainers = nextContainers;
    // After the releases: an element may have changed from atom to group.
    for (const member of current)
      claim(
        owner,
        member.element,
        !("members" in member)
          ? member.kind === "container"
            ? placed
            : sealed
          : member.parent
            ? nested
            : outermost,
      );
    for (const rowEl of ownedPairRows) claim(owner, rowEl, nested);
    const nextAncestorSet = new Set(nextAncestors);
    for (const prev of Array.from(claimedAncestors)) {
      if (!nextAncestorSet.has(prev)) {
        releaseClaim(owner, prev);
        claimedAncestors.delete(prev);
      }
    }
    for (const ancestor of nextAncestors) {
      claim(owner, ancestor, beneath);
      claimedAncestors.add(ancestor);
    }

    lastSlotGroups = slotGroups;
    lastDeepest = deepest;
    const kept = syncSlots();

    // Membership may have changed under any group. A Switcher that keeps its
    // slot is decided now from the sizes already held, because removing a
    // member produces no report. A new slot is decided when it first reports.
    for (const group of groups.values()) {
      group.requirement = stale;
      if (group.kind === "Shelf") {
        group.scroll ??= registerScrollable(group.element as HTMLElement);
        group.scroll.refresh();
      } else if (group.scroll) {
        group.scroll.dispose();
        delete group.scroll;
      }
    }
    for (const group of kept) group.slot?.invalidate();
    for (const pairList of existingPairLists) pairList.refresh();
  }

  refresh();
  return {
    owner,
    refresh,
    dispose() {
      if (disposed) return;
      disposed = true;
      ancestors.dispose();
      for (const containerEl of ownedContainers.keys())
        updateContainerFloor(containerEl, 0);
      ownedContainers.clear();
      for (const ancestor of claimedAncestors) releaseClaim(owner, ancestor);
      claimedAncestors.clear();
      for (const rowEl of ownedPairRows) releaseClaim(owner, rowEl);
      ownedPairRows.clear();
      for (const atom of atoms.values()) {
        measureAtom(atom, false);
        releaseClaim(owner, atom.element);
      }
      for (const group of groups.values()) release(group);
      for (const el of dividerInsetOwners.keys())
        setStyleProperty(el, dividerInsetProperty, undefined);
      dividerInsetOwners.clear();
      atoms.clear();
      groups.clear();
    },
  };
}
