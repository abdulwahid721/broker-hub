import { getBrokerDatabase } from "@/lib/store";
import { BrokerWorkspace } from "@/components/BrokerWorkspace";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const initialData = await getBrokerDatabase();
  return <BrokerWorkspace initialData={initialData} />;
}
