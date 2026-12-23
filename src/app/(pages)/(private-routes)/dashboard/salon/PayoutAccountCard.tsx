"use client";

import { useState } from "react";
import { API_ADDRESS } from "@/services/common/apiAddress";
import { writeMoney } from "@/services/domains/customer-money/customerMoney.service";
import { useMoneyAction } from "@/services/domains/customer-money/useMoneyAction";
import { BankIdentityFields, emptyBankIdentity, validBankIdentity } from "@/shared/components/composites/customer-money/BankIdentityFields";
import { MoneyActionButton, MoneyError } from "@/shared/components/composites/customer-money/MoneyControls";
import { formatSalonDayTime } from "@/shared/utils/salonTime";

type VerifiedAccount = { ibanLastFour: string; verifiedAtUtc: string };

export default function PayoutAccountCard({ salonId }: { salonId: string }) {
  const [identity, setIdentity] = useState(emptyBankIdentity);
  const [verified, setVerified] = useState<VerifiedAccount>();
  const action = useMoneyAction("owner");

  return (
    <section className="grid gap-3 rounded-2xl bg-surface-secondary p-4 text-sm">
      <p>شبا و شماره موبایل تأییدشدهٔ حساب باید به نام مالک سالن باشند.</p>
      {verified && (
        <p role="status">
          شبای منتهی به <bdi>{verified.ibanLastFour}</bdi> در {formatSalonDayTime(verified.verifiedAtUtc)} تأیید شد.
        </p>
      )}
      <form
        className="grid gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          if (!validBankIdentity(identity) || !window.confirm("این شبا برای تسویهٔ سالن ثبت شود؟")) return;
          void action.run(async () => {
            const result = await writeMoney<VerifiedAccount>("put", API_ADDRESS.CUSTOMER_MONEY.SALON_PAYOUT_ACCOUNT(salonId), {
              ...identity,
              iban: `IR${identity.iban}`,
            });
            if (!result) throw new Error();
            setIdentity(emptyBankIdentity);
            setVerified(result);
          });
        }}
      >
        <BankIdentityFields value={identity} onChange={setIdentity} />
        <MoneyActionButton type="submit" disabled={action.pending || !validBankIdentity(identity)}>
          احراز مالکیت و ثبت شبا
        </MoneyActionButton>
        <MoneyError>{action.error}</MoneyError>
      </form>
    </section>
  );
}
