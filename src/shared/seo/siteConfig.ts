const productionOrigin = "https://saffa.ir";

export function resolveSiteOrigin(value: string | undefined): string {
  const raw = value?.trim();
  if (!raw) return productionOrigin;

  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error("NEXT_PUBLIC_SITE_URL must be an absolute HTTP(S) origin");
  }
  if (!/^https?:\/\/[^/?#\\]+\/?$/i.test(raw) || url.username || url.password) {
    throw new Error("NEXT_PUBLIC_SITE_URL must be an HTTP(S) origin without credentials, path, query or fragment");
  }
  return url.origin;
}

export const siteOrigin = resolveSiteOrigin(process.env.NEXT_PUBLIC_SITE_URL);
export const searchIndexingEnabled = process.env.NODE_ENV !== "development"
  && process.env.SAFFA_DEPLOYMENT_ENV !== "staging"
  && siteOrigin === productionOrigin;
