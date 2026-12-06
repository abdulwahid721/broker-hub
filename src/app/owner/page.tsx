import { getBrokerSnapshot } from "@/lib/store";
import { RolePortalClient } from "@/components/RolePortalClient";

export const dynamic = "force-dynamic";

export default async function OwnerPage() {
  const snapshot = await getBrokerSnapshot();
  return <RolePortalClient expectedRole="owner" initialSnapshot={snapshot} />;
}
