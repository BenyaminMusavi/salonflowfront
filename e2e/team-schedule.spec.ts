import { expect, test } from "@playwright/test";

const salonPublicId = "53ebd522-24c6-425b-8cdc-8a76b58db76a";
const staffPublicId = "91308d6e-5448-4583-b614-3af55cad4c34";
const appointmentId = "6a1b508a-1d0c-47d6-ad56-c3ed4d44d861";

for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
  test(`team calendar and temporary hours at ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport);
    const membership = {
      salonId: 1, salonPublicId, salonName: "سالن نمونه", name: "سالن نمونه", roleName: "SalonOwner",
    };
    await page.addInitScript((entry) => {
      localStorage.setItem("salon_flow_token_state", JSON.stringify({
        state: { isLoggedIn: true, token: { accessToken: "test", refreshToken: "test" } }, version: 0,
      }));
      localStorage.setItem("salon_flow_salon_context", JSON.stringify({
        state: { memberships: [entry], lastSalonPublicId: entry.salonPublicId }, version: 0,
      }));
      sessionStorage.setItem("salon_flow_salon_context", JSON.stringify({
        salonId: entry.salonId, salonPublicId: entry.salonPublicId, salonName: entry.salonName,
      }));
    }, membership);

    let hasConflict = true;
    let writes = 0;
    let previewCount = 0;
    let overrides: { date: string; ranges: unknown[] }[] = [];
    await page.route("**/api/**", async (route) => {
      const { pathname, searchParams } = new URL(route.request().url());
      const respond = (data: unknown) => route.fulfill({ json: { data } });
      if (pathname === "/api/auth/me") return respond({ firstName: "مریم", memberships: [membership] });
      if (pathname.endsWith(`/salons/${salonPublicId}`)) return respond({ id: salonPublicId, name: membership.salonName });
      if (pathname.endsWith("/schedules/team")) {
        const date = searchParams.get("from");
        const start = `${date}T06:30:00Z`;
        const end = `${date}T07:00:00Z`;
        return respond([{
          staff: { publicId: staffPublicId, staffMemberId: 1, fullName: "پرسنل نمونه" },
          days: [{ date, isOff: false, ranges: [], appointmentsCount: 1,
            events: [{ kind: "appointment", start, end, appointmentPublicId: appointmentId, customerName: "مشتری نمونه" }] }],
        }]);
      }
      if (pathname.endsWith("/schedules/salon-overrides/preview")) {
        previewCount += 1;
        const request = route.request().postDataJSON();
        return respond(hasConflict ? [{
          appointmentPublicId: appointmentId, customerName: "مشتری متداخل",
          startTime: `${request.from}T07:00:00Z`, endTime: `${request.from}T07:30:00Z`,
        }] : []);
      }
      if (pathname.endsWith("/schedules/salon-overrides")) {
        if (route.request().method() === "PUT") {
          writes += 1;
          const request = route.request().postDataJSON();
          overrides = request.restoreWeekly ? [] : [{ date: request.from, ranges: request.ranges }];
          return respond([]);
        }
        return respond(overrides);
      }
      if (pathname.endsWith("/schedules/salon-weekly")) return respond({ isConfigured: false, days: [] });
      if (pathname.endsWith("/schedules/history")) return respond({ entries: [], nextBeforeId: null });
      if (pathname.endsWith("/unread-count")) return respond({ count: 0 });
      return respond([]);
    });

    await page.goto("/dashboard/schedules");
    const calendar = page.getByRole("region", { name: "تقویم کاری", exact: true });
    await expect(calendar.getByRole("button", { name: "هفتگی", exact: true })).toHaveAttribute("aria-pressed", "true");
    await calendar.getByRole("button", { name: "روزانه", exact: true }).click();
    await calendar.getByRole("combobox", { name: "فیلتر پرسنل" }).selectOption(staffPublicId);
    await expect(calendar.getByRole("link", { name: /مشتری نمونه/ })).toBeVisible();
    await calendar.getByRole("button", { name: "ماهانه", exact: true }).click();
    await expect(calendar.getByRole("button", { name: "ماهانه", exact: true })).toHaveAttribute("aria-pressed", "true");

    await page.getByRole("button", { name: "افزودن ساعات موقت" }).click();
    await page.getByRole("button", { name: "ذخیره ساعات موقت" }).click();
    await expect(page.getByText(/مشتری متداخل/)).toBeVisible();
    expect(writes).toBe(0);

    hasConflict = false;
    await page.getByRole("button", { name: "ذخیره ساعات موقت" }).click();
    await expect(page.getByRole("button", { name: "بازگرداندن برنامه عادی", exact: true })).toBeVisible();
    await page.getByRole("button", { name: "بازگرداندن برنامه عادی", exact: true }).click();
    await page.getByRole("button", { name: "تأیید بازگشت به برنامه عادی" }).click();
    await expect(page.getByRole("button", { name: "بازگرداندن برنامه عادی", exact: true })).toHaveCount(0);
    expect(writes).toBe(2);
    expect(previewCount).toBe(3);
    expect(await calendar.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBeTruthy();
  });
}
