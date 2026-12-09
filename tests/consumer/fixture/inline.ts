import { defineAxiomaticLayout } from "@design-axioms/layout";
import { installInline, type InlineReport } from "@design-axioms/layout/inline";

defineAxiomaticLayout();

const propRoot = document.querySelector<HTMLElement>("#prop-root")!;
let lastPropReport: InlineReport | undefined;
const propReg = installInline(propRoot, {
  onUpdate: (report) => {
    lastPropReport = report;
  },
});

const monoPre = document.querySelector<HTMLElement>("#mono-pre")!;
const foldContent = document.querySelector<HTMLElement>("#mono-fold-content")!;
let lastMonoReport: InlineReport | undefined;
const monoReg = installInline(monoPre, {
  mode: "monospace",
  observeTargets: [foldContent],
  ignoreElement: (el) => el.classList.contains("ignored-badge"),
  availableWidth: (line, rootInner) => {
    const details = line.closest("details");
    if (details && !details.open) return undefined;
    if (line.closest("#mono-fold-content")) {
      const boxW = foldContent.clientWidth;
      return boxW > 0 ? boxW : undefined;
    }
    return rootInner;
  },
  onUpdate: (report) => {
    lastMonoReport = report;
  },
});

const shadowRootEl = document
  .querySelector("#shadow-inline-host")!
  .shadowRoot!.querySelector<HTMLElement>("#shadow-inline-root")!;
const shadowReg = installInline(shadowRootEl);

Object.assign(window, {
  inlineQualification: {
    propReg,
    monoReg,
    shadowReg,
    getLastPropReport: () => lastPropReport,
    getLastMonoReport: () => lastMonoReport,
  },
});
