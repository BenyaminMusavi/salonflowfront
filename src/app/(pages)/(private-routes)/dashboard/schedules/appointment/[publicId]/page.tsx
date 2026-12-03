import ScheduleAppointmentView from "./ScheduleAppointmentView";

export default async function ScheduleAppointmentPage({
  params, searchParams,
}: {
  params: Promise<{ publicId: string }>;
  searchParams: Promise<{ salon?: string }>;
}) {
  const [{ publicId }, { salon }] = await Promise.all([params, searchParams]);
  return <ScheduleAppointmentView publicId={publicId} expectedSalon={salon} />;
}