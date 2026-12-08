/**
 * Candidate Working Studies for the Living Architecture Showcase:
 *  - InlineSwitcherStudy (target alpha.8): Range.getBoundingClientRect() + Wadler-Lindig suffixBeforeBreak
 *
 * Shipped specimens (1–5 and Specimen 4's Switcher/More header bars) use the real
 * `packages/layout/` and `packages/layout/more` modules directly.
 */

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

export interface StudyController {
  update(): void;
  observeTarget: Element;
  _lastObservedInlineSize?: number;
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
