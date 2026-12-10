import { formatToman } from "@/shared/utils/salonDisplay";

export default function EstimatedPriceLabel({ from, to, deposit, serviceName, className }: {
  from: number;
  to?: number | null;
  deposit?: number | null;
  serviceName?: string;
  className?: string;
}) {
  const amount = to == null ? `از ${formatToman(from)}` : `${formatToman(from)} تا ${formatToman(to)}`;
  return <span className={className}>
    <span className="block break-words">برآورد{serviceName ? ` ${serviceName}` : ""} {amount} تومان</span>
    {deposit != null && deposit > 0 && <span className="block">بیعانهٔ ثابت {formatToman(deposit)} تومان</span>}
  </span>;
}
