import * as THREE from "three";
import { bfsNextStep, gridToWorld, worldToGrid } from "../core/maze";
import { resolveCollision, horizDist2 } from "../core/physics";

export type Ghost = {
  node: THREE.Sprite;
  repathTimer: number;
  targetTile: { r: number; c: number };
  speed: number;
  start: { r: number; c: number };
};

function createEmojiSprite(emoji: string, px = 128): THREE.Sprite {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const size = Math.floor(px * dpr);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  ctx.clearRect(0, 0, size, size);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `${Math.floor(
    size * 0.8
  )}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",system-ui,sans-serif`;
  ctx.fillText(emoji, size / 2, size / 2);

  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;

  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(0.8, 0.8, 1);
  return sprite;
}

export function spawnGhost(
  scene: THREE.Scene,
  start: { r: number; c: number },
  speed: number
): Ghost {
  const sprite = createEmojiSprite("👻", 128);
  const p = gridToWorld(start.r, start.c);
  sprite.position.set(p.x, 0.6, p.z);
  scene.add(sprite);
  return {
    node: sprite,
    repathTimer: 0,
    targetTile: { r: start.r, c: start.c },
    speed,
    start,
  };
}

export function resetGhost(g: Ghost) {
  const p = gridToWorld(g.start.r, g.start.c);
  g.node.position.set(p.x, 0.6, p.z);
  g.repathTimer = 0;
  g.targetTile = { r: g.start.r, c: g.start.c };
}

export function updateGhost(g: Ghost, targetPos: THREE.Vector3, delta: number) {
  const gp = g.node.position;
  g.repathTimer -= delta;
  if (g.repathTimer <= 0) {
    const from = worldToGrid(gp.x, gp.z);
    const to = worldToGrid(targetPos.x, targetPos.z);
    g.targetTile = bfsNextStep(from, to);
    g.repathTimer = 0.3;
  }
  const step = gridToWorld(g.targetTile.r, g.targetTile.c);
  const toTarget = new THREE.Vector3(step.x - gp.x, 0, step.z - gp.z);
  if (toTarget.lengthSq() > 0.0001) {
    toTarget.normalize();
    const next = gp.clone().addScaledVector(toTarget, g.speed * delta);
    resolveCollision(next);
    g.node.position.set(next.x, 0.6, next.z);
  }
}

export function minGhostDist2XZ(ghosts: Ghost[], playerPos: THREE.Vector3) {
  let min = Infinity;
  for (const g of ghosts) {
    const d2 = horizDist2(g.node.position, playerPos);
    if (d2 < min) min = d2;
  }
  return min;
}
