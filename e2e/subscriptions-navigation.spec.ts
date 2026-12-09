import { expect, test } from "@playwright/test";

test("a pending subscription invoice is restored without starting another checkout", async ({ page }) => {
  const publicId = "05f39d22-c6e8-4a1f-a945-3016c2756402";
  await page.addInitScript(() => {
    localStorage.setItem("salon_flow_token_state", JSON.stringify({
      state: { isLoggedIn: true, token: { accessToken: "test", refreshToken: "test" } },
      version: 0,
    }));
  });

  let checkoutRequests = 0;
  let invoiceReads = 0;
  await page.route("**/api/**", (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/api/auth/me") return route.fulfill({ json: { data: { userId: 1, memberships: [] } } });
    if (path === "/api/subscriptions/checkout") checkoutRequests += 1;
    if (path === "/api/subscriptions/invoices/me") {
      invoiceReads += 1;
      return route.fulfill({ json: { data: [{ id: 42, publicId, status: 1, grandTotal: 200_000 }] } });
    }
    return route.fulfill({ json: { data: [] } });
  });

  await page.goto("/subscriptions");
  await expect(page.getByRole("button", { name: "خرید اشتراک", exact: true })).toBeDisabled();
  await page.getByRole("link", { name: "مشاهده فاکتور در انتظار پرداخت" }).click();
  await expect(page).toHaveURL(`/subscriptions?invoice=${publicId}`);
  await expect(page.getByText("در انتظار پرداخت", { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByText("شماره فاکتور: 42", { exact: false })).toBeVisible();
  await expect(page.getByText("خرید اشتراک انجام شد.", { exact: true })).toHaveCount(0);
  await page.goto("/subscriptions?invoice=42");
  await expect(page.getByText("شماره فاکتور: 42", { exact: false })).toBeVisible();
  expect(invoiceReads).toBeGreaterThanOrEqual(2);
  expect(checkoutRequests).toBe(0);
});
