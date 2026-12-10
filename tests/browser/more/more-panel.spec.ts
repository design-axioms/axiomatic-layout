import { execFileSync } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "../../..");
const distDir = path.join(root, ".local/more-browser");

const MIME: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
};

let server: http.Server | undefined;
let baseUrl = "";

test.describe("More native browser qualification", () => {
  test.beforeAll(async () => {
    execFileSync("node", [path.join(here, "build.ts"), root, distDir], {
      cwd: root,
      stdio: "pipe",
    });
    server = http.createServer((req, res) => {
      const reqPath = (req.url ?? "/").split("?")[0] ?? "/";
      const rel = reqPath === "/" ? "index.html" : reqPath.replace(/^\/+/, "");
      const file = path.join(distDir, rel);
      if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) {
        res.writeHead(404).end("not found");
        return;
      }
      const ext = path.extname(file);
      res.writeHead(200, {
        "content-type": MIME[ext] ?? "application/octet-stream",
      });
      fs.createReadStream(file).pipe(res);
    });
    await new Promise<void>((resolve) => {
      server!.listen(0, "127.0.0.1", () => resolve());
    });
    const addr = server.address();
    if (!addr || typeof addr === "string") {
      throw new Error("Expected TCP address for more-browser fixture server");
    }
    baseUrl = `http://127.0.0.1:${addr.port}/`;
  });

  test.afterAll(async () => {
    await new Promise<void>((resolve) => server?.close(() => resolve()));
  });

  test("all built-in More fixture checks pass across engines", async ({
    page,
  }) => {
    await page.goto(baseUrl, { waitUntil: "load" });
    const result = await page.evaluate(async () => {
      return await window.moreChecks.run();
    });
    const failures = result.checks.filter((c: { pass: boolean }) => !c.pass);
    expect(failures, JSON.stringify(failures, null, 2)).toEqual([]);
    expect(result.errors).toEqual([]);
    expect(result.geometryReads).toEqual([]);
  });

  test("closed-panel inert prevents focus leaks without breaking native Escape focus return to More trigger", async ({
    page,
  }) => {
    await page.goto(baseUrl, { waitUntil: "load" });
    await page.evaluate(() => {
      const stage = document.getElementById("stage")!;
      const wrap = document.createElement("div");
      wrap.innerHTML = `
        <button id="before">Before</button>
        <nav id="live-row" class="row" style="inline-size: 160px">
          <button id="m1" class="action">Alpha</button>
          <button id="m2" class="action">Bravo</button>
          <button id="m3" class="action" style="visibility: visible">Charlie</button>
          <button id="trigger" class="trigger" popovertarget="overflow-panel">More</button>
          <div id="overflow-panel" class="panel" popover="auto"></div>
        </nav>
        <div id="lower-switcher" data-axm="switcher" style="inline-size: 400px">
          <button data-axm-atom>One</button>
          <button data-axm-atom>Two</button>
        </div>
      `;
      stage.append(wrap);

      const row = document.getElementById("live-row")!;
      const trigger = document.getElementById("trigger") as HTMLButtonElement;
      const panel = document.getElementById("overflow-panel")!;
      const members = [
        document.getElementById("m1")!,
        document.getElementById("m2")!,
        document.getElementById("m3")!,
      ];
      window.moreChecks.installMore({ row, trigger, panel, members }, [
        true,
        false,
        false,
      ]);
      window.moreChecks.registerAuthoredComposition(
        document.getElementById("lower-switcher")!,
      );
    });

    const panel = page.locator("#overflow-panel");
    const trigger = page.locator("#trigger");
    const m3 = page.locator("#m3");

    // 1. Wait for More to overflow m3 into the closed inert panel.
    await expect(panel).toHaveAttribute("inert", "");
    await expect(async () => {
      const inPanel = await m3.evaluate(
        (el) => el.parentElement?.id === "overflow-panel",
      );
      expect(inPanel).toBe(true);
    }).toPass();

    // 2. Even with inline style="visibility: visible", closed inert panel refuses focus.
    const leakResult = await page.evaluate(() => {
      const before = document.getElementById("before") as HTMLButtonElement;
      const m3El = document.getElementById("m3") as HTMLButtonElement;
      before.focus();
      m3El.focus();
      return document.activeElement?.id;
    });
    expect(leakResult).toBe("before");

    // 3. Keyboard-open the panel via trigger, focus m3 inside it, press real Escape.
    //    Native HTML popover focus restoration MUST return focus to #trigger AND
    //    More MUST re-apply inert once the panel finishes closing.
    await trigger.focus();
    await page.keyboard.press("Enter");
    await expect(panel).not.toHaveAttribute("inert", "");
    await expect(async () => {
      const open = await panel.evaluate((el) => el.matches(":popover-open"));
      expect(open).toBe(true);
    }).toPass();

    await m3.focus();
    await expect(m3).toBeFocused();

    await page.keyboard.press("Escape");
    await expect(async () => {
      const state = await panel.evaluate((el) => ({
        open: el.matches(":popover-open"),
        inert: el.hasAttribute("inert"),
        activeId: document.activeElement?.id ?? null,
      }));
      expect(state).toEqual({ open: false, inert: true, activeId: "trigger" });
    }).toPass();

    // 4. Canceling an opening beforetoggle from a later listener restores inertness.
    await panel.evaluate((el) => {
      el.addEventListener(
        "beforetoggle",
        (ev) => {
          if ((ev as ToggleEvent).newState === "open") {
            ev.preventDefault();
          }
        },
        { once: true },
      );
    });
    await trigger.focus();
    await page.keyboard.press("Enter");
    await expect(async () => {
      const canceledState = await panel.evaluate((el) => ({
        open: el.matches(":popover-open"),
        inert: el.hasAttribute("inert"),
      }));
      expect(canceledState).toEqual({ open: false, inert: true });
    }).toPass();

    // 5. Case-insensitive data-axm="switcher" matches both CSS and JS.
    await expect(page.locator("#lower-switcher")).toHaveAttribute(
      "data-axm-arrangement",
      "row",
    );
    const flexDir = await page
      .locator("#lower-switcher")
      .evaluate((el) => getComputedStyle(el).flexDirection);
    expect(flexDir).toBe("row");
  });
});
