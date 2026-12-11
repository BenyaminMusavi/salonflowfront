export interface IDirectionsTarget {
  latitude?: number | null;
  longitude?: number | null;
  /** Place name shown as the pin label (salon name). */
  label: string;
  /** Text address, used for the fallback search and the copy button. */
  address?: string | null;
}

export interface IDirectionOption {
  id: "neshan";
  label: string;
  href: string;
}

export function hasValidCoordinates(
  latitude: number | null | undefined,
  longitude: number | null | undefined
): latitude is number {
  return (
    typeof latitude === "number" &&
    typeof longitude === "number" &&
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    Math.abs(latitude) <= 90 &&
    Math.abs(longitude) <= 180
  );
}

export function neshanHref(lat: number, lng: number): string {
  return "https://neshan.org/maps/share/" + lat + "," + lng;
}

export function buildDirectionOptions(target: IDirectionsTarget): IDirectionOption[] {
  const { latitude, longitude, address } = target;
  if (hasValidCoordinates(latitude, longitude)) {
    return [{ id: "neshan", label: "مسیریابی با نشان", href: neshanHref(latitude, longitude!) }];
  }
  return address?.trim()
    ? [{ id: "neshan", label: "جست‌وجوی آدرس در نشان", href: "https://neshan.org/maps/search/" + encodeURIComponent(address.trim()) }]
    : [];
}

export interface IAddressBranch {
  city?: string | null;
  address?: string | null;
  latitude?: number | null;
  longitude?: number | null;
}

/**
 * The branch whose address and coordinates the salon page shows. The salon detail API sends address/city only on the
 * BRANCHES (never at the salon level), so the page must derive them from here: prefer the first branch with real
 * coordinates (so the address and the directions destination are the same place), else the first one with an address.
 */
export function pickAddressBranch<T extends IAddressBranch>(branches: T[] | null | undefined): T | undefined {
  const list = branches ?? [];
  return (
    list.find((b) => hasValidCoordinates(b.latitude, b.longitude)) ??
    list.find((b) => !!b.address?.trim()) ??
    list.find((b) => !!b.city?.trim())
  );
}

/** «تهران، خیابان ...»; the city is not repeated when the address already starts with / contains it. */
export function formatBranchLocation(branch: IAddressBranch | undefined): string | null {
  if (!branch) return null;
  const city = branch.city?.trim();
  const address = branch.address?.trim();
  if (city && address?.includes(city)) return address;
  return [city, address].filter(Boolean).join("، ") || null;
}
