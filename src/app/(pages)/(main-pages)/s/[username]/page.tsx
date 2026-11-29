import type { Metadata } from "next";
import { getPublicSalonByUsername } from "@/services/domains/salons/server/publicSalonData";
import { loadSalonPageData, SalonPageContent, salonPageMetadata } from "../../salons/[id]/salonPageServer";

type Props = { params: Promise<{ username: string }> };

/**
 * ISR: rendered on first request, then refreshed at most every 5 minutes (salon prices / hours).
 * Must be a literal (route segment config); keep equal to SALON_PAGE_REVALIDATE.
 */
export const revalidate = 300;

export function generateStaticParams() {
  return [];
}

function decodeUsername(raw: string): string {
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const username = decodeUsername((await params).username);
  return salonPageMetadata(await getPublicSalonByUsername(username));
}

/** Canonical public page of a salon. Every API call on the page still uses the salon's Guid. */
export default async function SalonByUsernamePage({ params }: Props) {
  const username = decodeUsername((await params).username);
  const data = await loadSalonPageData(await getPublicSalonByUsername(username));
  return <SalonPageContent data={data} source={{ username }} />;
}
