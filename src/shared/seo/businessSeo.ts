import type { Metadata } from "next";
import { SITE_NAME, SITE_OG_IMAGE } from "./site";

export const businessPages = {
  overview: {
    path: "/business",
    title: "نوبت‌دهی آنلاین سالن و نرم‌افزار مدیریت آرایشگاه",
    description: "سالن خود را در صفا ثبت کنید، لینک رزرو آنلاین بگیرید و نوبت‌ها، برنامهٔ پرسنل، مشتریان و امور مالی سالن را یکجا مدیریت کنید.",
  },
  features: {
    path: "/business/features",
    title: "امکانات نرم‌افزار مدیریت سالن",
    description: "با امکانات نوبت‌دهی، مدیریت خدمات و پرسنل، پروندهٔ مشتری و گزارش‌های مالی در صفا آشنا شوید.",
  },
  pricing: {
    path: "/business/pricing",
    title: "تعرفهٔ اشتراک مدیریت سالن صفا",
    description: "دوره‌های اشتراک صفا، مبلغ پایهٔ هر دوره و مراحل ثبت سالن و انتخاب اشتراک را ببینید.",
  },
} as const;

export function businessMetadata({ path, title, description }: typeof businessPages[keyof typeof businessPages]): Metadata {
  const socialTitle = `${title} | ${SITE_NAME}`;
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: { type: "website", url: path, title: socialTitle, description, images: [SITE_OG_IMAGE] },
    twitter: { card: "summary_large_image", title: socialTitle, description, images: [SITE_OG_IMAGE] },
  };
}
