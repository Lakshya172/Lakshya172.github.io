// Run after the static build. CHROME_CHANNEL can also be set to msedge.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { chromium } from "playwright-core";
import AxeBuilder from "@axe-core/playwright";
import { once } from "node:events";
import { createServer } from "node:net";
import { build } from "../assets/js/gimbal.js";
// Face culling must never discard the visible side of a bevel or engraving.
for (const steps of [40, 64, 96, 128]) {
  const { vertices, indices, groups } = build(steps);
  for (const { solid, first, count } of groups) {
    if (!solid) continue;
    for (let i = first; i < first + count; i += 3) {
      const a = indices[i] * 7;
      const edge = (index) =>
        [0, 1, 2].map(
          (axis) => vertices[indices[index] * 7 + axis] - vertices[a + axis],
        );
      const [x, y, z] = edge(i + 1);
      const [u, v, w] = edge(i + 2);
      const facing =
        (y * w - z * v) * vertices[a + 3] +
        (z * u - x * w) * vertices[a + 4] +
        (x * v - y * u) * vertices[a + 5];
      // The revolution axis can produce zero-area triangles.
      assert(
        facing >= 0,
        "Inward triangle " + i / 3 + " at " + steps + " segments",
      );
    }
  }
}

const probe = createServer().listen(0, "127.0.0.1");
await once(probe, "listening");
const port = probe.address().port;
probe.close();
const base = "http://127.0.0.1:" + port + "/";
const server = spawn("python", [
  "-m",
  "http.server",
  String(port),
  "--bind",
  "127.0.0.1",
]);
const errors = [];
let browser;
try {
  browser = await chromium.launch({
    channel: process.env.CHROME_CHANNEL || "chrome",
    args: ["--enable-unsafe-swiftshader"],
  });
  const ctx = await browser.newContext({
    viewport: { width: 1440, height: 960 },
  });
  const p = await ctx.newPage();
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  p.on("response", (r) => {
    if (r.status() >= 400) errors.push(r.url());
  });
  const ids = {},
    links = [];
  mkdirSync("artifacts", { recursive: true });
  const shot = (name) => p.screenshot({ path: "artifacts/" + name + ".png" });
  const pages = ["index", "work", "about", "journal", "resume"];
  const routes = [...pages];
  for (const name of routes) {
    await p.goto(base + name + ".html");
    await p.waitForTimeout(650);
    assert.equal(await p.locator("h1").count(), 1);
    if (name === "journal") {
      const articles = await p
        .locator(".entry a")
        .evaluateAll((entries) =>
          entries.map((a) => a.getAttribute("href").replace(/\.html$/, "")),
        );
      assert.equal(articles.length, 8);
      assert.equal(new Set(articles).size, articles.length);
      routes.push(...articles);
    } else if (!pages.includes(name)) {
      assert.equal(await p.locator(".reading nav a").count(), 3);
      assert.equal(await p.locator(".reading pre").count(), 1);
      assert(await p.locator('.sources a[href^="https://"]').count());
      assert(await p.locator(".next a").isVisible());
    }
    const route = name + ".html";
    ids[route] = await p
      .locator("[id]")
      .evaluateAll((nodes) => nodes.map((el) => el.id));
    assert.equal(ids[route].length, new Set(ids[route]).size);
    links.push(
      ...(await p
        .locator("a")
        .evaluateAll((nodes) => nodes.map((a) => a.href))),
    );
    const audit = await new AxeBuilder({ page: p }).analyze();
    assert.deepEqual(
      audit.violations.map((x) => [x.id, x.nodes[0].target]),
      [],
    );
    if (name === "index")
      assert(
        ["ultra", "high", "balanced", "low"].includes(
          await p.locator(".stage").getAttribute("data-quality"),
        ),
      );
    await shot(name);
    await p.click(".theme");
    await p.waitForTimeout(650);
    assert.equal(await p.locator("html").getAttribute("data-theme"), "light");
    await shot(name + "-light");
    const auditLight = await new AxeBuilder({ page: p }).analyze();
    assert.deepEqual(
      auditLight.violations.map((v) => [v.id, v.nodes[0].target]),
      [],
    );
    await p.click(".theme");
    await p.waitForTimeout(450);
    for (const lab of await p.locator(".lab").all()) {
      await lab.locator("input").first().focus();
      await p.keyboard.press("ArrowRight");
      assert(await lab.locator("p.s2").isVisible());
      await p.keyboard.press("ArrowLeft");
    }
    await p.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
    if (name === "work") {
      for (const el of await p.locator(".case").all()) {
        await el.scrollIntoViewIfNeeded();
        for (const step of await el.locator("summary").all()) {
          if (!(await step.evaluate((node) => node.parentElement.open)))
            await step.click();
          assert.equal(await el.locator("details[open]").count(), 1);
          assert(await el.locator("details[open] p").isVisible());
        }
      }
      await p.goto(base + "work.html#rinky");
      await p.waitForTimeout(950);
      await shot("case");
      await p.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    }
    for (const width of [
      2560, 1920, 1366, 1280, 1024, 820, 768, 540, 480, 414, 390, 375, 360, 320,
      1440,
    ]) {
      await p.setViewportSize({
        width,
        height: width <= 390 ? 844 : width === 1366 ? 768 : 960,
      });
      await p.waitForTimeout(100);
      assert(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        name + width,
      );
      await p.click(".theme");
      assert(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        name + " light " + width,
      );
      await p.click(".theme");
      if (width === 390) {
        await shot(name + "-mobile");
        await p.click(".theme");
        await p.waitForTimeout(600);
        await shot(name + "-mobile-light");
        await p.click(".theme");
        await p.click("#menu");
        assert(await p.locator("#nav-links").isVisible());
        await p.keyboard.press("Escape");
        assert(!(await p.locator("#nav-links").isVisible()));
      }
    }
    console.log(name, "layout, menu and axe passed");
  }
  for (const href of new Set(links)) {
    if (!href.startsWith(base)) continue;
    const [file, hash] = href.slice(base.length).split("#");
    assert(existsSync(file), file);
    if (hash) assert(ids[file].includes(hash), href);
  }
  // A single feathered matte must mask the document behind the compact controls.
  for (const width of [390, 1366]) {
    await p.setViewportSize({ width, height: 768 });
    await p.goto(base);
    const scroll = async (top) =>
      p.evaluate((top) => scrollTo({ top, behavior: "instant" }), top);
    assert.equal(
      await p
        .locator("header")
        .evaluate((el) => getComputedStyle(el).backgroundColor),
      "rgba(0, 0, 0, 0)",
    );
    await scroll(600);
    await p.waitForSelector("header.compact");
    await p.locator("#nav-links").waitFor({ state: "hidden" });
    await p.waitForFunction(
      () => {
        const cover = getComputedStyle(
          document.querySelector("header"),
          "::before",
        );
        return (
          cover.opacity === "1" &&
          cover.maskImage !== "none" &&
          cover.backdropFilter === "none"
        );
      },
      null,
      { timeout: 3000 },
    );
    for (const el of [".brand img", ".tools .small", "#menu"])
      assert(await p.locator(el).isVisible());
    await p.locator("#menu").press("Enter");
    await p.locator("#nav-links a").first().waitFor();
    await p.keyboard.press("Escape");
    await scroll(450);
    assert(await p.locator("header.compact").count());
    await scroll(0);
    await p.waitForSelector("header:not(.compact)");
    if (width > 740) await p.locator("#nav-links").waitFor();
  }
  // Distant sections may be skipped for an ordinary load, but hashes need
  // exact sizes for every preceding section, even after repeated navigation.
  for (const width of [390, 1366]) {
    await p.setViewportSize({ width, height: 844 });
    await p.goto(base + "work.html#rinky");
    await p.evaluate(() => document.fonts.ready);
    for (const id of ["rinky", "cartograph", "pratibimb"]) {
      if (id !== "rinky") await p.goto(base + "work.html#" + id);
      // A second fragment jump can cancel the first native smooth scroll
      // if we navigate again as soon as it gets within a pixel of its goal.
      await p.waitForFunction(
        async (key) => {
          const section = document.getElementById(key);
          const padding = parseFloat(
            getComputedStyle(document.documentElement).scrollPaddingTop,
          );
          if (
            !section ||
            Math.abs(section.getBoundingClientRect().top - padding) > 0.51
          )
            return false;
          const y = scrollY;
          await new Promise((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(resolve)),
          );
          return (
            scrollY === y &&
            Math.abs(section.getBoundingClientRect().top - padding) <= 0.51
          );
        },
        id,
        { timeout: 8000 },
      );
    }
  }
  // Check before the first click, since automation can scroll clipped buttons into view.
  const laptop = await browser.newPage();
  for (const [width, height] of [
    [1536, 825],
    [1440, 770],
    [1366, 645],
    [1280, 720],
    [1024, 600],
  ]) {
    await laptop.setViewportSize({ width, height });
    await laptop.goto(base + "index.html");
    await laptop.locator(".explore").waitFor({ timeout: 5000 });
    await laptop.evaluate(() => document.fonts.ready);
    for (const selector of [".pause", ".explore"]) {
      const box = await laptop.locator(selector).boundingBox();
      assert(
        box && box.y >= 0 && box.y + box.height <= height - 20,
        selector + " clipped on first load at " + width + "x" + height,
      );
    }
    assert.equal(await laptop.evaluate(() => scrollY), 0);
  }
  await laptop.close();
  console.log("First-load hero controls passed");
  // Keep the startup frame visible even when the renderer is delayed.
  const cold = await browser.newPage();
  await cold.addInitScript(() => {
    const send = Worker.prototype.postMessage;
    window.framesSent = 0;
    Worker.prototype.postMessage = function (message, ...args) {
      if (message?.size) window.framesSent++;
      return send.call(this, message, ...args);
    };
  });
  let resume;
  const blocked = new Promise((resolve) => {
    resume = resolve;
  });
  await cold.route("**/core-worker.js*", async (route) => {
    await blocked;
    await route.continue();
  });
  await cold.goto(base, { waitUntil: "domcontentloaded" });
  await cold.locator(".explore").waitFor();
  await cold.evaluate(async () => {
    const image = new Image();
    image.src = document.querySelector('link[as="image"]').href;
    await image.decode();
  });
  assert(
    await cold
      .locator(".stage")
      .evaluate((el) =>
        getComputedStyle(el, "::after").backgroundImage.includes(
          "quantum.webp",
        ),
      ),
  );
  assert.equal(await cold.locator(".stage canvas").count(), 0);
  resume();
  await cold.waitForSelector(".stage[data-drawn] canvas");
  await cold.locator(".explore").evaluate(async (button) => {
    for (let i = 0; i < 31; i++) {
      button.click();
      await new Promise((resolve) => setTimeout(resolve, 52));
    }
  });
  await cold.waitForSelector("figure[data-ready]", { timeout: 4000 });
  await cold.locator(".layers button").last().click();
  await cold.waitForTimeout(1800);
  const stopped = await cold.evaluate(() => window.framesSent);
  assert(stopped > 0);
  await cold.waitForTimeout(400);
  assert.equal(await cold.evaluate(() => window.framesSent), stopped);
  await cold.keyboard.press("Escape");
  await cold.waitForFunction(
    (previous) => window.framesSent > previous,
    stopped,
    { timeout: 3000 },
  );
  await cold.close();
  console.log("Startup frame, rapid reversal and inspection suspension passed");
  // A swipe through the model must leave the page in control of scrolling.
  const phone = await browser.newPage({
    viewport: { width: 360, height: 800 },
    isMobile: true,
    hasTouch: true,
  });
  await phone.goto(base);
  const model = phone.locator(".stage[data-drawn]");
  await model.waitFor();
  await model.evaluate((el) =>
    el.scrollIntoView({ block: "center", behavior: "instant" }),
  );
  const bounds = await model.boundingBox();
  assert(bounds);
  const cdp = await phone.context().newCDPSession(phone);
  const initial = await phone.evaluate(() => scrollY);
  for (let i = 0; i < 10; i++) {
    await cdp.send("Input.dispatchTouchEvent", {
      type: i === 0 ? "touchStart" : "touchMove",
      touchPoints: [
        {
          x: bounds.x + bounds.width / 2,
          y: bounds.y + bounds.height * 0.7 - i * 10,
        },
      ],
    });
    await phone.waitForTimeout(24);
  }
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
  await phone.waitForFunction((y) => scrollY > y + 30, initial, {
    timeout: 3000,
  });
  assert(await phone.locator("#workflow").isHidden());
  await model.tap();
  await phone.locator("figure[data-ready]").waitFor({ timeout: 3500 });
  await model.tap();
  assert(await phone.locator("#workflow").isHidden());
  await phone.close();
  console.log("Native touch scrolling and model activation passed");
  // A returning visitor can have the old particle scripts in a fresh cache.
  // Simulate stale, unversioned URLs while allowing the new build through.
  const revisit = await browser.newPage({
    viewport: { width: 1580, height: 855 },
  });
  await revisit.addInitScript(() =>
    localStorage.setItem("portfolio-theme", "light"),
  );
  await revisit.route(
    /\/assets\/(?:js\/(?:site|sculpture|core-worker|gimbal|core|workflow)\.js|css\/site\.css)$/,
    (route) =>
      route.fulfill({ contentType: "text/plain", body: "stale asset" }),
  );
  const requests = new Set();
  revisit.context().on("request", (r) => {
    if (r.url().includes("/assets/")) requests.add(new URL(r.url()));
  });
  await revisit.goto(base + "index.html");
  for (let visit = 0; visit < 2; visit++) {
    if (visit) await revisit.reload();
    await revisit
      .locator(".stage[data-quality] canvas")
      .waitFor({ timeout: 5000 });
    const version = await revisit.evaluate(
      () => new URL(document.querySelector("script[type=module]").src).search,
    );
    for (const u of requests) assert.equal(u.search, version, u.href);
    assert.match(version, /^\?v=[a-f0-9]+$/);
    assert.equal(
      await revisit.locator("link[rel=stylesheet]").getAttribute("href"),
      "assets/css/site.css" + version,
    );
    assert.equal(
      await revisit.locator("html").getAttribute("data-theme"),
      "light",
    );
    assert.notEqual(
      await revisit.locator(".stage").getAttribute("data-quality"),
      "fallback",
    );
    await revisit.locator(".explore").click();
    await revisit.locator("figure[data-ready]").waitFor({ timeout: 4000 });
  }
  await revisit.close();
  console.log("Cached hero regression passed");
  // Delayed messages from a previous worker must not replace the active canvas.
  for (const failure of ["failed", "no-init", "no-ack", "restart"]) {
    const probe = await browser.newPage();
    let starts = 0;
    await probe.route("**/core-worker.js*", async (route) => {
      starts++;
      if (failure === "restart" && starts === 2) return route.continue();
      const script =
        failure === "no-init"
          ? "self.onmessage=()=>{}"
          : failure === "no-ack"
            ? 'self.onmessage=e=>{if(e.data instanceof OffscreenCanvas)postMessage("ready")}'
            : failure === "restart"
              ? 'throw Error("simulated startup error")'
              : 'self.onmessage=()=>postMessage("failed")';
      await route.fulfill({ contentType: "text/javascript", body: script });
    });
    await probe.goto(base);
    if (failure === "no-ack" || failure === "no-init") {
      await probe.locator(".explore").click();
      await probe.locator(".pause").click();
      await probe.locator(".run").click();
      assert.equal(await probe.locator(".stage[data-drawn]").count(), 0);
    }
    const expected = failure === "restart" ? "worker" : "direct";
    await probe
      .locator('.stage[data-renderer="' + expected + '"][data-drawn] canvas')
      .waitFor({ timeout: 11500 });
    assert.equal(starts, failure === "failed" ? 1 : 2);
    if (failure.startsWith("no-")) {
      await probe.waitForSelector("figure[data-ready]", { timeout: 4500 });
      assert.equal(
        await probe.locator('.layers [aria-pressed="true"]').innerText(),
        "Inference",
      );
    }
    await probe.close();
  }
  console.log(
    "Worker rejection, watchdogs, bounded restart and direct recovery passed",
  );
  const flow = await browser.newPage();
  await flow.goto(base);
  await flow.waitForSelector(".stage[data-drawn]");
  await flow.locator(".explore").click();
  await flow.locator(".pause").click();
  for (let index = 0; index < 5; index++)
    await flow.selectOption("#workflow select", { index });
  await flow.click(".run");
  await flow.click(".theme");
  await flow.waitForSelector("figure[data-ready]");
  assert.equal(
    await flow.locator('.layers [aria-pressed="true"]').innerText(),
    "REST API",
  );
  await flow.keyboard.press("Escape");
  await flow.waitForTimeout(200);
  await flow.click(".pause");
  await flow.click(".explore");
  await flow.keyboard.press("Escape");
  assert(await flow.locator("#workflow").isHidden());
  await flow.click(".pause");
  await flow.reload();
  await flow.waitForSelector('.pause[data-paused="true"]');
  await flow.close();
  const navPage = await browser.newPage({
    viewport: { width: 390, height: 840 },
    isMobile: true,
    hasTouch: true,
  });
  await navPage.goto(base);
  await navPage.evaluate(() => scrollTo({ top: 640, behavior: "instant" }));
  await navPage.waitForSelector("header.compact");
  await navPage.tap("#menu");
  await navPage.tap("#nav-theme");
  await navPage.tap("#nav-motion");
  assert.equal(
    await navPage.locator("#menu").getAttribute("aria-expanded"),
    "true",
  );
  await navPage.keyboard.press("Escape");
  assert(
    await navPage
      .locator("#menu")
      .evaluate((el) => el === document.activeElement),
  );
  for (const name of routes) {
    await navPage.goto(base + name + ".html");
    await navPage.waitForSelector('html.quiet[data-theme="light"]');
    assert.equal(
      await navPage.locator(".still").getAttribute("aria-pressed"),
      "true",
    );
    assert.equal(
      await navPage.locator(".theme").getAttribute("aria-pressed"),
      "true",
    );
  }
  await navPage.goBack();
  await navPage.reload();
  assert(await navPage.locator('html.quiet[data-theme="light"]').count());
  await navPage.goto(base + "resume.html");
  const [download] = await Promise.all([
    navPage.waitForEvent("download"),
    navPage.click(".btn[download]"),
  ]);
  assert(
    readFileSync(await download.path()).equals(
      readFileSync("assets/files/lakshya-agarwal-resume.pdf"),
    ),
  );
  await navPage.setViewportSize({ width: 840, height: 390 });
  await navPage.goto(base);
  await navPage.waitForSelector(".stage[data-drawn]");
  await navPage.click(".explore");
  await navPage.waitForSelector("figure[data-ready]");
  await navPage.setViewportSize({ width: 320, height: 740 });
  await navPage.locator("figure").scrollIntoViewIfNeeded();
  assert(
    await navPage.locator(".quantum").evaluate((f) => {
      const r = f.getBoundingClientRect();
      return [...f.querySelectorAll("button,select,.explanation")].every(
        (el) => {
          const box = el.getBoundingClientRect();
          return (
            box.left >= r.left - 1 &&
            box.right <= r.right + 1 &&
            box.bottom <= r.bottom + 1
          );
        },
      );
    }),
  );
  await navPage.close();
  console.log(
    "Interrupted playback, menu, preferences, download and orientation passed",
  );
  // Exercise the direct GL path too. The page loop above exercised the worker.
  await p.addInitScript(() => {
    window.Worker = undefined;
  });
  await p.goto(base);
  await p.mouse.move(870, 450);
  const canvas = p.locator("canvas");
  await canvas.waitFor({ timeout: 5000 });
  const toggle = p.locator(".explore");
  const ready = p.locator("figure[data-ready]");
  await toggle.focus();
  await p.keyboard.press("Enter");
  await p.waitForTimeout(310);
  await p.keyboard.press("Space");
  assert.equal(await toggle.getAttribute("aria-expanded"), "false");
  await p.waitForTimeout(450);
  const box = await p.locator(".stage").boundingBox();
  assert(box);
  await p.mouse.move(box.x + 80, box.y + 100);
  await p.mouse.down();
  await p.mouse.move(box.x + 145, box.y + 100, { steps: 6 });
  await p.mouse.up();
  assert.equal(await toggle.getAttribute("aria-expanded"), "false");
  await p.locator(".stage").click();
  await ready.waitFor();
  assert.equal(await p.locator(".layers button").count(), 5);
  await p.locator(".layers button").nth(2).click();
  assert.match(await p.locator(".explanation").innerText(), /database/);
  await p.keyboard.press("Escape");
  assert(await toggle.evaluate((el) => el === document.activeElement));
  await p.waitForTimeout(1250);
  const perf = await p.evaluate(async () => {
    const gl = document.querySelector("canvas").getContext("webgl2");
    let draws = 0;
    const draw = gl.drawElementsInstanced.bind(gl);
    gl.drawElementsInstanced = (...args) => {
      draws++;
      draw(...args);
    };
    const times = [];
    await new Promise((done) =>
      requestAnimationFrame(function tick(t) {
        times.push(t);
        if (t - times[0] < 900) requestAnimationFrame(tick);
        else done();
      }),
    );
    const active = draws;
    await new Promise((resolve) => setTimeout(resolve, 800));
    document.querySelector(".pause").click();
    await new Promise((resolve) => setTimeout(resolve, 200));
    const settled = draws;
    await new Promise((resolve) => setTimeout(resolve, 250));
    return {
      idleDraws: draws - settled,
      frames: times.length,
      elapsed: times.at(-1) - times[0],
      draws: active,
      width: gl.drawingBufferWidth,
      error: gl.getError(),
    };
  });
  console.log("Motion sample", perf);
  assert.equal(perf.error, 0);
  assert.equal(perf.idleDraws, 0);
  assert(perf.draws > 0);
  await p.click(".pause");

  await toggle.click();
  await ready.waitFor();
  const layer = p.locator('.layers button[aria-pressed="true"]');
  await p.locator(".layers button").nth(3).click();
  assert.equal(await layer.innerText(), "Execution");
  await p.locator("figure").screenshot({ path: "artifacts/core.png" });
  for (let index = 1; index <= 4; index++) {
    await p.locator("#workflow select").selectOption({ index });
    await p.locator(".layers button").last().click();
    assert.equal(await layer.count(), 1);
    assert((await p.locator(".explanation").innerText()).length > 15);
  }
  // Keep access to the original canvas while the 2D projection replaces it.
  const direct = await canvas.elementHandle();
  const loss = await direct.evaluateHandle((el) =>
    el.getContext("webgl2").getExtension("WEBGL_lose_context"),
  );
  await loss.evaluate((ext) => ext.loseContext());
  await p
    .locator('[data-quality="fallback"] canvas')
    .waitFor({ timeout: 4000 });
  assert.equal(
    await p.locator(".stage").getAttribute("data-fallback"),
    "context",
  );
  await p.locator(".layers button").first().click();
  await p.waitForTimeout(200);
  await loss.evaluate((ext) => ext.restoreContext());
  await p
    .locator('.stage:not([data-quality="fallback"]) canvas')
    .waitFor({ timeout: 4000 });
  assert.equal(await layer.innerText(), "Request");
  await p.emulateMedia({ reducedMotion: "reduce" });
  await p.locator(".pause").waitFor({ state: "hidden", timeout: 3500 });
  assert(await canvas.isVisible());
  await p.locator(".run").click();
  assert.equal(await layer.innerText(), "REST API");
  await p.keyboard.press("Escape");
  assert(await p.locator("#workflow").isHidden());
  await p.click('a[href="#work"]');
  await shot("selected");
  await p.click('a[href="work.html#eligicore"]');
  assert(p.url().endsWith("#eligicore"));
  await p.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
  await p.click(".theme");
  await p.goto(base + "about.html");
  assert.equal(await p.locator(".theme").getAttribute("aria-pressed"), "true");
  const fallback = await browser.newPage({
    javaScriptEnabled: false,
    viewport: { width: 390, height: 844 },
  });
  await fallback.goto(base);
  assert(await fallback.locator("h1").isVisible());
  assert(await fallback.locator("#nav-links").isVisible());
  const noGpu = await browser.newPage();
  await noGpu.addInitScript(() => {
    window.Worker = undefined;
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      return type === "webgl2" ? null : original.call(this, type, ...args);
    };
  });
  await noGpu.goto(base);
  await noGpu.mouse.move(100, 100);
  await noGpu
    .locator('[data-quality="fallback"] canvas')
    .waitFor({ timeout: 4000 });
  assert.equal(
    await noGpu.locator(".stage").getAttribute("data-fallback"),
    "unsupported",
  );
  await noGpu.screenshot({ path: "artifacts/fallback.png" });
  await noGpu.locator(".explore").click();
  await noGpu.locator("figure[data-ready]").waitFor();
  await noGpu.locator(".layers button").last().click();
  assert.match(await noGpu.locator(".explanation").innerText(), /permissions/);
  assert.deepEqual(errors, []);
  console.log("Links, graphics and fallback checks passed");
} finally {
  await browser?.close();
  server.kill();
}
