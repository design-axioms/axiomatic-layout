import { DEFAULT_CONFIG, generateCSS, solve } from "@design-axioms/color";

/** Unified CSS cascade layer order for standalone labs and pages. */
export const colorLayerOrder =
  "@layer axm.tokens, axm.surfaces, axm.states, axm.utilities, axm.layout, lab.base, axm.sim, axm.regimes;\n";

/**
 * Generates real `@design-axioms/color` CSS with layered output (`layer: "axm"`)
 * so `axm.regimes` (`prefers-contrast: more` and `forced-colors: active`) always
 * outranks page styles while non-interactive `.surface-card` containers carry no
 * hover/active shifts.
 */
export function axiomaticColorCSS(): string {
  const { surfaces } = DEFAULT_CONFIG;
  const solved = solve({
    ...DEFAULT_CONFIG,
    surfaces: {
      ...surfaces,
      page: { ...surfaces.page, card: 2 },
    },
  });
  const css = generateCSS(solved, {
    ...DEFAULT_CONFIG.options,
    selector: ":root",
    layer: "axm",
    ...(DEFAULT_CONFIG.keyColors && { keyColors: DEFAULT_CONFIG.keyColors }),
  });
  return `${colorLayerOrder}${css}\n`;
}

/**
 * Allows system `light-dark()` polarity and explicit `data-theme` overrides
 * inside `lab.base` (outranking `axm.tokens`'s `:root { color-scheme: light }`
 * while remaining below `axm.regimes`).
 */
export const colorPolarityCSS = `@layer lab.base {
  :root {
    color-scheme: light dark;
  }
  :root[data-theme="light"] {
    color-scheme: light;
  }
  :root[data-theme="dark"] {
    color-scheme: dark;
  }
}
`;

/** Emits `@font-face` declarations for Geist and Geist Mono from a relative fonts folder. */
export function geistFontFaces(fontsDirUrl: string): string {
  const base = fontsDirUrl.replace(/\/$/, "");
  return `@font-face {
  font-family: "Geist";
  src: url("${base}/Geist-Variable.woff2") format("woff2");
  font-style: normal;
  font-weight: 100 900;
  font-display: optional;
}
@font-face {
  font-family: "Geist Mono";
  src: url("${base}/GeistMono-Variable.woff2") format("woff2");
  font-style: normal;
  font-weight: 100 900;
  font-display: optional;
}
`;
}

/**
 * Extracts top-level `@property` rules before wrapping CSS in an `@layer` block,
 * keeping `@property` declarations at top level across all CSS engines.
 */
export function wrapInLayer(layerName: string, css: string): string {
  const properties: string[] = [];
  const rest = css.replace(/@property\s+[^{]+\{[^}]*\}/g, (match) => {
    properties.push(match);
    return "";
  });
  const prefix = properties.length ? `${properties.join("\n")}\n` : "";
  return `${prefix}@layer ${layerName} {\n${rest}\n}\n`;
}
