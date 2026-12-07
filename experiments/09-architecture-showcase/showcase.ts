import { defineAxiomaticLayout } from "../../packages/layout/index.ts";
import {
  disclosingAttribute,
  installMore,
  type More,
} from "../../packages/layout/more.ts";
import {
  InlineSwitcherStudy,
  PairListStudy,
  ShellStudy,
  StudyCoordinator,
  ensurePopoverCommandFallback,
} from "./working-studies.ts";

defineAxiomaticLayout();
ensurePopoverCommandFallback(document);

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
   Working Study 4: Unified 1/2/3-Region Page Shell (target alpha.7)
   ============================================================================ */

bindResizableFrame("specimen-4", 1120, () =>
  studyCoordinator.schedule([shellStudy]),
);

const shellEl = document.getElementById("s4-shell")!;
const s4NavTrigger = document.getElementById(
  "s4-nav-trigger",
) as HTMLButtonElement;
const s4OutlineTrigger = document.getElementById(
  "s4-outline-trigger",
) as HTMLButtonElement;
const initialNavNode = document.getElementById("s4-shell-nav");
const initialOutlineNode = document.getElementById("s4-shell-outline");

const shellStudy = studyCoordinator.register(
  new ShellStudy(shellEl, {
    primaryTrigger: s4NavTrigger,
    secondaryTrigger: s4OutlineTrigger,
    onUpdate(info) {
      document.getElementById("s4-regions-telemetry")!.textContent =
        info.regionsMode === "3"
          ? "3 regions (nav + prose + outline)"
          : info.regionsMode === "2"
            ? "2 regions (nav + prose)"
            : info.regionsMode === "2-outline"
              ? "2 regions (prose + outline)"
              : "1 region (prose; rails disclosed)";
      document.getElementById("s4-primary-telemetry")!.textContent =
        info.primaryState;
      document.getElementById("s4-secondary-telemetry")!.textContent =
        info.secondaryState;
      document.getElementById("s4-thresholds-telemetry")!.textContent =
        `2-col ≥ ${Math.round(info.twoThreshold)}px · 3-col ≥ ${Math.round(
          info.threeThreshold,
        )}px`;
      const sameIdentity =
        document.getElementById("s4-shell-nav") === initialNavNode &&
        document.getElementById("s4-shell-outline") === initialOutlineNode;
      document.getElementById("s4-identity-telemetry")!.textContent =
        sameIdentity ? "true (0 clones)" : "changed";
    },
  }),
);

bindButtonGroup("[data-s4-section]", (btn) => {
  shellStudy.setHasSecondary(btn.dataset.s4Section === "getting-started");
});

const collapseToggleBtn = document.getElementById("s4-collapse-toggle");
collapseToggleBtn?.addEventListener("click", () => {
  const next = !shellStudy.userCollapsed;
  shellStudy.setUserCollapsed(next);
  collapseToggleBtn.setAttribute("aria-pressed", String(next));
  collapseToggleBtn.textContent = next ? "Uncollapse nav" : "Collapse nav";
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
   Working Study 5: Aligned Multi-Row Pairs (PairList, target alpha.7)
   ============================================================================ */

bindResizableFrame("specimen-5", 720, () =>
  studyCoordinator.schedule([pairStudy]),
);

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

renderPairs("short");

const pairStudy = studyCoordinator.register(
  new PairListStudy(pairListEl, (info) => {
    document.getElementById("s5-mode-telemetry")!.textContent =
      info.arrangement === "aligned" ? "aligned (subgrid)" : "stacked (1-col)";
    document.getElementById("s5-key-telemetry")!.textContent = `${Math.round(
      info.maxKeyNatural,
    )}px (cap ${Math.round(info.maxAllowedKey)}px${
      info.allowKeyWrap ? ", wrap allowed" : ""
    })`;
    document.getElementById("s5-req-telemetry")!.textContent = `${Math.round(
      info.requiredForAligned,
    )}px / slot ${Math.round(info.slotWidth)}px`;
  }),
);

bindButtonGroup("[data-s5-preset]", (btn) => {
  renderPairs(btn.dataset.s5Preset === "long" ? "long" : "short");
  pairStudy.invalidate();
  pairStudy.update();
});

bindButtonGroup("[data-s5-vmin]", (btn) => {
  const vmin = btn.dataset.s5Vmin || "26ch";
  pairListEl.style.setProperty("--axm-value-min-measure", vmin);
  document.getElementById("s5-vmin-telemetry")!.textContent = vmin;
  pairStudy.update();
});

bindButtonGroup("[data-s5-wrap]", (btn) => {
  if (btn.dataset.s5Wrap === "allow") {
    pairListEl.setAttribute("data-axm-key-wrap", "allow");
  } else {
    pairListEl.removeAttribute("data-axm-key-wrap");
  }
  pairStudy.update();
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
