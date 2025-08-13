import { useEffect, useRef } from "react";
import * as THREE from "three";
import { PointerLockControls } from "three/examples/jsm/controls/PointerLockControls.js";
import { AudioController } from "./audio/sound";
import { TILE, WALL_H, PLAYER_Y, MAZE_INFO, gridToWorld } from "./core/maze";
import { resolveCollision, horizDist2 } from "./core/physics";
import type { Ghost } from "./entities/ghosts";
import {
  spawnGhost,
  resetGhost,
  updateGhost,
  minGhostDist2XZ,
} from "./entities/ghosts";

export default function Game() {
  const mountRef = useRef<HTMLDivElement>(null);
  const hudPelletsRef = useRef<HTMLDivElement>(null);
  const hudLivesRef = useRef<HTMLDivElement>(null);
  const hudStatusRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // -------- Scene / Camera / Renderer --------
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x05060a);
    scene.fog = new THREE.Fog(0x05060a, 6, 25);

    const camera = new THREE.PerspectiveCamera(
      75,
      window.innerWidth / window.innerHeight,
      0.1,
      100
    );
    camera.position.set(0, PLAYER_Y, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    mountRef.current!.appendChild(renderer.domElement);

    // -------- Lights --------
    scene.add(new THREE.AmbientLight(0x202020, 0.8));
    const flash = new THREE.SpotLight(0xffffff, 3, 9, Math.PI / 6, 0.4);
    flash.position.set(0, 0, 0);
    flash.target.position.set(0, 0, -1);
    camera.add(flash);
    camera.add(flash.target);
    scene.add(camera);

    // -------- Floor --------
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(MAZE_INFO.cols * TILE, MAZE_INFO.rows * TILE),
      new THREE.MeshStandardMaterial({
        color: 0x111114,
        roughness: 1,
        metalness: 0,
      })
    );
    floor.rotation.x = -Math.PI / 2;
    scene.add(floor);

    // -------- Walls --------
    {
      const wallGeo = new THREE.BoxGeometry(TILE, WALL_H, TILE);
      const wallMat = new THREE.MeshStandardMaterial({
        color: 0x2d375b,
        roughness: 0.9,
        metalness: 0.05,
      });
      for (let r = 0; r < MAZE_INFO.rows; r++) {
        for (let c = 0; c < MAZE_INFO.cols; c++) {
          if (MAZE_INFO.grid[r][c] === 1) {
            const m = new THREE.Mesh(wallGeo, wallMat);
            const p = gridToWorld(r, c);
            m.position.set(p.x, WALL_H / 2, p.z);
            scene.add(m);
          }
        }
      }
    }

    // -------- Pellets --------
    const pelletMeshes: THREE.Mesh[] = [];
    const pelletGeo = new THREE.SphereGeometry(0.12, 12, 12);
    const pelletMat = new THREE.MeshStandardMaterial({
      color: 0xf0e9a9,
      emissive: 0x202018,
      emissiveIntensity: 0.7,
    });
    for (const tile of MAZE_INFO.pelletTiles) {
      const m = new THREE.Mesh(pelletGeo, pelletMat);
      const p = gridToWorld(tile.r, tile.c);
      m.position.set(p.x, 0.2, p.z);
      pelletMeshes.push(m);
      scene.add(m);
    }
    const pelletsTotal = pelletMeshes.length;
    let pelletsLeft = pelletsTotal;
    const halfThreshold = Math.floor(pelletsTotal / 2);
    let secondGhostSpawned = false;
    const setPelletsHUD = () => {
      if (hudPelletsRef.current) {
        hudPelletsRef.current.textContent = `Pellets: ${
          pelletsTotal - pelletsLeft
        }/${pelletsTotal}`;
      }
    };

    // -------- Player start --------
    const playerStartPos = gridToWorld(
      MAZE_INFO.playerStart.r,
      MAZE_INFO.playerStart.c
    );
    camera.position.set(playerStartPos.x, PLAYER_Y, playerStartPos.z);

    // -------- Controls / Input --------
    const controls = new PointerLockControls(camera, renderer.domElement);
    const keys: Record<string, boolean> = {};
    let paused = false;
    let gameOver = false;
    let invulnUntil = 0; // ms timestamp
    function setStatus(msg: string) {
      if (hudStatusRef.current) hudStatusRef.current.textContent = msg;
    }
    function togglePause() {
      if (gameOver) return;
      paused = !paused;
      setStatus(paused ? "PAUSED — press Space" : "");
      if (paused) audio.muteDrone();
      flash.intensity = 3;
    }
    const onDown = (e: KeyboardEvent) => {
      if (e.code === "Space") {
        e.preventDefault();
        togglePause();
      } else {
        keys[e.code] = true;
      }
    };
    const onUp = (e: KeyboardEvent) => {
      keys[e.code] = false;
    };
    window.addEventListener("keydown", onDown);
    window.addEventListener("keyup", onUp);
    window.addEventListener("keydown", (e) => {
      if (e.code === "KeyR") window.location.reload();
    });

    renderer.domElement.addEventListener("click", () => {
      audio.ensure();
      controls.lock();
    });

    // -------- Lives / HUD --------
    let livesLeft = 3;
    const setLivesHUD = () => {
      if (hudLivesRef.current)
        hudLivesRef.current.textContent = `Lives: ${livesLeft}`;
    };
    setPelletsHUD();
    setLivesHUD();

    // -------- Ghosts --------
    const BASE_GHOST_SPEED = 1.6;
    const ghosts: Ghost[] = [];
    ghosts.push(spawnGhost(scene, MAZE_INFO.ghostStart, BASE_GHOST_SPEED));

    function spawnSecondGhost() {
      ghosts.push(
        spawnGhost(scene, MAZE_INFO.ghostStart, BASE_GHOST_SPEED * 1.05)
      );
      if (!gameOver) {
        setStatus("Another 👻 has joined!");
        setTimeout(() => {
          if (hudStatusRef.current?.textContent === "Another 👻 has joined!")
            setStatus("");
        }, 1200);
      }
    }

    // -------- Audio --------
    const audio = new AudioController();

    // -------- Movement --------
    function movePlayer(delta: number) {
      const forward = new THREE.Vector3();
      camera.getWorldDirection(forward);
      forward.y = 0;
      forward.normalize();
      const right = new THREE.Vector3()
        .crossVectors(forward, new THREE.Vector3(0, 1, 0))
        .negate();

      const speed = 3.2;
      let vx = 0,
        vz = 0;
      if (keys["KeyW"] || keys["ArrowUp"]) {
        vx += forward.x;
        vz += forward.z;
      }
      if (keys["KeyS"] || keys["ArrowDown"]) {
        vx -= forward.x;
        vz -= forward.z;
      }
      if (keys["KeyA"] || keys["ArrowLeft"]) {
        vx -= right.x;
        vz -= right.z;
      }
      if (keys["KeyD"] || keys["ArrowRight"]) {
        vx += right.x;
        vz += right.z;
      }

      const dir = new THREE.Vector3(vx, 0, vz);
      if (dir.lengthSq() > 0) dir.normalize();

      const next = camera.position.clone().addScaledVector(dir, speed * delta);
      resolveCollision(next);
      camera.position.set(next.x, PLAYER_Y, next.z);
    }

    // -------- Pellets --------
    function eatPellets() {
      const px = camera.position.x,
        pz = camera.position.z;
      const pickupR2 = 0.4 * 0.4;
      for (let i = pelletMeshes.length - 1; i >= 0; i--) {
        const m = pelletMeshes[i];
        const dx = m.position.x - px,
          dz = m.position.z - pz;
        if (dx * dx + dz * dz < pickupR2) {
          scene.remove(m);
          pelletMeshes.splice(i, 1);
          pelletsLeft--;
          setPelletsHUD();
          audio.pellet();
          const collected = pelletsTotal - pelletsLeft;
          if (!secondGhostSpawned && collected >= halfThreshold) {
            spawnSecondGhost();
            secondGhostSpawned = true;
          }
          if (pelletsLeft <= 0) {
            setStatus("YOU WIN 🎉");
            gameOver = true;
          }
        }
      }
    }

    // -------- Catch & Respawn (keep map state) --------
    const CATCH_XZ_DIST2 = 0.45 * 0.45;
    function handleCatch() {
      const now = performance.now();
      if (now < invulnUntil || gameOver) return;
      livesLeft -= 1;
      setLivesHUD();
      if (livesLeft <= 0) {
        setStatus("Game Over! Press R to restart");
        audio.scream();
        gameOver = true;
        return;
      }
      setStatus(`Caught! Lives left: ${livesLeft}`);
      audio.scream();

      // Respawn player and ghosts at their starts; pellets/walls unchanged
      camera.position.set(playerStartPos.x, PLAYER_Y, playerStartPos.z);
      for (const g of ghosts) resetGhost(g);

      invulnUntil = now + 1500;
      setTimeout(() => {
        if (
          !gameOver &&
          hudStatusRef.current?.textContent?.startsWith("Caught!")
        )
          setStatus("");
      }, 1000);
    }

    // -------- Loop --------
    let raf = 0;
    const clock = new THREE.Clock(); // <-- declared ONCE
    const loop = () => {
      const delta = Math.min(0.05, clock.getDelta());
      if (!gameOver && !paused) {
        movePlayer(delta);
        eatPellets();
        for (const g of ghosts) updateGhost(g, camera.position, delta);

        // Catch detection (XZ only)
        const now = performance.now();
        if (now >= invulnUntil) {
          for (const g of ghosts) {
            const d2 = horizDist2(g.node.position, camera.position);
            if (d2 < CATCH_XZ_DIST2) {
              handleCatch();
              break;
            }
          }
        }

        // Proximity audio + flashlight flicker
        const minD2 = minGhostDist2XZ(ghosts, camera.position);
        if (Number.isFinite(minD2)) {
          const near = audio.updateProximity(minD2); // 0..1
          flash.intensity = 3 + near * 0.6 * Math.sin(performance.now() * 0.02);
        }
      }
      renderer.render(scene, camera);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    // -------- Resize & Cleanup --------
    const onResize = () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    };
    window.addEventListener("resize", onResize);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("keydown", onDown);
      window.removeEventListener("keyup", onUp);
      renderer.dispose();
      mountRef.current?.removeChild(renderer.domElement);
    };
  }, []);

  return (
    <div
      style={{
        height: "100vh",
        width: "100vw",
        overflow: "hidden",
        position: "relative",
      }}
    >
      <div
        ref={mountRef}
        style={{ width: "100%", height: "100%", cursor: "crosshair" }}
        title="Click to lock the mouse, WASD to move, Space to pause"
      />
      <div
        style={{
          position: "absolute",
          top: 10,
          left: 10,
          color: "#fff",
          fontFamily: "system-ui",
          background: "rgba(0,0,0,.35)",
          padding: "8px 10px",
          borderRadius: "8px",
          pointerEvents: "none",
        }}
      >
        <div>
          <strong>Controls</strong>: click to lock · WASD move · Space pause · R
          restart
        </div>
        <div ref={hudPelletsRef}>Pellets: 0/0</div>
        <div ref={hudLivesRef}>Lives: 3</div>
        <div ref={hudStatusRef}></div>
      </div>
    </div>
  );
}
