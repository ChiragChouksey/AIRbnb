"use client";

import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";

export const ROAD_SPACING = 16;
export const ROAD_WIDTH = 4;
export const GRID_ROADS = [-2, -1, 0, 1, 2].map((i) => i * ROAD_SPACING);
const GRID_LEN = 5 * ROAD_SPACING + ROAD_WIDTH;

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

/* ---------- City layout ---------- */

export type BuildingKind = "tower" | "mid" | "low" | "mall" | "hospital";

export interface BuildingSpec {
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  colorIndex: number;
  kind: BuildingKind;
  setback: boolean;
  tank: boolean;
  antenna: boolean;
}

const PALETTE = [0xf4efe6, 0x6f8fc4, 0xc98b6b, 0x8fa9a0, 0xd9c8a9, 0x9db4d0];

/**
 * District-based layout:
 *  - downtown core (centre, north): office towers
 *  - mid-ring: mixed mid-rise
 *  - outer blocks: low residential
 *  - east edge: shopping mall landmark
 *  - west edge: hospital landmark
 *  - south strip (z = 24): parking lot (kept clear)
 */
export function useCityLayout() {
  return useMemo(() => {
    const rand = mulberry32(20261222);
    const buildings: BuildingSpec[] = [];
    const centers = [-24, -8, 8, 24];
    const blockSize = 9;

    const push = (
      x: number,
      z: number,
      w: number,
      d: number,
      h: number,
      kind: BuildingKind,
      colorIndex?: number
    ) =>
      buildings.push({
        x,
        z,
        w,
        d,
        h,
        colorIndex: colorIndex ?? Math.floor(rand() * PALETTE.length),
        kind,
        setback: h > 7 && rand() > 0.35,
        tank: rand() > 0.7,
        antenna: h > 11,
      });

    for (const cx of centers) {
      for (const cz of centers) {
        if (cz === 24) continue; // parking lot strip

        // Landmarks get dedicated footprints
        if (cx === 24 && cz === -8) {
          push(cx, cz, 8.5, 6.5, 4.2, "mall", 4);
          continue;
        }
        if (cx === -24 && cz === 8) {
          push(cx, cz, 7.5, 6, 6.5, "hospital", 0);
          continue;
        }

        const downtown = Math.abs(cx) <= 8 && cz < 0;
        const count = downtown ? 2 : 1 + Math.floor(rand() * 3);
        for (let i = 0; i < count; i++) {
          const w = 2.6 + rand() * 2.8;
          const d = 2.6 + rand() * 2.8;
          const h = downtown
            ? 7 + rand() * 8 + (rand() > 0.7 ? 5 : 0)
            : cz > 0
              ? 2.8 + rand() * 4
              : 3.5 + rand() * 6;
          push(
            cx + (rand() - 0.5) * (blockSize - w),
            cz + (rand() - 0.5) * (blockSize - d),
            w,
            d,
            h,
            downtown ? "tower" : h > 6 ? "mid" : "low"
          );
        }
      }
    }
    return buildings;
  }, []);
}

/* ---------- Procedural window texture ---------- */

function makeWindowTexture(dark = false) {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 128;
  const g = c.getContext("2d")!;
  g.fillStyle = dark ? "#232f45" : "#efe9dc";
  g.fillRect(0, 0, 64, 128);
  const cols = dark ? 5 : 4;
  const rows = dark ? 10 : 8;
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const on = (x * 7 + y * 13) % 5 < 2;
      g.fillStyle = on ? "#ffd98a" : dark ? "#101a2c" : "#2a3a55";
      const wx = 5 + x * (54 / cols);
      const wy = 6 + y * (116 / rows);
      g.fillRect(wx, wy, 54 / cols - 4, 116 / rows - 5);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/* ---------- Buildings ---------- */

const FACADE_COLORS: Record<BuildingKind, number[]> = {
  tower: [0x9db4d0, 0x6f8fc4, 0xd9c8a9],
  mid: [0xf4efe6, 0xc98b6b, 0x8fa9a0],
  low: [0xf4efe6, 0xc98b6b, 0xd9c8a9, 0x8fa9a0],
  mall: [0xdde3ea],
  hospital: [0xf2f5f8],
};

export function Buildings({ specs }: { specs: BuildingSpec[] }) {
  const texLight = useMemo(() => makeWindowTexture(false), []);
  const texDark = useMemo(() => makeWindowTexture(true), []);

  // Cache materials per kind+color so towers share one material
  const mats = useMemo(() => {
    const map = new Map<string, THREE.MeshStandardMaterial>();
    (Object.keys(FACADE_COLORS) as BuildingKind[]).forEach((kind) => {
      FACADE_COLORS[kind].forEach((color, i) => {
        const tex = kind === "tower" ? texDark : texLight;
        map.set(`${kind}-${i}`, new THREE.MeshStandardMaterial({
          map: tex,
          emissiveMap: tex,
          emissive: new THREE.Color(0xffd98a),
          emissiveIntensity: kind === "tower" ? 0.4 : 0.25,
          color,
          roughness: kind === "tower" ? 0.5 : 0.85,
          metalness: kind === "tower" ? 0.35 : 0.05,
        }));
      });
    });
    return map;
  }, [texLight, texDark]);

  const matFor = (b: BuildingSpec) => {
    const palette = FACADE_COLORS[b.kind];
    const idx = b.kind === "mall" || b.kind === "hospital" ? 0 : b.colorIndex % palette.length;
    return mats.get(`${b.kind}-${idx % palette.length}`)!;
  };

  return (
    <group>
      {specs.map((b, i) => {
        const topH = b.setback ? b.h * 0.32 : 0;
        const baseH = b.h - topH;
        const topW = b.w * 0.62;
        const topD = b.d * 0.62;
        const mat = matFor(b);
        const isLandmark = b.kind === "mall" || b.kind === "hospital";

        return (
          <group key={i} position={[b.x, 0, b.z]}>
            {/* podium for towers & landmarks — wider, shorter base */}
            {(b.kind === "tower" || isLandmark) && (
              <mesh position={[0, 0.9, 0]} castShadow receiveShadow>
                <boxGeometry args={[b.w * 1.15, 1.8, b.d * 1.15]} />
                <meshStandardMaterial color={0xc9cfd8} roughness={0.9} />
              </mesh>
            )}
            <mesh
              position={[0, (isLandmark ? 1.8 : 0) + baseH / 2, 0]}
              castShadow
              receiveShadow
              material={mat}
            >
              <boxGeometry args={[b.w, baseH, b.d]} />
            </mesh>
            {b.setback && (
              <mesh
                position={[0, (isLandmark ? 1.8 : 0) + baseH + topH / 2, 0]}
                castShadow
                material={mat}
              >
                <boxGeometry args={[topW, topH, topD]} />
              </mesh>
            )}
            {/* parapet roof cap */}
            <mesh
              position={[0, (isLandmark ? 1.8 : 0) + b.h + 0.08, 0]}
              castShadow
            >
              <boxGeometry
                args={[
                  (b.setback ? topW : b.w) * 1.04,
                  0.18,
                  (b.setback ? topD : b.d) * 1.04,
                ]}
              />
              <meshStandardMaterial color={0x2b3a55} roughness={0.9} />
            </mesh>
            {/* mall fascia sign */}
            {b.kind === "mall" && (
              <mesh position={[0, 3.4, b.d / 2 + 0.06]}>
                <boxGeometry args={[b.w * 0.8, 0.9, 0.1]} />
                <meshStandardMaterial
                  color={0x1f4fd8}
                  emissive={0x1f4fd8}
                  emissiveIntensity={0.7}
                />
              </mesh>
            )}
            {/* hospital red cross */}
            {b.kind === "hospital" && (
              <group position={[0, 4.6, b.d / 2 + 0.08]}>
                <mesh>
                  <boxGeometry args={[0.9, 0.28, 0.06]} />
                  <meshStandardMaterial color={0xd92b2b} emissive={0xd92b2b} emissiveIntensity={0.8} />
                </mesh>
                <mesh>
                  <boxGeometry args={[0.28, 0.9, 0.06]} />
                  <meshStandardMaterial color={0xd92b2b} emissive={0xd92b2b} emissiveIntensity={0.8} />
                </mesh>
              </group>
            )}
            {b.tank && !isLandmark && (
              <mesh
                position={[b.w * 0.22, (isLandmark ? 1.8 : 0) + b.h + 0.5, b.d * 0.18]}
                castShadow
              >
                <cylinderGeometry args={[0.42, 0.42, 0.8, 10]} />
                <meshStandardMaterial color={0x8a94a3} roughness={0.8} />
              </mesh>
            )}
            {b.antenna && (
              <mesh position={[0, (isLandmark ? 1.8 : 0) + b.h + 1.1, 0]}>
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

/* ---------- Roads, sidewalks, crossings ---------- */

export function Roads() {
  const dashRef = useRef<THREE.InstancedMesh>(null!);
  const dashCount = GRID_ROADS.length * 2 * Math.floor(GRID_LEN / 2.4);

  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const s = new THREE.Vector3(1, 1, 1);
    const p = new THREE.Vector3();
    let i = 0;
    for (const r of GRID_ROADS) {
      for (let d = -GRID_LEN / 2; d <= GRID_LEN / 2; d += 2.4) {
        e.set(0, 0, 0);
        q.setFromEuler(e);
        p.set(r, 0.045, d);
        m.compose(p, q, s);
        dashRef.current.setMatrixAt(i++, m);
        e.set(0, Math.PI / 2, 0);
        q.setFromEuler(e);
        p.set(d, 0.046, r);
        m.compose(p, q, s);
        dashRef.current.setMatrixAt(i++, m);
      }
    }
    dashRef.current.instanceMatrix.needsUpdate = true;
  }, []);

  return (
    <group>
      {GRID_ROADS.map((r) => (
        <group key={r}>
          {/* asphalt */}
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[r, 0.02, 0]} receiveShadow>
            <planeGeometry args={[ROAD_WIDTH, GRID_LEN]} />
            <meshStandardMaterial color={0x39414f} roughness={0.95} />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, Math.PI / 2]} position={[0, 0.021, r]} receiveShadow>
            <planeGeometry args={[ROAD_WIDTH, GRID_LEN]} />
            <meshStandardMaterial color={0x39414f} roughness={0.95} />
          </mesh>
          {/* sidewalks along both curbs */}
          {[-1, 1].map((side) => (
            <group key={side}>
              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[r + side * (ROAD_WIDTH / 2 + 0.8), 0.035, 0]} receiveShadow>
                <planeGeometry args={[1.6, GRID_LEN]} />
                <meshStandardMaterial color={0xc7cdd6} roughness={1} />
              </mesh>
              <mesh rotation={[-Math.PI / 2, 0, Math.PI / 2]} position={[0, 0.036, r + side * (ROAD_WIDTH / 2 + 0.8)]} receiveShadow>
                <planeGeometry args={[1.6, GRID_LEN]} />
                <meshStandardMaterial color={0xc7cdd6} roughness={1} />
              </mesh>
            </group>
          ))}
          {/* solid edge lines */}
          {[-1, 1].map((side) => (
            <group key={`e${side}`}>
              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[r + side * (ROAD_WIDTH / 2 - 0.25), 0.04, 0]}>
                <planeGeometry args={[0.1, GRID_LEN]} />
                <meshStandardMaterial color={0xe8edf0} roughness={0.8} />
              </mesh>
              <mesh rotation={[-Math.PI / 2, 0, Math.PI / 2]} position={[0, 0.041, r + side * (ROAD_WIDTH / 2 - 0.25)]}>
                <planeGeometry args={[0.1, GRID_LEN]} />
                <meshStandardMaterial color={0xe8edf0} roughness={0.8} />
              </mesh>
            </group>
          ))}
        </group>
      ))}
      {/* centre dashes */}
      <instancedMesh ref={dashRef} args={[undefined, undefined, dashCount]} frustumCulled={false}>
        <boxGeometry args={[0.12, 0.01, 0.9]} />
        <meshStandardMaterial color={0xf2b705} roughness={0.7} />
      </instancedMesh>
      <Crosswalks />
    </group>
  );
}

function Crosswalks() {
  const stripes = useMemo(() => {
    const items: { x: number; z: number; rotY: number }[] = [];
    for (const r of GRID_ROADS) {
      for (const c of GRID_ROADS) {
        // zebra crossings on all four approaches of each intersection
        const off = ROAD_WIDTH / 2 + 1.1;
        for (const s of [-1, 1]) {
          for (let k = -1; k <= 1; k++) {
            items.push({ x: r + s * off, z: c + k * 0.9, rotY: 0 });
            items.push({ x: c + k * 0.9, z: r + s * off, rotY: Math.PI / 2 });
          }
        }
      }
    }
    return items;
  }, []);
  const ref = useRef<THREE.InstancedMesh>(null!);

  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const s = new THREE.Vector3(1, 1, 1);
    const p = new THREE.Vector3();
    stripes.forEach((it, i) => {
      e.set(0, it.rotY, 0);
      q.setFromEuler(e);
      p.set(it.x, 0.042, it.z);
      m.compose(p, q, s);
      ref.current.setMatrixAt(i, m);
    });
    ref.current.instanceMatrix.needsUpdate = true;
  }, [stripes]);

  return (
    <instancedMesh ref={ref} args={[undefined, undefined, stripes.length]} frustumCulled={false}>
      <boxGeometry args={[0.55, 0.008, 1.7]} />
      <meshStandardMaterial color={0xe8edf0} roughness={0.85} />
    </instancedMesh>
  );
}

/* ---------- Streetlights ---------- */

export function Streetlights() {
  const poleRef = useRef<THREE.InstancedMesh>(null!);
  const headRef = useRef<THREE.InstancedMesh>(null!);
  const armRef = useRef<THREE.InstancedMesh>(null!);

  const positions = useMemo(() => {
    const pts: { x: number; z: number; dx: number; dz: number }[] = [];
    const offset = ROAD_WIDTH / 2 + 0.7;
    for (const r of GRID_ROADS) {
      for (let d = -36; d <= 36; d += 9) {
        const side = Math.round(d / 9) % 2 === 0 ? 1 : -1;
        // N-S road: pole on the curb, arm reaches toward road centre (-x)
        pts.push({ x: r + offset * side, z: d, dx: -side, dz: 0 });
        // E-W road
        pts.push({ x: d, z: r - offset * side, dx: 0, dz: side });
      }
    }
    return pts;
  }, []);

  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const one = new THREE.Vector3(1, 1, 1);
    const p = new THREE.Vector3();
    positions.forEach((pt, i) => {
      p.set(pt.x, 1.3, pt.z);
      m.compose(p, q, one);
      poleRef.current.setMatrixAt(i, m);
      // arm: rotate box (aligned +z) toward (dx, dz)
      e.set(0, Math.atan2(pt.dx, pt.dz), 0);
      q.setFromEuler(e);
      const ax = pt.x + pt.dx * 0.5;
      const az = pt.z + pt.dz * 0.5;
      p.set(ax, 2.55, az);
      m.compose(p, q, one);
      armRef.current.setMatrixAt(i, m);
      p.set(pt.x + pt.dx * 0.95, 2.5, pt.z + pt.dz * 0.95);
      m.compose(p, q, one);
      headRef.current.setMatrixAt(i, m);
    });
    poleRef.current.instanceMatrix.needsUpdate = true;
    armRef.current.instanceMatrix.needsUpdate = true;
    headRef.current.instanceMatrix.needsUpdate = true;
  }, [positions]);

  return (
    <group>
      <instancedMesh ref={poleRef} args={[undefined, undefined, positions.length]} castShadow>
        <cylinderGeometry args={[0.05, 0.08, 2.6, 6]} />
        <meshStandardMaterial color={0x2b3a55} roughness={0.7} metalness={0.4} />
      </instancedMesh>
      <instancedMesh ref={armRef} args={[undefined, undefined, positions.length]}>
        <boxGeometry args={[0.06, 0.06, 0.95]} />
        <meshStandardMaterial color={0x2b3a55} roughness={0.7} metalness={0.4} />
      </instancedMesh>
      <instancedMesh ref={headRef} args={[undefined, undefined, positions.length]}>
        <boxGeometry args={[0.34, 0.12, 0.18]} />
        <meshStandardMaterial color={0xffe9b0} emissive={0xffd98a} emissiveIntensity={1.5} />
      </instancedMesh>
    </group>
  );
}
