import { defineAxiomaticLayout } from "../../packages/layout/index.ts";
import {
  disclosingAttribute,
  installMore,
  type More,
} from "../../packages/layout/more.ts";
import { InlineSwitcherStudy, StudyCoordinator } from "./working-studies.ts";

defineAxiomaticLayout();

const studyCoordinator = new StudyCoordinator();

/* ============================================================================
   Theme Switcher (Pillar 1: real color-scheme + light-dark() --axm-* tokens)
   ============================================================================ */

const themeButtons = Array.from(
  document.querySelectorAll<HTMLButtonElement>("[data-theme-choice]"),
);
function applyTheme(choice: string): void {
  if (choice === "light" || choice === "dark") {
    document.documentElement.dataset.theme = choice;
  } else {
    delete document.documentElement.dataset.theme;
  }
  for (const btn of themeButtons) {
    btn.setAttribute(
      "aria-pressed",
      String(btn.dataset.themeChoice === choice),
    );
  }
}
for (const btn of themeButtons) {
  btn.addEventListener("click", () => {
    applyTheme(btn.dataset.themeChoice || "system");
  });
}

/* ============================================================================
   Shared Resizable Frame Wiring (Slider + Presets + Drag Handle)
   ============================================================================ */

function bindResizableFrame(
  specimenId: string,
  defaultWidth: number,
  onResize?: () => void,
): void {
  const section = document.getElementById(specimenId);
  if (!section) return;
  const frame = section.querySelector<HTMLElement>("[data-resizable-frame]");
  const slider = section.querySelector<HTMLInputElement>("[data-width-slider]");
  const readout = section.querySelector<HTMLElement>("[data-width-readout]");
  const handle = section.querySelector<HTMLElement>("[data-resize-handle]");
  const presetBtns = Array.from(
    section.querySelectorAll<HTMLButtonElement>("[data-width-preset]"),
  );
  if (!frame || !slider || !readout) return;

  const setWidth = (px: number): void => {
    const min = Number(slider.min) || 260;
    const max = Number(slider.max) || 1280;
    const clamped = Math.round(Math.max(min, Math.min(max, px)));
    frame.style.setProperty("--frame-width", `${clamped}px`);
    slider.value = String(clamped);
    readout.textContent = `${clamped}px`;
    for (const btn of presetBtns) {
      btn.setAttribute(
        "aria-pressed",
        String(Number(btn.dataset.widthPreset) === clamped),
      );
    }
    if (onResize) requestAnimationFrame(onResize);
  };

  slider.addEventListener("input", () => setWidth(Number(slider.value)));
  for (const btn of presetBtns) {
    btn.addEventListener("click", () =>
      setWidth(Number(btn.dataset.widthPreset)),
    );
  }

  if (handle) {
    handle.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      handle.setPointerCapture(e.pointerId);
      const startX = e.clientX;
      const startWidth = frame.getBoundingClientRect().width;
      const onMove = (ev: PointerEvent): void =>
        setWidth(startWidth + (ev.clientX - startX));
      const onUp = (): void => {
        handle.removeEventListener("pointermove", onMove);
        handle.removeEventListener("pointerup", onUp);
        handle.removeEventListener("pointercancel", onUp);
      };
      handle.addEventListener("pointermove", onMove);
      handle.addEventListener("pointerup", onUp);
      handle.addEventListener("pointercancel", onUp);
    });
  }

  setWidth(defaultWidth);
}

function bindButtonGroup(
  selector: string,
  onChange: (btn: HTMLButtonElement) => void,
): void {
  const buttons = Array.from(
    document.querySelectorAll<HTMLButtonElement>(selector),
  );
  for (const btn of buttons) {
    btn.addEventListener("click", () => {
      for (const b of buttons)
        b.setAttribute("aria-pressed", String(b === btn));
      onChange(btn);
    });
  }
}

/* ============================================================================
   Shipped 1: Split File Heading (real <axiomatic-layout>)
   ============================================================================ */

const s1Heading = document.getElementById("s1-file-heading")!;
const s1Actions = document.getElementById("s1-file-actions")!;

function refreshS1Telemetry(): void {
  const arr = s1Heading.getAttribute("data-axm-arrangement") || "column";
  const slot = s1Heading
    .querySelector<HTMLElement>(":scope > [data-axm-mechanical='slot']")
    ?.getBoundingClientRect().width;
  const gapPx = Number.parseFloat(getComputedStyle(s1Heading).columnGap) || 0;
  const dividerInset =
    arr === "row"
      ? getComputedStyle(s1Actions, "::before").insetInlineStart
      : "none";
  document.getElementById("s1-heading-telemetry")!.textContent =
    `${arr} (slot ${Math.round(slot ?? 0)}px)`;
  document.getElementById("s1-gap-telemetry")!.textContent =
    `${gapPx.toFixed(2).replace(/\.00$/, "")}px`;
  document.getElementById("s1-divider-telemetry")!.textContent =
    dividerInset === "none" ? "none (column)" : dividerInset;
}

bindResizableFrame("specimen-1", 860, refreshS1Telemetry);

const s1Observer = new MutationObserver(() => refreshS1Telemetry());
s1Observer.observe(s1Heading, {
  attributes: true,
  attributeFilter: ["data-axm-arrangement"],
});
window.addEventListener("resize", () =>
  requestAnimationFrame(refreshS1Telemetry),
);

bindButtonGroup("[data-s1-space]", (btn) => {
  document
    .getElementById("s1-stage")!
    .style.setProperty("--axm-space", btn.dataset.s1Space || "8px");
  requestAnimationFrame(refreshS1Telemetry);
});
requestAnimationFrame(refreshS1Telemetry);

/* ============================================================================
   Shipped 2: Chapter Navigation Cards (real <axiomatic-layout>)
   ============================================================================ */

const s2ChapterNav = document.getElementById("s2-chapter-nav")!;

function refreshS2Telemetry(): void {
  const arr = s2ChapterNav.getAttribute("data-axm-arrangement") || "column";
  const cards = Array.from(s2ChapterNav.querySelectorAll<HTMLElement>("a"));
  const cardWidths = cards.map((c) =>
    Math.round(c.getBoundingClientRect().width),
  );
  const titleBox = s2ChapterNav.querySelector<HTMLElement>(
    "[data-axm-readable-box]",
  );
  const titleW = Math.round(titleBox?.getBoundingClientRect().width ?? 0);
  document.getElementById("s2-chapter-telemetry")!.textContent =
    `${arr} (cards ${cardWidths.join("px / ")}px)`;
  document.getElementById("s2-titlebox-telemetry")!.textContent = `${titleW}px`;
}

bindResizableFrame("specimen-2", 860, refreshS2Telemetry);

new MutationObserver(() => refreshS2Telemetry()).observe(s2ChapterNav, {
  attributes: true,
  attributeFilter: ["data-axm-arrangement"],
});
window.addEventListener("resize", () =>
  requestAnimationFrame(refreshS2Telemetry),
);

bindButtonGroup("[data-s2-start]", (btn) => {
  const val = btn.dataset.s2Start || "22ch";
  s2ChapterNav.style.setProperty("--axm-start-measure", val);
  document.getElementById("s2-start-telemetry")!.textContent = val;
  requestAnimationFrame(refreshS2Telemetry);
});

bindButtonGroup("[data-s2-ceiling]", (btn) => {
  const val = btn.dataset.s2Ceiling || "36ch";
  s2ChapterNav.style.setProperty("--axm-readable-measure", val);
  document.getElementById("s2-ceiling-telemetry")!.textContent = val;
  requestAnimationFrame(refreshS2Telemetry);
});
requestAnimationFrame(refreshS2Telemetry);

/* ============================================================================
   Shipped 3: Overflow Tab Bar (real @design-axioms/layout/more)
   ============================================================================ */

bindResizableFrame("specimen-3", 680, () =>
  s3More.whenDecided(refreshS3Telemetry),
);

const s3Row = document.getElementById("s3-more-row")!;
const s3Trigger = document.getElementById(
  "s3-more-trigger",
) as HTMLButtonElement;
const s3Panel = document.getElementById("s3-more-panel")!;
const s3Tabs = Array.from(
  s3Row.querySelectorAll<HTMLAnchorElement>(".more-tab"),
);

let s3ActiveIndex = 0;
function currentPreferred(): boolean[] {
  return s3Tabs.map((_, i) => i === s3ActiveIndex);
}

const s3More = installMore(
  { row: s3Row, trigger: s3Trigger, panel: s3Panel, members: s3Tabs },
  currentPreferred(),
);

function refreshS3Telemetry(): void {
  const disclosing = s3Row.hasAttribute(disclosingAttribute);
  const inlineCount = s3Tabs.filter((t) => t.parentElement === s3Row).length;
  const parkedCount = s3Tabs.length - inlineCount;
  document.getElementById("s3-state-telemetry")!.textContent = disclosing
    ? `disclosing (${inlineCount} inline, ${parkedCount} in panel)`
    : `all fit (${inlineCount} inline)`;
  document.getElementById("s3-selected-telemetry")!.textContent =
    s3Tabs[s3ActiveIndex]?.textContent?.trim() || "—";
}

for (let i = 0; i < s3Tabs.length; i++) {
  const tab = s3Tabs[i]!;
  tab.addEventListener("click", (e) => {
    e.preventDefault();
    s3ActiveIndex = i;
    for (let j = 0; j < s3Tabs.length; j++) {
      if (j === i) s3Tabs[j]!.setAttribute("aria-current", "page");
      else s3Tabs[j]!.removeAttribute("aria-current");
    }
    s3More.mark(currentPreferred());
    if (s3Panel.matches(":popover-open")) s3Panel.hidePopover();
    s3More.whenDecided(refreshS3Telemetry);
  });
}

new MutationObserver(() => s3More.whenDecided(refreshS3Telemetry)).observe(
  s3Row,
  { attributes: true, attributeFilter: [disclosingAttribute], childList: true },
);
s3More.whenDecided(refreshS3Telemetry);

/* ============================================================================
   Shipped 4: Unified 1/2/3-Region Page Shell (real <axiomatic-layout>)
   ============================================================================ */

const shellEl = document.getElementById("s4-shell")!;
const initialNavNode = document.getElementById("s4-shell-nav") as HTMLElement;
const initialOutlineNode = document.getElementById(
  "s4-shell-outline",
) as HTMLElement;
const collapseToggleBtn = document.getElementById("s4-collapse-toggle");

function refreshS4Telemetry(): void {
  const regionsMode = shellEl.getAttribute("data-axm-shell-regions") || "1";
  const primaryState =
    initialNavNode.getAttribute("data-axm-shell-state") || "disclosed";
  const secondaryState = initialOutlineNode.hidden
    ? "absent"
    : initialOutlineNode.getAttribute("data-axm-shell-state") || "disclosed";
  const proseMin =
    shellEl
      .querySelector<HTMLElement>("[data-axm-shell-probe='prose-min']")
      ?.getBoundingClientRect().width ?? 0;
  const navWidth =
    shellEl
      .querySelector<HTMLElement>("[data-axm-shell-probe='nav-rail']")
      ?.getBoundingClientRect().width ?? 0;
  const outlineWidth =
    shellEl
      .querySelector<HTMLElement>("[data-axm-shell-probe='outline-rail']")
      ?.getBoundingClientRect().width ?? 0;
  const gapPx =
    shellEl
      .querySelector<HTMLElement>("[data-axm-shell-probe='gap']")
      ?.getBoundingClientRect().width ?? 0;
  const twoThreshold = navWidth + proseMin + gapPx;
  const threeThreshold = navWidth + proseMin + outlineWidth + gapPx * 2;

  document.getElementById("s4-regions-telemetry")!.textContent =
    regionsMode === "3"
      ? "3 regions (nav + prose + outline)"
      : regionsMode === "2"
        ? "2 regions (nav + prose)"
        : regionsMode === "2-outline"
          ? "2 regions (prose + outline)"
          : "1 region (prose; rails disclosed)";
  document.getElementById("s4-primary-telemetry")!.textContent = primaryState;
  document.getElementById("s4-secondary-telemetry")!.textContent =
    secondaryState;
  document.getElementById("s4-thresholds-telemetry")!.textContent =
    `2-col ≥ ${Math.round(twoThreshold)}px · 3-col ≥ ${Math.round(
      threeThreshold,
    )}px`;
  const sameIdentity =
    document.getElementById("s4-shell-nav") === initialNavNode &&
    document.getElementById("s4-shell-outline") === initialOutlineNode;
  document.getElementById("s4-identity-telemetry")!.textContent = sameIdentity
    ? "true (0 clones)"
    : "changed";

  if (collapseToggleBtn) {
    const collapsed = shellEl.hasAttribute("data-axm-shell-collapsed");
    collapseToggleBtn.setAttribute("aria-pressed", String(collapsed));
    collapseToggleBtn.textContent = collapsed
      ? "Uncollapse nav"
      : "Collapse nav";
  }
}

bindResizableFrame("specimen-4", 1120, refreshS4Telemetry);

const scheduleS4Telemetry = (): void => {
  requestAnimationFrame(refreshS4Telemetry);
};
new MutationObserver(scheduleS4Telemetry).observe(shellEl, {
  attributes: true,
  attributeFilter: ["data-axm-shell-regions", "data-axm-shell-collapsed"],
});
for (const rail of [initialNavNode, initialOutlineNode]) {
  new MutationObserver(scheduleS4Telemetry).observe(rail, {
    attributes: true,
    attributeFilter: ["data-axm-shell-state", "hidden"],
  });
}
window.addEventListener("resize", scheduleS4Telemetry);
requestAnimationFrame(refreshS4Telemetry);

bindButtonGroup("[data-s4-section]", (btn) => {
  const showSecondary = btn.dataset.s4Section === "getting-started";
  initialOutlineNode.hidden = !showSecondary;
  if (!showSecondary && initialOutlineNode.matches(":popover-open")) {
    initialOutlineNode.hidePopover();
  }
  scheduleS4Telemetry();
});

collapseToggleBtn?.addEventListener("click", () => {
  shellEl.toggleAttribute("data-axm-shell-collapsed");
  scheduleS4Telemetry();
});

// D6: Agnostic header navigation (Switcher via <axiomatic-layout> OR More via /more)
const s4HeaderSwitcherWrap = document.getElementById(
  "s4-header-switcher-wrap",
)!;
const s4HeaderMoreWrap = document.getElementById("s4-header-more-wrap")!;
const s4HeaderMoreRow = document.getElementById("s4-header-more-row")!;
const s4HeaderMoreTrigger = document.getElementById(
  "s4-header-more-trigger",
) as HTMLButtonElement;
const s4HeaderMorePanel = document.getElementById("s4-header-more-panel")!;
const s4HeaderMoreLinks = Array.from(
  s4HeaderMoreRow.querySelectorAll<HTMLAnchorElement>(".shell-sections-link"),
);

let s4HeaderMore: More | undefined;
function setHeaderMode(mode: "switcher" | "more"): void {
  const useMore = mode === "more";
  s4HeaderSwitcherWrap.hidden = useMore;
  s4HeaderMoreWrap.hidden = !useMore;
  if (useMore && !s4HeaderMore) {
    s4HeaderMore = installMore(
      {
        row: s4HeaderMoreRow,
        trigger: s4HeaderMoreTrigger,
        panel: s4HeaderMorePanel,
        members: s4HeaderMoreLinks,
      },
      s4HeaderMoreLinks.map((_, i) => i === 0),
    );
  } else if (!useMore && s4HeaderMore) {
    s4HeaderMore.dispose();
    s4HeaderMore = undefined;
  }
  document.getElementById("s4-header-telemetry")!.textContent = useMore
    ? "More (/more)"
    : "Switcher (<axiomatic-layout>)";
}

bindButtonGroup("[data-s4-header]", (btn) => {
  setHeaderMode(btn.dataset.s4Header === "more" ? "more" : "switcher");
});

/* ============================================================================
   Shipped 5: Aligned Multi-Row Pairs (PairList, real <axiomatic-layout>)
   ============================================================================ */

const s5Boundary = document.getElementById("s5-boundary") as HTMLElement & {
  refresh(): void;
};
const pairListEl = document.getElementById("s5-api-index")!;
interface PairRowSpec {
  kind: string;
  name: string;
  desc: string;
  isGuide: boolean;
}
const PAIR_PRESETS: Record<"short" | "long", PairRowSpec[]> = {
  short: [
    {
      kind: "f",
      name: "id",
      desc: "Stable symbol identifier within the module index.",
      isGuide: false,
    },
    {
      kind: "f",
      name: "parse(src)",
      desc: "Parses a source file into an immutable syntax tree without mutating DOM nodes.",
      isGuide: false,
    },
    {
      kind: "f",
      name: "format(doc)",
      desc: "Emits formatted groups obeying container width and suffixBeforeBreak.",
      isGuide: false,
    },
    {
      kind: "G",
      name: "Sizing without erasing hierarchy",
      desc: "",
      isGuide: true,
    },
  ],
  long: [
    {
      kind: "f",
      name: "registerAuthoredComposition",
      desc: "Attaches a shared ResizeObserver to an application-owned Switcher or Stack tree.",
      isGuide: false,
    },
    {
      kind: "t",
      name: "AuthoredCompositionRegistrationOptions",
      desc: "Configuration specifying measure bounds, disposal signal, and container ownership.",
      isGuide: false,
    },
    {
      kind: "f",
      name: "reconcileNestedDisclosureBoundary",
      desc: "Preserves focus ownership and open popover state when a nested container crosses a fit threshold.",
      isGuide: false,
    },
    {
      kind: "G",
      name: "Unified inline-vs-disclosed adaptation",
      desc: "",
      isGuide: true,
    },
  ],
};

function renderPairs(presetKey: "short" | "long"): void {
  const rows = PAIR_PRESETS[presetKey];
  pairListEl.replaceChildren(
    ...rows.map((item) => {
      const row = document.createElement("div");
      row.className = item.isGuide
        ? "api-index-entry guide-entry"
        : "api-index-entry";
      row.setAttribute("data-axm-pair-row", "");

      const dt = document.createElement("dt");
      const link = document.createElement("a");
      link.href = `#${encodeURIComponent(item.name)}`;
      link.addEventListener("click", (e) => e.preventDefault());

      const badge = document.createElement("span");
      badge.className = "kind-badge";
      badge.setAttribute("aria-hidden", "true");
      badge.textContent = item.kind;
      link.append(badge);

      if (item.isGuide) {
        const span = document.createElement("span");
        span.textContent = item.name;
        link.append(span);
      } else {
        const code = document.createElement("code");
        code.textContent = item.name;
        link.append(code);
      }
      dt.append(link);

      const dd = document.createElement("dd");
      if (item.desc) dd.textContent = item.desc;

      row.append(dt, dd);
      return row;
    }),
  );
}

let s5CachedMaxKey = 0;
let s5CachedFontSig = "";
let s5KeyDirty = true;

function measureMaxPairKeyWidth(fontSig: string): number {
  if (!s5KeyDirty && s5CachedFontSig === fontSig) {
    return s5CachedMaxKey;
  }
  let maxKeyNatural = 0;
  const keys = Array.from(
    pairListEl.querySelectorAll<HTMLElement>(
      ":scope > [data-axm-pair-row] > dt",
    ),
  );
  for (const dt of keys) {
    const prevStyle = dt.getAttribute("style");
    dt.style.setProperty("white-space", "nowrap", "important");
    dt.style.setProperty("inline-size", "max-content", "important");
    dt.style.setProperty("max-inline-size", "none", "important");
    const w = dt.getBoundingClientRect().width;
    if (prevStyle === null) dt.removeAttribute("style");
    else dt.setAttribute("style", prevStyle);
    if (w > maxKeyNatural) maxKeyNatural = w;
  }
  s5CachedMaxKey = maxKeyNatural;
  s5CachedFontSig = fontSig;
  s5KeyDirty = false;
  return maxKeyNatural;
}

function refreshS5Telemetry(): void {
  const cs = getComputedStyle(pairListEl);
  const fontSig = `${cs.fontSize}|${cs.fontFamily}|${cs.fontWeight}|${cs.letterSpacing}`;
  const layout =
    pairListEl.getAttribute("data-axm-pairs-layout") === "aligned"
      ? "aligned"
      : "stacked";
  const slotWidth =
    pairListEl
      .querySelector<HTMLElement>(":scope > [data-axm-mechanical='slot']")
      ?.getBoundingClientRect().width ??
    pairListEl.getBoundingClientRect().width;
  const valueMinPx =
    pairListEl
      .querySelector<HTMLElement>("[data-axm-ruler='value-min']")
      ?.getBoundingClientRect().width ?? 0;
  const ceilingProbePx =
    pairListEl
      .querySelector<HTMLElement>("[data-axm-ruler='ceiling']")
      ?.getBoundingClientRect().width ?? 400;
  const keyCeiling = ceilingProbePx > 0 ? ceilingProbePx / 1000 : 0.4;
  const gapPx = Number.parseFloat(cs.columnGap) || 0;
  const allowKeyWrap = pairListEl.getAttribute("data-axm-key-wrap") === "allow";
  const maxKeyNatural = measureMaxPairKeyWidth(fontSig);
  const maxAllowedKey = slotWidth * keyCeiling;
  const effectiveKeyWidth = allowKeyWrap
    ? Math.min(maxKeyNatural, maxAllowedKey)
    : maxKeyNatural;
  const requiredForAligned = effectiveKeyWidth + gapPx + valueMinPx;

  document.getElementById("s5-mode-telemetry")!.textContent =
    layout === "aligned" ? "aligned (subgrid)" : "stacked (1-col)";
  document.getElementById("s5-key-telemetry")!.textContent = `${Math.round(
    maxKeyNatural,
  )}px (cap ${Math.round(maxAllowedKey)}px${
    allowKeyWrap ? ", wrap allowed" : ""
  })`;
  document.getElementById("s5-req-telemetry")!.textContent = `${Math.round(
    requiredForAligned,
  )}px / slot ${Math.round(slotWidth)}px`;
}

renderPairs("short");
s5KeyDirty = true;
s5Boundary.refresh();

const scheduleS5Telemetry = (): void => {
  requestAnimationFrame(refreshS5Telemetry);
};
bindResizableFrame("specimen-5", 720, scheduleS5Telemetry);
new MutationObserver(scheduleS5Telemetry).observe(pairListEl, {
  attributes: true,
  attributeFilter: ["data-axm-pairs-layout", "data-axm-key-wrap"],
});
document.fonts?.addEventListener("loadingdone", () => {
  s5KeyDirty = true;
  scheduleS5Telemetry();
});
window.addEventListener("resize", scheduleS5Telemetry);
requestAnimationFrame(refreshS5Telemetry);

bindButtonGroup("[data-s5-preset]", (btn) => {
  renderPairs(btn.dataset.s5Preset === "long" ? "long" : "short");
  s5KeyDirty = true;
  s5Boundary.refresh();
  scheduleS5Telemetry();
});

bindButtonGroup("[data-s5-vmin]", (btn) => {
  const vmin = btn.dataset.s5Vmin || "26ch";
  pairListEl.style.setProperty("--axm-value-min-measure", vmin);
  document.getElementById("s5-vmin-telemetry")!.textContent = vmin;
  scheduleS5Telemetry();
});

bindButtonGroup("[data-s5-wrap]", (btn) => {
  if (btn.dataset.s5Wrap === "allow") {
    pairListEl.setAttribute("data-axm-key-wrap", "allow");
  } else {
    pairListEl.removeAttribute("data-axm-key-wrap");
  }
  scheduleS5Telemetry();
});

/* ============================================================================
   Working Study 6: Proportional InlineSwitcher (target alpha.8)
   ============================================================================ */

bindResizableFrame("specimen-6", 760, () =>
  studyCoordinator.schedule(inlineStudies),
);

const inlineConfigs = [
  {
    el: document.getElementById("s6-crumbs")!,
    out: document.getElementById("s6-crumbs-telemetry")!,
  },
  {
    el: document.getElementById("s6-sig")!,
    out: document.getElementById("s6-sig-telemetry")!,
  },
  {
    el: document.getElementById("s6-meta")!,
    out: document.getElementById("s6-meta-telemetry")!,
  },
];

const inlineStudies = inlineConfigs.map(({ el, out }) =>
  studyCoordinator.register(
    new InlineSwitcherStudy(el, (info) => {
      const summary = info.groups
        .map(
          (g) =>
            `${g.label}:${g.state}(${Math.round(g.flatWidth)}+${Math.round(
              g.suffixBeforeBreak,
            )})`,
        )
        .join(" · ");
      out.textContent = `${summary} ≤ ${Math.round(info.availablePx)}px`;
    }),
  ),
);

const sigEl = document.getElementById("s6-sig")!;
document.getElementById("s6-copy-preview")!.textContent = (
  sigEl.textContent || ""
)
  .replace(/\s+/g, " ")
  .trim();

bindButtonGroup("[data-s6-size]", (btn) => {
  const size = btn.dataset.s6Size || "16px";
  for (const inst of inlineStudies) {
    inst.el.style.fontSize = size;
    inst.invalidate();
  }
  studyCoordinator.schedule(inlineStudies);
});
