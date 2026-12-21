import type { Page } from "@playwright/test";
import { expect, painted, test } from "./consumer.ts";

const dist = "/node_modules/@design-axioms/layout/dist/";

async function fixture(page: Page, markup: string, core = false) {
  await page.goto("/qualification/nojs-ssr.html");
  await page.evaluate((markup) => {
    document.head.replaceChildren();
    document.body.innerHTML = markup;
  }, markup);
  await page.addStyleTag({ url: dist + (core ? "style.css" : "scroll.css") });
}

async function load(page: Page, core = false) {
  await page.evaluate(
    async (url) => {
      await import(url);
    },
    dist + (core ? "index.js" : "scroll.js"),
  );
  await painted(page.locator("body"));
}

test("standalone CSS works before upgrade; computed axes, not markup, govern the 2px tolerance", async ({
  page,
}) => {
  await fixture(
    page,
    `<axiomatic-scroll dir="rtl" style="width:100px;height:60px"><div style="width:102px;height:100px"></div></axiomatic-scroll>`,
  );
  const port = page.locator("axiomatic-scroll");
  await expect(port).toHaveCSS("display", "block");
  await expect(port).toHaveCSS("container-type", "normal");
  await expect(port).toHaveCSS("overflow-x", "auto");
  await expect(port).toHaveCSS("overflow-y", "hidden");
  await load(page);
  await expect(port).not.toHaveAttribute("tabindex");
  await port.locator("div").evaluate((el) => (el.style.width = "103px"));
  await expect(port).toHaveAttribute("tabindex", "0");
  await port.evaluate((el) => el.setAttribute("axis", "block"));
  await expect(port).toHaveCSS("overflow-x", "hidden");
  await expect(port).toHaveCSS("overflow-y", "auto");
  await expect(port).toHaveCSS("scrollbar-gutter", "stable");
  await port.locator("div").evaluate((el) => (el.style.height = "62px"));
  await expect(port).not.toHaveAttribute("tabindex");
  await port.evaluate((el) => el.setAttribute("axis", "both"));
  await expect(port).toHaveAttribute("tabindex", "0");
  await port.evaluate((el) => (el.style.overflow = "hidden"));
  await expect(port).not.toHaveAttribute("tabindex");
  await port.evaluate((el) => el.setAttribute("hidden", "until-found"));
  await expect(port).not.toHaveCSS("display", "none");
  await port.evaluate((el) => el.setAttribute("hidden", ""));
  await expect(port).toHaveCSS("display", "none");
});

test("plain Tab reaches the scrollport; native scrolling and a temporary lease preserve focus", async ({
  page,
}) => {
  await fixture(
    page,
    `<input id="before"><axiomatic-scroll style="width:100px"><pre>very long unwrapped sample text</pre></axiomatic-scroll><input id="after">`,
  );
  await load(page);
  const port = page.locator("axiomatic-scroll");
  await page.locator("#before").focus();
  await page.keyboard.press("Tab");
  await expect(port).toBeFocused();
  await expect(port).toHaveCSS("outline-width", "2px");
  await expect(port).toHaveCSS("outline-offset", "2px");
  await page.keyboard.down("ArrowRight");
  await expect
    .poll(() => port.evaluate((el) => el.scrollLeft))
    .toBeGreaterThan(0);
  await page.keyboard.up("ArrowRight");
  for (const width of [600, 100, 600]) {
    await port.evaluate((el, width) => (el.style.width = `${width}px`), width);
    await expect(port).toHaveAttribute("tabindex", width === 100 ? "0" : "-1");
    await expect(port).toBeFocused();
  }
  await page.keyboard.press("Tab");
  await expect(page.locator("#after")).toBeFocused();
  await expect(port).not.toHaveAttribute("tabindex");
  await expect(port).not.toHaveAttribute("role");
  await expect(port).not.toHaveAttribute("aria-label");
});

test("eligible rendered stops suppress the port, even in a disabled fieldset's first legend", async ({
  page,
}) => {
  await fixture(
    page,
    `<axiomatic-scroll style="width:100px"><div style="width:300px">
    <button disabled>disabled</button><input type="hidden" tabindex="0"><input tabindex="-1">
    <fieldset disabled><legend></legend><legend><button>later</button></legend><input></fieldset>
    <div hidden><a href="#">hidden</a></div><div inert><input></div><div aria-hidden="true"><button>excluded</button></div>
    <div style="display:none"><input></div><input style="visibility:hidden"><span tabindex="0.5"></span>
    <div style="content-visibility:hidden"><a href="#">cv-hidden</a></div>
    <details id="closed-details"><a href="#">inside-closed-details</a></details>
    <span contenteditable="false"></span><div id="slot"></div>
  </div></axiomatic-scroll>`,
  );
  await load(page);
  const port = page.locator("axiomatic-scroll");
  await expect(port).toHaveAttribute("tabindex", "0");
  await page
    .locator("#closed-details")
    .evaluate((el) => el.setAttribute("open", ""));
  await expect(port).not.toHaveAttribute("tabindex");
  await page
    .locator("#closed-details")
    .evaluate((el) => el.removeAttribute("open"));
  await expect(port).toHaveAttribute("tabindex", "0");
  const legend = page.locator("legend").first();
  await legend.evaluate((el) => (el.innerHTML = "<button>enabled</button>"));
  await expect(port).not.toHaveAttribute("tabindex");
  await legend.evaluate((el) => el.replaceChildren());
  for (const html of [
    '<a href="#">link</a>',
    '<button aria-disabled="true">action</button>',
    '<span tabindex="+1">stop</span>',
    "<iframe></iframe>",
    "<div contenteditable>edit</div>",
    "<audio controls></audio>",
    "<video controls></video>",
    "<details><summary>toggle</summary></details>",
  ]) {
    await expect(port).toHaveAttribute("tabindex", "0");
    await page
      .locator("#slot")
      .evaluate((el, html) => (el.innerHTML = html), html);
    await expect(port).not.toHaveAttribute("tabindex");
    await page.locator("#slot").evaluate((el) => el.replaceChildren());
  }
});

test("nested stops reconcile inside out, without publishing a transient outer stop", async ({
  page,
}) => {
  await fixture(
    page,
    `<axiomatic-scroll id="outer" style="width:100px"><axiomatic-scroll id="inner" style="width:200px"><div style="width:300px">contents</div></axiomatic-scroll></axiomatic-scroll>`,
  );
  const outer = page.locator("#outer");
  const inner = page.locator("#inner");
  const changes = await outer.evaluateHandle((el) => {
    const observer = new MutationObserver(() => (el.dataset.changed = "yes"));
    observer.observe(el, { attributeFilter: ["tabindex"] });
    return observer;
  });
  await load(page, true);
  await expect(inner).toHaveAttribute("tabindex", "0");
  await expect(outer).not.toHaveAttribute("tabindex");
  await expect(outer).not.toHaveAttribute("data-changed");
  await changes.evaluate((observer) => observer.disconnect());
  await inner.locator("div").evaluate((el) => (el.style.width = "120px"));
  await expect(inner).not.toHaveAttribute("tabindex");
  await expect(outer).toHaveAttribute("tabindex", "0");
  await inner.locator("div").evaluate((el) => (el.style.width = "300px"));
  await expect(outer).not.toHaveAttribute("tabindex");
  await expect(inner).toHaveAttribute("tabindex", "0");
});

test("an unregistered bare nested scrollport does not suppress the outer registered stop", async ({
  page,
}) => {
  await fixture(
    page,
    `<input id="before"><axiomatic-scroll id="outer" style="width:120px"><div style="width:300px"><pre id="inner" style="width:100px;overflow:auto;margin:0">very long unwrapped nested code line</pre></div></axiomatic-scroll>`,
  );
  await load(page);
  const outer = page.locator("#outer");
  const inner = page.locator("#inner");
  await expect(outer).toHaveAttribute("tabindex", "0");
  await expect(inner).not.toHaveAttribute("tabindex");
  await page.locator("#before").focus();
  await page.keyboard.press("Tab");
  await expect(outer).toBeFocused();
  await inner.evaluate((el) => el.setAttribute("tabindex", "-1"));
  await painted(outer);
  await expect(outer).toHaveAttribute("tabindex", "0");
  await inner.evaluate((el) => el.setAttribute("tabindex", "0"));
  await expect(outer).toHaveAttribute("tabindex", "-1");
  await expect(outer).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(inner).toBeFocused();
  await expect(outer).not.toHaveAttribute("tabindex");
});

test("imperative registrations share ownership, honor opt-outs and drain external writes before disposal", async ({
  page,
}) => {
  await fixture(
    page,
    `<style>pre {width:100px; overflow:auto}</style><pre>long long long long</pre><pre tabindex="-1">long long long long</pre><pre tabindex="3">short</pre><pre tabindex="0">short</pre>`,
  );
  const owners = await page.evaluateHandle(async (url) => {
    const { registerScrollable } = (await import(
      url
    )) as typeof import("../../packages/layout/scroll.ts");
    const elements = [...document.querySelectorAll("pre")];
    const first = registerScrollable(elements[0]!);
    const owners = elements.map(registerScrollable);
    first.dispose();
    first.dispose();
    return owners;
  }, dist + "scroll.js");
  const values = () =>
    page
      .locator("pre")
      .evaluateAll((els) => els.map((el) => el.getAttribute("tabindex")));
  await painted(page.locator("body"));
  expect(await values()).toEqual(["0", "-1", "3", "0"]);
  await owners.evaluate((owners) => {
    document.querySelector("pre")!.setAttribute("tabindex", "0");
    for (const owner of owners) owner.dispose();
  });
  expect(await values()).toEqual(["0", "-1", "3", "0"]);
});

test("fixed-size text, font, resource, toggle and external stylesheet changes invalidate without polling", async ({
  page,
}) => {
  await fixture(
    page,
    `<style>pre {width:100px; height:50px; overflow:auto} code {font:10px monospace}</style><pre><code>Hello</code></pre>`,
  );
  const owner = await page.evaluateHandle(async (url) => {
    const { registerScrollable } = (await import(
      url
    )) as typeof import("../../packages/layout/scroll.ts");
    return registerScrollable(document.querySelector("pre")!);
  }, dist + "scroll.js");
  const pre = page.locator("pre");
  await painted(pre);
  await pre.evaluate((el) => {
    el.firstElementChild!.firstChild!.nodeValue =
      "A very long line of plain text";
  });
  await expect(pre).toHaveAttribute("tabindex", "0");
  await pre.evaluate((el) => {
    el.firstElementChild!.firstChild!.nodeValue = "Hello";
  });
  await expect(pre).not.toHaveAttribute("tabindex");
  for (const event of [
    "loadingdone",
    "load",
    "toggle",
    "loadingerror",
    "refresh",
  ]) {
    await owner.evaluate((owner, event) => {
      const rule = document.querySelector("style")!.sheet!
        .cssRules[1] as CSSStyleRule;
      rule.style.fontSize = rule.style.fontSize === "10px" ? "50px" : "10px";
      if (event === "refresh") owner.refresh();
      else
        (event.startsWith("loading")
          ? document.fonts
          : document.querySelector("code")!
        ).dispatchEvent(new Event(event));
    }, event);
    if (["load", "loadingerror"].includes(event))
      await expect(pre).not.toHaveAttribute("tabindex");
    else await expect(pre).toHaveAttribute("tabindex", "0");
  }
  await owner.evaluate((o) => o.dispose());
  await expect(pre).not.toHaveAttribute("tabindex");
});

test("shadow focus, takeover, disconnect and reconnect respect the root and the author", async ({
  page,
}) => {
  await fixture(page, `<div id="host"></div>`);
  await load(page);
  await page.locator("#host").evaluate((host) => {
    host.attachShadow({ mode: "open" }).innerHTML =
      `<axiomatic-scroll style="display:block;overflow:auto;width:100px"><div style="width:200px;height:10px"></div></axiomatic-scroll>`;
  });
  const port = page.locator("axiomatic-scroll");
  await expect(port).toHaveAttribute("tabindex", "0");
  await port.focus();
  await port.evaluate((el) => (el.style.width = "300px"));
  await expect(port).toHaveAttribute("tabindex", "-1");
  await expect(port).toBeFocused();
  await port.evaluate((el) => {
    const parent = el.parentNode!;
    el.remove();
    if (el.hasAttribute("tabindex")) throw Error("lease leaked");
    el.style.width = "100px";
    parent.appendChild(el);
  });
  await expect(port).toHaveAttribute("tabindex", "0");
  await port.evaluate((el) => {
    el.tabIndex = -1;
    el.style.width = "300px";
  });
  await painted(port);
  await expect(port).toHaveAttribute("tabindex", "-1");
});

test("flex Shelves under adaptive groups stay CSS-sized through resize, membership and kind changes", async ({
  page,
}) => {
  await fixture(
    page,
    `<axiomatic-layout style="width:600px"><div data-axm="Switcher" style="--axm-start-measure:150px">
    <div data-axm="Shelf" id="s"><span data-axm-atom style="width:130px">one</span><span data-axm-atom style="width:130px">two</span></div>
    <axiomatic-scroll data-axm-atom="container"><div style="width:350px">contents</div></axiomatic-scroll>
  </div></axiomatic-layout>`,
    true,
  );
  await load(page, true);
  const boundary = page.locator("axiomatic-layout");
  const shelf = page.locator("#s");
  for (const width of [180, 550, 140, 720, 190]) {
    await boundary.evaluate(
      (el, width) => (el.style.width = `${width}px`),
      width,
    );
    await painted(shelf);
    await expect(boundary.locator('[data-axm="Switcher"]')).toHaveAttribute(
      "data-axm-arrangement",
      width > 400 ? "row" : "column",
    );
    if (width < 400) await expect(shelf).toHaveAttribute("tabindex", "0");
    else await expect(shelf).not.toHaveAttribute("tabindex");
  }
  await expect(shelf).not.toHaveAttribute("role");
  await expect(shelf).not.toHaveAttribute("aria-label");
  await shelf.evaluate((el) => el.setAttribute("data-axm", "Stack"));
  await expect(shelf).not.toHaveAttribute("tabindex");
  await shelf.evaluate((el) => el.setAttribute("data-axm", "shelf"));
  await expect(shelf).toHaveAttribute("tabindex", "0");
  await shelf.evaluate((el) => el.querySelector("span")!.remove());
  await expect(shelf).not.toHaveAttribute("tabindex");
});

test("Shelf inside a container tracks changes to its slot in either registration order", async ({
  page,
}) => {
  await fixture(
    page,
    `<div id="switcher" data-axm="Switcher" data-axm-allocation="grow" style="--axm-start-measure:120px; width:180px">
    <div data-axm-atom="container"><div data-axm="Shelf"><span data-axm-atom style="width:110px">one</span><span data-axm-atom style="width:110px">two</span></div></div>
    <span data-axm-atom style="width:170px">other</span>
  </div>`,
    true,
  );
  const shelf = page.locator('[data-axm="Shelf"]');
  const parent = page.locator("#switcher");
  for (const outerFirst of [true, false]) {
    const registrations = await page.evaluateHandle(
      async ({ url, outerFirst }) => {
        const { registerAuthoredComposition } = (await import(
          url
        )) as typeof import("../../packages/layout/index.ts");
        const roots = [...document.querySelectorAll<HTMLElement>("[data-axm]")];
        if (!outerFirst) roots.reverse();
        const first = registerAuthoredComposition(roots[0]!);
        await new Promise<void>((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        );
        return [first, registerAuthoredComposition(roots[1]!)];
      },
      { url: dist + "index.js", outerFirst },
    );
    await expect(shelf).toHaveAttribute("tabindex", "0");
    for (const width of [650, 180, 650, 180]) {
      await parent.evaluate(
        (el, width) => (el.style.width = `${width}px`),
        width,
      );
      await expect(parent).toHaveAttribute(
        "data-axm-arrangement",
        width === 180 ? "column" : "row",
      );
      if (width === 180) await expect(shelf).toHaveAttribute("tabindex", "0");
      else await expect(shelf).not.toHaveAttribute("tabindex");
    }
    await registrations.evaluate((registrations) =>
      registrations.forEach((r) => r.dispose()),
    );
    await painted(shelf);
    await expect(shelf).not.toHaveAttribute("tabindex");
  }
});

test("a clipping frame can inset the focus ring and forced colors use Highlight", async ({
  page,
}) => {
  await fixture(
    page,
    `<style>.clip {overflow:hidden} .clip axiomatic-scroll {outline-offset:-2px}</style>
    <input><div class="clip"><axiomatic-scroll style="width:90px"><div style="width:200px">text</div></axiomatic-scroll></div>
    <span style="color:Highlight; forced-color-adjust:none">reference</span>`,
  );
  await load(page);
  const port = page.locator("axiomatic-scroll");
  await page.locator("input").focus();
  await page.keyboard.press("Tab");
  await expect(port).toHaveCSS("outline-offset", "-2px");
  await page.emulateMedia({ forcedColors: "active" });
  if (
    await page.evaluate(() => matchMedia("(forced-colors: active)").matches)
  ) {
    const highlight = await page
      .locator("span")
      .evaluate((el) => getComputedStyle(el).color);
    await expect(port).toHaveCSS("outline-color", highlight);
  }
});

test("a nested table can resize without changing the scrollport or its direct child", async ({
  page,
}) => {
  await fixture(
    page,
    `<style>table {width: 80px}</style><axiomatic-scroll style="width:120px"><div><table><tr><td>data</td></tr></table></div></axiomatic-scroll>`,
  );
  await load(page);
  const port = page.locator("axiomatic-scroll");
  const resize = (width: number) =>
    page.evaluate((width) => {
      const rule = document.querySelector("style")!.sheet!
        .cssRules[0] as CSSStyleRule;
      rule.style.width = `${width}px`;
    }, width);
  await expect(port).not.toHaveAttribute("tabindex");
  await resize(250);
  await expect(port).toHaveAttribute("tabindex", "0");
  await resize(80);
  await expect(port).not.toHaveAttribute("tabindex");
});
