"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { useMarketplace } from "@/lib/useMarketplace";
import { Navbar } from "./Navbar";
import { Hero } from "./Hero";
import { HowItWorks } from "./HowItWorks";
import { Marketplace } from "./Marketplace";
import { ListSpace } from "./ListSpace";
import { Trust } from "./Trust";
import { Cta } from "./Cta";
import { Footer } from "./Footer";

const CityCanvas = dynamic(() => import("./city/CityCanvas"), { ssr: false });

export default function Home() {
  const mk = useMarketplace();
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const id = setTimeout(() => setLoaded(true), 1100);
    return () => clearTimeout(id);
  }, []);

  return (
    <main className="relative">
      <CityCanvas
        spaces={mk.spaces}
        selectedSpaceId={mk.selectedSpace?.id ?? null}
        onSelectBay={(id) => {
          mk.selectSpace(id);
          if (id)
            document
              .getElementById("market")
              ?.scrollIntoView({ behavior: "smooth" });
        }}
      />
      <Navbar />
      <Hero />
      <HowItWorks />
      <Marketplace mk={mk} />
      <ListSpace mk={mk} />
      <Trust />
      <Cta />
      <Footer />

      {/* Intro loader */}
      <div
        aria-hidden={loaded}
        className={`fixed inset-0 z-[100] flex items-center justify-center bg-bg transition-opacity duration-500 ${
          loaded ? "animate-loader-out pointer-events-none" : "opacity-100"
        }`}
      >
        <div className="text-center">
          <p className="text-5xl font-extrabold tracking-tight">
            Spare<span className="text-brand">Bay</span>
          </p>
          <p className="mt-2 text-xs font-bold tracking-[0.3em] text-ink/50 uppercase">
            Parking, peer-to-peer
          </p>
          <div className="mx-auto mt-6 h-1 w-40 overflow-hidden rounded-full bg-ink/10">
            <div className="h-full w-1/2 animate-[slide_1.1s_ease-in-out_infinite] rounded-full bg-brand" />
          </div>
        </div>
        <style>{`@keyframes slide{0%{transform:translateX(-100%)}100%{transform:translateX(300%)}}`}</style>
      </div>
    </main>
  );
}
