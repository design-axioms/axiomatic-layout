// Baseline-holdout bridge for keyboard-focusable scrollers: Chromium
// (KeyboardFocusableScrollers) and Firefox already include bare overflowing
// scrollports in sequential keyboard focus, while WebKit still tracks this in
// Bugzilla #190870 and #277290.
// Sunset condition (Principle 6 / B4): once WebKit ships native focusable
// scrollers and `@design-axioms/interaction`'s behavioral Tab probe passes
// without this bridge, remove the JS stop manager; keep `<axiomatic-scroll>`
// and `scroll.css` for CSS scrollport styling and make `registerScrollable` a
// no-op.
import { domDepth } from "./container-depth.ts";
import { needsScrollStop } from "./scroll-reachability.ts";
import { switcherCoordinator } from "./switcher-coordinator.ts";

import type { ScrollableRegistration } from "../scroll.ts";

interface Port {
  readonly element: HTMLElement;
  references: number;
  read(pending: Map<Element, boolean>): void;
  write(stop: boolean): void;
  invalidate(): void;
  release(): void;
}

const ports = new WeakMap<HTMLElement, Port>();
const batches = new WeakMap<Document, ReturnType<typeof createBatch>>();

function createBatch(document: Document) {
  const view = document.defaultView!;
  const all = new Set<Port>();
  const dirty = new Set<Port>();
  let frame: number | undefined;

  function flush() {
    frame = undefined;
    const pending = new Map<Element, boolean>();
    const current = Array.from(dirty, (port) => ({
      port,
      depth: domDepth(port.element),
    }));
    dirty.clear();
    // Outer ports must see the inner stop we're about to publish, not the
    // previous frame's attribute. Finish all geometry reads before writing.
    current.sort((a, b) => b.depth - a.depth);
    for (const { port } of current) port.read(pending);
    for (const { port } of current) {
      const stop = pending.get(port.element);
      if (stop !== undefined && all.has(port)) port.write(stop);
    }
  }

  function invalidate(port: Port) {
    if (!all.has(port) || dirty.has(port)) return;
    dirty.add(port);
    frame ??= view.requestAnimationFrame(flush);
  }
  function fontsChanged() {
    for (const port of all) invalidate(port);
  }
  const fonts = document.fonts;
  if (fonts) {
    fonts.addEventListener("loadingdone", fontsChanged);
    fonts.addEventListener("loadingerror", fontsChanged);
    void fonts.ready?.then(fontsChanged);
  }
  return {
    add(port: Port) {
      all.add(port);
      invalidate(port);
    },
    invalidate,
    remove(port: Port) {
      all.delete(port);
      dirty.delete(port);
      if (!dirty.size && frame !== undefined) {
        view.cancelAnimationFrame(frame);
        frame = undefined;
      }
      if (all.size) return;
      if (fonts) {
        fonts.removeEventListener("loadingdone", fontsChanged);
        fonts.removeEventListener("loadingerror", fontsChanged);
      }
      batches.delete(document);
    },
  };
}

function install(element: HTMLElement): Port {
  const document = element.ownerDocument;
  const coordinator = switcherCoordinator(document);
  const batch = batches.get(document) ?? createBatch(document);
  batches.set(document, batch);
  const watched = new Map<Element, () => void>();
  let membershipChanged = true;
  let owned = false;
  let relinquished = false;

  function invalidate() {
    batch.invalidate(port);
  }

  function syncTargets() {
    const targets = new Set<Element>([element]);
    for (const child of element.querySelectorAll(
      ":scope > *, table, img, video, canvas, svg",
    )) {
      if (!child.closest("[data-axm-mechanical]")) targets.add(child);
    }
    for (const [target, stop] of watched) {
      if (targets.has(target)) continue;
      stop();
      watched.delete(target);
    }
    for (const target of targets) {
      if (!watched.has(target))
        watched.set(target, coordinator.watchSize(target, invalidate));
    }
    membershipChanged = false;
  }

  function mutations(records: MutationRecord[]) {
    for (const record of records) {
      if (
        record.target === element &&
        record.attributeName === "tabindex" &&
        owned
      ) {
        owned = false;
        relinquished = true;
      }
      if (record.type === "childList") membershipChanged = true;
      invalidate();
    }
  }
  const observer = new document.defaultView!.MutationObserver(mutations);
  observer.observe(element, {
    subtree: true,
    attributes: true,
    childList: true,
    characterData: true,
    attributeFilter: [
      "tabindex",
      "href",
      "disabled",
      "hidden",
      "inert",
      "type",
      "contenteditable",
      "controls",
      "open",
      "class",
      "style",
      "aria-hidden",
      "popover",
      "axis",
      "dir",
      "data-axm-arrangement",
      "data-axm-columns",
      "data-axm-pairs-layout",
      "data-axm-inline-state",
      "data-axm-inline-active",
      "data-axm-attachment",
    ],
  });
  element.addEventListener("load", invalidate, true);
  element.addEventListener("toggle", invalidate, true);
  element.addEventListener("blur", invalidate);
  element.addEventListener("focusout", invalidate);

  function authored() {
    // A same-value external write is a takeover too, even immediately before
    // disposal or from a synchronous reaction to another port's write.
    mutations(observer.takeRecords());
    return relinquished || (!owned && element.hasAttribute("tabindex"));
  }

  const port: Port = {
    element,
    references: 0,
    invalidate,
    read(pending) {
      if (authored()) {
        for (const stop of watched.values()) stop();
        watched.clear();
        membershipChanged = true;
        return;
      }
      if (membershipChanged) syncTargets();
      pending.set(element, needsScrollStop(element, pending));
    },
    write(stop) {
      if (authored()) return;
      const root = element.getRootNode() as Document | ShadowRoot;
      const next = stop
        ? "0"
        : owned && root.activeElement === element
          ? "-1"
          : null;
      if (element.getAttribute("tabindex") === next) return;
      owned = next !== null;
      if (next === null) element.removeAttribute("tabindex");
      else element.setAttribute("tabindex", next);
      // Only the first record is ours. Custom element reactions can write
      // again synchronously, including writing the very same value.
      mutations(observer.takeRecords().slice(1));
    },
    release() {
      authored();
      observer.disconnect();
      element.removeEventListener("load", invalidate, true);
      element.removeEventListener("toggle", invalidate, true);
      element.removeEventListener("blur", invalidate);
      element.removeEventListener("focusout", invalidate);
      for (const stop of watched.values()) stop();
      batch.remove(port);
      if (owned) element.removeAttribute("tabindex");
    },
  };
  batch.add(port);
  return port;
}

/** Compatible registrations share one writer and release independently. */
export function registerScrollable(
  element: HTMLElement,
): ScrollableRegistration {
  const view = element.ownerDocument.defaultView;
  if (!view?.MutationObserver || !view.ResizeObserver) {
    return { refresh() {}, dispose() {} };
  }
  let port = ports.get(element);
  if (!port) ports.set(element, (port = install(element)));
  port.references++;
  let disposed = false;
  return {
    refresh() {
      if (!disposed) port.invalidate();
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      if (--port.references) return;
      ports.delete(element);
      port.release();
    },
  };
}
