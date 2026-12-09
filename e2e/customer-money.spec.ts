import { expect, test } from "@playwright/test";

test("returning from the gateway and reloading only read the verified deposit status", async ({ page, baseURL }) => {
  const id = "842bc9b1-5279-4cb6-8710-10f40b61a819";
  const attemptId = "317301af-82ef-4c93-9210-e78f89b83e23";
  let paymentStatus: "unknown" | "failed" | "succeeded" = "unknown";
  let paymentWrites = 0;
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
      if (route.request().method() !== "GET") {
        paymentWrites += 1;
        return route.abort();
      }
      return respond({ status: paymentStatus, attemptId, amount: 100_000,
        holdExpiresAt: paymentStatus === "unknown" ? future : null, depositPaid: paymentStatus === "succeeded" });
    }
    if (pathname === "/api/appointments/me") return respond({ items: [], totalCount: 0 });
    if (pathname.endsWith("/dispute-policy")) {
      return respond({ terms: "مهلت ثبت اعتراض تا 72 ساعت پس از پایان خدمت است.", opensAt: future, closesAt: future });
    }
    if (pathname.endsWith("/digipay")) return respond({ available: false, displayName: null });
    if (pathname.endsWith("/unread-count")) return respond({ count: 0 });
    return route.fulfill({ status: 404, body: "" });
  });

  const reservation = `/reservation/${id}?success=true&amount=1`;
  const gateway = "https://payment.example/return";
  await page.route(gateway, (route) => route.fulfill({
    status: 302,
    headers: { location: new URL(reservation, baseURL).href },
  }));
  await page.goto(gateway);
  await expect(page.getByText("نتیجه پرداخت هنوز مشخص نیست.")).toBeVisible();
  await expect(page.getByText(/پرداخت بیعانه تأیید شد/)).toHaveCount(0);

  paymentStatus = "failed";
  await page.getByRole("button", { name: "بررسی دوباره وضعیت" }).click();
  await expect(page.getByText("پرداخت ناموفق بود.")).toBeVisible();
  await page.reload();
  await expect(page.getByText("پرداخت ناموفق بود.")).toBeVisible();

  paymentStatus = "succeeded";
  await page.getByRole("button", { name: "بررسی دوباره وضعیت" }).click();
  await expect(page.getByText(/پرداخت بیعانه تأیید شد.*100,000 تومان/)).toBeVisible();
  await page.reload();
  await expect(page.getByText(/پرداخت بیعانه تأیید شد.*100,000 تومان/)).toBeVisible();
  await page.getByRole("link", { name: "بازگشت", exact: true }).click();
  await expect(page).toHaveURL("/reservation");
  expect(paymentWrites).toBe(0);
});


test("customer can accept a salon proposal and sees the refreshed appointment time", async ({ page }) => {
  const id = "842bc9b1-5279-4cb6-8710-10f40b61a819";
  const proposalId = "34748b0b-624a-4080-ae83-a8a2fcb28fd2";
  const originalStartTime = new Date(Date.now() + 86_400_000).toISOString();
  const proposedStartTime = new Date(Date.now() + 172_800_000).toISOString();
  let accepted = false;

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
      const startTime = accepted ? proposedStartTime : originalStartTime;
      return respond({ id, numericId: 1, salonName: "سالن نمونه", status: 1, startTime, endTime: startTime,
        services: [], totalPrice: 300_000, totalDurationMinutes: 30 });
    }
    if (pathname.endsWith("/online-deposit")) return respond({ status: "not_required", depositPaid: false });
    if (pathname.endsWith("/salon-delay")) return respond({ recordedAt: null, canCancelWithoutPenalty: false });
    if (pathname.endsWith("/reschedule-proposal")) {
      return accepted ? route.fulfill({ status: 204 }) :
        respond({ id: proposalId, originalStartTime, proposedStartTime, proposedBySalon: true });
    }
    if (pathname === `/api/appointments/${id}/reschedule-proposal/${proposalId}/accept` && route.request().method() === "POST") {
      accepted = true;
      return route.fulfill({ status: 204 });
    }
    if (pathname.endsWith("/unread-count")) return respond({ count: 0 });
    return route.fulfill({ status: 404, body: "" });
  });

  await page.goto(`/reservation/${id}`);
  await expect(page.getByText("پیشنهاد سالن برای جابه‌جایی")).toBeVisible();
  const proposedLabel = (await page.getByText(/زمان پیشنهادی ·/).innerText()).split(" · ").slice(1).join(" · ");
  await page.getByRole("button", { name: "تأیید زمان جدید" }).click();
  await expect(page.getByRole("button", { name: "پیشنهاد جابه‌جایی" })).toBeVisible();
  await expect(page.getByText(proposedLabel, { exact: true })).toBeVisible();
});
