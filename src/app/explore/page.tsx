"use client";

import { Suspense } from "react";
import dynamic from "next/dynamic";
import { useMarketplace } from "@/lib/useMarketplace";
import { Navbar } from "@/components/Navbar";
import { Marketplace } from "@/components/Marketplace";
import { Footer } from "@/components/Footer";

const CityCanvas = dynamic(() => import("@/components/city/CityCanvas"), { ssr: false });

function ExploreInner() {
  const mk = useMarketplace();
  return (
    <main className="relative min-h-screen">
      <CityCanvas
        spaces={mk.spaces}
        selectedSpaceId={mk.selectedSpace?.id ?? null}
        onSelectBay={(id) => mk.selectSpace(id)}
      />
      <Navbar />
      <div className="pt-16">
        <Marketplace mk={mk} />
      </div>
      <Footer />
    </main>
  );
}

export default function ExplorePage() {
  return (
    <Suspense>
      <ExploreInner />
    </Suspense>
  );
}
