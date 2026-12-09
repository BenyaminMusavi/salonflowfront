import { expect, test } from "@playwright/test";
import { readdirSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { RouteAddress } from "../src/shared/data/routeAddress";

const activeSalon = "53ebd522-24c6-425b-8cdc-8a76b58db76a";
const previousSalon = "91308d6e-5448-4583-b614-3af55cad4c34";
const appointment = "6a1b508a-1d0c-47d6-ad56-c3ed4d44d861";
const oldAppointmentPath = `/dashboard/schedules/appointment/${appointment}?salon=${previousSalon}`;

const owner = { salonId: 1, salonPublicId: activeSalon, salonName: "سالن فعال", name: "سالن فعال", roleName: "SalonOwner" };
const previous = { salonId: 2, salonPublicId: previousSalon, salonName: "سالن قبلی", name: "سالن قبلی", roleName: "SalonOwner" };

const panel = RouteAddress.DASHBOARD;
const admin = RouteAddress.ADMIN;
const aliases = new Map<string, string>([
  [panel.Z_REPORT, panel.FINANCE],
  [panel.ANALYTICS, panel.REPORTS],
  [panel.SALON_INFO, panel.SALON],
]);
const representativeQueries = new Map<string, string>([
  [admin.SEO_CACHE, "?view=pending"],
  [panel.CUSTOMERS, "?query=saffa"],
  [panel.Z_REPORT, "?date=2026-12-08"],
]);
const panelEntryPaths = [
  ...Object.values(admin),
  ...Object.values(panel).filter((value): value is string => typeof value === "string"),
  panel.CUSTOMER_APPOINTMENTS(appointment),
  panel.STAFF_DETAILS(appointment),
  oldAppointmentPath,
  RouteAddress.ONBOARDING.BASE,
];

test.describe("guest entry into every panel page", () => {
  test("the entry matrix matches the panel pages on disk", () => {
    const groups = ["(admin-routes)", "(private-routes)"];
    const pages = groups.flatMap((group) => {
      const root = join(process.cwd(), "src", "app", "(pages)", group);
      return readdirSync(root, { recursive: true, withFileTypes: true })
        .filter((file) => file.isFile() && file.name === "page.tsx")
        .map((file) => "/" + relative(root, file.parentPath).split(sep)
          .filter((segment) => !segment.startsWith("("))
          .map((segment) => segment.startsWith("[") ? "[id]" : segment).join("/"));
    });
    const tested = panelEntryPaths.map((path) => path.split("?")[0].replaceAll(appointment, "[id]"));
    expect(tested.sort()).toEqual(pages.sort());
  });

  for (const path of panelEntryPaths) {
    const query = representativeQueries.get(path) ?? "";
    const entry = path + query;
    const destination = (aliases.get(path) ?? path) + query;
    test(`preserves the login destination for ${entry}`, async ({ page }) => {
      await page.goto(entry);
      await expect(page).toHaveURL((url) =>
        url.pathname === RouteAddress.AUTH.LOGIN.BASE && url.searchParams.get("callback") === destination,
      );
    });
  }
});

test.describe("panel membership validation", () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript((member) => {
      if (sessionStorage.getItem("private-navigation-seeded")) return;
      sessionStorage.setItem("private-navigation-seeded", "1");
      localStorage.setItem("salon_flow_token_state", JSON.stringify({
        state: { isLoggedIn: true, token: { accessToken: "test", refreshToken: "test" } }, version: 0,
      }));
      localStorage.setItem("salon_flow_salon_context", JSON.stringify({
        state: { memberships: [member], lastSalonPublicId: member.salonPublicId }, version: 0,
      }));
      sessionStorage.setItem("salon_flow_salon_context", JSON.stringify({
        salonId: member.salonId, salonPublicId: member.salonPublicId, salonName: member.name,
      }));
    }, owner);
  });

  test("a stale appointment link never fetches details or switches the active salon", async ({ page }) => {
    let detailReads = 0;
    await page.route("**/api/**", (route) => {
      const path = new URL(route.request().url()).pathname;
      if (path === "/api/auth/me") {
        return route.fulfill({ json: { data: { userId: 1, memberships: [owner, previous] } } });
      }
      if (path.endsWith("/salon-details")) detailReads += 1;
      if (path.endsWith(`/salons/${activeSalon}`)) {
        return route.fulfill({ json: { data: { id: activeSalon, name: owner.name } } });
      }
      return route.fulfill({ json: { data: [] } });
    });
    await page.goto(oldAppointmentPath);
    await expect(page.getByText("این نوبت برای سالن فعال نیست.", { exact: false })).toBeVisible();
    const current = await page.evaluate(() => JSON.parse(sessionStorage.getItem("salon_flow_salon_context")!));
    expect(current.salonPublicId).toBe(activeSalon);
    expect(detailReads).toBe(0);
    await expect(page.getByRole("link", { name: "بازگشت", exact: true })).toHaveAttribute("href", "/dashboard");
  });

  test("an account with a revoked membership leaves the private panel", async ({ page }) => {
    await page.route("**/api/**", (route) => {
      const path = new URL(route.request().url()).pathname;
      return route.fulfill({ json: { data: path === "/api/auth/me" ? { userId: 1, memberships: [] } : [] } });
    });
    await page.goto("/dashboard/customers");
    await expect(page).toHaveURL("/");
    const active = await page.evaluate(() => JSON.parse(sessionStorage.getItem("salon_flow_salon_context")!).salonPublicId);
    expect(active).toBeNull();
  });

  test("a cached owner role cannot open an owner-only page after demotion", async ({ page }) => {
    await page.route("**/api/**", (route) => {
      const path = new URL(route.request().url()).pathname;
      const data = path === "/api/auth/me" ? { userId: 1, memberships: [{ ...owner, roleName: "Staff" }] }
        : path.endsWith(`/salons/${activeSalon}`) ? { id: activeSalon, name: owner.name }
        : [];
      return route.fulfill({ json: { data } });
    });
    await page.goto("/dashboard/finance");
    await expect(page.getByText("این بخش مخصوص سالن‌دار است", { exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: "رفتن به نوبت‌ها" })).toHaveAttribute("href", "/dashboard");
  });

  test("a new branch scope discards the old deep link before opening the board", async ({ page }) => {
    const branchPublicId = "34748b0b-624a-4080-ae83-a8a2fcb28fd2";
    let detailReads = 0;
    await page.route("**/api/**", (route) => {
      const path = new URL(route.request().url()).pathname;
      if (path.endsWith("/salon-details")) detailReads += 1;
      const data = path === "/api/auth/me"
        ? { userId: 1, memberships: [{ ...owner, roleName: "Staff", branchId: 8, branchPublicId }] }
        : path.endsWith(`/salons/${activeSalon}`) ? { id: activeSalon, name: owner.name }
        : [];
      return route.fulfill({ json: { data } });
    });
    await page.goto(`/dashboard/schedules/appointment/${appointment}?salon=${activeSalon}`);
    await expect(page).toHaveURL("/dashboard");
    const context = await page.evaluate(() => JSON.parse(sessionStorage.getItem("salon_flow_salon_context")!));
    expect(context.branchPublicId).toBe(branchPublicId);
    expect(detailReads).toBe(0);
  });

  test("an expired session clears the private context before showing login", async ({ page }) => {
    let refreshRequests = 0;
    let customerRequests = 0;
    await page.route("**/api/**", (route) => {
      const path = new URL(route.request().url()).pathname;
      if (path === "/api/auth/refresh") refreshRequests += 1;
      if (path.startsWith("/api/customers")) customerRequests += 1;
      if (path === "/api/auth/me" || path === "/api/auth/refresh") {
        return route.fulfill({ status: 401, json: { message: "Expired" } });
      }
      return route.fulfill({ json: { data: [] } });
    });
    await page.goto("/dashboard/customers");
    await expect(page).toHaveURL("/auth/login");
    const session = await page.evaluate(() => ({
      token: JSON.parse(localStorage.getItem("salon_flow_token_state")!).state,
      salon: JSON.parse(sessionStorage.getItem("salon_flow_salon_context")!).salonPublicId,
    }));
    expect(refreshRequests).toBe(1);
    expect(customerRequests).toBe(0);
    expect(session.token.isLoggedIn).toBe(false);
    expect(session.salon).toBeNull();
  });
});
