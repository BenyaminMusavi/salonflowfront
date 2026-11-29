"use client";

import type { ISalonCard } from "@/services/domains/salons/types/salons.type";
import { Swiper, SwiperSlide } from "swiper/react";
import { Pagination } from "swiper/modules";

import "swiper/css";
import "swiper/css/pagination";

import HomeSalonsCard from "@/app/(pages)/(main-pages)/(home)/components/home-salons/components/HomeSalonsCard";
import barbershop from "@/shared/assets/images/barbershop.png";
import { useQueryApprovedSalons } from "@/services/domains/salons/hooks/useQueryApprovedSalons";
import { useToggleFavorite } from "@/services/domains/favorites/hooks/useToggleFavorite";
import { RouteAddress } from "@/shared/data/routeAddress";
import { salonGenderLabel } from "@/shared/utils/genderLabel";
import { salonImageSrc } from "@/shared/utils/salonDisplay";

function HomeSalonSlide({
  id,
  username,
  name,
  address,
  imageUrl,
  rating,
  reviewCount,
}: {
  id: string;
  username?: string | null;
  name: string;
  address: string;
  imageUrl?: string | null;
  rating?: number | null;
  reviewCount?: number | null;
}) {
  const { isFavorite, canToggle, isPending, toggle } = useToggleFavorite(id);

  return (
    <HomeSalonsCard
      href={RouteAddress.SALONS.PAGE({ id, username })}
      name={name}
      address={address}
      image={salonImageSrc(imageUrl, barbershop.src)}
      rating={rating}
      reviewCount={reviewCount}
      saved={isFavorite}
      canFavorite={canToggle}
      onToggleFavorite={toggle}
      favoritePending={isPending}
    />
  );
}

function HomeSalons({ initialSalons }: { initialSalons?: ISalonCard[] }) {
  const query = useQueryApprovedSalons({
    page: 1,
    pageSize: 8,
  });
  // Server-read list (SSR) until the client copy arrives; never written into the query cache.
  const salons = query.data?.data?.items ?? initialSalons ?? [];
  const isLoading = query.isLoading && !initialSalons;
  const isError = query.isError && !initialSalons;

  return (
    <div className="flex flex-col gap-y-3 px-safe-area">
      <span className="text-[24px] font-bold text-foreground">سالن مناسب خودتان را پیدا کنید</span>
      <div>
        {isLoading && (
          <div className="flex h-[280px] items-center justify-center rounded-[32px] bg-surface text-sm text-foreground-muted">
            در حال بارگذاری سالن‌ها…
          </div>
        )}

        {isError && (
          <div className="flex h-[280px] items-center justify-center rounded-[32px] bg-surface text-sm text-error">
            خطا در دریافت سالن‌ها
          </div>
        )}

        {!isLoading && !isError && salons.length === 0 && (
          <div className="flex h-[280px] items-center justify-center rounded-[32px] bg-surface text-sm text-foreground-muted">
            سالنی یافت نشد
          </div>
        )}

        {salons.length > 0 && (
          <Swiper
            modules={[Pagination]}
            slidesPerView={1}
            spaceBetween={12}
            pagination={{ clickable: true }}
            className="home-swiper"
          >
            {salons.map((salon) => (
              <SwiperSlide key={salon.id}>
                <HomeSalonSlide
                  id={salon.id}
                  username={salon.username}
                  name={salon.name}
                  address={
                    [salonGenderLabel(salon.genderType), salon.services]
                      .filter(Boolean)
                      .join(" · ") || "—"
                  }
                  imageUrl={salon.bannerImageUrl ?? salon.coverImageUrl ?? salon.imageUrl}
                  rating={salon.rating}
                  reviewCount={salon.reviewCount}
                />
              </SwiperSlide>
            ))}
          </Swiper>
        )}
      </div>
    </div>
  );
}

export default HomeSalons;
