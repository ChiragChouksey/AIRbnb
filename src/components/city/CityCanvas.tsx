"use client";

import { Suspense, useMemo } from "react";
import { Canvas } from "@react-three/fiber";
import { Buildings, Roads, Streetlights, useCityLayout } from "./City";
import { Clouds, Birds } from "./Clouds";
import { Cars } from "./Cars";
import { ParkingLot } from "./ParkingLot";
import { CameraRig } from "./CameraRig";
import type { ParkingSpace } from "@/lib/types";

function Ground() {
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]} receiveShadow>
      <planeGeometry args={[140, 140]} />
      <meshStandardMaterial color={0xdfe5ea} roughness={1} />
    </mesh>
  );
}

/** Simple trees scattered on block corners for depth. */
function Trees() {
  const trees = useMemo(() => {
    const pts: [number, number][] = [];
    const centers = [-24, -8, 8];
    for (const x of centers)
      for (const z of centers) {
        if (z === 24) continue;
        pts.push([x + 4.6, z + 4.6], [x - 4.6, z - 4.6]);
      }
    return pts;
  }, []);
  return (
    <group>
      {trees.map(([x, z], i) => (
        <group key={i} position={[x, 0, z]}>
          <mesh position={[0, 0.5, 0]} castShadow>
            <cylinderGeometry args={[0.09, 0.12, 1, 6]} />
            <meshStandardMaterial color={0x6b4f35} roughness={1} />
          </mesh>
          <mesh position={[0, 1.5, 0]} castShadow>
            <coneGeometry args={[0.7, 1.6, 8]} />
            <meshStandardMaterial color={0x2e7d4f} roughness={0.9} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

export default function CityCanvas({
  spaces,
  selectedSpaceId,
  onSelectBay,
}: {
  spaces: ParkingSpace[];
  selectedSpaceId: string | null;
  onSelectBay: (id: string | null) => void;
}) {
  const buildings = useCityLayout();

  return (
    <Canvas
      shadows
      dpr={[1, 1.75]}
      gl={{ antialias: true, alpha: true }}
      camera={{ position: [0, 30, 46], fov: 38, near: 0.5, far: 220 }}
      style={{ position: "fixed", inset: 0, width: "100%", height: "100%", zIndex: -1 }}
    >
      <color attach="background" args={["#b9d3e8"]} />
      <fog attach="fog" args={["#b9d3e8", 60, 130]} />

      <hemisphereLight args={["#ffffff", "#44506a", 0.75]} />
      <directionalLight
        position={[18, 30, 12]}
        intensity={1.1}
        color="#ffe3b0"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-40}
        shadow-camera-right={40}
        shadow-camera-top={40}
        shadow-camera-bottom={-40}
        shadow-bias={-0.0004}
      />

      <Suspense fallback={null}>
        <Ground />
        <Roads />
        <Streetlights />
        <Clouds />
        <Birds />
        <Buildings specs={buildings} />
        <Trees />
        <Cars />
        <ParkingLot
          spaces={spaces}
          selectedSpaceId={selectedSpaceId}
          onSelect={onSelectBay}
        />
      </Suspense>

      <CameraRig />
    </Canvas>
  );
}
