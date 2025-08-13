import * as THREE from "three";

export type Cell = 0 | 1; // 0 floor, 1 wall

// --- Maze layout: '#' = wall, '.' = pellet, 'P' player start, 'G' ghost start ---
export const MAZE_RAW = [
  "####################",
  "#......#...........#",
  "#.####.#.######.##.#",
  "#.#....#......#....#",
  "#.#.#########.#.####",
  "#.#.....P.....#....#",
  "#.#####.#####.####.#",
  "#.....#...#...#....#",
  "###.#.###.#.###.####",
  "#...#.....#........#",
  "#.#######.######.#.#",
  "#.........#....#.#.#",
  "#.#########.##.#.#.#",
  "#.....G..........#.#",
  "####################",
];

export const TILE = 1;
export const WALL_H = 2;
export const PLAYER_Y = 1.7;
export const PLAYER_RADIUS = 0.3;

export type MazeInfo = {
  grid: Cell[][];
  rows: number;
  cols: number;
  playerStart: { r: number; c: number };
  ghostStart: { r: number; c: number };
  pelletTiles: Array<{ r: number; c: number }>;
};

function parseMaze(): MazeInfo {
  const rows = MAZE_RAW.length;
  const cols = MAZE_RAW[0].length;
  const grid: Cell[][] = Array.from({ length: rows }, () =>
    Array(cols).fill(0)
  );
  let playerStart = { r: 1, c: 1 };
  let ghostStart = { r: 1, c: 1 };
  const pelletTiles: Array<{ r: number; c: number }> = [];

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const ch = MAZE_RAW[r][c];
      if (ch === "#") grid[r][c] = 1;
      if (ch === "P") playerStart = { r, c };
      if (ch === "G") ghostStart = { r, c };
      if (ch === "." || ch === "P" || ch === "G") pelletTiles.push({ r, c });
    }
  }
  return { grid, rows, cols, playerStart, ghostStart, pelletTiles };
}

export const MAZE_INFO = parseMaze();

export function inBounds(r: number, c: number) {
  return r >= 0 && c >= 0 && r < MAZE_INFO.rows && c < MAZE_INFO.cols;
}
export function isWall(r: number, c: number) {
  if (!inBounds(r, c)) return true;
  return MAZE_INFO.grid[r][c] === 1;
}

export function gridToWorld(r: number, c: number) {
  const originX = -((MAZE_INFO.cols * TILE) / 2) + TILE / 2;
  const originZ = -((MAZE_INFO.rows * TILE) / 2) + TILE / 2;
  return new THREE.Vector3(originX + c * TILE, 0, originZ + r * TILE);
}
export function worldToGrid(x: number, z: number) {
  const originX = -((MAZE_INFO.cols * TILE) / 2) + TILE / 2;
  const originZ = -((MAZE_INFO.rows * TILE) / 2) + TILE / 2;
  return {
    c: Math.round((x - originX) / TILE),
    r: Math.round((z - originZ) / TILE),
  };
}

// Grid BFS → next step from `from` toward `to`
export function bfsNextStep(
  from: { r: number; c: number },
  to: { r: number; c: number }
) {
  if (from.r === to.r && from.c === to.c) return from;
  const q = [from];
  const prev = new Map<string, string>();
  const key = (r: number, c: number) => `${r},${c}`;
  const dirs = [
    { dr: -1, dc: 0 },
    { dr: 1, dc: 0 },
    { dr: 0, dc: -1 },
    { dr: 0, dc: 1 },
  ];
  const seen = new Set([key(from.r, from.c)]);
  while (q.length) {
    const cur = q.shift()!;
    if (cur.r === to.r && cur.c === to.c) {
      let t = key(cur.r, cur.c);
      let p = prev.get(t);
      let last = t;
      while (p && p !== key(from.r, from.c)) {
        last = p;
        p = prev.get(p);
      }
      const [nr, nc] = last.split(",").map(Number);
      return { r: nr, c: nc };
    }
    for (const d of dirs) {
      const nr = cur.r + d.dr,
        nc = cur.c + d.dc;
      if (!inBounds(nr, nc) || isWall(nr, nc)) continue;
      const k = key(nr, nc);
      if (!seen.has(k)) {
        seen.add(k);
        prev.set(k, key(cur.r, cur.c));
        q.push({ r: nr, c: nc });
      }
    }
  }
  return from;
}
