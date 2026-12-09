import { expect, test } from "@playwright/test";
import { RouteAddress } from "../src/shared/data/routeAddress";

const appointment = RouteAddress.RESERVATION.DETAILS("6a1b508a-1d0c-47d6-ad56-c3ed4d44d861");

for (const path of [RouteAddress.RESERVATION.BASE, RouteAddress.WALLET.BASE]) {
  test(`guest entry to ${path} goes to login with a callback`, async ({ page }) => {
    await page.goto(path);
    await expect(page).toHaveURL((url) =>
      url.pathname === RouteAddress.AUTH.LOGIN.BASE && url.searchParams.get("callback") === path,
    );
  });
}

for (const path of [
  appointment,
  RouteAddress.FAVORITES.BASE,
  RouteAddress.NOTIFICATIONS.BASE,
  RouteAddress.PROFILE.EDIT_NAME,
  RouteAddress.PROFILE.CHANGE_PASSWORD,
]) {
  test(`the login action on ${path} preserves its destination`, async ({ page }) => {
    await page.goto(path);
    await page.getByRole("button", { name: "ورود", exact: true }).click();
    await expect(page).toHaveURL((url) =>
      url.pathname === RouteAddress.AUTH.LOGIN.BASE && url.searchParams.get("callback") === path,
    );
  });
}

for (const path of [
  RouteAddress.AUTH.RESET_PASSWORD.VERIFY,
  RouteAddress.AUTH.RESET_PASSWORD.NEW_PASSWORD,
]) {
  test(`a fresh tab at ${path} can return to the start of recovery`, async ({ page }) => {
    await page.goto(path);
    await page.getByRole("button", { name: "بازگشت", exact: true }).click();
    await expect(page).toHaveURL(RouteAddress.AUTH.RESET_PASSWORD.BASE);
  });
}

test("the back button on a directly opened reservation returns to the reservation list", async ({ page }) => {
  await page.goto(appointment);
  await page.getByRole("link", { name: "بازگشت", exact: true }).click();
  // The list requires login, even when reached through the back button.
  await expect(page).toHaveURL((url) =>
    url.pathname === RouteAddress.AUTH.LOGIN.BASE &&
    url.searchParams.get("callback") === RouteAddress.RESERVATION.BASE,
  );
});

test("account settings can return to the profile without previous history", async ({ page }) => {
  await page.goto(RouteAddress.PROFILE.SETTINGS);
  await page.getByRole("button", { name: "بازگشت", exact: true }).click();
  await expect(page).toHaveURL(RouteAddress.PROFILE.BASE);
});

test("the auth landing page keeps the callback in its login link", async ({ page }) => {
  await page.goto("/auth?callback=%2Ffavorites");
  await page.getByRole("link", { name: "ورود یا ثبت‌نام" }).click();
  await expect(page).toHaveURL((url) =>
    url.pathname === RouteAddress.AUTH.LOGIN.BASE &&
    url.searchParams.get("callback") === RouteAddress.FAVORITES.BASE,
  );
});

test("a guest cannot open account completion directly", async ({ page }) => {
  await page.goto(RouteAddress.AUTH.SET_PASSWORD.BASE);
  await expect(page).toHaveURL(RouteAddress.AUTH.LOGIN.BASE);
});

test("the logout route has a safe destination when opened without a session", async ({ page }) => {
  await page.goto(RouteAddress.AUTH.LOGOUT.BASE);
  await expect(page).toHaveURL(RouteAddress.HOME.BASE);
});
