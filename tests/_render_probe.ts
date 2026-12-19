import * as THREE from 'three';
import {
  RENDER_BUDGET,
  laneDepthOf,
  pathYawOf,
  pathZOf,
  worldXOf,
  worldYOf,
} from '../src/game/renderer3d';

/** Small DOM-free probe of the 3D renderer's pure projection helpers. */
export function renderBudgetSummary() {
  const laneZ = [0, 1, 2].map((l) => laneDepthOf(l, true));
  const singleLaneZ = [0, 1, 2].map((l) => laneDepthOf(l, false));
  const zs = Array.from({ length: 40 }, (_, i) => pathZOf(i * 0.8));
  const zs2 = Array.from({ length: 40 }, (_, i) => pathZOf(i * 0.8));
  const yaw = Array.from({ length: 60 }, (_, i) => pathYawOf(i * 0.5));
  return {
    laneZ,
    singleLaneZ,
    higherOnScreenIsHigherIn3D: worldYOf(100) > worldYOf(500),
    forwardIncreasesX: worldXOf(900) > worldXOf(300),
    pathZDeterministic: zs.every((z, i) => z === zs2[i]),
    pathIsCurved: Math.max(...zs) - Math.min(...zs) > 1.2,
    pathYawBounded: yaw.every((y) => Math.abs(y) < 0.9),
    budget: RENDER_BUDGET,
    threeImported: typeof THREE.Vector3 === 'function' && new THREE.Vector3(1, 2, 3).y === 2,
  };
}
