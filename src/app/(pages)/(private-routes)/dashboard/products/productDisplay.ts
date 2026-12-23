import type { ISalonProduct, ISalonProductBranchListing } from "@/services/domains/salon-products/types/salon-products.type";

export function productPhotoSrc(product: { photos?: { thumbnailUrl?: string | null; url?: string | null }[] | null }) {
  const photo = product.photos?.[0];
  return photo?.thumbnailUrl || photo?.url || null;
}

export function listingsForView(
  product: ISalonProduct,
  branchPublicId: string | null
): ISalonProductBranchListing[] {
  const listings = product.branches ?? [];
  if (!branchPublicId) return listings;
  return listings.filter((listing) => listing.branchPublicId === branchPublicId);
}

export function listingSummary(listings: ISalonProductBranchListing[]) {
  const active = listings.filter((listing) => listing.isActive);
  const rows = active.length ? active : listings;
  if (!rows.length) {
    return {
      price: null as number | null,
      discountedPrice: null as number | null,
      finalPrice: null as number | null,
      stockQuantity: null as number | null,
      isOutOfStock: false,
      isLowStock: false,
      purchasePrice: null as number | null,
    };
  }
  const finals = rows.map((row) => row.finalPrice);
  const minFinal = Math.min(...finals);
  const samePrice = rows.every((row) => row.price === rows[0].price && row.discountedPrice === rows[0].discountedPrice);
  return {
    price: samePrice ? rows[0].price : minFinal,
    discountedPrice: samePrice ? rows[0].discountedPrice : null,
    finalPrice: minFinal,
    stockQuantity: rows.reduce((sum, row) => sum + row.stockQuantity, 0),
    isOutOfStock: rows.every((row) => row.isOutOfStock),
    isLowStock: rows.some((row) => row.isLowStock),
    purchasePrice: rows.length === 1 ? rows[0].purchasePrice : null,
  };
}
