import { expect, test } from "@playwright/test";

test("booking refreshes changed terms before allowing a second acceptance", async ({ page }) => {
  const salon = "842bc9b1-5279-4cb6-8710-10f40b61a819";
  const branch = "34748b0b-624a-4080-ae83-a8a2fcb28fd2";
  const service = { offeringPublicId: "offering", servicePublicId: "service", name: "کوتاهی", durationMinutes: 30 };
  const tokensSent: string[] = [];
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
      return tokensSent.length === 1
        ? route.fulfill({ status: 400, json: { errors: [{ field: "acceptedTermsToken", message: "changed" }] } })
        : respond(salon);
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
  await expect(page.getByText("درخواست رزرو ثبت شد")).toBeVisible();
  expect(tokensSent).toEqual(["terms-1", "terms-2"]);
});
