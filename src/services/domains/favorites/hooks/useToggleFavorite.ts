import { useMemo } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useQueryFavorites } from "./useQueryFavorites";
import {
  useMutateAddFavorite,
  useMutateRemoveFavorite,
} from "./useMutateFavorite";
import { useTokenStore } from "@/services/authentication-store/useTokenStore";
import { getLoginHref } from "@/shared/utils/authRedirect";
import { useFavoriteIdsStore } from "../store/useFavoriteIdsStore";
import { useHydrated } from "@/shared/hooks/useHydrated";

/**
 * Toggle favorite by catalog Guid (`salonPublicId` === `SalonCardDto.id`).
 */
export const useToggleFavorite = (salonPublicId: string | undefined) => {
  const router = useRouter();
  const pathname = usePathname();
  const isLoggedIn = useTokenStore((s) => s.isLoggedIn);
  useQueryFavorites();
  const ids = useFavoriteIdsStore((s) => s.ids);
  const add = useMutateAddFavorite();
  const remove = useMutateRemoveFavorite();

  // The ids come from localStorage: hidden until hydration so server-rendered cards never mismatch.
  const hydrated = useHydrated();
  const isFavorite = useMemo(() => {
    if (!salonPublicId || !hydrated) return false;
    return ids.includes(salonPublicId);
  }, [ids, salonPublicId, hydrated]);

  const isPending = add.isPending || remove.isPending;

  const toggle = async () => {
    if (!salonPublicId) return;
    if (!isLoggedIn) {
      router.push(getLoginHref(pathname));
      return;
    }
    if (isFavorite) {
      await remove.mutateAsync(salonPublicId);
    } else {
      await add.mutateAsync(salonPublicId);
    }
  };

  return {
    isFavorite,
    isPending,
    canToggle: Boolean(salonPublicId),
    toggle,
  };
};
