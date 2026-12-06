import { getBrokerSnapshot } from "@/lib/store";
import { AuthPortal } from "@/components/AuthPortal";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const snapshot = await getBrokerSnapshot();
  return (
    <AuthPortal
      demoUsers={snapshot.users}
      storageBackend={snapshot.storageBackend}
    />
  );
}
