import { expect, test } from "@playwright/test";

test("reservation reads the verified deposit status instead of the callback query", async ({ page }) => {
  const id = "842bc9b1-5279-4cb6-8710-10f40b61a819";
  const attemptId = "317301af-82ef-4c93-9210-e78f89b83e23";
  let paid = false;
  const future = new Date(Date.now() + 60 * 60 * 1000).toISOString();

  await page.addInitScript(() => {
    localStorage.setItem("salon_flow_token_state", JSON.stringify({
      state: { isLoggedIn: true, token: { accessToken: "test", refreshToken: "test" } }, version: 0,
    }));
  });

  await page.route("**/api/**", async (route) => {
    const { pathname } = new URL(route.request().url());
    const respond = (data: unknown) => route.fulfill({ json: { data } });
    if (pathname === "/api/auth/me") return respond({ firstName: "مریم", lastName: "نمونه", memberships: [] });
    if (pathname === `/api/appointments/me/${id}`) {
      return respond({ id, numericId: 1, salonName: "سالن نمونه", status: 1, startTime: future, endTime: future,
        services: [], totalPrice: 300_000, totalDurationMinutes: 30 });
    }
    if (pathname === `/api/appointments/${id}/online-deposit`) {
      if (route.request().method() !== "GET") return route.abort();
      return respond({ status: paid ? "succeeded" : "unknown", attemptId, amount: 100_000,
        holdExpiresAt: paid ? null : future, depositPaid: paid });
    }
    if (pathname.endsWith("/dispute-policy")) {
      return respond({ terms: "مهلت ثبت اعتراض تا 72 ساعت پس از پایان خدمت است.", opensAt: future, closesAt: future });
    }
    if (pathname.endsWith("/digipay")) return respond({ available: false, displayName: null });
    if (pathname.endsWith("/unread-count")) return respond({ count: 0 });
    return route.fulfill({ status: 404, body: "" });
  });

  await page.goto(`/reservation/${id}?success=true&amount=1`);
  await expect(page.getByText("نتیجه پرداخت هنوز مشخص نیست.")).toBeVisible();
  await expect(page.getByText(/پرداخت بیعانه تأیید شد/)).toHaveCount(0);

  paid = true;
  await page.getByRole("button", { name: "بررسی دوباره وضعیت" }).click();
  await expect(page.getByText(/پرداخت بیعانه تأیید شد.*100,000 تومان/)).toBeVisible();
});
