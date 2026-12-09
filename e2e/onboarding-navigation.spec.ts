import { expect, test } from "@playwright/test";

test("onboarding stays on the saving step and retains the draft on return", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("salon_flow_token_state", JSON.stringify({
      state: { isLoggedIn: true, token: { accessToken: "test", refreshToken: "test" } },
      version: 0,
    }));
    localStorage.setItem("salon_flow_onboarding_draft", JSON.stringify({
      state: { step: 1, basicInfo: { name: "سالن نمونه", username: "sample-salon", businessTypeCode: "test" } },
      version: 1,
    }));
  });
  let completeSave!: () => void;
  const saving = new Promise<void>((resolve) => { completeSave = resolve; });
  await page.route("**/api/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    const respond = (data: unknown) => route.fulfill({ json: { data } });
    if (path === "/api/auth/me") return respond({ userId: 1, memberships: [] });
    if (path === "/api/subscriptions/me/entitlement") return respond({ isEntitled: true });
    if (path === "/api/salons/save-basic-info") {
      await saving;
      return respond({ publicId: "53ebd522-24c6-425b-8cdc-8a76b58db76a" });
    }
    return respond([]);
  });
  await page.goto("/onboarding");
  await page.getByRole("button", { name: "ذخیره و ادامه" }).click();
  try {
    await expect(page.getByRole("button", { name: "بازگشت به صفحه اصلی" })).toBeDisabled();
    await expect(page.getByRole("button", { name: "بعداً", exact: true })).toBeDisabled();
  } finally {
    completeSave();
  }
  await page.getByRole("button", { name: "مرحله قبل" }).click();
  await expect(page.getByPlaceholder("مثلاً سالن زیبایی رز")).toHaveValue("سالن نمونه");
  await expect(page).toHaveURL("/onboarding");
});
