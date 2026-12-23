import { OwnerOnly } from "../../_components/OwnerOnly";
import SalonDigipayView from "./SalonDigipayView";

export default function DashboardSalonDigipayPage() {
  return (
    <OwnerOnly>
      <SalonDigipayView />
    </OwnerOnly>
  );
}
