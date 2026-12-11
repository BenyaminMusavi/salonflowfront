"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { Swiper, SwiperSlide } from "swiper/react";
import { Pagination } from "swiper/modules";
import "swiper/css";
import "swiper/css/pagination";
import { salonImageSrc } from "@/shared/utils/salonDisplay";
import {
  ISalon,
  ISalonGalleryItem,
} from "@/services/domains/salons/types/salon.type";

export function resolveGallery(salon: ISalon): string[] {
  const fromGallery =
    salon.gallery
      ?.map((item) => {
        if (typeof item === "string") return item;
        const g = item as ISalonGalleryItem;
        return g.url || g.imageUrl || "";
      })
      .filter(Boolean) ?? [];

  const photos = [salon.coverImageUrl, ...fromGallery, salon.bannerImageUrl]
    .filter((src): src is string => !!src?.trim()).map((src) => src.trim());
  return photos.length ? Array.from(new Set(photos)) : salon.imageUrl ? [salon.imageUrl] : [];
}

function BrandedFallback({ name }: { name: string }) {
  const monogram = (name.trim().charAt(0) || "س").toUpperCase();

  return (
    <div
      className="relative flex h-[35vh] w-full items-center justify-center overflow-hidden"
      aria-hidden
    >
      <div className="absolute inset-0 bg-salon-hero" />
      <div className="absolute inset-0 bg-salon-hero-dots bg-[length:18px_18px] opacity-[0.14]" />
      <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-background to-transparent" />
      <span className="relative z-10 flex h-20 w-20 items-center justify-center rounded-full border border-border bg-surface/80 text-3xl font-bold text-foreground-muted">
        {monogram}
      </span>
    </div>
  );
}

interface SalonsDetailHeroProps {
  salon: ISalon;
}

export default function SalonsDetailHero({ salon }: SalonsDetailHeroProps) {
  const images = resolveGallery(salon);
  const viewer = useRef<HTMLDialogElement>(null);
  const [active, setActive] = useState(0);
  const [zoom, setZoom] = useState(false);
  const move = (delta: number) => {
    setZoom(false);
    setActive((i) => (i + delta + images.length) % images.length);
  };

  if (images.length === 0) {
    return <BrandedFallback name={salon.name} />;
  }

  return (
    <div className="relative w-full overflow-hidden">
      <Swiper
        modules={[Pagination]}
        pagination={{ clickable: true }}
        loop={images.length > 1}
        className="h-full w-full home-swiper"
      >
        {images.map((img, i) => {
          const src = salonImageSrc(img, "");
          if (!src) return null;
          return (
            <SwiperSlide key={`${src}-${i}`}>
              <button type="button" className="relative block h-[35vh] w-full cursor-zoom-in"
                aria-label={`نمایش تصویر ${i + 1} از ${images.length}`}
                onClick={() => { setActive(i); setZoom(false); viewer.current?.showModal(); }}>
                <Image
                  src={src}
                  alt={`${salon.name}-${i}`}
                  fill
                  unoptimized={/^https?:\/\//i.test(src)}
                  className="object-cover"
                  priority={i === 0}
                />
                <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-background to-transparent" />
                <span className="absolute bottom-6 start-4 rounded-full bg-black/65 px-3 py-1 text-xs text-white">{i + 1} از {images.length}</span>
              </button>
            </SwiperSlide>
          );
        })}
      </Swiper>
      <dialog ref={viewer} aria-label="گالری سالن"
        className="fixed inset-0 m-auto h-dvh max-h-none w-screen max-w-none bg-black p-0 text-white backdrop:bg-black"
        onKeyDown={(event) => {
          if (event.key === "ArrowLeft") move(1);
          if (event.key === "ArrowRight") move(-1);
        }}>
        <div className="flex h-full flex-col gap-2 p-4">
          <div className="flex items-center justify-between">
            <button type="button" className="p-3" onClick={() => viewer.current?.close()}>بستن</button>
            <span aria-live="polite">{active + 1} از {images.length}</span>
          </div>
          <div className="min-h-0 flex-1 overflow-auto" dir="ltr">
            <button type="button" className={zoom ? "relative block h-[200%] w-[200%] cursor-zoom-out" : "relative block h-full w-full cursor-zoom-in"}
              aria-label={zoom ? "کوچک‌نمایی" : "بزرگ‌نمایی"} onClick={() => setZoom(!zoom)}>
              <Image fill unoptimized className="object-contain" src={salonImageSrc(images[active] ?? images[0], "")} alt={salon.name} />
            </button>
          </div>
          {images.length > 1 && <div className="flex justify-between">
            <button type="button" className="p-3" onClick={() => move(-1)}>قبلی</button>
            <button type="button" className="p-3" onClick={() => move(1)}>بعدی</button>
          </div>}
        </div>
      </dialog>
    </div>
  );
}
