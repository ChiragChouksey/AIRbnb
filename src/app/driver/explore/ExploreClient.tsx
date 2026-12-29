"use client";

import { useMarketplace } from "@/lib/useMarketplace";
import { Marketplace } from "@/components/Marketplace";

export function ExploreClient() {
  const mk = useMarketplace();
  return <Marketplace mk={mk} />;
}
