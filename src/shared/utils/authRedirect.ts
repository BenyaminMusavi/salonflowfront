import { RouteAddress } from "@/shared/data/routeAddress";
import { useTokenStore } from "@/services/authentication-store/useTokenStore";

export const AUTH_CALLBACK_KEY = "auth_callback";

export const saveAuthCallback = (callback: string) => {
  if (isSafeInternalPath(callback)) sessionStorage.setItem(AUTH_CALLBACK_KEY, callback);
};

export const getAuthCallback = () => {
  return sessionStorage.getItem(AUTH_CALLBACK_KEY);
};

export const clearAuthCallback = () => {
  sessionStorage.removeItem(AUTH_CALLBACK_KEY);
};

const staticDestinations = new Set<string>([
  RouteAddress.HOME.BASE,
  ...Object.entries(RouteAddress).filter(([group]) => group !== "AUTH")
    .flatMap(([, routes]) => Object.values(routes))
    .filter((route): route is string => typeof route === "string"),
  "/install", "/business", "/business/features", "/business/pricing", "/locations",
]);

const detailDestination = /^\/(?:reservation\/[\w-]+|s\/[\w-]+|salons\/[\w-]+(?:\/book)?|(?:guides|locations)\/[^/]+|dashboard\/(?:customers|staff|schedules\/appointment)\/[\w-]+)$/;

export function isSafeInternalPath(path: string): boolean {
  if (!path.startsWith("/") || path.startsWith("//") || /[\\\x00-\x20\x7f]/.test(path)) return false;
  const base = "https://navigation.invalid";
  try {
    const url = new URL(path, base);
    if (url.origin !== base || url.pathname !== path.split(/[?#]/, 1)[0]) return false;
    if (/%(?:2f|5c|25|0[0-9a-f]|1[0-9a-f]|7f)/i.test(url.pathname)) return false;
    const pathname = url.pathname.replace(/\/$/, "") || "/";
    return staticDestinations.has(pathname) || detailDestination.test(pathname);
  } catch {
    return false;
  }
}

/**
 * Builds `/auth/login?callback=...` (and optional register) so AuthCallbackHandler
 * can persist the return path across OTP / multi-step auth.
 */
export function buildAuthHref(
  authPath: string,
  callback?: string | null
): string {
  if (!callback || !isSafeInternalPath(callback)) return authPath;
  const params = new URLSearchParams({ callback });
  return `${authPath}?${params.toString()}`;
}

/**
 * Prefer the current tab's callback, then the stored return path, then home.
 * Clears both so a later login does not reuse a stale destination.
 */
export function resolvePostLoginRedirect(
  fallback: string = RouteAddress.HOME.BASE
): string {
  const fromStore = useTokenStore.getState().redirectUrl;
  const fromSession =
    typeof window !== "undefined" ? getAuthCallback() : null;

  useTokenStore.setState({ redirectUrl: undefined });
  if (typeof window !== "undefined") {
    clearAuthCallback();
  }

  return [fromSession, fromStore, fallback].find(
    (path): path is string => !!path && isSafeInternalPath(path)
  ) ?? RouteAddress.HOME.BASE;
}

export function getLoginHref(returnPath?: string | null): string {
  return buildAuthHref(RouteAddress.AUTH.LOGIN.BASE, returnPath);
}

export const AUTH_LOGOUT_REASON_KEY = "auth_logout_reason";

export function setAuthLogoutReason(reason: "membership" | "expired") {
  if (typeof window === "undefined") return;
  sessionStorage.setItem(AUTH_LOGOUT_REASON_KEY, reason);
}

export function consumeAuthLogoutReason(): "membership" | "expired" | null {
  if (typeof window === "undefined") return null;
  const value = sessionStorage.getItem(AUTH_LOGOUT_REASON_KEY);
  sessionStorage.removeItem(AUTH_LOGOUT_REASON_KEY);
  if (value === "membership" || value === "expired") return value;
  return null;
}
