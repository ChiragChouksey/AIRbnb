"use client";

import { useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";

interface Keyframe {
  /** page scroll progress 0..1 where this pose is exact */
  at: number;
  pos: [number, number, number];
  look: [number, number, number];
}

/**
 * Directed camera path: wide hero shot → sweeping city orbit →
 * low push-in on the parking lot as the visitor reaches the marketplace.
 */
const KEYS: Keyframe[] = [
  { at: 0.0, pos: [0, 30, 46], look: [0, 1.5, 2] },
  { at: 0.28, pos: [-20, 24, 36], look: [-2, 2, 4] },
  { at: 0.55, pos: [16, 18, 30], look: [0, 1, 8] },
  { at: 0.8, pos: [9, 13, 26], look: [0, 0.8, 14] },
  { at: 1.0, pos: [9, 13, 26], look: [0, 0.8, 14] },
];

function sample(scroll: number) {
  let i = 0;
  while (i < KEYS.length - 2 && scroll > KEYS[i + 1].at) i++;
  const a = KEYS[i];
  const b = KEYS[i + 1];
  const t = THREE.MathUtils.clamp((scroll - a.at) / (b.at - a.at), 0, 1);
  // smoothstep for cinematic easing between keys
  const e = t * t * (3 - 2 * t);
  return { a, b, e };
}

export function CameraRig() {
  const { camera, size } = useThree();
  const look = useRef(new THREE.Vector3(0, 2, 0));
  const pointer = useRef({ x: 0, y: 0 });

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    const max =
      document.documentElement.scrollHeight - window.innerHeight || 1;
    const scroll = THREE.MathUtils.clamp(window.scrollY / max, 0, 1);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    pointer.current.x += ((state.pointer.x ?? 0) - pointer.current.x) * 0.04;
    pointer.current.y += ((state.pointer.y ?? 0) - pointer.current.y) * 0.04;

    const { a, b, e } = sample(scroll);
    const narrow = size.width / size.height < 0.75 ? 1.45 : 1;

    const px = THREE.MathUtils.lerp(a.pos[0], b.pos[0], e);
    const py = THREE.MathUtils.lerp(a.pos[1], b.pos[1], e);
    const pz = THREE.MathUtils.lerp(a.pos[2], b.pos[2], e) * narrow;

    const lx = THREE.MathUtils.lerp(a.look[0], b.look[0], e);
    const ly = THREE.MathUtils.lerp(a.look[1], b.look[1], e);
    const lz = THREE.MathUtils.lerp(a.look[2], b.look[2], e);

    const drift = reduced ? 0 : 1;
    const desired = new THREE.Vector3(
      px + pointer.current.x * 6 * drift + Math.sin(t * 0.08) * 1.4 * drift,
      py + pointer.current.y * 3 * drift,
      pz + Math.cos(t * 0.06) * 1.1 * drift
    );
    camera.position.lerp(desired, 1 - Math.exp(-delta * 1.8));

    const lookDesired = new THREE.Vector3(
      lx - pointer.current.x * 2 * drift,
      ly,
      lz
    );
    look.current.lerp(lookDesired, 1 - Math.exp(-delta * 2.2));
    camera.lookAt(look.current);
  });

  return null;
}
