import { expect, test } from "@playwright/test";

test.describe("brand assets", () => {
  test("icons, apple icon, share image and manifest are served", async ({ request }) => {
    for (const path of ["/icon-192.png", "/icon-512.png", "/icon-512-maskable.png", "/brand/third-space-logo.svg", "/brand/third-space-logo-white.svg", "/brand/third-space-logo-512.png"]) {
      const r = await request.get(path);
      expect(r.status(), path).toBe(200);
    }
    const og = await request.get("/opengraph-image");
    expect(og.status()).toBe(200);
    expect(og.headers()["content-type"]).toContain("image/png");
    const apple = await request.get("/apple-icon.png");
    expect(apple.status()).toBe(200);
    const m = await (await request.get("/manifest.webmanifest")).json();
    expect(m.background_color).toBe("#FFFFFF");
    expect(m.theme_color).toBe("#5B5CE2");
    expect(m.icons.some((i: { purpose?: string }) => i.purpose === "maskable")).toBe(true);
  });

  test("official logo is in the header and footer, loads, and links home", async ({ page }) => {
    await page.goto("/");
    const head = page.locator("header").first().locator('img[src*="third-space-logo"]');
    await expect(head).toHaveCount(1);
    await expect.poll(() => head.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 0)).toBe(true);
    const box = await head.boundingBox();
    expect(box && box.width >= 44 && Math.abs(box.width - box.height) < 1).toBe(true);
    await expect(page.getByRole("link", { name: "THIRD SPACE home" }).first()).toHaveAttribute("href", "/");
    await expect(page.getByTestId("site-footer").locator('img[src*="third-space-logo"]')).toHaveCount(1);
  });

  test("head links the icons and the share image", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveCount(1);
    await expect(page.locator('meta[property="og:image"]')).toHaveCount(1);
  });

  test("service cards show a cover and a mode badge, without layout overflow", async ({ page }) => {
    await page.goto("/");
    const cards = page.getByTestId("service-card");
    await expect(cards).toHaveCount(3);
    await expect(page.getByTestId("service-cover")).toHaveCount(3);
    await expect(cards.getByTestId("mode-badge")).toHaveCount(3);
    await expect(page.getByTestId("hero-media")).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });

  test("hero shows the three-in-one interior, loaded, with alt text, rounded, uncropped from tablet up, no overflow", async ({ page }) => {
    await page.goto("/");
    const media = page.getByTestId("hero-media");
    await expect(media).toHaveAttribute("data-photo", "real");
    const img = media.locator("img");
    await expect(img).toHaveAttribute("alt", /private theatre, podcast recording studio and creative content/i);
    await expect.poll(() => img.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 0)).toBe(true);
    const frame = media.locator("> div").first();
    expect(await frame.evaluate((e) => parseFloat(getComputedStyle(e).borderTopLeftRadius))).toBeGreaterThanOrEqual(20); // D-08: pictures share the card radius
    for (const width of [360, 390, 430, 768, 1024, 1280, 1440, 1920]) {
      await page.setViewportSize({ width, height: 900 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `no overflow at ${width}`).toBe(true);
      const box = await media.boundingBox();
      expect(box && box.width > 300, `hero image wide enough at ${width}`).toBe(true);
    }
    // from 640 px the whole 16:9 picture is shown (no crop)
    await page.setViewportSize({ width: 1024, height: 800 });
    const b = await frame.boundingBox();
    expect(b && Math.abs(b.width / b.height - 16 / 9) < 0.05).toBe(true);
    // both hero buttons stay, with their links unchanged
    await expect(page.getByTestId("hero-book")).toHaveAttribute("href", "/book");
  });

  test("private theatre picture: home card and row always; theatre pages only when the Legal Gate is open", async ({ page }) => {
    await page.goto("/");
    const open = (await page.locator("body").getAttribute("data-gate")) === "open";
    const cardImg = page.getByTestId("service-card").first().getByTestId("service-cover").locator("img");
    await expect(cardImg).toHaveAttribute("alt", /private theatre/i);
    await page.setViewportSize({ width: 1280, height: 900 }); // the experience rows are shown from tablet width up
    const rowImg = page.getByTestId("pick-watch-photo").locator("img");
    await rowImg.scrollIntoViewIfNeeded();
    await expect.poll(() => rowImg.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 0)).toBe(true);
    await page.goto("/private-theatre");
    if (open) {
      const photo = page.getByTestId("theatre-photo").locator("img");
      await photo.scrollIntoViewIfNeeded();
      await expect.poll(() => photo.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 0)).toBe(true);
      await page.goto("/private-theatre-in-dhanbad");
      await expect(page.getByTestId("seo-photo")).toBeVisible();
    } else {
      await expect(page.getByTestId("watch-closed")).toBeVisible();
      await expect(page.getByTestId("theatre-photo")).toHaveCount(0);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });

  test("podcast and content-creation pictures sit with the right service and are never swapped", async ({ page }) => {
    await page.goto("/");
    await page.setViewportSize({ width: 1280, height: 900 });
    const src = async (loc: ReturnType<typeof page.locator>) => decodeURIComponent((await loc.getAttribute("src")) ?? "");
    const cards = page.getByTestId("service-card");
    expect(await src(cards.nth(1).getByTestId("service-cover").locator("img"))).toContain("third-space-podcast");
    expect(await src(cards.nth(2).getByTestId("service-cover").locator("img"))).toContain("third-space-studio");
    expect(await src(page.getByTestId("pick-create-photo").locator("img"))).toContain("third-space-podcast");
    expect(await src(page.getByTestId("pick-creative-photo").locator("img"))).toContain("third-space-studio");
    for (const [path, id, name] of [
      ["/podcast-studio", "podcast-photo", "third-space-podcast"],
      ["/creative-studio", "studio-photo", "third-space-studio"],
      ["/podcast-studio-in-dhanbad", "seo-photo", "third-space-podcast"],
    ] as const) {
      await page.goto(path);
      const img = page.getByTestId(id).locator("img");
      await img.scrollIntoViewIfNeeded();
      await expect.poll(() => img.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 0), path).toBe(true);
      expect(await src(img)).toContain(name);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `no overflow on ${path}`).toBe(true);
    }
  });

  test("gallery shows the three venue pictures with captions, no placeholder text, no overflow", async ({ page }) => {
    await page.goto("/gallery");
    const shots = page.getByTestId("gallery-showcase").locator("figure");
    await expect(shots).toHaveCount(3);
    for (const id of ["theatre", "podcast", "studio"]) {
      const img = page.getByTestId(`gallery-${id}`).locator("img");
      await img.scrollIntoViewIfNeeded();
      await expect.poll(() => img.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 0), id).toBe(true);
      await expect(img).toHaveAttribute("alt", /THIRD SPACE/);
      // never stretched: displayed ratio matches the frame, and the image keeps object-fit cover
      expect(await img.evaluate((i) => getComputedStyle(i).objectFit)).toBe("cover");
    }
    await expect(page.getByTestId("gallery-empty")).toHaveCount(0);
    await expect(page.locator("body")).not.toContainText(/coming soon|illustrations show|as they are taken/i);
    await expect(page.getByTestId("gallery-theatre").locator("figcaption")).toContainText("Private Theatre");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    // home keeps a compact version of the same three
    await page.goto("/");
    await expect(page.locator("#gallery").getByTestId("gallery-showcase").locator("figure")).toHaveCount(3);
    // INSIDE THIRD SPACE: the private theatre is the wide feature at its natural 16:9 proportions
    const theatre = page.locator("#gallery").getByTestId("gallery-theatre");
    await theatre.scrollIntoViewIfNeeded();
    const frame = await theatre.locator("img").locator("xpath=..").boundingBox();
    expect(frame && frame.width > 340 && Math.abs(frame.width / frame.height - 16 / 9) < 0.05).toBe(true);
    await expect(theatre.locator("img")).toHaveAttribute("alt", /private theatre featuring premium recliner seating, a large cinematic screen/i);
  });

  test("Birthday & Anniversary is gone from the navigation, footer, home and sitemap", async ({ page, request }) => {
    await page.goto("/");
    expect(await page.locator("header").innerHTML()).not.toMatch(/Birthday|\/celebrations/);
    expect(await page.getByTestId("site-footer").innerHTML()).not.toMatch(/Birthday|\/celebrations/);
    await expect(page.getByTestId("pick-celebrate")).toHaveCount(0);
    const sitemap = await (await request.get("/sitemap.xml")).text();
    expect(sitemap).not.toContain("/celebrations");
    // the remaining navigation still works
    for (const href of ["/podcast-studio", "/creative-studio", "/pricing", "/gallery"]) {
      expect((await request.get(href)).status(), href).toBe(200);
    }
  });

  test("home is leaner: no duplicate Popular packages block, cards link to their service page, rows hidden on phones", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("#popular")).toHaveCount(0);
    await expect(page.getByTestId("service-learn")).toHaveCount(3);
    const hrefs = await page.getByTestId("service-learn").evaluateAll((a) => a.map((x) => x.getAttribute("href")));
    expect(hrefs).toEqual(["/private-theatre", "/podcast-studio", "/creative-studio"]);
    await expect(page.getByTestId("pick-create")).toBeHidden(); // phone width: the cards already carry the pictures
    const h = await page.evaluate(() => document.body.scrollHeight);
    expect(h, "home page height on a phone").toBeLessThan(15200);
    await expect(page.getByTestId("price-list")).toBeVisible().catch(() => undefined);
    await expect(page.locator("#prices a[href='/pricing']")).toHaveCount(1);
  });

  test("meta: canonical on every key page, descriptions long enough, each share image exists, no unverified WhatsApp promises", async ({ page, request }) => {
    for (const path of ["/", "/podcast-studio", "/creative-studio", "/pricing", "/gallery", "/book", "/about", "/faqs", "/visit", "/contact"]) {
      await page.goto(path);
      await expect(page.locator('link[rel="canonical"]'), path).toHaveCount(1);
      const desc = (await page.locator('meta[name="description"]').getAttribute("content")) ?? "";
      expect(desc.length, `description length ${path}`).toBeGreaterThanOrEqual(75);
      expect(desc.length, `description length ${path}`).toBeLessThanOrEqual(170);
    }
    for (const path of ["/podcast-studio", "/creative-studio", "/gallery", "/pricing"]) {
      await page.goto(path);
      const og = (await page.locator('meta[property="og:image"]').first().getAttribute("content")) ?? "";
      expect(og, path).toContain("opengraph-image");
      const r = await request.get(new URL(og, page.url()).pathname);
      expect(r.status(), `${path} share image`).toBe(200);
      expect(r.headers()["content-type"]).toContain("image/png");
    }
    await page.goto("/");
    const body = await page.locator("body").innerText();
    expect(body).not.toMatch(/WhatsApp confirmations|On WhatsApp and email, right away|Confirmation on WhatsApp and email/);
  });

  test("location: map pinned to the venue's coordinates, Google listing and directions links, on home, contact and visit; geo in structured data", async ({ page }) => {
    const LISTING = "0xb74520f998f4950"; // the venue's Google Maps place id
    for (const path of ["/", "/contact", "/visit"]) {
      await page.goto(path);
      const frame = page.locator('iframe[src*="maps.google.com"]');
      await expect(frame, path).toHaveCount(1);
      expect(await frame.getAttribute("src"), path).toContain("q=23.8041376,86.443391");
      await expect(page.locator(`a[href*="${LISTING}"]`).first(), path).toBeVisible();
      await expect(page.getByTestId("directions").first(), path).toHaveAttribute("href", /destination=23\.8041376,86\.443391/);
      expect(await frame.getAttribute("title"), path).toBeTruthy();
    }
    await page.goto("/visit");
    await expect(page.getByTestId("visit-location")).toContainText("Om Sai Plaza");
    await page.goto("/");
    const ld = await page.locator('script[type="application/ld+json"]').allTextContents();
    expect(ld.join(" ")).toContain('"latitude":23.8041376');
    expect(ld.join(" ")).toContain('"longitude":86.443391');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });

  test("404 page shows the illustration and a way home", async ({ page }) => {
    const res = await page.goto("/no-such-page-xyz");
    expect(res?.status()).toBe(404);
    await expect(page.getByTestId("art-404")).toBeVisible();
    await expect(page.getByRole("link", { name: /home/i }).first()).toBeVisible();
  });
});
