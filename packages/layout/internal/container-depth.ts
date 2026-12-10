/**
 * Tracks observer depth floors published onto `data-axm-atom="container"`
 * elements so any independently registered Switcher or `More` row inside a
 * container sits strictly deeper in the DOM than any enclosing Switcher slot
 * or measurement probe that can resize it.
 *
 * @internal Shared by `authored-elements.ts` and `more.ts`; not exported from
 * the package entry.
 */

const containerAtomAttribute = "data-axm-atom";
const groupAttribute = "data-axm";

interface ContainerHost {
  floor: number;
  readonly children: Set<() => void>;
}

const containerHosts = new WeakMap<Element, ContainerHost>();

function containerHost(element: Element): ContainerHost {
  let host = containerHosts.get(element);
  if (!host) {
    host = { floor: 0, children: new Set() };
    containerHosts.set(element, host);
  }
  return host;
}

function pruneContainerHost(element: Element): void {
  const host = containerHosts.get(element);
  if (host && host.floor === 0 && host.children.size === 0)
    containerHosts.delete(element);
}

/** DOM depth measured from the document or detached subtree root (`0` at root). */
export function domDepth(element: Element): number {
  let depth = 0;
  for (
    let each: Element | null = element.parentElement;
    each;
    each = each.parentElement
  )
    depth++;
  return depth;
}

/**
 * Publishes the deepest enclosing observer depth `floor` onto a `container`
 * atom, notifying any subscribed descendant controllers when the floor changes.
 */
export function updateContainerFloor(
  containerEl: Element,
  floor: number,
): void {
  if (floor === 0) {
    const host = containerHosts.get(containerEl);
    if (!host) return;
    const changed = host.floor !== 0;
    host.floor = 0;
    if (changed) for (const child of Array.from(host.children)) child();
    pruneContainerHost(containerEl);
    return;
  }
  const host = containerHost(containerEl);
  if (host.floor === floor) return;
  host.floor = floor;
  for (const child of Array.from(host.children)) child();
}

/** Subscription from a descendant registration to its enclosing containers. */
export interface ContainerSubscription {
  /** Maximum observer depth floor published on any subscribed ancestor. */
  floor(): number;
  /** Rebinds subscriptions along `root`'s current ancestor chain. */
  resubscribe(): void;
  /** Detaches all container subscriptions and prunes empty host records. */
  dispose(): void;
}

/**
 * Tracks all enclosing `data-axm-atom="container"` ancestors of `root`
 * and invokes `onChange` whenever any of their depth floors changes.
 */
export function subscribeContainerAncestors(
  root: Element,
  onChange: () => void,
): ContainerSubscription {
  const subscribed = new Set<Element>();

  function dispose(): void {
    for (const containerEl of subscribed) {
      containerHosts.get(containerEl)?.children.delete(onChange);
      pruneContainerHost(containerEl);
    }
    subscribed.clear();
  }

  return {
    floor(): number {
      let maxFloor = 0;
      for (const containerEl of subscribed) {
        const candidate = containerHosts.get(containerEl)?.floor ?? 0;
        if (candidate > maxFloor) maxFloor = candidate;
      }
      return maxFloor;
    },
    resubscribe(): void {
      dispose();
      for (
        let each: Element | null = root.parentElement;
        each;
        each = each.parentElement
      ) {
        if (
          each.getAttribute(containerAtomAttribute) !== "container" &&
          each.getAttribute(groupAttribute)?.toLowerCase() !== "shell"
        ) {
          continue;
        }
        subscribed.add(each);
        containerHost(each).children.add(onChange);
      }
    },
    dispose,
  };
}
