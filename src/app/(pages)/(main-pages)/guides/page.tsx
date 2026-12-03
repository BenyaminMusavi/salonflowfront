import Link from "next/link";
import { connection } from "next/server";
import { RouteAddress } from "@/shared/data/routeAddress";
import { listPublicGuides } from "@/shared/seo/guides";
import { NOINDEX_FOLLOW_ROBOTS } from "@/shared/seo/site";

export async function generateMetadata() {
  await connection();
  const guides = await listPublicGuides();
  return {
    title: "راهنمای ثبت نوبت و مدیریت سالن",
    description: "راهنماهای صفا برای انتخاب سالن، ثبت نوبت و کار با پنل مدیریت سالن.",
    ...(guides.length ? { alternates: { canonical: RouteAddress.GUIDES.BASE } } : { robots: NOINDEX_FOLLOW_ROBOTS }),
  };
}

export default async function GuidesPage() {
  await connection();
  const guides = await listPublicGuides();
  return (
    <article className="mx-auto max-w-[720px] space-y-5 px-4 pb-32 pt-24">
      <h1 className="text-2xl font-bold">راهنمای ثبت نوبت و مدیریت سالن</h1>
      {guides.length ? (
        <ul className="space-y-3">
          {guides.map((guide) => (
            <li key={guide.slug} className="rounded-xl border border-input-border p-4">
              <Link href={RouteAddress.GUIDES.DETAILS(guide.slug)} className="font-bold text-primary">{guide.title}</Link>
              <p className="mt-2 text-sm text-foreground-muted">{guide.description}</p>
            </li>
          ))}
        </ul>
      ) : <p>هنوز راهنمایی منتشر نشده است.</p>}
    </article>
  );
}
