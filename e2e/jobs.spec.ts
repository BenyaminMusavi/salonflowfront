import { expect, test } from "@playwright/test";

test("admin can edit the job delay and see the last run", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 860 });
  await page.addInitScript(() => localStorage.setItem("salon_flow_token_state", JSON.stringify({
    state: { isLoggedIn: true, token: { accessToken: "test", refreshToken: "test" } }, version: 0,
  })));
  const job = { key: "automatic-appointment-check-in", title: "ثبت رسیدن مشتری", enabled: true, version: 0,
    value: 15, minimum: 1, maximum: 1440, field: "دقیقه پس از شروع نوبت", processed: 3, errors: 0,
    finishedUtc: "2026-12-11T08:00:00Z", startedUtc: "2026-12-11T07:59:59Z" };
  await page.route("**/api/**", route => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/api/admin/jobs/" + job.key && route.request().method() === "PUT") {
      expect(route.request().postDataJSON()).toEqual({ enabled: true, value: 8, version: 0 });
      job.value = 8;
      job.version++;
      return route.fulfill({ status: 204 });
    }
    const data = path === "/api/auth/me" ? { isAdmin: true, memberships: [], userId: 1 }
      : path === "/api/admin/jobs" ? [job] : [];
    return route.fulfill({ json: { data } });
  });
  await page.goto("/admin/jobs");
  const card = page.getByRole("article").filter({ hasText: job.title });
  await expect(card).toContainText("موفق");
  await card.getByRole("button", { name: "ویرایش" }).click();
  await card.getByRole("spinbutton").fill("8");
  await card.getByRole("button", { name: "ذخیره" }).click();
  await expect(card.getByRole("status")).toContainText("ذخیره شد");
  await expect(card).toContainText("۸");
  expect(job.version).toBe(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});
