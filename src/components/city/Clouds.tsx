"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface CloudSpec {
  x: number;
  y: number;
  z: number;
  s: number;
  speed: number;
  puffs: { dx: number; dy: number; dz: number; r: number }[];
}

export function Clouds() {
  const group = useRef<THREE.Group>(null!);
  const clouds = useMemo<CloudSpec[]>(() => {
    const rand = mulberry32(777);
    return Array.from({ length: 7 }, () => ({
      x: -60 + rand() * 120,
      y: 26 + rand() * 10,
      z: -50 + rand() * 80,
      s: 2.5 + rand() * 4,
      speed: 0.4 + rand() * 0.5,
      puffs: Array.from({ length: 4 + Math.floor(rand() * 3) }, () => ({
        dx: (rand() - 0.5) * 4,
        dy: (rand() - 0.5) * 1.2,
        dz: (rand() - 0.5) * 2,
        r: 1 + rand() * 1.6,
      })),
    }));
  }, []);

  useFrame((_, delta) => {
    if (!group.current) return;
    group.current.children.forEach((cloud, i) => {
      cloud.position.x += clouds[i].speed * delta;
      if (cloud.position.x > 70) cloud.position.x = -70;
    });
  });

  return (
    <group ref={group}>
      {clouds.map((c, i) => (
        <group key={i} position={[c.x, c.y, c.z]} scale={c.s / 3}>
          {c.puffs.map((p, j) => (
            <mesh key={j} position={[p.dx, p.dy, p.dz]}>
              <sphereGeometry args={[p.r, 10, 8]} />
              <meshStandardMaterial color={0xffffff} roughness={1} transparent opacity={0.92} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
}

export function Birds() {
  const flock = useRef<THREE.Group>(null!);
  const birds = useMemo(
    () =>
      Array.from({ length: 5 }, (_, i) => ({
        radius: 18 + (i % 3) * 5,
        height: 15 + (i % 4) * 2,
        speed: 0.25 + (i % 3) * 0.06,
        phase: (i / 5) * Math.PI * 2,
        scale: 0.7 + (i % 2) * 0.3,
      })),
    []
  );
  const wingRefs = useRef<(THREE.Mesh | null)[]>([]);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (flock.current) {
      flock.current.children.forEach((b, i) => {
        const spec = birds[i];
        const a = t * spec.speed + spec.phase;
        b.position.set(
          Math.cos(a) * spec.radius,
          spec.height + Math.sin(t * 0.7 + i) * 0.8,
          Math.sin(a) * spec.radius - 6
        );
        b.rotation.y = -a; // face along circular tangent (forward = +z)
      });
    }
    wingRefs.current.forEach((w, i) => {
      if (w) {
        const side = i % 2 === 0 ? -1 : 1; // even idx = left wing
        w.rotation.z = side * Math.sin(t * 9 + Math.floor(i / 2) * 1.7) * 0.7;
      }
    });
  });

  return (
    <group ref={flock}>
      {birds.map((_, i) => (
        <group key={i} scale={birds[i].scale}>
          {/* body — cone tipped forward (+z) */}
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <coneGeometry args={[0.08, 0.5, 5]} />
            <meshStandardMaterial color={0x2b3a55} roughness={0.8} />
          </mesh>
          {/* wings — span along ±x, flap around forward axis */}
          {[-1, 1].map((s) => (
            <mesh
              key={s}
              ref={(el) => {
                wingRefs.current[i * 2 + (s === -1 ? 0 : 1)] = el;
              }}
              position={[s * 0.3, 0.02, 0]}
            >
              <boxGeometry args={[0.5, 0.02, 0.2]} />
              <meshStandardMaterial color={0x2b3a55} roughness={0.8} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
}
