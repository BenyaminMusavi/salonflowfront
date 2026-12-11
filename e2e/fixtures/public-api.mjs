import { readFile } from "node:fs/promises";
import { createServer } from "node:http";

const salon = JSON.parse(await readFile(new URL("./public-salon.json", import.meta.url), "utf8"));
const region = JSON.parse(await readFile(new URL("./public-region.json", import.meta.url), "utf8"));
const estimatedPrice = { serviceName: "رنگ مو", from: 300_000, to: 500_000, deposit: 80_000 };
const card = {
  id: salon.id, username: salon.username, name: salon.name, rating: salon.rating,
  services: "رنگ مو، کوتاهی مو", estimatedPrice, branchPublicId: "1fa347d3-07ea-48bf-a197-040d60611de0",
};
const secondCard = {
  ...card,
  id: "75b34f7a-12b4-4bab-b405-fe4792db99d2",
  username: "second-salon-fixture",
  name: "سالن دوم آزمون",
  branchPublicId: "067fc0b9-1e81-492f-83ad-34fc542bb764",
};
const guide = {
  slug: "guide-fixture", title: "راهنمای نمونه آزمون", description: "راهنمای آزمایشی برای بررسی پیوند بازگشت.",
  body: "متن راهنمای آزمایشی", author: "صفا", category: "راهنما", indexable: true,
  publishedAt: "2026-10-20T00:00:00Z", changedAt: "2026-10-20T00:00:00Z",
};
const port = Number(process.argv[2]);
const emptyPage = { items: [], page: 1, pageSize: 10, totalCount: 0, totalPages: 0, hasNext: false, hasPrevious: false };

createServer((request, response) => {
  const url = new URL(request.url ?? "/", "http://localhost");
  const send = (status, data) => {
    response.writeHead(status, { "Content-Type": "application/json" });
    response.end(JSON.stringify({ data }));
  };
  switch (url.pathname) {
    case "/health":
      return send(200, true);
    case "/api/salons": {
      const page = Number(url.searchParams.get("page") ?? 1);
      const pageSize = Number(url.searchParams.get("pageSize") ?? 12);
      if (url.searchParams.get("cityPublicId") === region.cityId) {
        return send(200, { ...emptyPage, items: [card, secondCard], pageSize, totalCount: 2, totalPages: 1 });
      }
      return send(200, {
        items: page <= 2 ? [card] : [],
        page, pageSize, totalCount: pageSize + 1, totalPages: 2,
        hasNext: page === 1, hasPrevious: page > 1,
      });
    }
    case `/api/salons/${salon.id}`:
    case `/api/salons/by-username/${salon.username}`:
      return send(200, { ...salon, whatsappNumber: "09123456789",
        coverImageUrl: "https://images.example.test/cover.jpg", gallery: [{ url: "https://images.example.test/gallery.jpg" }],
        branches: [{ publicId: card.branchPublicId, branchId: 41, name: "شعبهٔ اصلی", isActive: true,
          latitude: 35.7, longitude: 51.3, address: "میدان ونک" }] });
    case `/api/salons/branches/${card.branchPublicId}/services`:
      return send(200, [{
        offeringPublicId: "estimate-offering", servicePublicId: "estimate-service", name: estimatedPrice.serviceName,
        price: 200_000, durationMinutes: 60, isOnlineBookable: true, requiresDeposit: true, depositAmount: estimatedPrice.deposit,
        priceEstimate: { from: estimatedPrice.from, to: estimatedPrice.to, allowsDirectBooking: true },
      }, {
        offeringPublicId: "fixed-offering", servicePublicId: "fixed-service", name: "کوتاهی مو",
        price: 150_000, durationMinutes: 30, isOnlineBookable: true,
      }]);
    case "/api/salons/by-username/unavailable-salon-fixture":
      return send(503, null);
    case "/api/reviews":
      return send(200, emptyPage);
    case "/api/service-type":
      return send(200, []);
    case "/api/locations/provinces":
      return send(200, [{ publicId: region.provinceId, name: "استان نمونه" }]);
    case "/api/locations/cities":
      return send(200, [{ publicId: region.cityId, name: "شهر نمونه" }]);
    case "/api/seo/guides":
      return send(200, [guide]);
    case "/api/seo/guides/guide-fixture":
      return send(200, guide);
    case "/api/subscriptions/plans":
      return send(200, [{ id: 1, name: "طرح نمونه", durationMonths: 1, price: 100000 }]);
    default:
      return send(404, null);
  }
}).listen(port, "127.0.0.1");
