"use client";

import { useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { ParkingSpace } from "@/lib/types";
import { OCCUPIED_BAY_INDICES } from "@/lib/data";

export const BAY_COUNT = 16;
const COLS = 8;
const SPACING_X = 4.8;
const ROW_Z = [21, 27];
const BAY_W = 2.3;
const BAY_D = 4.0;

export function bayPosition(index: number): [number, number] {
  const col = index % COLS;
  const row = Math.floor(index / COLS);
  return [(col - (COLS - 1) / 2) * SPACING_X, ROW_Z[row]];
}

function Bay({
  index,
  space,
  occupied,
  selected,
  onSelect,
}: {
  index: number;
  space: ParkingSpace | null;
  occupied: boolean;
  selected: boolean;
  onSelect: (id: string | null) => void;
}) {
  const [hovered, setHovered] = useState(false);
  const pad = useRef<THREE.Mesh>(null!);
  const ring = useRef<THREE.Mesh>(null!);
  const [x, z] = bayPosition(index);

  const color = occupied
    ? 0x8a94a3
    : space?.available
      ? 0x22c57e
      : 0x54657f;

  useFrame((state) => {
    if (ring.current) {
      const t = state.clock.elapsedTime;
      const target = selected ? 1 : hovered && space ? 0.55 : 0;
      const mat = ring.current.material as THREE.MeshBasicMaterial;
      mat.opacity += (target - mat.opacity) * 0.15;
      ring.current.scale.setScalar(1 + Math.sin(t * 4) * 0.04 * (selected ? 1 : 0));
    }
    if (pad.current) {
      const target = hovered && space ? 1.06 : 1;
      pad.current.scale.x += (target - pad.current.scale.x) * 0.2;
      pad.current.scale.z += (target - pad.current.scale.z) * 0.2;
    }
  });

  return (
    <group position={[x, 0, z]}>
      {/* bay pad */}
      <mesh
        ref={pad}
        position={[0, 0.06, 0]}
        onClick={(e) => {
          e.stopPropagation();
          if (space?.available) onSelect(selected ? null : space.id);
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          if (space?.available) {
            setHovered(true);
            document.body.style.cursor = "pointer";
          }
        }}
        onPointerOut={() => {
          setHovered(false);
          document.body.style.cursor = "auto";
        }}
      >
        <boxGeometry args={[BAY_W, 0.08, BAY_D]} />
        <meshStandardMaterial
          color={color}
          roughness={0.6}
          emissive={selected ? 0xf2b705 : 0x000000}
          emissiveIntensity={selected ? 0.5 : 0}
        />
      </mesh>
      {/* selection ring */}
      <mesh ref={ring} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.12, 0]}>
        <ringGeometry args={[BAY_W * 0.62, BAY_W * 0.72, 4]} />
        <meshBasicMaterial color={0xf2b705} transparent opacity={0} side={THREE.DoubleSide} />
      </mesh>
      {/* parked car for occupied bays */}
      {occupied && (
        <group position={[0, 0, 0.2]}>
          <mesh position={[0, 0.45, 0]} castShadow>
            <boxGeometry args={[1.9, 0.5, 0.95]} />
            <meshStandardMaterial
              color={[0xd9534f, 0x1f4fd8, 0xf4efe6][index % 3]}
              roughness={0.5}
            />
          </mesh>
          <mesh position={[-0.15, 0.82, 0]} castShadow>
            <boxGeometry args={[1.0, 0.4, 0.85]} />
            <meshStandardMaterial color={0x222c40} roughness={0.4} />
          </mesh>
        </group>
      )}
    </group>
  );
}

export function ParkingLot({
  spaces,
  selectedSpaceId,
  onSelect,
}: {
  spaces: ParkingSpace[];
  selectedSpaceId: string | null;
  onSelect: (id: string | null) => void;
}) {
  const byBay = useMemo(() => {
    const map = new Map<number, ParkingSpace>();
    spaces.forEach((s) => {
      if (s.bayIndex !== undefined) map.set(s.bayIndex, s);
    });
    return map;
  }, [spaces]);

  return (
    <group>
      {/* lot pad */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.015, 24]} receiveShadow>
        <planeGeometry args={[44, 12]} />
        <meshStandardMaterial color={0x4a5265} roughness={0.95} />
      </mesh>
      {/* entrance stripe + crosswalk */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 18.6]}>
        <planeGeometry args={[6, 0.5]} />
        <meshStandardMaterial color={0xf2b705} roughness={0.7} />
      </mesh>
      {[-2.4, -1.2, 0, 1.2, 2.4].map((x) => (
        <mesh
          key={x}
          rotation={[-Math.PI / 2, 0, 0]}
          position={[x, 0.03, 17.6]}
        >
          <planeGeometry args={[0.7, 1.6]} />
          <meshStandardMaterial color={0xe8edf0} roughness={0.9} />
        </mesh>
      ))}
      {/* P sign at entrance */}
      <group position={[4.4, 0, 18.4]}>
        <mesh position={[0, 1.4, 0]} castShadow>
          <cylinderGeometry args={[0.05, 0.05, 2.8, 6]} />
          <meshStandardMaterial color={0x2b3a55} metalness={0.5} roughness={0.5} />
        </mesh>
        <mesh position={[0, 2.5, 0]}>
          <boxGeometry args={[1.1, 1.1, 0.08]} />
          <meshStandardMaterial color={0x1f4fd8} roughness={0.5} />
        </mesh>
        <mesh position={[0, 2.5, 0.05]}>
          <boxGeometry args={[0.7, 0.7, 0.09]} />
          <meshStandardMaterial color={0xffffff} roughness={0.5} />
        </mesh>
      </group>
      {/* lot light poles */}
      {[-14, 0, 14].map((x) => (
        <group key={x} position={[x, 0, 24]}>
          <mesh position={[0, 2.2, 0]} castShadow>
            <cylinderGeometry args={[0.06, 0.09, 4.4, 6]} />
            <meshStandardMaterial color={0x2b3a55} roughness={0.7} metalness={0.4} />
          </mesh>
          <mesh position={[0, 4.45, 0]}>
            <boxGeometry args={[0.5, 0.16, 0.3]} />
            <meshStandardMaterial
              color={0xffe9b0}
              emissive={0xffd98a}
              emissiveIntensity={1.6}
            />
          </mesh>
        </group>
      ))}
      {Array.from({ length: BAY_COUNT }, (_, i) => (
        <Bay
          key={i}
          index={i}
          space={byBay.get(i) ?? null}
          occupied={OCCUPIED_BAY_INDICES.has(i)}
          selected={byBay.get(i)?.id === selectedSpaceId}
          onSelect={onSelect}
        />
      ))}
    </group>
  );
}
