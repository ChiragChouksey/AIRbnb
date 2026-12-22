"use client";

import { useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";

/**
 * Cinematic camera: slow drift + pointer parallax up top, dolly down and
 * closer as the user scrolls into the marketplace section. No orbit controls —
 * the city is a directed experience, bays are clicked directly.
 */
export function CameraRig() {
  const { camera, size } = useThree();
  const look = useRef(new THREE.Vector3(0, 2, 0));
  const pointer = useRef({ x: 0, y: 0 });

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    const scroll = Math.min(window.scrollY / window.innerHeight, 1);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    pointer.current.x += ((state.pointer.x ?? 0) - pointer.current.x) * 0.04;
    pointer.current.y += ((state.pointer.y ?? 0) - pointer.current.y) * 0.04;

    // Hero: high cinematic angle. Scrolled: lower, closer to the lot.
    // Pull back on narrow screens so the city doesn't crop.
    const narrow = size.width / size.height < 0.75 ? 1.45 : 1;
    const dist = (46 - scroll * 14) * narrow;
    const height = (30 - scroll * 10) * (narrow > 1 ? 1.15 : 1);
    const px = pointer.current.x * (reduced ? 0 : 6);
    const py = pointer.current.y * (reduced ? 0 : 3);

    const desired = new THREE.Vector3(
      px + Math.sin(t * 0.08) * 1.5,
      height + py,
      dist + Math.cos(t * 0.06) * 1.2
    );
    camera.position.lerp(desired, 1 - Math.exp(-delta * 1.6));

    const lookDesired = new THREE.Vector3(
      pointer.current.x * -2,
      1.5 - scroll * 0.8,
      2 - scroll * 4
    );
    look.current.lerp(lookDesired, 1 - Math.exp(-delta * 2));
    camera.lookAt(look.current);
  });

  return null;
}
