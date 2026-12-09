import SubscriptionsView from "./SubscriptionsView";

export default async function SubscriptionsPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; invoice?: string }>;
}) {
  const { from, invoice } = await searchParams;
  const key = typeof invoice === "string" ? invoice.toLowerCase() : "";
  const isPublicId = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(key);
  const isLegacyId = /^[1-9]\d*$/.test(key) && Number.isSafeInteger(Number(key));
  return <SubscriptionsView
    fromOnboarding={from === "onboarding"}
    invoiceKey={isPublicId || isLegacyId ? key : undefined}
  />;
}
