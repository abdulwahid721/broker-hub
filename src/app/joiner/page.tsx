import { getBrokerSnapshot } from "@/lib/store";
import { JoinerDashboardClient } from "@/components/JoinerDashboardClient";

export const dynamic = "force-dynamic";

export default async function JoinerPage() {
  const snapshot = await getBrokerSnapshot();
  return <JoinerDashboardClient initialSnapshot={snapshot} />;
}
