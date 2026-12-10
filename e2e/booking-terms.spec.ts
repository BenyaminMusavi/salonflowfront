import { expect, test } from "@playwright/test";

test("booking refreshes changed terms and retries a lost response with the same key", async ({ page }) => {
  const salon = "842bc9b1-5279-4cb6-8710-10f40b61a819";
  const branch = "34748b0b-624a-4080-ae83-a8a2fcb28fd2";
  const service = { offeringPublicId: "offering", servicePublicId: "service", name: "کوتاهی", durationMinutes: 30 };
  const tokensSent: string[] = [];
  const keysSent: string[] = [];
  let previews = 0;

  await page.addInitScript(({ salon, branch, service }) => {
    localStorage.setItem("salon_flow_token_state", JSON.stringify({
      state: { isLoggedIn: true, token: { accessToken: "test", refreshToken: "test" } }, version: 0,
    }));
    sessionStorage.setItem(`salonflow:book-draft:v4:${salon}`, JSON.stringify({
      version: 4, step: 4, branchPublicId: branch, branchName: "شعبهٔ نمونه", selectedServices: [service],
      date: "2027-01-10", resolvedStaffPublicId: "staff", resolvedStaffName: "مینا",
      slotTime: "12:00", slotEndTime: "12:30", notes: "",
    }));
  }, { salon, branch, service });

  await page.route("**/api/**", async (route) => {
    const { pathname } = new URL(route.request().url());
    const respond = (data: unknown) => route.fulfill({ json: { data } });
    if (pathname === "/api/auth/me") return respond({ firstName: "مریم", lastName: "نمونه", memberships: [] });
    if (pathname === `/api/salons/${salon}`) return respond({ id: salon, name: "سالن نمونه", branches: [{ publicId: branch, name: "شعبهٔ نمونه" }] });
    if (pathname === `/api/salons/branches/${branch}/services`) return respond([service]);
    if (pathname === "/api/booking/terms-preview") {
      expect(route.request().postDataJSON()).not.toHaveProperty("acceptedTermsToken");
      previews += 1;
      return respond({ termsToken: `terms-${previews}`, services: [], totalPrice: 200_000,
        totalDeposit: previews * 30_000, repeatNoShowDepositRequired: false });
    }
    if (pathname === "/api/booking/create") {
      tokensSent.push(route.request().postDataJSON().acceptedTermsToken);
      keysSent.push(route.request().headers()["idempotency-key"]);
      if (tokensSent.length === 1) {
        return route.fulfill({ status: 400, json: { errors: [{ field: "acceptedTermsToken", message: "changed" }] } });
      }
      if (tokensSent.length === 2) return route.abort();
      return respond(salon);
    }
    if (pathname.endsWith("/online-deposit")) return respond({ status: "not_required", depositPaid: false });
    if (pathname.endsWith("/unread-count")) return respond({ count: 0 });
    return respond([]);
  });

  await page.goto(`/salons/${salon}/book`);
  await page.getByRole("button", { name: "مشاهدهٔ شرایط رزرو" }).click();
  await expect(page.getByText("30,000 تومان")).toBeVisible();
  expect(tokensSent).toEqual([]);

  const accept = page.getByRole("button", { name: "پذیرش شرایط و ثبت نوبت" });
  await accept.click();
  await expect(page.getByText(/شرایط رزرو تغییر کرده است/)).toBeVisible();
  await expect(page.getByText("60,000 تومان")).toBeVisible();
  expect(tokensSent).toEqual(["terms-1"]);

  await accept.click();
  await expect(page.getByText(/نتیجه ثبت نوبت مشخص نیست/)).toBeVisible();
  await expect(accept).toBeEnabled();
  await accept.click();
  await expect(page).toHaveURL(`/reservation/${salon}`);
  await page.reload();
  await expect(page).toHaveURL(`/reservation/${salon}`);
  expect(tokensSent).toEqual(["terms-1", "terms-2", "terms-2"]);
  expect(keysSent[1]).toMatch(/^[0-9a-f-]{36}$/i);
  expect(keysSent[2]).toBe(keysSent[1]);
});

test("estimated booking shows the range and fixed deposit before confirming", async ({ page }) => {
  const salon = "842bc9b1-5279-4cb6-8710-10f40b61a819";
  const branch = "34748b0b-624a-4080-ae83-a8a2fcb28fd2";
  const service = {
    offeringPublicId: "estimate", servicePublicId: "service", name: "رنگ مو", durationMinutes: 60,
    isOnlineBookable: true, requiresDeposit: true, depositAmount: 50_000,
    priceEstimate: { from: 200_000, to: 400_000, allowsDirectBooking: true },
  };
  await page.addInitScript(({ salon, branch, service }) => {
    localStorage.setItem("salon_flow_token_state", JSON.stringify({
      state: { isLoggedIn: true, token: { accessToken: "test", refreshToken: "test" } }, version: 0,
    }));
    sessionStorage.setItem(`salonflow:book-draft:v4:${salon}`, JSON.stringify({
      version: 4, step: 4, branchPublicId: branch, branchName: "شعبهٔ نمونه", selectedServices: [service],
      date: "2027-01-10", resolvedStaffPublicId: "staff", resolvedStaffName: "مینا",
      slotTime: "12:00", slotEndTime: "13:00", notes: "",
    }));
  }, { salon, branch, service });

  let creates = 0;
  await page.route("**/api/**", async (route) => {
    const { pathname } = new URL(route.request().url());
    const respond = (data: unknown) => route.fulfill({ json: { data } });
    if (pathname === "/api/auth/me") return respond({ firstName: "مریم", lastName: "نمونه", memberships: [] });
    if (pathname === `/api/salons/${salon}`) return respond({ id: salon, name: "سالن نمونه", branches: [{ publicId: branch, name: "شعبهٔ نمونه" }] });
    if (pathname === `/api/salons/branches/${branch}/services`) return respond([service]);
    if (pathname === "/api/booking/terms-preview") {
      expect(route.request().postDataJSON().services[0]).toEqual({ offeringPublicId: "estimate", staffPublicId: "staff" });
      return respond({
        termsToken: "estimated-terms", totalPrice: 200_000, totalDeposit: 50_000, repeatNoShowDepositRequired: false,
        services: [{ serviceName: "رنگ مو", startTime: "2027-01-10T08:30:00Z", endTime: "2027-01-10T09:30:00Z",
          price: 200_000, deposit: 50_000, isPricePending: true, estimatedMaximum: 400_000 }],
      });
    }
    if (pathname === "/api/booking/create") {
      creates += 1;
      expect(route.request().postDataJSON()).toMatchObject({ acceptedTermsToken: "estimated-terms" });
      return respond(salon);
    }
    if (pathname.endsWith("/online-deposit")) return respond({ status: "not_required", depositPaid: false });
    if (pathname.endsWith("/unread-count")) return respond({ count: 0 });
    return respond([]);
  });

  await page.goto(`/salons/${salon}/book`);
  await page.getByRole("button", { name: "مشاهدهٔ شرایط رزرو" }).click();
  await expect(page.getByText("برآورد 200,000 تا 400,000 تومان")).toBeVisible();
  await expect(page.getByText("بیعانهٔ این خدمت 50,000 تومان")).toBeVisible();
  await expect(page.getByText(/اگر مبلغ را نپذیرید/)).toBeVisible();
  expect(creates).toBe(0);
  await page.getByRole("button", { name: "پذیرش شرایط و ثبت نوبت" }).click();
  await expect(page).toHaveURL(`/reservation/${salon}`);
  expect(creates).toBe(1);
});
