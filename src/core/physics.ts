import * as THREE from "three";
import { TILE, PLAYER_RADIUS, isWall, gridToWorld, worldToGrid } from "./maze";

export function resolveCollision(next: THREE.Vector3) {
  const gc = worldToGrid(next.x, next.z);
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      const r = gc.r + dr,
        c = gc.c + dc;
      if (!isWall(r, c)) continue;

      const center = gridToWorld(r, c);
      const half = TILE / 2;
      const minX = center.x - half,
        maxX = center.x + half;
      const minZ = center.z - half,
        maxZ = center.z + half;

      const nx = Math.max(minX, Math.min(next.x, maxX));
      const nz = Math.max(minZ, Math.min(next.z, maxZ));
      const dx = next.x - nx,
        dz = next.z - nz;
      const dist2 = dx * dx + dz * dz;
      if (dist2 < PLAYER_RADIUS * PLAYER_RADIUS) {
        const d = Math.sqrt(dist2) || 0.0001;
        const push = PLAYER_RADIUS - d + 0.0001;
        next.x += (dx / d) * push;
        next.z += (dz / d) * push;
      }
    }
  }
  return next;
}

export function horizDist2(a: THREE.Vector3, b: THREE.Vector3) {
  const dx = a.x - b.x;
  const dz = a.z - b.z;
  return dx * dx + dz * dz;
}
