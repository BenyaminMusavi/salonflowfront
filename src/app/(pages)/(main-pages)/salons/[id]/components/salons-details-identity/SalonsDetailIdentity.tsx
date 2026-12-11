"use client";

import RatingValue from "@/shared/components/composites/rating/RatingValue";
import FavoriteHeartButton from "@/shared/components/composites/favorite-heart/FavoriteHeartButton";
import SalonShareButton from "@/shared/components/composites/salon-share/SalonShareButton";
import { salonImageSrc } from "@/shared/utils/salonDisplay";

interface SalonsDetailIdentityProps {
  name: string;
  /** Current public-link username; the share button is hidden without it. */
  username?: string | null;
  /** MediaUsageType.Profile — shown here as the salon's logo badge. */
  logoUrl?: string | null;
  rating?: number | null;
  reviewCount?: number | null;
  isFavorite?: boolean;
  canFavorite?: boolean;
  favoritePending?: boolean;
  onToggleFavorite?: () => void;
}

function SalonLogoBadge({ name, logoUrl }: { name: string; logoUrl?: string | null }) {
  const src = salonImageSrc(logoUrl, "");
  const monogram = (name.trim().charAt(0) || "س").toUpperCase();

  return (
    <div className="h-12 w-12 shrink-0 overflow-hidden rounded-full border border-border bg-surface">
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={name} className="h-full w-full object-cover" />
      ) : (
        <div className="flex h-full w-full items-center justify-center text-base font-bold text-foreground-muted">
          {monogram}
        </div>
      )}
    </div>
  );
}

export default function SalonsDetailIdentity({
  name,
  username,
  logoUrl,
  rating,
  reviewCount,
  isFavorite = false,
  canFavorite = false,
  favoritePending = false,
  onToggleFavorite,
}: SalonsDetailIdentityProps) {
  return (
    <div className="flex flex-col gap-2 px-safe-area sm:flex-row sm:items-start sm:justify-between -mt-2">
      <div className="flex min-w-0 items-center gap-3">
        <SalonLogoBadge name={name} logoUrl={logoUrl} />
        <h1 className="min-w-0 [overflow-wrap:anywhere] text-xl sm:text-2xl font-bold text-foreground">{name}</h1>
      </div>
      <div className="flex shrink-0 items-center gap-2 self-end sm:self-auto">
        <SalonShareButton
          username={username}
          salonName={name}
          className="h-9 w-9 rounded-full bg-surface"
        />
        <FavoriteHeartButton
          isFavorite={isFavorite}
          disabled={!canFavorite}
          pending={favoritePending}
          onToggle={onToggleFavorite}
          size={18}
          className="h-9 w-9 bg-surface"
          iconClassName={isFavorite ? "text-error" : "text-foreground"}
        />
        <div className="flex items-center gap-1 rounded-full bg-surface px-3 py-1.5">
          <RatingValue
            rating={rating}
            reviewCount={reviewCount}
            iconSize={16}
            iconClassName="text-orange-400"
            textClassName="text-sm font-medium text-foreground"
          />
        </div>
      </div>
    </div>
  );
}
