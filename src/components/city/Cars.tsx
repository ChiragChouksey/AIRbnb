"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { ROAD_SPACING, ROAD_WIDTH } from "./City";

const LANE_OFFSET = ROAD_WIDTH / 4; // drive on the right-ish
const SPEED = 4.2;
const BOUNDS = 44;

const CAR_COLORS = [0xf2b705, 0x1f4fd8, 0xe86a50, 0xf4efe6, 0x8fa9a0, 0xc98b6b];

interface Car {
  axis: "x" | "z";
  line: number; // road coordinate
  dir: 1 | -1;
  offset: number; // lane offset
  speed: number;
  color: number;
}

function makeCars(): Car[] {
  const cars: Car[] = [];
  const roads = [-2, -1, 0, 1, 2].map((i) => i * ROAD_SPACING);
  let i = 0;
  // A few cars per road, alternating axes for a believable flow
  for (const r of roads) {
    for (let k = 0; k < 2; k++) {
      const axis: "x" | "z" = (i + k) % 2 === 0 ? "x" : "z";
      cars.push({
        axis,
        line: r,
        dir: (i + k) % 2 === 0 ? 1 : -1,
        offset: ((i + k) % 4 < 2 ? 1 : -1) * LANE_OFFSET,
        speed: SPEED * (0.8 + ((i * 7 + k * 3) % 5) * 0.12),
        color: CAR_COLORS[(i + k) % CAR_COLORS.length],
      });
    }
    i++;
  }
  return cars;
}

export function Cars() {
  const cars = useMemo(() => makeCars(), []);
  const refs = useRef<(THREE.Group | null)[]>([]);
  const progress = useRef(
    cars.map((_, i) => -i * 7 - ((i * 13) % 10))
  );

  useFrame((_, delta) => {
    cars.forEach((car, i) => {
      const g = refs.current[i];
      if (!g) return;
      progress.current[i] += car.speed * delta * car.dir;
      let p = progress.current[i];
      if (p > BOUNDS) {
        p = -BOUNDS;
        progress.current[i] = p;
      } else if (p < -BOUNDS) {
        p = BOUNDS;
        progress.current[i] = p;
      }
      if (car.axis === "x") {
        g.position.set(p, 0, car.line + car.offset);
        g.rotation.y = car.dir === 1 ? 0 : Math.PI;
      } else {
        g.position.set(car.line + car.offset, 0, p);
        g.rotation.y = car.dir === 1 ? Math.PI / 2 : -Math.PI / 2;
      }
    });
  });

  return (
    <group>
      {cars.map((car, i) => (
        <group
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
        >
          {/* body */}
          <mesh position={[0, 0.42, 0]} castShadow>
            <boxGeometry args={[1.9, 0.5, 0.95]} />
            <meshStandardMaterial color={car.color} roughness={0.4} metalness={0.3} />
          </mesh>
          {/* cabin */}
          <mesh position={[-0.15, 0.8, 0]} castShadow>
            <boxGeometry args={[1.0, 0.42, 0.85]} />
            <meshStandardMaterial color={0x222c40} roughness={0.3} metalness={0.4} />
          </mesh>
          {/* wheels */}
          {[-0.6, 0.6].map((wx) =>
            [-0.48, 0.48].map((wz) => (
              <mesh key={`${wx}-${wz}`} position={[wx, 0.18, wz]} rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.18, 0.18, 0.12, 12]} />
                <meshStandardMaterial color={0x1a2233} roughness={0.9} />
              </mesh>
            ))
          )}
        </group>
      ))}
    </group>
  );
}
