import { resolve } from "node:path";
import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 800, height: 600 });
  await page.setContent(`
    <button id="save" type="button"
      style="position:fixed; left:240px; top:180px; width:120px; height:40px">
      Save
    </button>
    <button id="outside" type="button"
      style="position:fixed; left:20px; top:20px">
      Outside
    </button>
  `);
  await page.addStyleTag({ path: resolve("packages/core/src/base.css") });
  await page.addScriptTag({
    path: resolve("packages/core/browser/js-overlay.js")
  });
});

test("highlights a target, dims the rest, and shows a help bubble", async ({ page }) => {
  await page.evaluate(() => {
    window.spotlight = JSOverlay.createSpotlight(
      document.querySelector("#save"),
      "Cliquez ici",
      { duration: 0 }
    );
  });

  const layer = page.locator(".jso-spotlight-layer");
  const bubble = page.locator(".jso-spotlight-bubble");
  const ring = page.locator(".jso-spotlight-ring");
  await expect(layer).toBeVisible();
  await expect(bubble).toHaveText("Cliquez ici");
  await expect(page.locator("#save")).toHaveAttribute("aria-describedby", /.+/);

  const geometry = await page.evaluate(() => {
    const target = document.querySelector("#save").getBoundingClientRect();
    const hole = document.querySelector(".jso-spotlight-ring").getBoundingClientRect();
    const shade = document.querySelector(".jso-spotlight-shade").getBoundingClientRect();
    return {
      holeContainsTarget:
        hole.left <= target.left &&
        hole.top <= target.top &&
        hole.right >= target.right &&
        hole.bottom >= target.bottom,
      shadeCoversCorner: shade.width > 0 && shade.height > 0,
      ringWidth: hole.width
    };
  });
  expect(geometry.holeContainsTarget).toBe(true);
  expect(geometry.shadeCoversCorner).toBe(true);
  expect(geometry.ringWidth).toBeGreaterThan(120);
  await expect(ring).toBeVisible();
});

test("gray backdrop desaturates the page around the target", async ({ page }) => {
  await page.evaluate(() => {
    JSOverlay.createSpotlight(document.querySelector("#save"), {
      duration: 0,
      backdrop: "gray"
    });
  });
  const shade = page.locator(".jso-spotlight-shade").first();
  await expect(shade).toHaveAttribute("data-jso-backdrop", "gray");
  const filter = await shade.evaluate((element) => getComputedStyle(element).backdropFilter);
  expect(filter).toContain("grayscale");
});

test("the highlighted target stays clickable and can dismiss the spotlight", async ({ page }) => {
  await page.evaluate(() => {
    window.clicked = false;
    document.querySelector("#save").addEventListener("click", () => {
      window.clicked = true;
    });
    window.spotlight = JSOverlay.createSpotlight(
      document.querySelector("#save"),
      "Cliquez ici",
      { duration: 0 }
    );
  });

  await page.locator("#save").click();
  expect(await page.evaluate(() => window.clicked)).toBe(true);
  await expect(page.locator(".jso-spotlight-layer")).toHaveCount(1);
  expect(await page.evaluate(() => window.spotlight.isOpen())).toBe(false);
  await expect(page.locator(".jso-spotlight-layer")).toBeHidden();
});

test("backdrop clicks and Escape close the spotlight", async ({ page }) => {
  await page.evaluate(() => {
    window.spotlight = JSOverlay.createSpotlight(
      document.querySelector("#save"),
      "Cliquez ici",
      { duration: 0 }
    );
  });
  await page.locator(".jso-spotlight-shade").first().click({ position: { x: 4, y: 4 } });
  expect(await page.evaluate(() => window.spotlight.isOpen())).toBe(false);

  await page.evaluate(() => window.spotlight.open());
  await expect(page.locator(".jso-spotlight-layer")).toBeVisible();
  await page.keyboard.press("Escape");
  expect(await page.evaluate(() => window.spotlight.isOpen())).toBe(false);
});

test("a timer dismisses the spotlight unless the bubble is hovered", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-01-01T00:00:00Z") });
  await page.clock.pauseAt(new Date("2026-01-01T00:00:01Z"));
  await page.evaluate(() => {
    window.spotlight = JSOverlay.createSpotlight(
      document.querySelector("#save"),
      "Cliquez ici",
      { duration: 1000 }
    );
  });
  await expect(page.locator(".jso-spotlight-bubble")).toBeVisible();
  await page.clock.runFor(400);
  await page.locator(".jso-spotlight-bubble").dispatchEvent("pointerenter");
  await page.clock.runFor(2000);
  expect(await page.evaluate(() => window.spotlight.isOpen())).toBe(true);
  await page.locator(".jso-spotlight-bubble").dispatchEvent("pointerleave");
  await page.clock.runFor(599);
  expect(await page.evaluate(() => window.spotlight.isOpen())).toBe(true);
  await page.clock.runFor(1);
  expect(await page.evaluate(() => window.spotlight.isOpen())).toBe(false);
});

test("opening another spotlight closes the previous one", async ({ page }) => {
  await page.evaluate(() => {
    window.first = JSOverlay.createSpotlight(
      document.querySelector("#save"),
      "Premier",
      { duration: 0 }
    );
    window.second = JSOverlay.createSpotlight(
      document.querySelector("#outside"),
      "Second",
      { duration: 0 }
    );
  });
  expect(await page.evaluate(() => window.first.isOpen())).toBe(false);
  expect(await page.evaluate(() => window.second.isOpen())).toBe(true);
  await expect(page.locator(".jso-spotlight-bubble.jso-is-active")).toHaveText("Second");
});

test("the rest of the page is inert and unreachable by keyboard", async ({ page }) => {
  await page.evaluate(() => {
    window.outsideClicked = false;
    document.querySelector("#outside").addEventListener("click", () => {
      window.outsideClicked = true;
    });
    window.spotlight = JSOverlay.createSpotlight(
      document.querySelector("#save"),
      "Cliquez ici",
      { duration: 0 }
    );
  });

  await expect(page.locator("#outside")).toHaveAttribute("inert", "");
  await expect(page.locator("#save")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.locator("#outside")).not.toBeFocused();
  await page.locator("#outside").click({ force: true });
  expect(await page.evaluate(() => window.outsideClicked)).toBe(false);

  await page.keyboard.press("Escape");
  await expect(page.locator("#outside")).not.toHaveAttribute("inert");
});

test("the hole follows the target and closes when the target is removed", async ({ page }) => {
  await page.evaluate(() => {
    window.spotlight = JSOverlay.createSpotlight(
      document.querySelector("#save"),
      { duration: 0 }
    );
  });

  const before = await page.locator(".jso-spotlight-ring").evaluate(
    (ring) => ring.getBoundingClientRect().width
  );
  await page.locator("#save").evaluate((target) => {
    target.style.width = "220px";
  });
  await expect.poll(async () => page.locator(".jso-spotlight-ring").evaluate(
    (ring) => ring.getBoundingClientRect().width
  )).toBeGreaterThan(before);

  await page.locator("#save").evaluate((target) => target.remove());
  await expect.poll(() => page.evaluate(() => window.spotlight.isOpen())).toBe(false);
});

test("destroy removes the spotlight layer", async ({ page }) => {
  await page.evaluate(() => {
    window.spotlight = JSOverlay.createSpotlight(
      document.querySelector("#save"),
      "Cliquez ici",
      { duration: 0 }
    );
    window.spotlight.destroy();
  });
  await expect(page.locator(".jso-spotlight-layer")).toHaveCount(0);
  await expect(page.locator("#outside")).not.toHaveAttribute("inert");
});

test("none theme flattens the highlight ring", async ({ page }) => {
  await page.locator("#save").evaluate((target) => {
    target.style.borderRadius = "0px";
  });
  await page.evaluate(() => {
    JSOverlay.createSpotlight(document.querySelector("#save"), {
      duration: 0,
      theme: "none"
    });
  });
  const ring = page.locator(".jso-spotlight-ring");
  await expect(ring).toHaveCSS("border-radius", "0px");
  await expect(ring).toHaveCSS("border-top-color", "rgb(255, 255, 255)");
});

test("invalid spotlight options throw", async ({ page }) => {
  const errors = await page.evaluate(() => {
    const target = document.querySelector("#save");
    const messages = [];
    for (const options of [
      { duration: -1 },
      { highlightPadding: -2 },
      { offset: Number.NaN },
      { backdrop: "blur" },
      { message: "   " }
    ]) {
      try {
        JSOverlay.createSpotlight(target, options);
        messages.push("missing");
      } catch (error) {
        messages.push(error.message);
      }
    }
    return messages;
  });
  expect(errors[0]).toMatch(/duration/);
  expect(errors[1]).toMatch(/padding/);
  expect(errors[2]).toMatch(/offset/);
  expect(errors[3]).toMatch(/backdrop/);
  expect(errors[4]).toMatch(/message/);
});
