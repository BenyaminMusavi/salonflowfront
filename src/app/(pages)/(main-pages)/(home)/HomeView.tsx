import React from "react";
import { InstallEntry, InstallOffer } from "@/shared/pwa/InstallEntry";
import Link from "next/link";
import { businessPages } from "@/shared/seo/businessSeo";
import { getLocalRegistry, LOCAL_DISCOVERY_PATH } from "@/shared/seo/localDiscovery";
import type { ISalonCard } from "@/services/domains/salons/types/salons.type";
import type { IServiceType } from "@/services/domains/service-type/types/service-type.type";
import HomeSalons from "@/app/(pages)/(main-pages)/(home)/components/home-salons/HomeSalons";
import HomeHeader from "@/app/(pages)/(main-pages)/(home)/components/home-header/HomeHeader";
import HomeSearch from "@/app/(pages)/(main-pages)/(home)/components/home-search/HomeSearch";
import IncompleteDraftBanner from "@/app/(pages)/(main-pages)/(home)/components/incomplete-draft-banner/IncompleteDraftBanner";
import HomeNextAppointment from "@/app/(pages)/(main-pages)/(home)/components/home-next-appointment/HomeNextAppointment";
import HomeExplore from "@/app/(pages)/(main-pages)/(home)/components/home-explore/HomeExplore";
import HomeNearbySalons from "@/app/(pages)/(main-pages)/(home)/components/home-nearby-salons/HomeNearbySalons";

interface HomeViewProps {
  /** Server-read first page of approved salons (SSR). */
  initialSalons?: ISalonCard[];
  initialServiceTypes?: IServiceType[];
}

function HomeView({ initialSalons, initialServiceTypes }: HomeViewProps) {
  return (
    <div className="flex min-h-dvh flex-col gap-y-5 pb-[calc(6.5rem+env(safe-area-inset-bottom))] pt-24">
      <HomeHeader />
      <IncompleteDraftBanner />
      <HomeNextAppointment />
      <HomeSearch />
      <HomeNearbySalons />
      <HomeSalons initialSalons={initialSalons} />
      <HomeExplore initialSalons={initialSalons} initialServiceTypes={initialServiceTypes} />
      <InstallOffer />
      <div className="mt-auto flex items-center justify-between gap-4 px-safe-area pt-2">
        <div className="flex flex-wrap gap-x-4 gap-y-2 text-sm font-bold text-primary">
          <Link href={businessPages.overview.path}>نرم‌افزار مدیریت سالن صفا</Link>
          <InstallEntry />
          {getLocalRegistry().length > 0 && <Link href={LOCAL_DISCOVERY_PATH}>سالن‌ها بر اساس موقعیت</Link>}
        </div>
        <a
          referrerPolicy="origin"
          target="_blank"
          href="https://trustseal.enamad.ir/?id=7712541&Code=Wx8KM798SLBkVoF6xKgfDqKOyoKNffTk"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            loading="lazy"
            referrerPolicy="origin"
            src="https://trustseal.enamad.ir/logo.aspx?id=7712541&Code=Wx8KM798SLBkVoF6xKgfDqKOyoKNffTk"
            alt="نماد اعتماد الکترونیکی"
            className="h-16 w-auto"
            style={{ cursor: "pointer" }}
            // @ts-expect-error -- eNamad's verification script looks for this exact non-standard "code" attribute; must not become "data-code" or be dropped
            code="Wx8KM798SLBkVoF6xKgfDqKOyoKNffTk"
          />
        </a>
      </div>
    </div>
  );
}

export default HomeView;
