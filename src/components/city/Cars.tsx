"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { GRID_ROADS, ROAD_WIDTH } from "./City";

const LANE_OFFSET = ROAD_WIDTH / 4;
const SPEED = 4.2;
const BOUNDS = 44;

const PAINTS = [0xf2b705, 0x1f4fd8, 0xe86a50, 0xf4efe6, 0x8fa9a0, 0xc98b6b, 0x3a4252, 0xd9c8a9];

export type BodyStyle = "sedan" | "suv" | "van";

interface Car {
  axis: "x" | "z";
  line: number;
  dir: 1 | -1;
  offset: number;
  speed: number;
  color: number;
  style: BodyStyle;
}

function makeCars(): Car[] {
  const cars: Car[] = [];
  const styles: BodyStyle[] = ["sedan", "suv", "van", "sedan", "sedan", "suv"];
  let i = 0;
  for (const r of GRID_ROADS) {
    for (let k = 0; k < 2; k++) {
      const axis: "x" | "z" = (i + k) % 2 === 0 ? "x" : "z";
      cars.push({
        axis,
        line: r,
        dir: (i + k) % 2 === 0 ? 1 : -1,
        offset: ((i + k) % 4 < 2 ? 1 : -1) * LANE_OFFSET,
        speed: SPEED * (0.8 + ((i * 7 + k * 3) % 5) * 0.12),
        color: PAINTS[(i + k) % PAINTS.length],
        style: styles[(i + k) % styles.length],
      });
    }
    i++;
  }
  return cars;
}

export function CarModel({ color, style }: { color: number; style: BodyStyle }) {
  const dims =
    style === "suv"
      ? { body: [1.95, 0.62, 1.0], cabin: [1.5, 0.55, 0.92], y: 0.5, cy: 0.95 }
      : style === "van"
        ? { body: [2.1, 0.85, 1.05], cabin: [1.9, 0.5, 1.0], y: 0.62, cy: 1.15 }
        : { body: [1.95, 0.5, 0.95], cabin: [1.05, 0.45, 0.85], y: 0.42, cy: 0.82 };

  return (
    <group>
      {/* body */}
      <mesh position={[0, dims.y, 0]} castShadow>
        <boxGeometry args={dims.body as [number, number, number]} />
        <meshStandardMaterial color={color} roughness={0.35} metalness={0.35} />
      </mesh>
      {/* cabin / glasshouse */}
      <mesh position={[-0.12, dims.cy, 0]} castShadow>
        <boxGeometry args={dims.cabin as [number, number, number]} />
        <meshStandardMaterial color={0x1c2637} roughness={0.15} metalness={0.55} />
      </mesh>
      {/* headlights */}
      {[-0.32, 0.32].map((z) => (
        <mesh key={`h${z}`} position={[dims.body[0] / 2 + 0.01, dims.y + 0.05, z]}>
          <boxGeometry args={[0.06, 0.12, 0.22]} />
          <meshStandardMaterial color={0xfff6d8} emissive={0xffedb0} emissiveIntensity={2} />
        </mesh>
      ))}
      {/* taillights */}
      {[-0.32, 0.32].map((z) => (
        <mesh key={`t${z}`} position={[-dims.body[0] / 2 - 0.01, dims.y + 0.05, z]}>
          <boxGeometry args={[0.06, 0.12, 0.22]} />
          <meshStandardMaterial color={0x7a1620} emissive={0xd92b2b} emissiveIntensity={1.6} />
        </mesh>
      ))}
      {/* wheels */}
      {[-0.62, 0.62].map((wx) =>
        [-0.5, 0.5].map((wz) => (
          <mesh
            key={`${wx}-${wz}`}
            position={[wx, 0.18, wz * (dims.body[2] / 0.95)]}
            rotation={[0, 0, Math.PI / 2]}
          >
            <cylinderGeometry args={[0.18, 0.18, 0.13, 12]} />
            <meshStandardMaterial color={0x161d2b} roughness={0.9} />
          </mesh>
        ))
      )}
      {/* side mirrors */}
      {[-1, 1].map((s) => (
        <mesh key={`m${s}`} position={[0.55, dims.cy - 0.05, s * (dims.cabin[2] / 2 + 0.08)]}>
          <boxGeometry args={[0.14, 0.08, 0.1]} />
          <meshStandardMaterial color={color} roughness={0.4} metalness={0.3} />
        </mesh>
      ))}
    </group>
  );
}

export function Cars() {
  const cars = useMemo(() => makeCars(), []);
  const refs = useRef<(THREE.Group | null)[]>([]);
  const progress = useRef(cars.map((_, i) => -i * 7 - ((i * 13) % 10)));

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
          <CarModel color={car.color} style={car.style} />
        </group>
      ))}
    </group>
  );
}
