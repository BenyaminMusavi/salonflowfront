import { OwnerOnly } from "../../_components/OwnerOnly";
import SalonSmsView from "./SalonSmsView";

export default function DashboardSalonSmsPage() {
  return (
    <OwnerOnly>
      <SalonSmsView />
    </OwnerOnly>
  );
}
