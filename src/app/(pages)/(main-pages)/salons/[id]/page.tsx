import type { Metadata } from "next";
import { getPublicSalonById } from "@/services/domains/salons/server/publicSalonData";
import { loadSalonPageData, SalonPageContent, salonPageMetadata } from "./salonPageServer";

type Props = { params: Promise<{ id: string }> };

/**
 * Internal Guid route (cards, booking, notifications link here). It stays a working page, but its
 * canonical is `/s/{username}` so search engines index one URL per salon.
 */
export const revalidate = 300;

export function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  return salonPageMetadata(await getPublicSalonById(id));
}

export default async function SalonsDetailPage({ params }: Props) {
  const { id } = await params;
  const data = await loadSalonPageData(await getPublicSalonById(id));
  return <SalonPageContent data={data} source={{ id }} />;
}
