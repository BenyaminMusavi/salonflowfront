import { expect, test } from "@playwright/test";

const salonPublicId = "53ebd522-24c6-425b-8cdc-8a76b58db76a";
const typeId = "a1111111-1111-1111-1111-111111111111";
const offeringPublicId = "91308d6e-5448-4583-b614-3af55cad4c34";
const tariffRevisionId = "aa110000-0000-4000-8000-000000000001";
const membership = { salonId: 1, salonPublicId, salonName: "سالن نمونه", roleName: "SalonOwner" };

for (const width of [360, 768, 1440]) {
  test(`catalog editor at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 860 });
    await page.addInitScript((entry) => {
      localStorage.setItem("salon_flow_token_state", JSON.stringify({
        state: { isLoggedIn: true, token: { accessToken: "test", refreshToken: "test" } }, version: 0,
      }));
      localStorage.setItem("salon_flow_salon_context", JSON.stringify({
        state: { memberships: [entry], lastSalonPublicId: entry.salonPublicId }, version: 0,
      }));
      sessionStorage.setItem("salon_flow_salon_context", JSON.stringify(entry));
    }, membership);

    let menuCalls = 0;
    let publicTypeCalls = 0;
    let writes = 0;
    let updatedPrice: number | undefined;
    let updatedName: string | undefined;
    let saved: Record<string, unknown> | undefined;
    const type = { id: typeId, name: "کوتاهی مو", displayOrder: 1, manageExistingOnly: false };
    await page.route("**/api/**", async (route) => {
      const { pathname } = new URL(route.request().url());
      const succeed = (data: unknown) => route.fulfill({ json: { data } });
      if (pathname === "/api/auth/me") return succeed({ userId: 1, firstName: "مریم", memberships: [membership] });
      if (pathname === "/api/catalog/service-menu") {
        menuCalls++;
        if (menuCalls <= 4) return route.fulfill({ status: 500, json: { message: "دریافت منو ناموفق بود." } });
        return succeed([
          { id: "hair", name: "مو", sortOrder: 1, types: [
            { ...type, offeringPublicId: saved?.publicId },
            ...Array.from({ length: 75 }, (_, index) => ({ ...type, id: `hair-${index}`, name: `خدمت مو ${index + 1}`, displayOrder: index + 2 })),
          ] },
          { id: "nails", name: "ناخن", sortOrder: 2, types: [{ ...type, id: "nail", name: "کاشت ناخن" }] },
        ]);
      }
      if (pathname === "/api/service-type") publicTypeCalls++;
      if (pathname === "/api/catalog/offerings" && route.request().method() === "POST") {
        writes++;
        const body = route.request().postDataJSON();
        expect(body).toMatchObject({ serviceTypePublicId: typeId, basePrice: 250000, durationMinutes: 30, displayName: "کوتاهی کلاسیک" });
        if (writes === 1) return route.fulfill({ status: 400, json: { errors: [{ field: "basePrice", message: "قیمت آزمایشی پذیرفته نشد." }] } });
        saved = { ...body, id: 7, publicId: offeringPublicId, isActive: true, serviceTypeId: 1,
          serviceTypeName: type.name, publishedTariffRevisionId: tariffRevisionId };
        return succeed(saved);
      }
      if (pathname === "/api/catalog/offerings/7" && route.request().method() === "PUT") {
        const body = route.request().postDataJSON();
        expect(body.expectedTariffRevisionId).toBe(tariffRevisionId);
        updatedPrice = body.basePrice;
        updatedName = body.displayName;
        saved = { ...saved, ...body };
        return succeed(saved);
      }
      if (pathname.endsWith("/offerings/7/active") && route.request().method() === "PATCH") {
        saved = { ...saved, isActive: new URL(route.request().url()).searchParams.get("isActive") === "true" };
        return route.fulfill({ status: 204 });
      }
      if (pathname === "/api/catalog/offerings/7" && route.request().method() === "DELETE") {
        saved = undefined;
        return route.fulfill({ status: 204 });
      }
      if (pathname === "/api/catalog/offerings") return succeed(saved ? [saved] : []);
      if (pathname.endsWith("/unread-count")) return succeed({ count: 0 });
      return succeed([]);
    });

    await page.goto("/dashboard/catalog");
    await page.getByRole("button", { name: "افزودن خدمت", exact: true }).first().click();
    const editor = page.getByRole("dialog", { name: "خدمت جدید" });
    const trigger = editor.getByRole("button", { name: /نوع استاندارد خدمت/ });
    const picker = page.getByRole("region", { name: "انتخاب نوع استاندارد خدمت" });
    await trigger.click();
    await expect(picker.getByText("دریافت انواع خدمت ناموفق بود.")).toBeVisible({ timeout: 15_000 });
    await picker.getByRole("button", { name: "تلاش دوباره" }).click();
    await expect(picker.getByRole("option")).toHaveCount(77);
    await picker.getByRole("button", { name: "ناخن", exact: true }).click();
    await expect(picker.getByRole("option")).toHaveCount(1);
    await picker.getByRole("button", { name: "همه دسته‌ها" }).click();

    const search = picker.getByRole("combobox", { name: "جستجوی نام خدمت" });
    await search.fill("خدمت ناموجود");
    await expect(picker.getByRole("status")).toContainText("خدمتی با این نام پیدا نشد");
    await search.fill("  كوتاهي‌  مو   ");
    await expect(picker.getByRole("option", { name: "کوتاهی مو" })).toBeVisible();
    if (width === 1440) {
      await search.press("ArrowDown");
      await search.press("Enter");
    } else {
      await picker.getByRole("option", { name: "کوتاهی مو" }).click();
    }
    await expect(trigger).toContainText("مو · کوتاهی مو");
    await expect(trigger).toBeFocused();
    await trigger.click();
    if (width === 1440) {
      await picker.getByRole("combobox").press("Escape");
    } else {
      await picker.getByRole("button", { name: "بستن", exact: true }).click();
    }
    await expect(picker).toHaveCount(0);
    await expect(trigger).toBeFocused();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await expect(editor.getByText("انتخاب مدت", { exact: true })).toBeVisible();

    await expect(editor.getByLabel("عنوان نمایشی (اختیاری)")).toHaveAttribute("placeholder", type.name);
    await editor.getByLabel("عنوان نمایشی (اختیاری)").fill("کوتاهی کلاسیک");
    await editor.getByLabel("قیمت پایه", { exact: true }).fill("250000");
    await editor.getByRole("button", { name: "30 دقیقه", exact: true }).click();
    await trigger.click();
    await expect(picker.getByRole("option", { name: "کوتاهی مو" })).toHaveAttribute("aria-selected", "true");
    await page.evaluate(() => window.history.back());
    await expect(picker).toHaveCount(0);
    await expect(editor.getByLabel("قیمت پایه", { exact: true })).toHaveValue("250,000");

    const discard = page.waitForEvent("dialog").then((dialog) => dialog.dismiss());
    await page.evaluate(() => window.history.back());
    await discard;
    await expect(editor).toBeVisible();
    const save = editor.getByRole("button", { name: "افزودن خدمت", exact: true });
    await save.click();
    await expect(editor.getByRole("alert")).toHaveText("قیمت آزمایشی پذیرفته نشد.");
    await expect(editor.getByLabel("قیمت پایه", { exact: true })).toHaveValue("250,000");
    await save.click();
    const edit = page.getByRole("dialog", { name: "کوتاهی کلاسیک" });
    await expect(edit.getByText("چه کسانی انجام می‌دهند")).toBeVisible();
    await edit.getByLabel("قیمت پایه", { exact: true }).fill("280000");
    await edit.getByLabel("عنوان نمایشی (اختیاری)").clear();
    await edit.getByText("قیمت متغیر، مشاوره و خدمات اضافه (اختیاری)", { exact: true }).click();
    await edit.getByText("بازه قیمت و گزینه‌های قابل انتخاب", { exact: true }).click();
    await edit.getByText("قیمت و زمان بر اساس ویژگی‌های مشتری", { exact: true }).click();
    await edit.getByRole("button", { name: "افزودن ویژگی انتخابی" }).click();
    await edit.getByLabel("نام ویژگی، مثلاً بلندی مو").fill("قد مو");
    await edit.getByLabel("نام حالت، مثلاً کوتاه").fill("کوتاه");
    await edit.getByRole("button", { name: "افزودن ویژگی انتخابی" }).click();
    await edit.getByLabel("نام ویژگی، مثلاً بلندی مو").nth(1).fill("حجم مو");
    await edit.getByLabel("نام حالت، مثلاً کوتاه").nth(1).fill("پرپشت");
    await edit.getByRole("button", { name: "تعیین قیمت و زمان برای یک حالت" }).click();
    await edit.getByRole("combobox", { name: "قد مو", exact: true }).selectOption({ label: "کوتاه" });
    await edit.getByRole("combobox", { name: "حجم مو", exact: true }).selectOption({ label: "پرپشت" });
    await edit.getByLabel("نام گزینه", { exact: true }).fill("دیزاین");
    await edit.getByLabel("نام واحد", { exact: true }).fill("ناخن");
    await edit.getByLabel("حداکثر تعداد").fill("6");
    await edit.getByRole("switch", { name: "مبلغ ثابت برای هر تعداد" }).click();
    await edit.getByRole("switch", { name: "مدت به ازای هر واحد" }).click();
    await edit.getByLabel("مبلغ گزینه", { exact: true }).fill("100000");
    await edit.getByRole("group", { name: "مدت گزینه", exact: true })
      .getByRole("button", { name: "15 دقیقه", exact: true }).click();
    await edit.getByRole("button", { name: "ذخیره", exact: true }).click();
    await expect(edit).toHaveCount(0);
    expect(updatedPrice).toBe(280000);
    expect(updatedName).toBe("");
    expect(saved?.options).toEqual([expect.objectContaining({
      name: "دیزاین", unitName: "ناخن", maxQuantity: 6, price: 100000,
      durationMinutes: 15, fixedPriceForQuantity: true, durationPerUnit: true,
      attributeChoices: [expect.objectContaining({ optionIds: [expect.any(String)] }),
        expect.objectContaining({ optionIds: [expect.any(String)] })],
    })]);
    expect(saved?.pricingAttributes).toEqual([
      expect.objectContaining({ title: "قد مو" }), expect.objectContaining({ title: "حجم مو" }),
    ]);
    expect(writes).toBe(2);
    expect(publicTypeCalls).toBe(0);

    await page.getByRole("button", { name: /کوتاهی مو/ }).click();
    const savedEditor = page.getByRole("dialog", { name: type.name });
    await savedEditor.getByRole("button", { name: "غیرفعال کردن" }).click();
    await expect(savedEditor.getByText("خدمت غیرفعال است")).toBeVisible();
    await savedEditor.getByRole("button", { name: "حذف این خدمت" }).click();
    await page.getByRole("dialog", { name: /حذف «کوتاهی مو»/ }).getByRole("button", { name: "حذف", exact: true }).click();
    await expect(page.getByText("هنوز خدمتی تعریف نشده")).toBeVisible();
  });
}
