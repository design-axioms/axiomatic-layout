import { expect, test } from "@playwright/test";
import { audit, type AuditReport } from "@design-axioms/interaction";
import { createServer, type Server } from "node:http";
import { existsSync } from "node:fs";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { showcaseAddress, studyAddress } from "./sizing/build-study.ts";

const repoRoot = fileURLToPath(new URL("../../", import.meta.url));
const docsDir = path.join(repoRoot, ".docs-site");

const mimeTypes: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
  ".png": "image/png",
};

function ruleStatus(report: AuditReport, id: string): string | undefined {
  return report.results.find((r) => r.id === id)?.status;
}

async function startStaticServer(
  rootDir: string,
): Promise<{ server: Server; baseUrl: string }> {
  const server = createServer(async (req, res) => {
    try {
      const reqUrl = new URL(req.url ?? "/", "http://127.0.0.1");
      const decoded = decodeURIComponent(reqUrl.pathname);
      let filePath = path.resolve(rootDir, `.${decoded}`);
      if (!filePath.startsWith(rootDir)) {
        res.writeHead(403).end("Forbidden");
        return;
      }
      let info = await stat(filePath).catch(() => undefined);
      if (info?.isDirectory()) {
        filePath = path.join(filePath, "index.html");
        info = await stat(filePath).catch(() => undefined);
      }
      if (!info?.isFile()) {
        res.writeHead(404).end("Not found");
        return;
      }
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, {
        "content-type": mimeTypes[ext] ?? "application/octet-stream",
      });
      res.end(await readFile(filePath));
    } catch (error) {
      res.writeHead(500).end(String(error));
    }
  });

  await new Promise<void>((resolve) =>
    server.listen(0, "127.0.0.1", () => resolve()),
  );
  const address = server.address();
  if (!address || typeof address === "string") {
    throw new Error("Unexpected server address");
  }
  return { server, baseUrl: `http://127.0.0.1:${address.port}` };
}

test.describe("Axiomatic Interaction audit — standalone studies", () => {
  test("Study 08 Sizing passes audit(page) with native <input type='range'> #edge and sealed .comparison stage", async ({
    page,
  }) => {
    await page.goto(studyAddress, { waitUntil: "load" });
    await expect(page.locator("header.lab-return-bar a")).toHaveText(
      "← Axiomatic Layout",
    );

    const report = await audit(page, { root: "body" });
    expect(report.domUnchanged).toBe(true);
    expect(report.hardFailures).toEqual([]);
    expect(ruleStatus(report, "no-nested-interactive")).toBe("pass");
    expect(ruleStatus(report, "semantic-controls-and-toggles")).toBe("pass");
    expect(ruleStatus(report, "pointer-drag-parity")).toBe("pass");
    expect(ruleStatus(report, "read-only-audit")).toBe("pass");
    expect(ruleStatus(report, "target-size-minimum")).not.toBe("fail");

    const edgeStop = report.stops.find((s) => s.id === "edge");
    expect(edgeStop).toBeDefined();
    expect(edgeStop?.tag).toBe("input");
    expect(edgeStop?.role).toBe("slider");
    expect(edgeStop?.nonSemantic).toBe(false);
    expect(edgeStop!.rect.width).toBeGreaterThanOrEqual(24);
    expect(edgeStop!.rect.height).toBeGreaterThanOrEqual(24);

    // Epistemic isolation: .comparison keeps its exact 13px monospace ch ruler.
    const stageStyle = await page.locator("#comparison").evaluate((el) => ({
      fontSize: getComputedStyle(el).fontSize,
      hasUnitRuler: Boolean(el.querySelector("#unit")),
    }));
    expect(stageStyle.fontSize).toBe("13px");
    expect(stageStyle.hasUnitRuler).toBe(true);
  });

  test("Study 09 Living Architecture Showcase passes audit(page) on real @design-axioms/color", async ({
    page,
  }) => {
    await page.goto(showcaseAddress, { waitUntil: "load" });
    await expect(page.locator("#s1-file-heading")).toHaveAttribute(
      "data-axm-arrangement",
      "row",
    );
    await expect(page.locator(".lab-return-bar a")).toHaveText(
      "← Axiomatic Layout",
    );

    const styleCheck = await page.evaluate(() => {
      const styleText = Array.from(document.querySelectorAll("style"))
        .map((el) => el.textContent ?? "")
        .join("\n");
      return {
        hasAxmRegimes: styleText.includes("@layer axm.regimes"),
        hasPrefersContrast: styleText.includes("prefers-contrast: more"),
        hasForcedColors: styleText.includes("forced-colors: active"),
        hasReducedMotion: styleText.includes("prefers-reduced-motion: reduce"),
        hasFakeBadgeToken: styleText.includes("--axm-badge-shipped-bg"),
      };
    });
    expect(styleCheck).toEqual({
      hasAxmRegimes: true,
      hasPrefersContrast: true,
      hasForcedColors: true,
      hasReducedMotion: true,
      hasFakeBadgeToken: false,
    });

    const report = await audit(page, { root: "body" });
    expect(report.domUnchanged).toBe(true);
    expect(report.hardFailures).toEqual([]);
    expect(ruleStatus(report, "no-nested-interactive")).toBe("pass");
    expect(ruleStatus(report, "semantic-controls-and-toggles")).toBe("pass");
    expect(ruleStatus(report, "read-only-audit")).toBe("pass");
    expect(ruleStatus(report, "target-size-minimum")).not.toBe("fail");
  });
});

test.describe("Axiomatic Interaction audit — built docs site", () => {
  let server: Server | undefined;
  let baseUrl = "";

  test.beforeAll(async () => {
    if (!existsSync(path.join(docsDir, "index.html"))) return;
    const started = await startStaticServer(docsDir);
    server = started.server;
    baseUrl = started.baseUrl;
  });

  test.afterAll(async () => {
    if (!server) return;
    await new Promise<void>((resolve) => server!.close(() => resolve()));
  });

  test("overview, published API modules, progressive chapters, Playground, and BYOC pass audit(page)", async ({
    page,
  }) => {
    test.skip(
      !baseUrl,
      "Built .docs-site not present (run `pnpm docs:build` first).",
    );

    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(`console.error: ${msg.text()}`);
    });

    // 1. Overview & real API reference modules (no empty layout-examples stub)
    await page.goto(`${baseUrl}/index.html`, { waitUntil: "load" });
    await expect(page).toHaveTitle(/Axiomatic Layout/);
    const stubRes = await page.request.get(
      `${baseUrl}/modules/layout-examples.html`,
    );
    expect(stubRes.status()).toBe(404);

    for (const [modPath, symbol] of [
      ["/modules/index.html", "registerAuthoredComposition"],
      ["/modules/more.html", "installMore"],
      ["/modules/inline.html", "installInline"],
    ] as const) {
      await page.goto(`${baseUrl}${modPath}`, { waitUntil: "load" });
      await expect(page.locator("main")).toContainText(symbol);
      const report = await audit(page, { root: "main" });
      expect(report.hardFailures, modPath).toEqual([]);
      expect(report.domUnchanged, modPath).toBe(true);
    }

    // 2. Core concepts Ch. 1: native <fieldset> arrangement choices
    await page.goto(`${baseUrl}/getting-started/index.html`, {
      waitUntil: "load",
    });
    const exampleCheck = await page.evaluate(() => {
      const ex = document.querySelector(
        'axiomatic-example[edits="arrangement"]',
      );
      const root = ex?.shadowRoot;
      return {
        hasFieldset: Boolean(root?.querySelector("fieldset.arrangement")),
        hasLegend: Boolean(
          root?.querySelector("fieldset.arrangement > legend"),
        ),
        hasDivRadioGroup: Boolean(
          root?.querySelector('div[role="radiogroup"]'),
        ),
      };
    });
    expect(exampleCheck).toEqual({
      hasFieldset: true,
      hasLegend: true,
      hasDivRadioGroup: false,
    });
    const ch1Report = await audit(page, { root: "main" });
    expect(ch1Report.hardFailures).toEqual([]);

    // 3. Core concepts Ch. 3: native <input type="range"> in <axiomatic-prose-fit> + notation bridge
    await page.goto(`${baseUrl}/getting-started/investigation.html`, {
      waitUntil: "load",
    });
    await expect(page.locator("main")).toContainText("From notation to HTML");
    const proseFitCheck = await page.evaluate(() => {
      const pf = document.querySelector("axiomatic-prose-fit");
      const grip = pf?.shadowRoot?.getElementById(
        "grip",
      ) as HTMLInputElement | null;
      const rect = grip?.getBoundingClientRect();
      return {
        tag: grip?.tagName.toLowerCase(),
        type: grip?.type,
        value: grip?.value,
        width: rect?.width ?? 0,
        height: rect?.height ?? 0,
      };
    });
    expect(proseFitCheck.tag).toBe("input");
    expect(proseFitCheck.type).toBe("range");
    expect(proseFitCheck.width).toBeGreaterThanOrEqual(24);
    expect(proseFitCheck.height).toBeGreaterThanOrEqual(24);
    const ch3Report = await audit(page, { root: "main" });
    expect(ch3Report.hardFailures).toEqual([]);

    // 4. Progressive "Use in your app" chapters
    for (const chapterPath of [
      "/getting-started/native-actions.html",
      "/getting-started/nested-groups.html",
      "/getting-started/shells-and-overflow.html",
    ]) {
      await page.goto(`${baseUrl}${chapterPath}`, { waitUntil: "load" });
      const report = await audit(page, { root: "main" });
      expect(report.hardFailures, chapterPath).toEqual([]);
      expect(report.domUnchanged, chapterPath).toBe(true);
    }

    // 5. Playground on @design-axioms/color + return bar
    const mediaUrl = (...segments: string[]) =>
      new URL(["_media", ...segments].join("/"), `${baseUrl}/`).href;
    await page.goto(mediaUrl("documentation", "playground", "index.html"), {
      waitUntil: "load",
    });
    await expect(page.locator(".lab-return-bar a")).toHaveText(
      "← Axiomatic Layout",
    );
    const playgroundReport = await audit(page, { root: "body" });
    expect(playgroundReport.hardFailures).toEqual([]);
    expect(playgroundReport.domUnchanged).toBe(true);

    // 6. BYOC on @design-axioms/color + native range grips + return bar
    await page.goto(
      mediaUrl("documentation", "bring-your-own-content", "index.html"),
      { waitUntil: "load" },
    );
    await expect(page.locator(".lab-return-bar a")).toHaveText(
      "← Axiomatic Layout",
    );
    const byocReport = await audit(page, { root: "body" });
    expect(byocReport.hardFailures).toEqual([]);
    expect(byocReport.domUnchanged).toBe(true);
    expect(ruleStatus(byocReport, "no-nested-interactive")).toBe("pass");
    expect(ruleStatus(byocReport, "semantic-controls-and-toggles")).toBe(
      "pass",
    );
    expect(ruleStatus(byocReport, "pointer-drag-parity")).toBe("pass");

    // 7. Study 01 Reading Path return link is no longer a dead href="#"
    await page.goto(mediaUrl("experiments", "01-reading-path", "index.html"), {
      waitUntil: "load",
    });
    await expect(page.locator("header.mast a.wordmark")).toHaveAttribute(
      "href",
      "../../../index.html",
    );

    expect(errors).toEqual([]);
  });
});
