import type { Metadata } from "next";
import HomeView from "@/app/(pages)/(main-pages)/(home)/HomeView";
import {
  getApprovedSalonsFirstPage,
  getServiceTypes,
} from "@/services/domains/salons/server/publicSalonData";
import JsonLd from "@/shared/seo/JsonLd";
import { SITE_DESCRIPTION, SITE_LOGO_PATH, SITE_NAME, SITE_NAME_LATIN, SITE_URL, absoluteUrl } from "@/shared/seo/site";

/** The salon list on the home page is refreshed at most every 5 minutes. */
export const revalidate = 300;

export const metadata: Metadata = {
  title: "رزرو آنلاین نوبت آرایشگاه و سالن زیبایی",
  alternates: { canonical: "/" },
};

const SITE_JSON_LD = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": `${SITE_URL}/#organization`,
      name: SITE_NAME,
      alternateName: SITE_NAME_LATIN,
      url: SITE_URL,
      logo: absoluteUrl(SITE_LOGO_PATH),
    },
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      name: SITE_NAME,
      alternateName: SITE_NAME_LATIN,
      url: SITE_URL,
      description: SITE_DESCRIPTION,
      inLanguage: "fa-IR",
      publisher: { "@id": `${SITE_URL}/#organization` },
    },
  ],
};

export default async function HomePage() {
  // Same first page the client asks for: salon cards and categories are in the initial HTML
  // (links crawlers can follow). A failed read leaves them to the client, as before.
  const [salons, serviceTypes] = await Promise.all([getApprovedSalonsFirstPage(8), getServiceTypes()]);
  return (
    <>
      <JsonLd data={SITE_JSON_LD} />
      <HomeView initialSalons={salons ?? undefined} initialServiceTypes={serviceTypes ?? undefined} />
    </>
  );
}
