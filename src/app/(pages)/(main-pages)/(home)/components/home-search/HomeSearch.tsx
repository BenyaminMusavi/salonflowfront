"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { MagnifyingGlassIcon } from "@phosphor-icons/react";
import { RouteAddress } from "@/shared/data/routeAddress";

export default function HomeSearch() {
  const router = useRouter();
  const [query, setQuery] = useState("");

  const search = () => {
    const params = new URLSearchParams();
    const trimmed = query.trim();
    if (trimmed) params.set("search", trimmed);
    const qs = params.toString();
    router.push(
      qs ? `${RouteAddress.SEARCH.BASE}?${qs}` : RouteAddress.SEARCH.BASE
    );
  };

  return (
    <div className="px-safe-area">
      <h1 className="mb-3 text-[15px] font-bold leading-7 text-foreground">
        رزرو آنلاین نوبت آرایشگاه و سالن زیبایی
      </h1>
      <form
        className="flex gap-2 items-center"
        onSubmit={(event) => {
          event.preventDefault();
          search();
        }}
      >
        <div className="relative flex-1">
          <MagnifyingGlassIcon
            size={20}
            aria-hidden="true"
            className="absolute left-4 top-1/2 -translate-y-1/2 text-primary"
          />

          <input
            className="
              w-full pl-10 pr-4 py-3
              rounded-full
              border bg-foreground/5
              text-foreground
              placeholder:text-input-placeholder
              outline-none
              focus:ring-2 focus:ring-foreground/10
              transition
              text-[14px]
            "
            aria-label="نام سالن، شهر یا خدمت"
            placeholder="نام سالن، شهر یا خدمت"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <button type="submit" className="rounded-full bg-primary px-4 py-3 text-sm font-bold text-primary-foreground">
          جستجو
        </button>
      </form>
      <Link href={RouteAddress.SEARCH.BASE} className="mt-3 inline-block text-sm font-bold text-primary">
        مشاهدهٔ همهٔ سالن‌ها
      </Link>
    </div>
  );
}
