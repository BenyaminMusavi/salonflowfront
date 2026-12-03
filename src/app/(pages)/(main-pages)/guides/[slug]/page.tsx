import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { RouteAddress } from "@/shared/data/routeAddress";
import { getPublicGuide } from "@/shared/seo/guides";
import JsonLd from "@/shared/seo/JsonLd";
import { absoluteUrl, NOINDEX_FOLLOW_ROBOTS, SITE_OG_IMAGE } from "@/shared/seo/site";
import { formatSalonDate } from "@/shared/utils/salonTime";

type Props = { params: Promise<{ slug: string }> };

async function getGuide({ params }: Props) {
  await connection();
  const guide = await getPublicGuide((await params).slug);
  if (!guide) notFound();
  return guide;
}

export async function generateMetadata(props: Props) {
  const guide = await getGuide(props);
  const path = RouteAddress.GUIDES.DETAILS(guide.slug);
  return {
    title: guide.title,
    description: guide.description,
    ...(guide.indexable ? { alternates: { canonical: path } } : { robots: NOINDEX_FOLLOW_ROBOTS }),
    openGraph: { title: guide.title, description: guide.description, url: path, images: [SITE_OG_IMAGE] },
    twitter: { card: "summary_large_image" as const, title: guide.title, description: guide.description, images: [SITE_OG_IMAGE] },
  };
}

export default async function GuidePage(props: Props) {
  const guide = await getGuide(props);
  return (
    <article className="mx-auto max-w-[720px] space-y-5 px-4 pb-32 pt-24">
      <Link href={RouteAddress.GUIDES.BASE} className="text-sm font-bold text-primary">همهٔ راهنماها</Link>
      <header className="space-y-3">
        <p className="text-sm text-foreground-muted">{guide.category}</p>
        <h1 className="text-2xl font-bold">{guide.title}</h1>
        <p>{guide.description}</p>
        <p className="text-sm text-foreground-muted">{guide.author} · <time dateTime={guide.publishedAt}>{formatSalonDate(guide.publishedAt)}</time></p>
      </header>
      <div className="space-y-4 leading-8">
        {guide.body.split(/\r?\n\s*\r?\n/).map((paragraph, index) => (
          <p key={index} className="whitespace-pre-line">{paragraph}</p>
        ))}
      </div>
      {guide.indexable && (
        <JsonLd data={{
          "@context": "https://schema.org",
          "@type": "Article",
          headline: guide.title,
          description: guide.description,
          author: { "@type": "Person", name: guide.author },
          datePublished: guide.publishedAt,
          dateModified: guide.changedAt,
          mainEntityOfPage: absoluteUrl(RouteAddress.GUIDES.DETAILS(guide.slug)),
        }} />
      )}
    </article>
  );
}
