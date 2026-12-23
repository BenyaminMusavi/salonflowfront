import { expect, test } from "@playwright/test";

test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: "block" });

test("opens the completed appointment review and submits a rating on mobile", async ({ page }) => {
  const id = "842bc9b1-5279-4cb6-8710-10f40b61a819";
  const numericId = 42;
  const appointment = {
    id, numericId, salonName: "سالن نمونه", status: 2,
    startTime: "2025-10-20T10:00:00Z", endTime: "2025-10-20T10:30:00Z",
    services: [], totalPrice: 300_000, totalDurationMinutes: 30,
  };
  const review = { id: 1, rating: 4, comment: null, moderationStatus: 1 };

  await page.addInitScript(() => {
    localStorage.setItem("salon_flow_token_state", JSON.stringify({
      state: { isLoggedIn: true, token: { accessToken: "test", refreshToken: "test" } }, version: 0,
    }));
  });

  await page.route("**/api/**", async (route) => {
    const { pathname } = new URL(route.request().url());
    const respond = (data: unknown) => route.fulfill({ json: { data } });
    if (pathname === "/api/auth/me") return respond({ firstName: "مریم", memberships: [] });
    if (pathname === "/api/appointments/me") {
      return respond({ items: [appointment], totalCount: 1, hasNext: false });
    }
    if (pathname === `/api/appointments/me/${id}`) return respond(appointment);
    if (pathname.endsWith("/online-deposit")) return respond({ status: "not_required", depositPaid: false });
    if (pathname.endsWith("/unread-count")) return respond({ count: 0 });
    if (pathname === `/api/reviews/by-appointment/${numericId}`) return route.fulfill({ status: 204 });
    if (pathname === "/api/reviews" && route.request().method() === "POST") return respond(review);
    return route.fulfill({ status: 404, body: "" });
  });

  await page.goto("/reservation");
  await page.getByRole("link", { name: "امتیاز و نظر" }).tap();
  await expect(page).toHaveURL(`/reservation/${id}#appointment-review`);
  const section = page.getByRole("region", { name: "امتیاز و نظر" });
  await expect(section).toBeFocused();
  await expect(section.getByRole("heading", { name: "ثبت نظر" })).toBeInViewport();
  const submit = section.getByRole("button", { name: "ارسال نظر" });
  await expect(submit).toBeDisabled();
  await section.getByRole("button", { name: "4 ستاره", exact: true }).tap();
  await expect(section.getByRole("textbox")).toHaveValue("");
  await expect(submit).toBeEnabled();

  const [request] = await Promise.all([
    page.waitForRequest((request) => new URL(request.url()).pathname === "/api/reviews" && request.method() === "POST"),
    submit.tap(),
  ]);
  expect(request.postDataJSON()).toEqual({ appointmentId: numericId, targetType: 1, rating: 4, comment: null });
  await expect(section.getByText(/نظر شما ثبت شد/)).toBeVisible();
});
