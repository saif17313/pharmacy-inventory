import { expect, test } from "@playwright/test";

const screens = [
  { path: "/login", heading: "Sign in" },
  { path: "/signup", heading: "Create your account" },
] as const;

const widths = [
  { name: "390", width: 390, height: 844 },
  { name: "1440", width: 1440, height: 900 },
] as const;

for (const screen of screens) {
  for (const viewport of widths) {
    test(`${screen.path} renders at ${viewport.name}px without horizontal overflow`, async ({ page }, testInfo) => {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      const response = await page.goto(screen.path);
      expect(response?.status()).toBe(200);
      expect(new URL(page.url()).pathname).toBe(screen.path);

      const heading = page.getByRole("heading", { level: 1 });
      await expect(heading).toBeVisible();
      await expect(heading).toHaveText(screen.heading);

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow, "page must not scroll sideways").toBeLessThanOrEqual(0);

      const file = testInfo.outputPath(`${screen.path.slice(1)}-${viewport.name}.png`);
      await page.screenshot({ path: file, fullPage: true, animations: "disabled" });
      await testInfo.attach(`${screen.path.slice(1)}-${viewport.name}`, { path: file, contentType: "image/png" });
    });
  }
}
