"use client";

import { useEffect, useRef, useState } from "react";

/* ============================================================
   EASY SETTINGS
   ============================================================ */

/** The logo picture: a dark drawing on a white background. */
const LOGO_SRC = "/storyteller-logo.png";

/** Colour of the front face and of the deepest layer of the 3D edge. */
const FRONT_COLOR = "#fdf3c7"; // warm moonlight
const EDGE_COLOR = "#b8741a"; // brass-gold edge

/** How big the logo is inside its box (the picture has white margins). */
const LOGO_SCALE = 1.45;

/** How thick the logo looks: number of stacked layers and the gap between them. */
const LAYERS = 18;
const LAYER_GAP = 0.004;

/** How far it sways (radians) and how fast (bigger = faster). */
const SWAY = 0.35;
const SPEED = 0.6;

/** Floating stars around the logo. */
const STAR_COUNT = 160;
const STAR_COLOR = "#ffd98a";

/* ============================================================ */

type Props = {
  className?: string;
  /** What a screen reader says, e.g. "Writing your story". */
  label?: string;
};

export default function StorytellerLogo3D({ className, label = "Storyteller logo" }: Props) {
  const mountRef = useRef<HTMLDivElement>(null);
  const [fallback, setFallback] = useState(false);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    let disposed = false;
    let cleanup = () => {};

    (async () => {
      const THREE = await import("three");
      if (disposed) return;

      let renderer: import("three").WebGLRenderer;
      try {
        renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      } catch {
        setFallback(true);
        return;
      }
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      mount.appendChild(renderer.domElement);
      renderer.domElement.style.display = "block";

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 20);
      camera.position.set(0, 0, 2.3);

      const logo = new THREE.Group();
      logo.scale.setScalar(LOGO_SCALE);
      scene.add(logo);

      // Soft glow behind the logo, drawn on a small canvas.
      const glowCanvas = document.createElement("canvas");
      glowCanvas.width = glowCanvas.height = 128;
      const g = glowCanvas.getContext("2d")!;
      const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
      grad.addColorStop(0, "rgba(255, 217, 138, 0.55)");
      grad.addColorStop(0.5, "rgba(255, 217, 138, 0.15)");
      grad.addColorStop(1, "rgba(255, 217, 138, 0)");
      g.fillStyle = grad;
      g.fillRect(0, 0, 128, 128);
      const glowTexture = new THREE.CanvasTexture(glowCanvas);
      const glow = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: glowTexture, depthWrite: false, transparent: true }),
      );
      glow.scale.set(1.15, 1.15, 1);
      glow.position.set(0, 0.08, -0.25);
      scene.add(glow);

      // The logo itself: stacked layers that turn the white background see-through.
      const texture = await new THREE.TextureLoader().loadAsync(LOGO_SRC);
      if (disposed) {
        texture.dispose();
        return;
      }
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = renderer.capabilities.getMaxAnisotropy();

      const geometry = new THREE.PlaneGeometry(1, 1);
      const front = new THREE.Color(FRONT_COLOR);
      const edge = new THREE.Color(EDGE_COLOR);
      const materials: import("three").ShaderMaterial[] = [];
      const timeUniform = { value: 0 };

      for (let i = 0; i < LAYERS; i++) {
        const isFront = i === 0;
        const depth = i / Math.max(1, LAYERS - 1);
        const color = isFront ? front : edge.clone().multiplyScalar(1 - depth * 0.45);
        const material = new THREE.ShaderMaterial({
          uniforms: {
            map: { value: texture },
            color: { value: color },
            shine: { value: isFront ? 1 : 0 },
            time: timeUniform,
          },
          vertexShader: /* glsl */ `
            varying vec2 vUv;
            void main() {
              vUv = uv;
              gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
          `,
          fragmentShader: /* glsl */ `
            uniform sampler2D map;
            uniform vec3 color;
            uniform float shine;
            uniform float time;
            varying vec2 vUv;
            void main() {
              vec3 texel = texture2D(map, vUv).rgb;
              float ink = 1.0 - dot(texel, vec3(0.299, 0.587, 0.114));
              float alpha = smoothstep(0.35, 0.65, ink);
              if (alpha < 0.02) discard;
              // A slow band of light sweeping across the front face.
              float band = smoothstep(0.12, 0.0, abs(vUv.x + vUv.y * 0.6 - mod(time * 0.25, 2.6) + 0.3));
              vec3 lit = color * (0.92 + 0.08 * vUv.y) + shine * band * 0.35;
              gl_FragColor = vec4(lit, alpha);
              #include <colorspace_fragment>
            }
          `,
          transparent: true,
          alphaToCoverage: true,
        });
        materials.push(material);
        const layer = new THREE.Mesh(geometry, material);
        layer.position.z = -i * LAYER_GAP;
        layer.renderOrder = LAYERS - i; // draw the back layers first
        logo.add(layer);
      }

      // Floating stars in a loose cloud around the logo.
      const starPositions = new Float32Array(STAR_COUNT * 3);
      for (let i = 0; i < STAR_COUNT; i++) {
        const r = 0.7 + Math.random() * 1.1;
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        starPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
        starPositions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta) * 0.7;
        starPositions[i * 3 + 2] = r * Math.cos(phi) * 0.6 - 0.4;
      }
      const starGeometry = new THREE.BufferGeometry();
      starGeometry.setAttribute("position", new THREE.BufferAttribute(starPositions, 3));
      const starMaterial = new THREE.PointsMaterial({
        color: STAR_COLOR,
        size: 0.018,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
      });
      const stars = new THREE.Points(starGeometry, starMaterial);
      scene.add(stars);

      // Size the canvas to its box, and keep it sized.
      const resize = () => {
        const { width, height } = mount.getBoundingClientRect();
        if (!width || !height) return;
        renderer.setSize(width, height, false);
        renderer.domElement.style.width = "100%";
        renderer.domElement.style.height = "100%";
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
      };
      const observer = new ResizeObserver(resize);
      observer.observe(mount);
      resize();

      // The logo leans a little towards the pointer.
      const pointer = { x: 0, y: 0 };
      const onPointer = (e: PointerEvent) => {
        pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
        pointer.y = (e.clientY / window.innerHeight) * 2 - 1;
      };
      window.addEventListener("pointermove", onPointer);

      const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const clock = new THREE.Clock();
      let frame = 0;

      const draw = () => {
        const t = still ? 1.2 : clock.getElapsedTime();
        timeUniform.value = t;
        const targetY = Math.sin(t * SPEED) * SWAY + pointer.x * 0.25;
        const targetX = Math.sin(t * SPEED * 0.7) * SWAY * 0.3 + pointer.y * 0.15;
        logo.rotation.y += (targetY - logo.rotation.y) * (still ? 1 : 0.08);
        logo.rotation.x += (targetX - logo.rotation.x) * (still ? 1 : 0.08);
        logo.position.y = Math.sin(t * SPEED * 1.4) * 0.03;
        stars.rotation.y = t * 0.05;
        starMaterial.opacity = 0.65 + Math.sin(t * 2) * 0.2;
        renderer.render(scene, camera);
        if (!still) frame = requestAnimationFrame(draw);
      };
      draw();

      cleanup = () => {
        cancelAnimationFrame(frame);
        observer.disconnect();
        window.removeEventListener("pointermove", onPointer);
        geometry.dispose();
        materials.forEach((m) => m.dispose());
        texture.dispose();
        glowTexture.dispose();
        glow.material.dispose();
        starGeometry.dispose();
        starMaterial.dispose();
        renderer.dispose();
        renderer.domElement.remove();
      };
    })();

    return () => {
      disposed = true;
      cleanup();
    };
  }, []);

  return (
    <div ref={mountRef} role="img" aria-label={label} className={`relative aspect-square ${className ?? ""}`}>
      {fallback && (
        // No WebGL: show the flat logo, inverted so it reads on the dark page.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={LOGO_SRC} alt="" className="h-full w-full object-contain invert mix-blend-screen" />
      )}
    </div>
  );
}
