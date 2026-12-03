import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { LOCAL_DISCOVERY_PATH, readLocalPage } from "@/shared/seo/localDiscovery";
import { absoluteUrl, NOINDEX_FOLLOW_ROBOTS, SITE_OG_IMAGE } from "@/shared/seo/site";
import JsonLd from "@/shared/seo/JsonLd";
import { RouteAddress } from "@/shared/data/routeAddress";
import { formatToman } from "@/shared/utils/salonDisplay";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  await connection();
  const page = await readLocalPage((await params).slug);
  if (!page) notFound();
  const description = page.introduction.length > 160 ? `${page.introduction.slice(0, 159)}…` : page.introduction;
  return {
    title: page.title,
    description,
    ...(page.eligible ? { alternates: { canonical: page.path } } : { robots: NOINDEX_FOLLOW_ROBOTS }),
    openGraph: { type: "website", url: page.path, title: page.title, description, images: [SITE_OG_IMAGE] },
    twitter: { card: "summary_large_image", title: page.title, description, images: [SITE_OG_IMAGE] },
  };
}

export default async function LocalSalonPage({ params }: Props) {
  await connection();
  const page = await readLocalPage((await params).slug);
  if (!page) notFound();
  return (
    <article className="mx-auto max-w-[720px] space-y-5 px-4 pb-32 pt-24">
      <nav aria-label="مسیر صفحه" className="flex flex-wrap gap-3 text-sm">
        <Link href={LOCAL_DISCOVERY_PATH} className="text-primary">سالن‌ها بر اساس موقعیت</Link>
        <span aria-current="page">{page.title}</span>
      </nav>
      <h1 className="text-2xl font-bold">{page.title}</h1>
      <p className="leading-8 text-foreground-muted">{page.introduction}</p>
      {page.salons.length ? (
        <ul className="grid gap-3 sm:grid-cols-2">
          {page.salons.map((salon) => (
            <li key={salon.id} className="rounded-xl border border-input-border p-4">
              <Link href={RouteAddress.SALONS.PAGE(salon)} className="font-bold text-primary">{salon.name}</Link>
              {salon.services && <p className="mt-2 text-sm text-foreground-muted">{salon.services}</p>}
              {salon.minPrice != null && salon.minPrice > 0 && (
                <p className="mt-2 text-sm">شروع از {formatToman(salon.minPrice)} تومان</p>
              )}
            </li>
          ))}
        </ul>
      ) : <p>در حال حاضر سالنی برای این محدوده در فهرست نیست.</p>}
      {page.eligible && (
        <JsonLd data={{
          "@context": "https://schema.org",
          "@type": "ItemList",
          itemListElement: page.salons.map((salon, index) => ({
            "@type": "ListItem", position: index + 1, name: salon.name,
            url: absoluteUrl(RouteAddress.SALONS.PAGE(salon)),
          })),
        }} />
      )}
      <Link href={RouteAddress.SEARCH.BASE} className="inline-block text-primary">جستجوی همهٔ سالن‌ها</Link>
    </article>
  );
}
