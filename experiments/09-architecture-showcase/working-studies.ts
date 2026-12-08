/**
 * Candidate Working Studies for the Living Architecture Showcase:
 *  - ShellStudy (target alpha.7): 1/2/3-region docked vs popover="auto" + commandfor/popovertarget
 *  - PairListStudy (target alpha.7): aligned subgrid vs atomic stack + opt-in key wrap (D4)
 *  - InlineSwitcherStudy (target alpha.8): Range.getBoundingClientRect() + Wadler-Lindig suffixBeforeBreak
 *
 * Shipped specimens (1, 2, 3, and Specimen 4's Switcher/More header bars) use the real
 * `packages/layout/` and `packages/layout/more` modules directly.
 */

const SUPPORTS_COMMANDFOR =
  typeof HTMLButtonElement !== "undefined" &&
  "commandForElement" in HTMLButtonElement.prototype;

export function ensurePopoverCommandFallback(root: Document = document): void {
  if (SUPPORTS_COMMANDFOR) return;
  root.addEventListener("click", (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const btn = target.closest<HTMLButtonElement>(
      "button[command][commandfor]",
    );
    if (!btn) return;
    const cmd = btn.getAttribute("command");
    const targetId = btn.getAttribute("commandfor");
    const panel = targetId ? document.getElementById(targetId) : null;
    if (
      !(panel instanceof HTMLElement) ||
      typeof panel.togglePopover !== "function"
    )
      return;
    event.preventDefault();
    if (cmd === "toggle-popover") panel.togglePopover({ source: btn });
    else if (cmd === "show-popover") panel.showPopover({ source: btn });
    else if (cmd === "hide-popover") panel.hidePopover();
  });
}

function parsePx(value: string, fallback = 0): number {
  const n = Number.parseFloat(value);
  return Number.isFinite(n) ? n : fallback;
}

function setAttrIfChanged(el: Element, name: string, value: string): boolean {
  if (el.getAttribute(name) !== value) {
    el.setAttribute(name, value);
    return true;
  }
  return false;
}

function removeAttrIfPresent(el: Element, name: string): boolean {
  if (el.hasAttribute(name)) {
    el.removeAttribute(name);
    return true;
  }
  return false;
}

function focusFirstVisibleIn(container: HTMLElement): boolean {
  const candidates = container.querySelectorAll<HTMLElement>(
    "a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex='-1'])",
  );
  for (const el of candidates) {
    if (el.hasAttribute("hidden") || el.closest("[hidden]")) continue;
    const style = getComputedStyle(el);
    if (style.display === "none" || style.visibility === "hidden") continue;
    el.focus({ preventScroll: true });
    if (container.ownerDocument?.activeElement === el) return true;
  }
  if (!container.hasAttribute("tabindex")) {
    container.setAttribute("tabindex", "-1");
  }
  container.focus({ preventScroll: true });
  return container.ownerDocument?.activeElement === container;
}

function resolveLengthPx(host: Element, cssValue: string): number {
  if (!cssValue || cssValue === "none") return 0;
  const probe = document.createElement("div");
  probe.setAttribute("aria-hidden", "true");
  probe.style.cssText =
    "position:absolute;visibility:hidden;pointer-events:none;margin:0;padding:0;border:0;block-size:0;contain:strict;";
  probe.style.inlineSize = cssValue;
  host.appendChild(probe);
  const px = probe.getBoundingClientRect().width;
  probe.remove();
  return px;
}

export interface StudyController {
  update(): void;
  observeTarget: Element;
  _lastObservedInlineSize?: number;
}

/* ============================================================================
   Working Study 4: Unified Inline-vs-Disclosed Page Shell (target alpha.7)
   ============================================================================ */

export interface ShellTelemetry {
  slotWidth: number;
  proseMin: number;
  navWidth: number;
  outlineWidth: number;
  gapPx: number;
  regionsMode: string;
  primaryState: string;
  secondaryState: string;
  twoThreshold: number;
  threeThreshold: number;
}

export interface ShellOptions {
  primaryTrigger?: HTMLButtonElement | null;
  secondaryTrigger?: HTMLButtonElement | null;
  onUpdate?: (info: ShellTelemetry) => void;
}

export class ShellStudy implements StudyController {
  readonly observeTarget: Element;
  readonly el: HTMLElement;
  readonly primary: HTMLElement | null;
  readonly main: HTMLElement | null;
  readonly secondary: HTMLElement | null;
  readonly primaryTrigger: HTMLButtonElement | null;
  readonly secondaryTrigger: HTMLButtonElement | null;
  private readonly onUpdate: ((info: ShellTelemetry) => void) | undefined;
  userCollapsed = false;
  hasSecondary = true;
  primaryState = "disclosed";
  secondaryState = "disclosed";
  _lastObservedInlineSize?: number;

  constructor(el: HTMLElement, options: ShellOptions = {}) {
    this.el = el;
    this.observeTarget = el;
    this.primary = el.querySelector<HTMLElement>(
      "[data-axm-shell-region='primary']",
    );
    this.main = el.querySelector<HTMLElement>("[data-axm-shell-region='main']");
    this.secondary = el.querySelector<HTMLElement>(
      "[data-axm-shell-region='secondary']",
    );
    this.primaryTrigger = options.primaryTrigger ?? null;
    this.secondaryTrigger = options.secondaryTrigger ?? null;
    this.onUpdate = options.onUpdate;

    const syncAria = () => this.syncTriggerAria();
    this.primary?.addEventListener("toggle", syncAria);
    this.secondary?.addEventListener("toggle", syncAria);
    this.primaryTrigger?.addEventListener("click", () => {
      if (this.primaryState === "docked") {
        this.userCollapsed = !this.userCollapsed;
        this.update();
      }
    });

    this.el.addEventListener("click", (event) => {
      const target = event.target;
      const link = target instanceof Element ? target.closest("a[href]") : null;
      if (!link) return;
      const popover = link.closest<HTMLElement>(
        "[data-axm-shell-region]:popover-open",
      );
      if (popover) popover.hidePopover();
    });
  }

  setHasSecondary(enabled: boolean): void {
    this.hasSecondary = Boolean(enabled);
    if (this.secondary) {
      this.secondary.hidden = !this.hasSecondary;
      if (!this.hasSecondary && this.secondary.matches(":popover-open")) {
        this.secondary.hidePopover();
      }
    }
    this.update();
  }

  setUserCollapsed(collapsed: boolean): void {
    this.userCollapsed = Boolean(collapsed);
    this.update();
  }

  update(): void {
    const cs = getComputedStyle(this.el);
    const slotWidth = this.el.clientWidth;
    const proseMin = resolveLengthPx(
      this.el,
      cs.getPropertyValue("--axm-prose-min").trim() || "24rem",
    );
    const navWidth = resolveLengthPx(
      this.el,
      cs.getPropertyValue("--axm-nav-rail").trim() || "14.5rem",
    );
    const outlineWidth = resolveLengthPx(
      this.el,
      cs.getPropertyValue("--axm-outline-rail").trim() || "11.5rem",
    );
    const gapPx = parsePx(cs.columnGap, 24);

    const canDockPrimary =
      !this.userCollapsed && slotWidth >= navWidth + proseMin + gapPx;
    const canDockBoth =
      this.hasSecondary &&
      !this.userCollapsed &&
      slotWidth >= navWidth + proseMin + outlineWidth + gapPx * 2;
    const canDockOutlineOnly =
      this.hasSecondary &&
      this.userCollapsed &&
      slotWidth >= proseMin + outlineWidth + gapPx;

    let regionsMode = "1";
    let primaryState = "disclosed";
    let secondaryState = this.hasSecondary ? "disclosed" : "absent";

    if (canDockBoth) {
      regionsMode = "3";
      primaryState = "docked";
      secondaryState = "docked";
    } else if (canDockPrimary) {
      regionsMode = "2";
      primaryState = "docked";
    } else if (canDockOutlineOnly) {
      regionsMode = "2-outline";
      secondaryState = "docked";
    }

    this.primaryState = primaryState;
    this.secondaryState = secondaryState;
    setAttrIfChanged(this.el, "data-axm-shell-regions", regionsMode);

    this.syncRegionState(this.primary, primaryState, this.primaryTrigger);
    this.syncRegionState(this.secondary, secondaryState, this.secondaryTrigger);

    if (this.primaryTrigger && this.primary) {
      if (primaryState === "docked") {
        removeAttrIfPresent(this.primaryTrigger, "command");
        removeAttrIfPresent(this.primaryTrigger, "commandfor");
        removeAttrIfPresent(this.primaryTrigger, "popovertarget");
        setAttrIfChanged(
          this.primaryTrigger,
          "aria-label",
          "Collapse navigation rail",
        );
        setAttrIfChanged(
          this.primaryTrigger,
          "title",
          "Collapse navigation rail",
        );
      } else {
        setAttrIfChanged(this.primaryTrigger, "command", "toggle-popover");
        setAttrIfChanged(this.primaryTrigger, "commandfor", this.primary.id);
        setAttrIfChanged(this.primaryTrigger, "popovertarget", this.primary.id);
        setAttrIfChanged(
          this.primaryTrigger,
          "aria-label",
          this.userCollapsed ? "Expand or open navigation" : "Open navigation",
        );
        setAttrIfChanged(this.primaryTrigger, "title", "Open navigation");
      }
    }

    if (this.secondaryTrigger && this.secondary) {
      const showSecondaryTrigger =
        this.hasSecondary && secondaryState === "disclosed";
      if (this.secondaryTrigger.hidden !== !showSecondaryTrigger) {
        if (
          !showSecondaryTrigger &&
          this.secondaryTrigger.ownerDocument?.activeElement ===
            this.secondaryTrigger
        ) {
          if (secondaryState === "docked") {
            focusFirstVisibleIn(this.secondary);
          } else if (this.primaryTrigger && !this.primaryTrigger.hidden) {
            this.primaryTrigger.focus({ preventScroll: true });
          } else if (this.main) {
            focusFirstVisibleIn(this.main);
          }
        }
        this.secondaryTrigger.hidden = !showSecondaryTrigger;
      }
      if (showSecondaryTrigger) {
        setAttrIfChanged(this.secondaryTrigger, "command", "toggle-popover");
        setAttrIfChanged(
          this.secondaryTrigger,
          "commandfor",
          this.secondary.id,
        );
        setAttrIfChanged(
          this.secondaryTrigger,
          "popovertarget",
          this.secondary.id,
        );
      } else {
        removeAttrIfPresent(this.secondaryTrigger, "command");
        removeAttrIfPresent(this.secondaryTrigger, "commandfor");
        removeAttrIfPresent(this.secondaryTrigger, "popovertarget");
      }
    }

    this.syncTriggerAria();

    this.onUpdate?.({
      slotWidth,
      proseMin,
      navWidth,
      outlineWidth,
      gapPx,
      regionsMode,
      primaryState,
      secondaryState,
      twoThreshold: navWidth + proseMin + gapPx,
      threeThreshold: navWidth + proseMin + outlineWidth + gapPx * 2,
    });
  }

  private syncRegionState(
    rail: HTMLElement | null,
    nextState: string,
    trigger: HTMLButtonElement | null,
  ): void {
    if (!rail) return;
    const prevState = rail.getAttribute("data-axm-region-state");
    const doc = rail.ownerDocument;
    const active = doc?.activeElement;
    const focusedChild =
      active instanceof HTMLElement && rail.contains(active) ? active : null;

    if (
      nextState === "disclosed" &&
      prevState === "docked" &&
      focusedChild &&
      !rail.matches(":popover-open")
    ) {
      setAttrIfChanged(rail, "data-axm-region-state", nextState);
      rail.showPopover(trigger ? { source: trigger } : undefined);
      if (doc.activeElement !== focusedChild) {
        focusedChild.focus({ preventScroll: true });
      }
      return;
    }

    setAttrIfChanged(rail, "data-axm-region-state", nextState);
    if (nextState === "docked" && rail.matches(":popover-open")) {
      rail.hidePopover();
      if (focusedChild && doc.activeElement !== focusedChild) {
        focusedChild.focus({ preventScroll: true });
      }
    }
  }

  private syncTriggerAria(): void {
    if (this.primaryTrigger && this.primary) {
      const open =
        this.primaryState === "docked" || this.primary.matches(":popover-open");
      setAttrIfChanged(this.primaryTrigger, "aria-expanded", String(open));
    }
    if (this.secondaryTrigger && this.secondary) {
      const open =
        this.secondaryState === "docked" ||
        this.secondary.matches(":popover-open");
      setAttrIfChanged(this.secondaryTrigger, "aria-expanded", String(open));
    }
  }
}

/* ============================================================================
   Working Study 5: Aligned Multi-Row Pairs (target alpha.7, D4)
   ============================================================================ */

export interface PairListTelemetry {
  arrangement: "aligned" | "stacked";
  slotWidth: number;
  maxKeyNatural: number;
  maxAllowedKey: number;
  valueMinPx: number;
  gapPx: number;
  requiredForAligned: number;
  allowKeyWrap: boolean;
}

export class PairListStudy implements StudyController {
  readonly observeTarget: Element;
  readonly el: HTMLElement;
  private readonly onUpdate: ((info: PairListTelemetry) => void) | undefined;
  private cachedMaxKeyNatural = 0;
  private cachedFontSignature = "";
  private dirty = true;
  private readonly mo: MutationObserver;
  _lastObservedInlineSize?: number;

  constructor(el: HTMLElement, onUpdate?: (info: PairListTelemetry) => void) {
    this.el = el;
    this.observeTarget = el;
    this.onUpdate = onUpdate;
    this.mo = new MutationObserver(() => {
      this.invalidate();
    });
    this.mo.observe(this.el, {
      childList: true,
      characterData: true,
      subtree: true,
    });
  }

  invalidate(): void {
    this.dirty = true;
  }

  private measureMaxKeyNatural(fontSignature: string): number {
    if (!this.dirty && this.cachedFontSignature === fontSignature) {
      return this.cachedMaxKeyNatural;
    }
    const keys = Array.from(
      this.el.querySelectorAll<HTMLElement>(
        ":scope > [data-axm-pair-row] > dt",
      ),
    );
    let maxKeyNatural = 0;
    for (const dt of keys) {
      const prevWhite = dt.style.whiteSpace;
      const prevWidth = dt.style.width;
      dt.style.whiteSpace = "nowrap";
      dt.style.width = "max-content";
      const w = dt.getBoundingClientRect().width;
      dt.style.whiteSpace = prevWhite;
      dt.style.width = prevWidth;
      if (w > maxKeyNatural) maxKeyNatural = w;
    }
    this.cachedMaxKeyNatural = maxKeyNatural;
    this.cachedFontSignature = fontSignature;
    this.dirty = false;
    return maxKeyNatural;
  }

  update(): void {
    const slotWidth = this.el.getBoundingClientRect().width;
    const cs = getComputedStyle(this.el);
    const fontSignature = `${cs.fontSize}|${cs.fontFamily}`;
    const gapPx = resolveLengthPx(
      this.el,
      cs.getPropertyValue("--axm-pair-gap-inline").trim() || "1.25rem",
    );
    const valueMinPx = resolveLengthPx(
      this.el,
      cs.getPropertyValue("--axm-value-min-measure").trim() || "26ch",
    );
    const ceilingPct =
      parsePx(cs.getPropertyValue("--axm-key-ceiling").trim(), 42) / 100;
    const allowKeyWrap = this.el.getAttribute("data-axm-key-wrap") === "allow";

    const maxKeyNatural = this.measureMaxKeyNatural(fontSignature);

    const maxAllowedKey = slotWidth * ceilingPct;
    const effectiveKeyWidth = allowKeyWrap
      ? Math.min(maxKeyNatural, maxAllowedKey)
      : maxKeyNatural;
    const requiredForAligned = effectiveKeyWidth + gapPx + valueMinPx;
    const fitsWithoutCrush = allowKeyWrap || maxKeyNatural <= maxAllowedKey + 1;
    const fitsAligned = slotWidth >= requiredForAligned && fitsWithoutCrush;

    const arrangement: "aligned" | "stacked" = fitsAligned
      ? "aligned"
      : "stacked";
    setAttrIfChanged(this.el, "data-axm-arrangement", arrangement);
    if (fitsAligned) {
      const trackVal = `${Math.ceil(effectiveKeyWidth)}px`;
      if (this.el.style.getPropertyValue("--axm-pair-key-track") !== trackVal) {
        this.el.style.setProperty("--axm-pair-key-track", trackVal);
      }
    } else if (this.el.style.getPropertyValue("--axm-pair-key-track")) {
      this.el.style.removeProperty("--axm-pair-key-track");
    }

    this.onUpdate?.({
      arrangement,
      slotWidth,
      maxKeyNatural,
      maxAllowedKey,
      valueMinPx,
      gapPx,
      requiredForAligned,
      allowKeyWrap,
    });
  }
}

/* ============================================================================
   Working Study 6: Proportional InlineSwitcher (target alpha.8, D5)
   ============================================================================ */

interface LeafPart {
  kind: "leaf";
  node: Node;
  width: number;
}
interface BreakPart {
  kind: "break";
  el: HTMLElement;
  width: number;
}
interface GroupPart {
  kind: "group";
  ast: GroupAst;
}
type InlinePart = LeafPart | BreakPart | GroupPart;

interface GroupAst {
  el: HTMLElement;
  indentDelta: number;
  parts: InlinePart[];
  flatWidth: number;
  suffixBeforeBreak: number;
  state: "flat" | "break";
}

export interface InlineGroupReport {
  label: string;
  state: "flat" | "break";
  flatWidth: number;
  suffixBeforeBreak: number;
  lineX: number;
}

export interface InlineTelemetry {
  availablePx: number;
  rootFlatWidth: number;
  groups: InlineGroupReport[];
}

function buildInlineAst(groupEl: HTMLElement): GroupAst {
  const indentDelta = Number.parseInt(
    groupEl.getAttribute("data-axm-indent") || "0",
    10,
  );
  const parts: InlinePart[] = [];

  function walk(node: Node): void {
    for (const child of node.childNodes) {
      if (child instanceof HTMLElement) {
        if (child.getAttribute("data-axm-inline") === "group") {
          parts.push({ kind: "group", ast: buildInlineAst(child) });
          continue;
        }
        if (child.getAttribute("data-axm-inline") === "break") {
          parts.push({ kind: "break", el: child, width: 0 });
          continue;
        }
        if (
          child.querySelector(
            "[data-axm-inline='group'], [data-axm-inline='break']",
          )
        ) {
          walk(child);
          continue;
        }
      }
      parts.push({ kind: "leaf", node: child, width: 0 });
    }
  }

  walk(groupEl);
  return {
    el: groupEl,
    indentDelta: Number.isFinite(indentDelta) ? indentDelta : 0,
    parts,
    flatWidth: 0,
    suffixBeforeBreak: 0,
    state: "flat",
  };
}

function measureNodeWidth(node: Node, range: Range): number {
  if (node.nodeType === Node.TEXT_NODE) {
    if (!node.textContent) return 0;
    range.selectNodeContents(node);
    return range.getBoundingClientRect().width;
  }
  range.selectNode(node);
  return range.getBoundingClientRect().width;
}

function measureAstFlat(
  ast: GroupAst,
  parentSuffixPx: number,
  range: Range,
): void {
  range.selectNodeContents(ast.el);
  ast.flatWidth = range.getBoundingClientRect().width;
  ast.suffixBeforeBreak = parentSuffixPx;

  for (let i = 0; i < ast.parts.length; i++) {
    const part = ast.parts[i]!;
    if (part.kind === "leaf") {
      part.width = measureNodeWidth(part.node, range);
    } else if (part.kind === "break") {
      part.width = measureNodeWidth(part.el, range);
    } else {
      let nextBreakEl: HTMLElement | null = null;
      for (let j = i + 1; j < ast.parts.length; j++) {
        const candidate = ast.parts[j]!;
        if (candidate.kind === "break") {
          nextBreakEl = candidate.el;
          break;
        }
      }
      let childSuffix = 0;
      if (nextBreakEl) {
        range.setStartAfter(part.ast.el);
        range.setEndBefore(nextBreakEl);
        childSuffix = range.getBoundingClientRect().width;
      } else {
        range.setStartAfter(part.ast.el);
        range.setEnd(ast.el, ast.el.childNodes.length);
        childSuffix = range.getBoundingClientRect().width + parentSuffixPx;
      }
      measureAstFlat(part.ast, childSuffix, range);
    }
  }
}

export class InlineSwitcherStudy implements StudyController {
  readonly observeTarget: Element;
  readonly el: HTMLElement;
  private readonly onUpdate: ((info: InlineTelemetry) => void) | undefined;
  private ast: GroupAst | null = null;
  private indentStepPx = 20;
  private dirty = true;
  private readonly mo: MutationObserver;
  _lastObservedInlineSize?: number;

  constructor(el: HTMLElement, onUpdate?: (info: InlineTelemetry) => void) {
    this.el = el;
    this.observeTarget = el;
    this.onUpdate = onUpdate;
    this.mo = new MutationObserver(() => {
      this.invalidate();
      this.update();
    });
    this.mo.observe(this.el, {
      childList: true,
      characterData: true,
      subtree: true,
    });
  }

  invalidate(): void {
    this.dirty = true;
  }

  private measureIfNeeded(): void {
    if (!this.dirty && this.ast) return;
    const rootGroup =
      this.el.getAttribute("data-axm-inline") === "group"
        ? this.el
        : this.el.querySelector<HTMLElement>(
            ":scope > [data-axm-inline='group']",
          );
    if (!rootGroup) return;

    this.el.setAttribute("data-axm-measuring", "flat");
    const fontSize = parsePx(getComputedStyle(this.el).fontSize, 16);
    this.indentStepPx = fontSize * 1.25;
    const ast = buildInlineAst(rootGroup);
    const range = document.createRange();
    measureAstFlat(ast, 0, range);
    this.el.removeAttribute("data-axm-measuring");
    this.ast = ast;
    this.dirty = false;
  }

  update(): void {
    this.measureIfNeeded();
    if (!this.ast) return;

    const availablePx = this.el.clientWidth;
    const groupStates: InlineGroupReport[] = [];

    const layoutGroup = (
      ast: GroupAst,
      lineXPx: number,
      baseIndentUnits: number,
    ): number => {
      const fitsFlat =
        lineXPx + ast.flatWidth + ast.suffixBeforeBreak <= availablePx + 0.5;
      if (fitsFlat) {
        const markFlat = (g: GroupAst): void => {
          g.state = "flat";
          setAttrIfChanged(g.el, "data-axm-inline-state", "flat");
          for (const p of g.parts) {
            if (p.kind === "break")
              removeAttrIfPresent(p.el, "data-axm-break-active");
            else if (p.kind === "group") markFlat(p.ast);
          }
        };
        markFlat(ast);
        groupStates.push({
          label: ast.el.getAttribute("data-axm-group-label") || "group",
          state: "flat",
          flatWidth: ast.flatWidth,
          suffixBeforeBreak: ast.suffixBeforeBreak,
          lineX: lineXPx,
        });
        return lineXPx + ast.flatWidth;
      }

      ast.state = "break";
      setAttrIfChanged(ast.el, "data-axm-inline-state", "break");
      const childIndentUnits = baseIndentUnits + ast.indentDelta;
      const childIndentPx = childIndentUnits * this.indentStepPx;
      groupStates.push({
        label: ast.el.getAttribute("data-axm-group-label") || "group",
        state: "break",
        flatWidth: ast.flatWidth,
        suffixBeforeBreak: ast.suffixBeforeBreak,
        lineX: lineXPx,
      });

      let cursorX = lineXPx;
      for (const part of ast.parts) {
        if (part.kind === "leaf") {
          cursorX += part.width;
        } else if (part.kind === "break") {
          setAttrIfChanged(part.el, "data-axm-break-active", "true");
          if (
            part.el.style.getPropertyValue("--axm-break-indent") !==
            String(childIndentUnits)
          ) {
            part.el.style.setProperty(
              "--axm-break-indent",
              String(childIndentUnits),
            );
          }
          cursorX = childIndentPx;
        } else {
          cursorX = layoutGroup(part.ast, cursorX, childIndentUnits);
        }
      }
      return cursorX;
    };

    layoutGroup(this.ast, 0, 0);

    this.onUpdate?.({
      availablePx,
      rootFlatWidth: this.ast.flatWidth,
      groups: groupStates,
    });
  }

  dispose(): void {
    this.mo.disconnect();
  }
}

/* ============================================================================
   Shared Working-Study Coordinator (ResizeObserver filtered by inlineSize)
   ============================================================================ */

export class StudyCoordinator {
  private readonly instances = new Map<Element, StudyController>();
  private rafPending = false;
  private readonly ro: ResizeObserver;

  constructor() {
    this.ro = new ResizeObserver((entries) => {
      const changed: StudyController[] = [];
      for (const entry of entries) {
        const inst = this.instances.get(entry.target);
        if (!inst) continue;
        const inlineSize =
          entry.contentBoxSize?.[0]?.inlineSize ?? entry.contentRect.width;
        if (
          inst._lastObservedInlineSize === undefined ||
          Math.abs(inlineSize - inst._lastObservedInlineSize) >= 0.25
        ) {
          inst._lastObservedInlineSize = inlineSize;
          changed.push(inst);
        }
      }
      if (changed.length > 0) this.schedule(changed);
    });
  }

  private readonly pending = new Set<StudyController>();

  register<T extends StudyController>(instance: T): T {
    this.instances.set(instance.observeTarget, instance);
    this.ro.observe(instance.observeTarget);
    instance.update();
    return instance;
  }

  schedule(targets?: Iterable<StudyController>): void {
    if (targets) {
      for (const t of targets) this.pending.add(t);
    } else {
      for (const inst of this.instances.values()) this.pending.add(inst);
    }
    if (this.rafPending) return;
    this.rafPending = true;
    requestAnimationFrame(() => {
      this.rafPending = false;
      this.flushPending();
    });
  }

  flushPending(): void {
    const batch = Array.from(this.pending);
    this.pending.clear();
    for (const instance of batch) {
      instance.update();
    }
  }

  flush(): void {
    this.pending.clear();
    for (const instance of this.instances.values()) {
      instance.update();
    }
  }
}
