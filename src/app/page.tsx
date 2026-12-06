import { getBrokerSnapshot } from "@/lib/store";
import { BrokerWorkspace } from "@/components/BrokerWorkspace";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const initialSnapshot = await getBrokerSnapshot();
  return <BrokerWorkspace initialSnapshot={initialSnapshot} />;
}
