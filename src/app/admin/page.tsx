import { getBrokerSnapshot } from "@/lib/store";
import { AdminDashboardClient } from "@/components/AdminDashboardClient";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const initialSnapshot = await getBrokerSnapshot();
  return <AdminDashboardClient initialSnapshot={initialSnapshot} />;
}
