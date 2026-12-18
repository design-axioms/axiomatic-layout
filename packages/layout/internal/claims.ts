/**
 * Which registration relies on an element, so that two never rely on the
 * same thing about it.
 *
 * The shared observer lets two behaviors read one document's sizes. It does
 * not stop them from both arranging one element. The authored adapter reads a
 * group's children as its members; More moves a row's children between two
 * parents. Over the same element each would take the other's work for an
 * edit. A registration therefore says here what it relies on, before it
 * changes anything, and is refused when another registration relies on the
 * same thing.
 *
 * This is a ledger of exact elements, asked one element at a time. It holds
 * no tree, enumerates nothing and keeps nothing alive. A registration whose
 * claim concerns an element's ancestors walks them itself (see `within`).
 *
 * A claim records what was true when it was made. An application that moves
 * a claimed element releases it through its registration first, as the
 * authored adapter has always required between two compositions.
 *
 * @internal Shared by the package's adapters; not exported from the package
 * entry.
 */

/**
 * One thing a registration relies on about an element.
 *
 * - `children`: which children the element has, and their order. The
 *   registration arranges them, or reads them as authored structure.
 * - `place`: where the element sits. It is a member of something the
 *   registration arranges.
 * - `sealed`: the whole element as one unit: its place, its children and
 *   everything beneath it. An authored atom is sealed.
 * - `within`: the registration has something beneath this element, and so
 *   needs it not to be sealed. Any number of registrations may say this.
 */
export type Reliance = "children" | "place" | "sealed" | "within";

/** A registration, as an error names it to someone it has refused. */
export interface Claimant {
  /** Completes "This element already belongs to …". */
  readonly name: string;
  /** What the application does to release the element. */
  readonly remedy: string;
}

/** What another registration holds that refuses a claim. */
export interface Conflict {
  readonly holder: Claimant;
  readonly held: readonly Reliance[];
}

const claims = new WeakMap<Element, Map<Claimant, readonly Reliance[]>>();

/** A sealed element admits nothing else, and nothing may be sealed over
 * another claim. Otherwise two registrations clash only over the same thing,
 * and `within` is the one thing they may share. */
const excludes = (held: Reliance, wanted: Reliance): boolean =>
  held === "sealed" ||
  wanted === "sealed" ||
  (held === wanted && held !== "within");

/**
 * What stops `claimant` from relying on `element` in these ways, if anything
 * does. It changes nothing, so a registration can ask about everything it
 * needs before it takes any of it.
 */
export function conflict(
  claimant: Claimant,
  element: Element,
  wanted: readonly Reliance[],
): Conflict | undefined {
  for (const [holder, held] of claims.get(element) ?? [])
    if (
      holder !== claimant &&
      held.some((one) => wanted.some((other) => excludes(one, other)))
    )
      return { holder, held };
  return undefined;
}

/**
 * Records that `claimant` relies on `element` in exactly these ways,
 * replacing what it recorded for that element before. Ask {@link conflict}
 * first: this does not refuse.
 */
export function claim(
  claimant: Claimant,
  element: Element,
  reliances: readonly Reliance[],
): void {
  let holders = claims.get(element);
  if (!holders) claims.set(element, (holders = new Map()));
  holders.set(claimant, reliances);
}

/** Forgets what `claimant` relied on about `element`. Calling it again, or
 * for an element never claimed, does nothing. */
export function release(claimant: Claimant, element: Element): void {
  const holders = claims.get(element);
  if (!holders?.delete(claimant)) return;
  if (holders.size === 0) claims.delete(element);
}

const withinReliance: readonly Reliance[] = ["within"];

/**
 * Walks `element`'s ancestors and verifies none is sealed by another
 * registration (except `ignoreOwner`), returning the ancestor list to claim
 * with `"within"`.
 */
export function unsealedAncestors(
  element: Element,
  claimant: Claimant,
  subject: string,
  ignoreOwner?: Claimant,
): Element[] {
  const ancestors: Element[] = [];
  for (
    let each: Element | null = element.parentElement;
    each;
    each = each.parentElement
  ) {
    const found = conflict(claimant, each, withinReliance);
    if (found && found.holder !== ignoreOwner) {
      throw new Error(
        `This ${subject} is inside an atom that belongs to ${found.holder.name}. ${found.holder.remedy}`,
      );
    }
    ancestors.push(each);
  }
  return ancestors;
}
