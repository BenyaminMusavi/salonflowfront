import { expect, test } from "@playwright/test";

test("the internal login back button returns to Saffa after an external entry", async ({ page, baseURL }) => {
  const external = "https://external.example/";
  const login = new URL("/auth/login", baseURL).href;
  await page.route(external, (route) => route.fulfill({
    contentType: "text/html",
    body: `<a href="${login}">Open Saffa</a>`,
  }));
  await page.goto(external);
  await page.getByRole("link", { name: "Open Saffa" }).click();
  await expect(page).toHaveURL("/auth/login");
  await page.getByRole("button", { name: "بازگشت", exact: true }).click();
  await expect(page).toHaveURL("/");
});

const PHONE_LABEL = "شماره موبایل";
const PASSWORD_LABEL = "رمز عبور";
const SUBMIT_NAME = /ورود به حساب کاربری/;
const LOGIN_ENDPOINT = "**/api/auth/login-password";

test.describe("Login or sign-up with an SMS code", () => {
  test("/auth/login sends a code to the phone and opens the code step", async ({ page }) => {
    let sent = "";
    await page.route("**/api/auth/send-otp", async (route) => {
      sent = route.request().postDataJSON()?.phone ?? "";
      await route.fulfill({ status: 200, json: { data: null } });
    });

    await page.goto("/auth/login");
    await page.getByLabel(PHONE_LABEL).fill("09123456789");
    await page.getByRole("button", { name: /دریافت کد تأیید/ }).click();

    await page.waitForURL((url) => url.pathname === "/auth/otp");
    expect(new URL(page.url()).searchParams.has("phone")).toBe(false);
    expect(sent).toBe("09123456789");
    await page.reload();
    await expect(page).toHaveURL("/auth/login");
  });

  for (const needsConsent of [false, true]) {
    test("OTP consent prompt " + (needsConsent ? "only after a valid code" : "is absent for returning users"), async ({ page }) => {
      const attempts: boolean[] = [];
      await page.route("**/api/**", async (route) => {
        const path = new URL(route.request().url()).pathname;
        if (path === "/api/auth/verify-otp") {
          const body = route.request().postDataJSON();
          expect(body.supportsTermsPrompt).toBe(true);
          expect(body.code).toBe("123456");
          attempts.push(body.acceptedTerms);
          if (needsConsent && !body.acceptedTerms) {
            return route.fulfill({ status: 400, json: {
              type: "validation_error", errors: [{ field: "acceptedterms", message: "پذیرش قوانین لازم است" }],
            } });
          }
          return route.fulfill({ json: { data: { accessToken: "test", refreshToken: "test" } } });
        }
        if (path === "/api/auth/me") return route.fulfill({ json: { data: {
          firstName: "کاربر", lastName: "نمونه", memberships: [], pendingStaffInvitations: [],
        } } });
        return route.fulfill({ json: { data: null } });
      });
      await page.goto("/auth/login");
      await page.getByLabel(PHONE_LABEL).fill("09123456789");
      await page.getByRole("button", { name: /دریافت کد تأیید/ }).click();
      const input = page.locator('input[autocomplete="one-time-code"]');
      await input.fill("123456");
      const consent = page.getByRole("checkbox", { name: /قوانین.*صفا/ });
      await expect(page.getByRole("checkbox")).toHaveCount(0);
      const submit = page.getByRole("button", { name: "تأیید و ادامه" });
      await submit.click();
      if (needsConsent) {
        await expect(consent).toBeVisible();
        await expect(input).toHaveValue("123456");
        await submit.click();
        await expect(consent).not.toBeChecked();
        expect(attempts).toEqual([false]);
        await consent.click();
        await submit.click();
      }
      await expect(page).toHaveURL("/");
      expect(attempts).toEqual(needsConsent ? [false, true] : [false]);
    });
  }

  test("old /auth/register links land on the same page, keeping the callback", async ({ page }) => {
    await page.goto("/auth/register?callback=/reservation");
    await page.waitForURL((url) => url.pathname === "/auth/login");
    expect(new URL(page.url()).searchParams.get("callback")).toBe("/reservation");
  });
});

test.describe("Login with password (/auth/password)", () => {
  test("blocks submission and shows inline errors when both fields are empty", async ({
    page,
  }) => {
    let calls = 0;
    await page.route(LOGIN_ENDPOINT, (route) => {
      calls += 1;
      return route.continue();
    });

    await page.goto("/auth/password");
    await page.getByRole("button", { name: SUBMIT_NAME }).click();

    // Empty phone fails the /^09\d{9}$/ regex check before it ever reaches min-length,
    // so this is the format message, not the old "please enter" required-field message.
    await expect(
      page.getByText("شماره موبایل معتبر نیست (مثال: 09123456789)")
    ).toBeVisible();
    await expect(page.getByText("لطفاً رمز عبور را وارد کنید")).toBeVisible();
    expect(calls).toBe(0);
  });

  test("logs in successfully and returns to a valid callback", async ({ page }) => {
    await page.route(LOGIN_ENDPOINT, (route) =>
      route.fulfill({
        status: 200,
        json: { data: { accessToken: "e2e-access", refreshToken: "e2e-refresh" } },
      })
    );

    await page.goto("/auth/password?callback=%2Finstall");
    await page.getByLabel(PHONE_LABEL).fill("09123456789");
    await page.getByLabel(PASSWORD_LABEL).fill("CorrectHorseBattery1");
    await page.getByRole("button", { name: SUBMIT_NAME }).click();

    await expect(page).toHaveURL("/install");

    const stored = await page.evaluate(() =>
      window.localStorage.getItem("salon_flow_token_state")
    );
    expect(stored).toContain("e2e-access");
  });

  test("shows a general error banner on invalid credentials and stays on the page", async ({
    page,
  }) => {
    await page.route(LOGIN_ENDPOINT, (route) =>
      route.fulfill({
        status: 401,
        json: { message: "شماره موبایل یا رمز عبور اشتباه است" },
      })
    );

    await page.goto("/auth/password");
    await page.getByLabel(PHONE_LABEL).fill("09123456789");
    await page.getByLabel(PASSWORD_LABEL).fill("WrongPassword1");
    await page.getByRole("button", { name: SUBMIT_NAME }).click();

    // The backend never says whether the phone has an account, so the copy covers both
    // cases and offers the SMS code for the same phone.
    await expect(page.getByText("رمز عبور درست نیست، یا هنوز با این شماره ثبت‌نام نکرده‌اید.")).toBeVisible();
    await expect(page.getByRole("button", { name: /ورود با کد پیامکی به/ })).toBeVisible();
    expect(new URL(page.url()).pathname).toBe("/auth/password");
  });

  test("disables the submit button immediately so a rapid double click cannot fire two requests", async ({
    page,
  }) => {
    let calls = 0;
    await page.route(LOGIN_ENDPOINT, async (route) => {
      calls += 1;
      // Simulate a slow backend so the window where a second click could land stays open.
      await new Promise((resolve) => setTimeout(resolve, 500));
      await route.fulfill({
        status: 200,
        json: { data: { accessToken: "e2e-access", refreshToken: "e2e-refresh" } },
      });
    });

    await page.goto("/auth/password");
    await page.getByLabel(PHONE_LABEL).fill("09123456789");
    await page.getByLabel(PASSWORD_LABEL).fill("CorrectHorseBattery1");

    // A tag-based locator, not getByRole: the password field's show/hide toggle is
    // a `<div role="button">`, so role-based queries match two elements here. And
    // once isLoading flips, Button.tsx replaces the label text with a bare spinner
    // icon, so a name-based locator would stop resolving right when we re-query below.
    const submitButton = page.locator("form button");
    await submitButton.click();
    await expect(submitButton).toBeDisabled();

    // A second tap while disabled must be a no-op at the DOM level.
    await submitButton.click({ force: true }).catch(() => {});

    await page.waitForURL((url) => !url.pathname.startsWith("/auth/password"));
    expect(calls).toBe(1);
  });

  test("masks the password field and rejects a non-Iranian-mobile phone format client-side", async ({
    page,
  }) => {
    let calls = 0;
    await page.route(LOGIN_ENDPOINT, (route) => {
      calls += 1;
      return route.continue();
    });

    await page.goto("/auth/password");
    await expect(page.getByLabel(PASSWORD_LABEL)).toHaveAttribute("type", "password");

    // Whitespace and non-09-prefixed numbers now fail the phone regex before any request fires.
    await page.getByLabel(PHONE_LABEL).fill("   ");
    await page.getByLabel(PASSWORD_LABEL).fill("SomePassword1");
    await page.getByRole("button", { name: SUBMIT_NAME }).click();

    await expect(
      page.getByText("شماره موبایل معتبر نیست (مثال: 09123456789)")
    ).toBeVisible();
    expect(calls).toBe(0);
  });
});
