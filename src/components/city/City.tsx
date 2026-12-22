"use client";

import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";

/* Deterministic PRNG so the city is stable between renders */
function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const PALETTE = [0xf4efe6, 0x6f8fc4, 0xc98b6b, 0x8fa9a0, 0xd9c8a9, 0x9db4d0];

export interface BuildingSpec {
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  colorIndex: number;
  setback: boolean;
  tank: boolean;
  antenna: boolean;
}

/**
 * Lays out a miniature downtown: a road grid with city blocks, each filled
 * with 1–4 buildings. The south strip stays clear for the demo parking lot.
 */
export function useCityLayout() {
  return useMemo(() => {
    const rand = mulberry32(20261222);
    const buildings: BuildingSpec[] = [];
    // Block centres sit BETWEEN roads (roads are at multiples of 16)
    const centers = [-24, -8, 8, 24];
    const blockSize = 9; // buildable area inside each block

    for (const cx of centers) {
      for (const cz of centers) {
        if (cz === 24) continue; // south strip reserved for the parking lot
        const count = 1 + Math.floor(rand() * 3);
        for (let i = 0; i < count; i++) {
          const w = 2.4 + rand() * 2.6;
          const d = 2.4 + rand() * 2.6;
          const h = 2.5 + rand() * 9 + (rand() > 0.85 ? 6 : 0);
          buildings.push({
            x: cx + (rand() - 0.5) * (blockSize - w),
            z: cz + (rand() - 0.5) * (blockSize - d),
            w,
            d,
            h,
            colorIndex: Math.floor(rand() * PALETTE.length),
            setback: h > 7 && rand() > 0.4,
            tank: rand() > 0.72,
            antenna: h > 11,
          });
        }
      }
    }
    return buildings;
  }, []);
}

/* ---------- Procedural window texture ---------- */

function makeWindowTexture() {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 128;
  const g = c.getContext("2d")!;
  // Neutral light facade — material.color tints it per building
  g.fillStyle = "#efe9dc";
  g.fillRect(0, 0, 64, 128);
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 4; x++) {
      const on = (x * 7 + y * 13) % 5 < 2;
      g.fillStyle = on ? "#ffd98a" : "#2a3a55";
      g.fillRect(6 + x * 14, 8 + y * 14, 8, 9);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export function Buildings({ specs }: { specs: BuildingSpec[] }) {
  const texture = useMemo(() => makeWindowTexture(), []);
  // One material per palette colour — tints facade + windows per building
  const materials = useMemo(
    () =>
      PALETTE.map(
        (color) =>
          new THREE.MeshStandardMaterial({
            map: texture,
            emissiveMap: texture,
            emissive: new THREE.Color(0xffd98a),
            emissiveIntensity: 0.28,
            color,
            roughness: 0.85,
            metalness: 0.05,
          })
      ),
    [texture]
  );

  return (
    <group>
      {specs.map((b, i) => {
        const topH = b.setback ? b.h * 0.32 : 0;
        const baseH = b.h - topH;
        const topW = b.w * 0.62;
        const topD = b.d * 0.62;
        return (
          <group key={i} position={[b.x, 0, b.z]}>
            <mesh
              position={[0, baseH / 2, 0]}
              castShadow
              receiveShadow
              material={materials[b.colorIndex]}
            >
              <boxGeometry args={[b.w, baseH, b.d]} />
            </mesh>
            {b.setback && (
              <mesh
                position={[0, baseH + topH / 2, 0]}
                castShadow
                material={materials[b.colorIndex]}
              >
                <boxGeometry args={[topW, topH, topD]} />
              </mesh>
            )}
            {/* roof cap */}
            <mesh position={[0, b.h + 0.08, 0]} castShadow>
              <boxGeometry
                args={[
                  (b.setback ? topW : b.w) * 1.05,
                  0.16,
                  (b.setback ? topD : b.d) * 1.05,
                ]}
              />
              <meshStandardMaterial color={0x2b3a55} roughness={0.9} />
            </mesh>
            {/* water tank on mid-rise roofs */}
            {b.tank && (
              <mesh position={[b.w * 0.22, b.h + 0.5, b.d * 0.18]} castShadow>
                <cylinderGeometry args={[0.42, 0.42, 0.8, 10]} />
                <meshStandardMaterial color={0x8a94a3} roughness={0.8} />
              </mesh>
            )}
            {/* antenna on towers */}
            {b.antenna && (
              <mesh position={[0, b.h + 1.1, 0]}>
                <cylinderGeometry args={[0.03, 0.05, 2.2, 6]} />
                <meshStandardMaterial color={0x2b3a55} roughness={0.6} />
              </mesh>
            )}
          </group>
        );
      })}
    </group>
  );
}

/* ---------- Roads ---------- */

export const ROAD_SPACING = 16;
export const ROAD_WIDTH = 4;

export function Roads() {
  const length = 5 * ROAD_SPACING + ROAD_WIDTH;
  const roads = [-2, -1, 0, 1, 2].map((i) => i * ROAD_SPACING);
  const dashRef = useRef<THREE.InstancedMesh>(null!);

  const dashes = useMemo(() => {
    const items: { x: number; z: number; rotY: number }[] = [];
    for (const r of roads) {
      for (let d = -length / 2; d <= length / 2; d += 2.4) {
        items.push({ x: r, z: d, rotY: 0 });
        items.push({ x: d, z: r, rotY: Math.PI / 2 });
      }
    }
    return items;
  }, [roads, length]);

  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const s = new THREE.Vector3(1, 1, 1);
    const p = new THREE.Vector3();
    dashes.forEach((it, i) => {
      e.set(0, it.rotY, 0);
      q.setFromEuler(e);
      p.set(it.x, 0.045, it.z);
      m.compose(p, q, s);
      dashRef.current.setMatrixAt(i, m);
    });
    dashRef.current.instanceMatrix.needsUpdate = true;
  }, [dashes]);

  return (
    <group>
      {roads.map((r) => (
        <group key={r}>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[r, 0.02, 0]} receiveShadow>
            <planeGeometry args={[ROAD_WIDTH, length]} />
            <meshStandardMaterial color={0x3a4252} roughness={0.95} />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, Math.PI / 2]} position={[0, 0.021, r]} receiveShadow>
            <planeGeometry args={[ROAD_WIDTH, length]} />
            <meshStandardMaterial color={0x3a4252} roughness={0.95} />
          </mesh>
        </group>
      ))}
      <instancedMesh
        ref={dashRef}
        args={[undefined, undefined, dashes.length]}
        frustumCulled={false}
      >
        <boxGeometry args={[0.12, 0.01, 0.9]} />
        <meshStandardMaterial color={0xf2b705} roughness={0.7} />
      </instancedMesh>
    </group>
  );
}

/* ---------- Streetlights (instanced poles + glowing heads) ---------- */

export function Streetlights() {
  const poleRef = useRef<THREE.InstancedMesh>(null!);
  const headRef = useRef<THREE.InstancedMesh>(null!);

  const positions = useMemo(() => {
    const pts: { x: number; z: number }[] = [];
    const roads = [-2, -1, 0, 1, 2].map((i) => i * ROAD_SPACING);
    const offset = ROAD_WIDTH / 2 + 0.7;
    for (const r of roads) {
      for (let d = -36; d <= 36; d += 9) {
        // alternate sides so both curbs get lit
        const side = Math.round(d / 9) % 2 === 0 ? 1 : -1;
        pts.push({ x: r + offset * side, z: d }); // along N-S road
        pts.push({ x: d, z: r - offset * side }); // along E-W road
      }
    }
    return pts;
  }, []);

  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const s = new THREE.Vector3(1, 1, 1);
    const p = new THREE.Vector3();
    positions.forEach((pt, i) => {
      p.set(pt.x, 1.3, pt.z);
      m.compose(p, q, s);
      poleRef.current.setMatrixAt(i, m);
      p.set(pt.x, 2.62, pt.z);
      m.compose(p, q, s);
      headRef.current.setMatrixAt(i, m);
    });
    poleRef.current.instanceMatrix.needsUpdate = true;
    headRef.current.instanceMatrix.needsUpdate = true;
  }, [positions]);

  return (
    <group>
      <instancedMesh ref={poleRef} args={[undefined, undefined, positions.length]} castShadow>
        <cylinderGeometry args={[0.05, 0.08, 2.6, 6]} />
        <meshStandardMaterial color={0x2b3a55} roughness={0.7} metalness={0.4} />
      </instancedMesh>
      <instancedMesh ref={headRef} args={[undefined, undefined, positions.length]}>
        <boxGeometry args={[0.34, 0.14, 0.2]} />
        <meshStandardMaterial
          color={0xffe9b0}
          emissive={0xffd98a}
          emissiveIntensity={1.4}
        />
      </instancedMesh>
    </group>
  );
}
