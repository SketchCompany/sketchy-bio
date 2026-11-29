"use client";

// three.js objects (camera, textures, groups) are mutated imperatively inside
// useFrame/effects, which is the intended R3F pattern but trips React Compiler's
// immutability check.
/* eslint-disable react-hooks/immutability */

import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer, RoundedBox } from "@react-three/drei";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { usePlayer } from "@/components/player/PlayerProvider";
import { DISPLAY_H, DISPLAY_W, drawDisplay, type DisplayState } from "./display";
import type { DeviceButton, useDevice } from "./useDevice";

export type SceneColors = { body: string; face: string; accent: string; pad: string; text: string };

type Device = ReturnType<typeof useDevice>;

type Props = {
  device: Device;
  colors: SceneColors;
  labels: DisplayState["labels"];
  fonts: DisplayState["fonts"];
  artist: string;
  active: boolean;
  coarse: boolean;
  onReady?: () => void;
};

// Model dimensions (scene units).
const W = 2.5, H = 4.2, D = 0.52;
const FRONT = D / 2;
const SCREEN_Y = 0.95, SCREEN_W = 2.06, SCREEN_H = (SCREEN_W * DISPLAY_H) / DISPLAY_W;
const PAD_Y = -0.9;

export default function PlayerScene(props: Props) {
  return (
    <Canvas
      className="sk-player3d-canvas"
      frameloop={props.active ? "always" : "never"}
      dpr={[1, 1.75]}
      camera={{ fov: 32, position: [0, 0, 10], near: 0.1, far: 50 }}
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      onCreated={() => props.onReady?.()}
      style={{ touchAction: "pan-y" }}
    >
      <Fit />
      <ambientLight intensity={0.35} />
      <directionalLight position={[3, 5, 6]} intensity={1.6} />
      <directionalLight position={[-5, -2, 3]} intensity={0.5} color={props.colors.accent} />
      {/* Built in-scene, so no HDR files are fetched from a CDN. */}
      <Environment resolution={256} frames={1}>
        <Lightformer form="rect" intensity={3} position={[0, 4, 5]} scale={[8, 2, 1]} />
        <Lightformer form="rect" intensity={1.6} position={[-5, 0, 2]} scale={[2, 6, 1]} color={props.colors.accent} />
        <Lightformer form="ring" intensity={2} position={[4, -1, 3]} scale={2} />
        <Lightformer form="rect" intensity={0.8} position={[0, -4, -3]} scale={[10, 2, 1]} />
      </Environment>
      <Rig coarse={props.coarse}>
        <Device {...props} />
      </Rig>
      <ContactShadows position={[0, -2.55, 0]} opacity={0.55} scale={7} blur={2.6} far={3} color="#000" />
    </Canvas>
  );
}

/** Pull the camera back just enough that the whole player fits the canvas. */
function Fit() {
  const { camera, size } = useThree();
  useEffect(() => {
    const cam = camera as THREE.PerspectiveCamera;
    const aspect = size.width / Math.max(1, size.height);
    const t = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2));
    const byH = (H * 1.18) / (2 * t);
    const byW = (W * 1.32) / (2 * t * aspect);
    cam.position.set(0, -0.12, Math.max(byH, byW));
    cam.lookAt(0, 0, 0);
    cam.updateProjectionMatrix();
  }, [camera, size]);
  return null;
}

/**
 * Follows the mouse with a damped tilt, spins on horizontal drag with inertia
 * and springs back to face the visitor.
 */
function Rig({ children, coarse }: { children: React.ReactNode; coarse: boolean }) {
  const group = useRef<THREE.Group>(null);
  const mouse = useRef({ x: 0, y: 0 });
  const drag = useRef({ active: false, lastX: 0, vel: 0, spin: 0 });
  const gl = useThree((s) => s.gl);

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      if (e.pointerType === "mouse") {
        mouse.current.x = (e.clientX / window.innerWidth) * 2 - 1;
        mouse.current.y = (e.clientY / window.innerHeight) * 2 - 1;
      }
      const d = drag.current;
      if (d.active) {
        const dx = e.clientX - d.lastX;
        d.lastX = e.clientX;
        d.spin += dx * 0.012;
        d.vel = dx * 0.012;
      }
    };
    const onUp = () => { drag.current.active = false; };
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
  }, []);

  // Body drag starts here; buttons stop propagation, so presses never spin.
  const onDown = (e: ThreeEvent<PointerEvent>) => {
    drag.current.active = true;
    drag.current.lastX = e.nativeEvent.clientX;
    drag.current.vel = 0;
    gl.domElement.style.cursor = "grabbing";
  };
  useEffect(() => {
    const el = gl.domElement;
    const up = () => (el.style.cursor = "");
    window.addEventListener("pointerup", up);
    return () => window.removeEventListener("pointerup", up);
  }, [gl]);

  useFrame((state, dt) => {
    const g = group.current;
    if (!g) return;
    const d = drag.current;
    const k = Math.min(1, dt * 60);
    if (!d.active) {
      if (Math.abs(d.vel) > 0.0015) {
        d.spin += d.vel * k;
        d.vel *= Math.pow(0.93, k);
      } else {
        // Spring to the nearest front-facing turn.
        const target = Math.round(d.spin / (Math.PI * 2)) * Math.PI * 2;
        d.spin += (target - d.spin) * 0.06 * k;
        d.vel = 0;
      }
    }
    const t = state.clock.elapsedTime;
    const tiltY = coarse ? Math.sin(t * 0.5) * 0.12 : mouse.current.x * 0.34;
    const tiltX = coarse ? Math.sin(t * 0.37) * 0.05 : mouse.current.y * 0.22;
    g.rotation.y = THREE.MathUtils.damp(g.rotation.y, d.spin + tiltY, 6, dt);
    g.rotation.x = THREE.MathUtils.damp(g.rotation.x, tiltX, 6, dt);
    g.rotation.z = Math.sin(t * 0.6) * 0.012;
    g.position.y = Math.sin(t * 0.9) * 0.05;
  });

  return (
    <group ref={group} onPointerDown={onDown}>
      {children}
    </group>
  );
}

function useCanvasTexture(w: number, h: number) {
  return useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return { canvas, ctx: canvas.getContext("2d")!, tex };
  }, [w, h]);
}

/** Small printed label / icon on a button or the casing. */
function useLabelTexture(draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void, w = 128, h = 128, deps: unknown[] = []) {
  const { ctx, tex } = useCanvasTexture(w, h);
  useEffect(() => {
    ctx.clearRect(0, 0, w, h);
    draw(ctx, w, h);
    tex.needsUpdate = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return tex;
}

const GLYPHS: Record<string, string> = {
  play: "M7 4.5v15l12.5-7.5z",
  pause: "M6.5 4.5h4v15h-4zM13.5 4.5h4v15h-4z",
  next: "M3 5v14l9-7zM12 5v14l9-7z",
  prev: "M21 5v14l-9-7zM12 5v14L3 12z",
  repeat: "M7 7h10v3l4-4-4-4v3H5v6h2zM17 17H7v-3l-4 4 4 4v-3h12v-6h-2z",
  plus: "M11 5h2v6h6v2h-6v6h-2v-6H5v-2h6z",
  minus: "M5 11h14v2H5z",
};

function Glyph({ name, text, color, size = 0.26, position, rotation }: {
  name?: string; text?: string; color: string; size?: number;
  position: [number, number, number]; rotation?: [number, number, number];
}) {
  const tex = useLabelTexture((ctx, w, h) => {
    ctx.fillStyle = color;
    if (text) {
      ctx.font = `700 ${Math.round(h * 0.34)}px ui-monospace, monospace`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(text, w / 2, h / 2);
    } else if (name) {
      ctx.save();
      ctx.translate(w * 0.14, h * 0.14);
      ctx.scale((w * 0.72) / 24, (h * 0.72) / 24);
      ctx.fill(new Path2D(GLYPHS[name]));
      ctx.restore();
    }
  }, 128, 128, [name, text, color]);
  return (
    <mesh position={position} rotation={rotation} raycast={() => null}>
      <planeGeometry args={[size, size]} />
      <meshBasicMaterial map={tex} transparent toneMapped={false} depthWrite={false} />
    </mesh>
  );
}

/** Quarter-ring wedge of the d-pad, centred on angle `a`. */
function wedgeShape(a: number, r0: number, r1: number, half: number) {
  const s = new THREE.Shape();
  s.absarc(0, 0, r1, a - half, a + half, false);
  s.absarc(0, 0, r0, a + half, a - half, true);
  s.closePath();
  return s;
}

const WEDGES: { b: DeviceButton; a: number }[] = [
  { b: "menu", a: Math.PI / 2 },
  { b: "right", a: 0 },
  { b: "down", a: -Math.PI / 2 },
  { b: "left", a: Math.PI },
];

function usePressAnim(ref: React.RefObject<THREE.Object3D | null>, isDown: boolean, base: number, depth = 0.035) {
  useFrame((_, dt) => {
    if (!ref.current) return;
    ref.current.position.z = THREE.MathUtils.damp(ref.current.position.z, isDown ? base - depth : base, 28, dt);
  });
}

function Hit({ onDown, onUp, onCancel, children }: {
  onDown: () => void; onUp: () => void; onCancel: () => void; children: React.ReactNode;
}) {
  const gl = useThree((s) => s.gl);
  const pressedHere = useRef(false);
  return (
    <mesh
      onPointerDown={(e) => { e.stopPropagation(); pressedHere.current = true; onDown(); }}
      onPointerUp={(e) => { e.stopPropagation(); if (pressedHere.current) onUp(); pressedHere.current = false; }}
      onPointerOut={() => { gl.domElement.style.cursor = ""; if (pressedHere.current) onCancel(); pressedHere.current = false; }}
      onPointerOver={() => (gl.domElement.style.cursor = "pointer")}
    >
      {children}
      {/* Invisible but raycastable: a generous hit area around the visible key. */}
      <meshBasicMaterial transparent opacity={0} depthWrite={false} />
    </mesh>
  );
}

function Device({ device, colors, labels, fonts, artist, coarse }: Props) {
  const p = usePlayer();
  const screen = useCanvasTexture(DISPLAY_W, DISPLAY_H);
  const levels = useMemo(() => new Float32Array(28), []);
  const lastDraw = useRef(0);
  const live = useRef({ p, device });
  useEffect(() => { live.current = { p, device }; });

  useFrame(() => {
    const now = Date.now();
    if (now - lastDraw.current < 33) return; // ~30 fps is plenty for an LCD
    lastDraw.current = now;
    const { p: pl, device: dv } = live.current;
    const hasLevels = pl.getLevels(levels);
    drawDisplay(screen.ctx, {
      track: pl.track, queue: pl.queue, index: pl.index, playing: pl.playing, loading: pl.loading, error: pl.error,
      time: pl.currentTime, duration: pl.duration, volume: pl.volume, repeat: pl.repeat, shuffle: pl.shuffle,
      view: dv.view, cursor: dv.cursor, locked: dv.locked, toast: dv.toast.current,
      artist, labels, fonts, levels, hasLevels,
    }, now);
    screen.tex.needsUpdate = true;
  });

  const bodyMat = useMemo(() => new THREE.MeshPhysicalMaterial({
    color: colors.body, roughness: 0.32, metalness: 0.05, clearcoat: 1, clearcoatRoughness: 0.12, sheen: 0.4, sheenColor: new THREE.Color(colors.accent),
  }), [colors.body, colors.accent]);
  const faceMat = useMemo(() => new THREE.MeshPhysicalMaterial({ color: colors.face, roughness: 0.45, clearcoat: 0.6, clearcoatRoughness: 0.3 }), [colors.face]);
  const padMat = useMemo(() => new THREE.MeshPhysicalMaterial({ color: colors.pad, roughness: 0.38, clearcoat: 0.8, clearcoatRoughness: 0.2 }), [colors.pad]);
  const accentMat = useMemo(() => new THREE.MeshPhysicalMaterial({ color: colors.accent, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.08, emissive: new THREE.Color(colors.accent), emissiveIntensity: 0.12 }), [colors.accent]);
  const darkMat = useMemo(() => new THREE.MeshStandardMaterial({ color: "#07050b", roughness: 0.25, metalness: 0.4 }), []);
  const chromeMat = useMemo(() => new THREE.MeshStandardMaterial({ color: "#d8d2e3", roughness: 0.18, metalness: 1 }), []);

  const hitGeos = useMemo(() => WEDGES.map(({ a }) => new THREE.ShapeGeometry(wedgeShape(a, coarse ? 0.34 : 0.38, coarse ? 1.12 : 0.92, Math.PI / 4), 16)), [coarse]);

  const brand = useLabelTexture((ctx, w, h) => {
    ctx.fillStyle = "rgba(255,255,255,.55)";
    ctx.font = `italic 400 ${Math.round(h * 0.62)}px ${fonts.display || "serif"}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(artist, w / 2, h / 2);
  }, 512, 96, [artist, fonts.display]);

  const isDown = (b: DeviceButton) => device.pressed === b;
  const handlers = (b: DeviceButton) => ({ onDown: () => device.down(b), onUp: () => device.up(b), onCancel: device.cancel });

  return (
    <group>
      {/* Casing */}
      <RoundedBox args={[W, H, D]} radius={0.24} smoothness={6} material={bodyMat} />
      {/* Face plate */}
      <RoundedBox args={[W - 0.16, H - 0.16, 0.04]} radius={0.17} smoothness={4} position={[0, 0, FRONT - 0.012]} material={faceMat} />

      {/* Display: bezel, backlit LCD, glass */}
      <RoundedBox args={[SCREEN_W + 0.18, SCREEN_H + 0.18, 0.04]} radius={0.06} smoothness={3} position={[0, SCREEN_Y, FRONT + 0.01]} material={darkMat} />
      <mesh position={[0, SCREEN_Y, FRONT + 0.032]}>
        <planeGeometry args={[SCREEN_W, SCREEN_H]} />
        <meshBasicMaterial map={screen.tex} toneMapped={false} />
      </mesh>
      <mesh position={[0, SCREEN_Y, FRONT + 0.036]} raycast={() => null}>
        <planeGeometry args={[SCREEN_W + 0.1, SCREEN_H + 0.1]} />
        <meshPhysicalMaterial transparent opacity={0.12} roughness={0.04} clearcoat={1} color="#ffffff" />
      </mesh>

      {/* D-pad */}
      <group position={[0, PAD_Y, FRONT]}>
        {/* Cross-shaped d-pad well */}
        <RoundedBox args={[0.58, 1.72, 0.04]} radius={0.016} smoothness={3} position={[0, 0, -0.005]} material={darkMat} raycast={() => null} />
        <RoundedBox args={[1.72, 0.58, 0.04]} radius={0.016} smoothness={3} position={[0, 0, -0.005]} material={darkMat} raycast={() => null} />
        {WEDGES.map(({ b, a }) => (
          <Wedge key={b} angle={a} mat={padMat} down={isDown(b)}>
            <Glyph
              name={b === "menu" ? undefined : b === "right" ? "next" : b === "left" ? "prev" : "repeat"}
              text={b === "menu" ? "MENU" : undefined}
              color={colors.text}
              size={b === "menu" ? 0.36 : 0.22}
              position={[Math.cos(a) * 0.58, Math.sin(a) * 0.58, 0.068]}
            />
          </Wedge>
        ))}
        {WEDGES.map(({ b }, i) => (
          <group key={`hit-${b}`} position={[0, 0, 0.12]}>
            <Hit {...handlers(b)}><primitive object={hitGeos[i]} attach="geometry" /></Hit>
          </group>
        ))}
        <CenterKey down={isDown("center")} mat={accentMat} playing={p.playing} color="#ffffff" />
        <group position={[0, 0, 0.13]}>
          <Hit {...handlers("center")}><circleGeometry args={[coarse ? 0.36 : 0.34, 40]} /></Hit>
        </group>
      </group>

      {/* Engraved name */}
      <mesh position={[0, -2.0 + 0.06, FRONT + 0.012]} raycast={() => null}>
        <planeGeometry args={[1.2, 0.225]} />
        <meshBasicMaterial map={brand} transparent depthWrite={false} />
      </mesh>

      {/* Volume rocker (right side) */}
      <group position={[W / 2 + 0.01, 0.95, 0]}>
        <SideKey y={0.22} down={isDown("volUp")} mat={padMat} glyph="plus" color={colors.text} hit={handlers("volUp")} coarse={coarse} />
        <SideKey y={-0.22} down={isDown("volDown")} mat={padMat} glyph="minus" color={colors.text} hit={handlers("volDown")} coarse={coarse} />
      </group>

      {/* Hold switch + headphone jack (top edge) */}
      <HoldSwitch locked={device.locked} mat={accentMat} dark={darkMat} hit={handlers("hold")} coarse={coarse} />
      <mesh position={[0.62, H / 2 + 0.005, 0]} material={chromeMat}>
        <cylinderGeometry args={[0.085, 0.085, 0.05, 32]} />
      </mesh>
      <mesh position={[0.62, H / 2 + 0.03, 0]} material={darkMat}>
        <cylinderGeometry args={[0.045, 0.045, 0.02, 24]} />
      </mesh>

      {/* Lanyard loop */}
      <mesh position={[-W / 2 + 0.2, H / 2 - 0.02, 0]} rotation={[0, Math.PI / 2, 0]} material={chromeMat}>
        <torusGeometry args={[0.12, 0.025, 12, 32]} />
      </mesh>
    </group>
  );
}

/** One arm of the cross d-pad, pointing along `angle`. */
function Wedge({ angle, mat, down, children }: { angle: number; mat: THREE.Material; down: boolean; children: React.ReactNode }) {
  const ref = useRef<THREE.Group>(null);
  usePressAnim(ref, down, 0.0);
  return (
    <group ref={ref}>
      <RoundedBox
        args={[0.44, 0.48, 0.08]}
        radius={0.035}
        smoothness={4}
        position={[Math.cos(angle) * 0.6, Math.sin(angle) * 0.6, 0.02]}
        rotation={[0, 0, angle]}
        material={mat}
        raycast={() => null}
      />
      {children}
    </group>
  );
}

function CenterKey({ down, mat, playing, color }: { down: boolean; mat: THREE.Material; playing: boolean; color: string }) {
  const ref = useRef<THREE.Group>(null);
  usePressAnim(ref, down, 0.02, 0.03);
  return (
    <group ref={ref}>
      <mesh rotation={[Math.PI / 2, 0, 0]} material={mat} raycast={() => null}>
        <cylinderGeometry args={[0.3, 0.31, 0.09, 48]} />
      </mesh>
      <Glyph name={playing ? "pause" : "play"} color={color} size={0.24} position={[0, 0, 0.05]} />
    </group>
  );
}

function SideKey({ y, down, mat, glyph, color, hit, coarse }: {
  y: number; down: boolean; mat: THREE.Material; glyph: string; color: string; coarse: boolean;
  hit: { onDown: () => void; onUp: () => void; onCancel: () => void };
}) {
  const ref = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    if (ref.current) ref.current.position.x = THREE.MathUtils.damp(ref.current.position.x, down ? -0.025 : 0, 28, dt);
  });
  return (
    <group position={[0, y, 0]}>
      <group ref={ref}>
        <RoundedBox args={[0.07, 0.38, 0.2]} radius={0.03} smoothness={3} material={mat} raycast={() => null} />
        <Glyph name={glyph} color={color} size={0.14} position={[0.04, 0, 0]} rotation={[0, Math.PI / 2, 0]} />
      </group>
      <group position={[0.06, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
        <Hit {...hit}><planeGeometry args={[coarse ? 0.5 : 0.36, coarse ? 0.44 : 0.4]} /></Hit>
      </group>
      {/* Also pressable from the front, where it's easier to hit when the player faces you. */}
      <group position={[-0.02, 0, FRONT + 0.05]}>
        <Hit {...hit}><planeGeometry args={[0.16, 0.4]} /></Hit>
      </group>
    </group>
  );
}

function HoldSwitch({ locked, mat, dark, hit, coarse }: {
  locked: boolean; mat: THREE.Material; dark: THREE.Material; coarse: boolean;
  hit: { onDown: () => void; onUp: () => void; onCancel: () => void };
}) {
  const ref = useRef<THREE.Mesh>(null);
  useFrame((_, dt) => {
    if (ref.current) ref.current.position.x = THREE.MathUtils.damp(ref.current.position.x, locked ? -0.47 : -0.73, 14, dt);
  });
  return (
    <group position={[0, H / 2, 0]}>
      <RoundedBox args={[0.5, 0.03, 0.16]} radius={0.012} smoothness={2} position={[-0.6, 0.005, 0]} material={dark} raycast={() => null} />
      <mesh ref={ref} position={[-0.73, 0.04, 0]} material={mat} raycast={() => null}>
        <boxGeometry args={[0.2, 0.07, 0.11]} />
      </mesh>
      <group position={[-0.6, 0.1, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <Hit {...hit}><planeGeometry args={[coarse ? 0.8 : 0.6, coarse ? 0.5 : 0.3]} /></Hit>
      </group>
      {/* Front-facing hit strip along the top edge. */}
      <group position={[-0.6, -0.04, FRONT + 0.04]}>
        <Hit {...hit}><planeGeometry args={[0.6, coarse ? 0.26 : 0.16]} /></Hit>
      </group>
    </group>
  );
}
