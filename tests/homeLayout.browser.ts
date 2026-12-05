import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { chromium, type Browser } from "playwright";
import postcss from "postcss";
import tailwind from "@tailwindcss/postcss";
import { afterAll, beforeAll, expect, it } from "vitest";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";
import AppShell from "@/components/AppShell";
import Background from "@/components/Background";

let browser: Browser;
let html: string;
const navigationUnavailable = () => { throw new Error("Static layout fixture cannot navigate"); };
const router = {
  back: navigationUnavailable, forward: navigationUnavailable,
  refresh: navigationUnavailable, hmrRefresh: navigationUnavailable,
  push: navigationUnavailable, replace: navigationUnavailable,
  prefetch: navigationUnavailable,
};

// Render the real homepage components and stylesheet in Chromium. This keeps
// layout checks independent of GitHub, Redis, telemetry and webfont downloads.
beforeAll(async () => {
  const css = await postcss([tailwind()]).process(
    await readFile(resolve("app/globals.css"), "utf8"),
    { from: resolve("app/globals.css") },
  );
  const font = (await readFile(resolve("app/fonts/BebasNeue-Regular.ttf"))).toString("base64");
  html = `<base href="http://gitfut.test/"><style>${css.css}
    @font-face { font-family: HomepageDisplay; src: url(data:font/ttf;base64,${font}); }
    :root { --font-bebas: HomepageDisplay; --font-inter: Arial; --font-jetbrains: monospace; }
  </style><style id="layout-still-frame">
    *, *::before, *::after { animation: none !important; transition: none !important; }
  </style>${renderToStaticMarkup(
    createElement("div", { className: "relative min-h-svh overflow-x-hidden text-ink" },
      createElement(Background),
      createElement(AppRouterContext.Provider, { value: router },
        createElement(AppShell, { stars: 2500, scoutCount: 1000000 }),
      ),
    ),
  )}`;
  browser = await chromium.launch({ headless: true });
}, 30000);

afterAll(async () => { await browser?.close(); });

it.each([
  [1920, 1080], [1440, 900], [1366, 768], [1280, 720],
  [1024, 600], [861, 600], [860, 600], [768, 1024],
  [540, 720], [412, 915], [390, 844], [375, 667], [360, 640],
  [320, 568], [844, 390], [640, 360], [568, 320], [600, 500],
  [1920, 600], [1440, 600], [1366, 600], [1280, 600],
  [1440, 550], [1280, 550], [1024, 540], [1440, 520],
  [2560, 1440], [2560, 1392], [1920, 937],
  [2560, 520], [1920, 501], [1440, 501],
])("homepage fits %i × %i without scrolling or clipping its content", async (width, height) => {
  const page = await browser.newPage({ viewport: { width, height } });
  try {
    await page.route("**/*", async (route) => {
      const url = new URL(route.request().url());
      if (url.origin === "http://gitfut.test" && /^\/(cards\/|badges\/|mascot\.webp$|count-underline\.svg$)/.test(url.pathname)) {
        await route.fulfill({ path: resolve("public", `.${url.pathname}`) });
      } else {
        await route.abort();
      }
    });
    await page.setContent(html);
    await page.evaluate(() => document.fonts.ready);
    const dimensions = await page.evaluate(() => ({
      width: document.documentElement.scrollWidth,
      height: document.documentElement.scrollHeight,
    }));
    expect(dimensions.width, "page width").toBeLessThanOrEqual(width);
    expect(dimensions.height, "page height").toBeLessThanOrEqual(height);

    for (const selector of [
      "h1", "main input", 'main button[type="submit"]',
      "main footer > div", ".gitfut-card-frame", ".home-mascot img",
      ".home-fixture", ".home-examples", ".home-proof",
    ]) {
      const bounds = await page.locator(selector).evaluateAll((elements) =>
        elements.map((element) => {
          const r = element.getBoundingClientRect();
          return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, height: r.height };
        }),
      );
      expect(bounds.length, selector).toBeGreaterThan(0);
      for (const r of bounds) {
        expect(r.height, selector).toBeGreaterThan(0);
        expect(r.top, selector).toBeGreaterThanOrEqual(0);
        expect(r.left, selector).toBeGreaterThanOrEqual(0);
        expect(r.bottom, selector).toBeLessThanOrEqual(height);
        expect(r.right, selector).toBeLessThanOrEqual(width);
      }
      if (selector === ".gitfut-card-frame" || selector === "main footer > div") {
        const supports = await page.locator(".home-screen ~ a").evaluateAll((elements) =>
          elements.map((el) => {
            const r = el.getBoundingClientRect();
            return { top: r.top, bottom: r.bottom, left: r.left, right: r.right };
          }),
        );
        for (const r of bounds) {
          for (const s of supports) {
            expect(r.right <= s.left || r.left >= s.right || r.bottom <= s.top || r.top >= s.bottom,
              `${selector} must not be covered by support links: ${JSON.stringify({ r, s })}`).toBe(true);
          }
        }
      }
    }
  } finally {
    await page.close();
  }
});

it.each([[2560, 1440], [1920, 937], [1440, 720], [390, 844]])(
  "homepage entrance does not add scroll at %i × %i",
  async (width, height) => {
    const page = await browser.newPage({ viewport: { width, height } });
    try {
      await page.route("**/*", (route) => route.abort());
      await page.setContent(html);
      await page.evaluate(() => document.fonts.ready);
      await page.locator("#layout-still-frame").evaluate((el) => el.remove());
      await page.evaluate(() => {
        document.getAnimations().forEach((animation) => {
          animation.pause();
          animation.currentTime = 0;
        });
      });
      const scrollHeight = await page.evaluate(() => document.documentElement.scrollHeight);
      expect(scrollHeight).toBeLessThanOrEqual(height);
    } finally {
      await page.close();
    }
  },
);
