import { OwnerOnly } from "../../_components/OwnerOnly";
import SalonPayoutView from "./SalonPayoutView";

export default function DashboardSalonPayoutPage() {
  return (
    <OwnerOnly>
      <SalonPayoutView />
    </OwnerOnly>
  );
}
