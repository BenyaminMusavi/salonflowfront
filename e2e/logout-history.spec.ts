import { chromium, expect, test } from "@playwright/test";

test("logout hides private data in all tabs before the API responds and through Back and Forward", async ({ page, context }) => {
  let finishLogout!: () => void;
  const waitForLogout = new Promise<void>((resolve) => { finishLogout = resolve; });
  let logoutAuthorization: string | undefined;
  let walletReads = 0;
  await context.route("**/api/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/api/auth/logout") {
      logoutAuthorization = route.request().headers().authorization;
      await waitForLogout;
      return route.fulfill({ status: 200, body: "" });
    }
    if (path === "/api/wallets/me") {
      walletReads += 1;
      return route.fulfill({ json: { data: { balance: 913_247 } } });
    }
    const data = path === "/api/auth/me" ? { userId: 1, firstName: "مریم", memberships: [] } : [];
    return route.fulfill({ json: { data } });
  });

  await page.goto("/");
  await page.evaluate(() => localStorage.setItem("salon_flow_token_state", JSON.stringify({
    state: { isLoggedIn: true, token: { accessToken: "test-access", refreshToken: "test-refresh" } },
    version: 0,
  })));
  await page.goto("/wallet");
  const otherTab = await context.newPage();
  await otherTab.goto("/wallet");
  const balance = "913,247 تومان";
  await expect(page.getByText(balance, { exact: true })).toBeVisible();
  await expect(otherTab.getByText(balance, { exact: true })).toBeVisible();

  try {
    await page.goto("/auth/logout");
    await expect.poll(() => logoutAuthorization).toBe("Bearer test-access");
    await expect(otherTab).toHaveURL((url) => url.pathname === "/auth/login");
    await expect(otherTab.getByText(balance, { exact: true })).toHaveCount(0);
  } finally {
    finishLogout();
  }

  await expect(page).toHaveURL("/");
  const readsBeforeBack = walletReads;
  await page.goBack({ waitUntil: "domcontentloaded" });
  await expect(page).toHaveURL((url) =>
    url.pathname === "/auth/login" && url.searchParams.get("callback") === "/wallet",
  );
  await expect(page.getByText(balance, { exact: true })).toHaveCount(0);
  await page.goForward({ waitUntil: "domcontentloaded" });
  await expect(page).toHaveURL("/");
  await expect(page.getByText(balance, { exact: true })).toHaveCount(0);
  expect(walletReads).toBe(readsBeforeBack);
});

test("a private document restored from BFCache rechecks the session after a cross-tab logout", async ({ baseURL, browserName }, testInfo) => {
  test.skip(browserName !== "chromium", "This case enables Chromium BFCache explicitly");
  const browser = await chromium.launch({
    channel: testInfo.project.use.channel,
    ignoreDefaultArgs: ["--disable-back-forward-cache"],
  });
  try {
    const context = await browser.newContext({ baseURL });
    await context.addInitScript(() => {
      window.addEventListener("pageshow", (event) => {
        if (event.persisted && location.pathname === "/wallet") sessionStorage.setItem("wallet-restored-from-bfcache", "yes");
      });
    });
    await context.route("**/api/**", (route) => {
      const path = new URL(route.request().url()).pathname;
      if (path === "/api/auth/logout") return route.fulfill({ status: 200, body: "" });
      const data = path === "/api/wallets/me" ? { balance: 913_247 }
        : path === "/api/auth/me" ? { userId: 1, firstName: "مریم", memberships: [] }
        : [];
      return route.fulfill({ json: { data } });
    });

    const page = await context.newPage();
    await page.goto("/install");
    await page.evaluate(() => localStorage.setItem("salon_flow_token_state", JSON.stringify({
      state: { isLoggedIn: true, token: { accessToken: "test-access", refreshToken: "test-refresh" } },
      version: 0,
    })));
    await page.goto("/wallet");
    await expect(page.getByText("913,247 تومان", { exact: true })).toBeVisible();
    await page.waitForLoadState("networkidle");
    await page.goto("/install");
    const otherTab = await context.newPage();
    await otherTab.goto("/auth/logout");
    await expect(otherTab).toHaveURL("/");

    await page.goBack({ waitUntil: "commit" });
    await expect(page).toHaveURL((url) =>
      url.pathname === "/auth/login" && url.searchParams.get("callback") === "/wallet",
    );
    await expect(page.getByText("913,247 تومان", { exact: true })).toHaveCount(0);
    expect(await page.evaluate(() => sessionStorage.getItem("wallet-restored-from-bfcache"))).toBe("yes");
  } finally {
    await browser.close();
  }
});
