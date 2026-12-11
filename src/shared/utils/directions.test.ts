import { describe, expect, it } from "vitest";
import {
  buildDirectionOptions,
  formatBranchLocation,
  pickAddressBranch,
  hasValidCoordinates,
} from "./directions";

describe("hasValidCoordinates", () => {
  it("accepts a real pair and rejects missing, partial, NaN and out-of-range values", () => {
    expect(hasValidCoordinates(35.7, 51.3)).toBe(true);
    expect(hasValidCoordinates(null, null)).toBe(false);
    expect(hasValidCoordinates(35.7, null)).toBe(false);
    expect(hasValidCoordinates(Number.NaN, 51.3)).toBe(false);
    expect(hasValidCoordinates(95, 51.3)).toBe(false);
    expect(hasValidCoordinates(35.7, 200)).toBe(false);
  });
});

describe("buildDirectionOptions", () => {
  it("uses only Neshan, preferring coordinates to an address", () => {
    const target = { label: "سالن", address: "تهران، ونک" };
    expect(buildDirectionOptions({ ...target, latitude: 35.7, longitude: 51.3 }).map(o => o.href))
      .toEqual(["https://neshan.org/maps/share/35.7,51.3"]);
    expect(buildDirectionOptions(target)[0].href).toBe("https://neshan.org/maps/search/" + encodeURIComponent(target.address));
    expect(buildDirectionOptions({ label: "سالن" })).toEqual([]);
  });
});

describe("pickAddressBranch / formatBranchLocation (address comes from the branches, the salon-level fields do not exist)", () => {
  const withCoords = { city: "تهران", address: "ونک، پلاک ۱", latitude: 35.7, longitude: 51.3 };
  const noCoords = { city: "کرج", address: "گوهردشت", latitude: null, longitude: null };

  it("prefers a branch with real coordinates, then one with an address", () => {
    expect(pickAddressBranch([noCoords, withCoords])).toBe(withCoords);
    expect(pickAddressBranch([{ city: "قم" }, noCoords])).toBe(noCoords);
    expect(pickAddressBranch([{ city: "قم" }])).toEqual({ city: "قم" });
  });

  it("returns nothing when there are no branches", () => {
    expect(pickAddressBranch(undefined)).toBeUndefined();
    expect(pickAddressBranch([])).toBeUndefined();
    expect(formatBranchLocation(undefined)).toBeNull();
  });

  it("joins city and address, without repeating a city the address already contains", () => {
    expect(formatBranchLocation({ city: "تهران", address: "ونک، پلاک ۱" })).toBe("تهران، ونک، پلاک ۱");
    expect(formatBranchLocation({ city: "تهران", address: "تهران، ونک" })).toBe("تهران، ونک");
    expect(formatBranchLocation({ city: "تهران", address: null })).toBe("تهران");
    expect(formatBranchLocation({ city: " ", address: "  " })).toBeNull();
  });
});
