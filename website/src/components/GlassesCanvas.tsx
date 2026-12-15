import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { HARDWARE_COMPONENTS } from '../data/projectData';
import type { ScrollMotionState } from '../utils/smoothScroll';
import { RUNTIME_LIMITS, isSafeLocalAssetPath } from '../utils/security';

export type ActivePipelineMode = 'idle' | 'power' | 'ocr' | 'detect' | 'translate';

interface GlassesCanvasProps {
  /** Continuous ref (0..1) read inside RAF without React re-renders */
  explodeRef: React.MutableRefObject<number>;
  /** Continuous scroll progress, velocity, and chapter float read inside RAF */
  scrollMotionRef: React.MutableRefObject<ScrollMotionState>;
  /** Index of spotlighted component (-1 = hero assembled / overview) */
  activeIndex: number;
  /** Allow scroll-auto camera vs locked manual 360° orbit */
  freeOrbit: boolean;
  /** Incrementing nonce to snap camera back to preset 360° pose */
  resetNonce: number;
  /** Simulated pipeline signal pulse */
  pipelineMode: ActivePipelineMode;
  /** Pause WebGL render loop while side menu drawer is open */
  paused?: boolean;
  /** Enable gentle 360° turntable auto-rotation (used in Full Screen studio) */
  autoRotate?: boolean;
  /** Fullscreen studio mode allows wheel zoom directly over the canvas */
  isFullscreen?: boolean;
  /** Callback when user clicks a 3D part or pin directly */
  onSelectComponent: (index: number) => void;
}

function createContactShadowTexture(size = 256): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, size * 0.06, size / 2, size / 2, size * 0.48);
  grad.addColorStop(0, 'rgba(15, 35, 70, 0.22)');
  grad.addColorStop(0.5, 'rgba(15, 35, 70, 0.08)');
  grad.addColorStop(1, 'rgba(15, 35, 70, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function makeCanvasTexture(
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  srgb = true,
  scale = 1
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(32, Math.round(w * scale));
  canvas.height = Math.max(32, Math.round(h * scale));
  const ctx = canvas.getContext('2d')!;
  if (scale !== 1) {
    ctx.scale(scale, scale);
  }
  draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(canvas);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function buildRealisticTextureSet(texScale = 1) {
  const acetateRough = makeCanvasTexture(
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#282828';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 650; i++) {
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.05)';
        ctx.fillRect(Math.random() * w, Math.random() * h, 18, 1);
      }
    },
    false,
    texScale
  );

  const brushedRough = makeCanvasTexture(
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#383838';
      ctx.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 2) {
        const v = 36 + Math.floor(Math.random() * 44);
        ctx.fillStyle = `rgb(${v},${v},${v})`;
        ctx.fillRect(0, y, w, 1);
      }
    },
    false,
    texScale
  );

  const piPcb = makeCanvasTexture(1024, 512, (ctx, w, h) => {
    ctx.fillStyle = '#0b6e37';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#158f4b';
    ctx.lineWidth = 3;
    for (let i = 0; i < 38; i++) {
      const x = 40 + i * 24;
      ctx.beginPath();
      ctx.moveTo(x, 30);
      ctx.lineTo(x + 28, h * 0.45);
      ctx.lineTo(x + 12, h - 30);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    ctx.font = 'bold 28px monospace';
    ctx.fillText('Raspberry Pi Zero 2 W', 300, 420);
    ctx.font = '18px monospace';
    ctx.fillText('40-PIN GPIO · BCM2710A1 · CSI-2', 300, 456);
    ctx.fillStyle = '#f59e0b';
    for (let i = 0; i < 20; i++) {
      ctx.beginPath();
      ctx.arc(160 + i * 36, 48, 7, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  const piSoc = makeCanvasTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#141820';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#2d3748';
    ctx.lineWidth = 6;
    ctx.strokeRect(8, 8, w - 16, h - 16);
    ctx.fillStyle = 'rgba(226,232,240,0.78)';
    ctx.font = 'bold 22px monospace';
    ctx.fillText('BROADCOM', 48, 92);
    ctx.font = '18px monospace';
    ctx.fillText('RP3A0-AU', 54, 132);
    ctx.fillText('ARM A53 x4', 44, 168);
  });

  const camPcb = makeCanvasTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#111827';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 4;
    ctx.strokeRect(10, 10, w - 20, h - 20);
    ctx.fillStyle = 'rgba(248,250,252,0.82)';
    ctx.font = 'bold 18px monospace';
    ctx.fillText('NoIR CAM V3', 42, 46);
    ctx.font = '14px monospace';
    ctx.fillText('OV2640 MIPI', 52, 224);
  });

  const kapton = makeCanvasTexture(512, 128, (ctx, w, h) => {
    ctx.fillStyle = '#df6f10';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#f59e0b';
    for (let i = 0; i < 15; i++) {
      const y = 12 + i * 7;
      ctx.fillRect(0, y, w, 3.2);
    }
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.font = 'bold 12px monospace';
    ctx.fillText('MIPI CSI-2 15-PIN', 190, 118);
  });

  const ttpPcb = makeCanvasTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#0b53b8';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#3b82f6';
    ctx.lineWidth = 2;
    ctx.strokeRect(8, 8, w - 16, h - 16);
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.font = 'bold 20px monospace';
    ctx.fillText('TTP223B', 48, 52);
    ctx.font = '15px monospace';
    ctx.fillText('TOUCH PAD', 48, 222);
    ctx.fillText('VCC I/O GND', 36, 242);
  });

  const lipoLabel = makeCanvasTexture(512, 256, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#cfd8e3');
    grad.addColorStop(0.5, '#e8eef5');
    grad.addColorStop(1, '#bcc7d6');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#1e293b';
    ctx.font = 'bold 28px sans-serif';
    ctx.fillText('Li-Polymer 3.7V', 52, 92);
    ctx.font = 'bold 22px monospace';
    ctx.fillText('1000mAh · 3.7Wh', 52, 134);
    ctx.fillStyle = '#dc2626';
    ctx.fillText('+   SENSORY STEPS CELL   -', 52, 184);
  });

  const tp4056 = makeCanvasTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#0856c8';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.font = 'bold 20px monospace';
    ctx.fillText('TP4056', 44, 52);
    ctx.font = '14px monospace';
    ctx.fillText('IN+  USB-C  IN-', 34, 210);
    ctx.fillText('BAT+       BAT-', 34, 232);
  });

  const micGrille = makeCanvasTexture(128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#111827';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#020617';
    for (let y = 8; y < h; y += 10) {
      for (let x = 8; x < w; x += 10) {
        ctx.beginPath();
        ctx.arc(x, y, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  });

  return {
    acetateRough,
    brushedRough,
    piPcb,
    piSoc,
    camPcb,
    kapton,
    ttpPcb,
    lipoLabel,
    tp4056,
    micGrille,
  };
}

function smootherstep(x: number): number {
  const t = THREE.MathUtils.clamp(x, 0, 1);
  return t * t * t * (t * (t * 6 - 15) + 10);
}

function unwrapAngleNear(current: number, target: number): number {
  let diff = ((target - current + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff;
}

export const GlassesCanvas: React.FC<GlassesCanvasProps> = ({
  explodeRef,
  scrollMotionRef,
  activeIndex,
  freeOrbit,
  resetNonce,
  pipelineMode,
  paused = false,
  autoRotate = false,
  isFullscreen = false,
  onSelectComponent,
}) => {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const mountRef = useRef<HTMLDivElement | null>(null);
  const pinRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const propsRef = useRef({
    activeIndex,
    freeOrbit,
    pipelineMode,
    paused,
    autoRotate,
    isFullscreen,
  });

  // Tracks whether camera should auto-glide to preset (true on chapter switch / reset, yields immediately on user drag!)
  const autoCameraActiveRef = useRef<boolean>(true);
  const lastExplodeBucketRef = useRef<boolean>(false);

  const [loadStatus, setLoadStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [reloadNonce, setReloadNonce] = useState(0);
  const hoveredRef = useRef<number>(-1);
  const onSelectRef = useRef(onSelectComponent);

  useEffect(() => {
    propsRef.current = { activeIndex, freeOrbit, pipelineMode, paused, autoRotate, isFullscreen };
    if (!freeOrbit) {
      autoCameraActiveRef.current = true;
    }
  }, [activeIndex, freeOrbit, pipelineMode, paused, autoRotate, isFullscreen]);

  useEffect(() => {
    if (resetNonce > 0) {
      autoCameraActiveRef.current = true;
    }
  }, [resetNonce]);

  useEffect(() => {
    onSelectRef.current = onSelectComponent;
  }, [onSelectComponent]);

  useEffect(() => {
    const container = mountRef.current;
    const wrapper = wrapperRef.current;
    if (!container || !wrapper) return;

    const scene = new THREE.Scene();

    const width = container.clientWidth || 600;
    const height = container.clientHeight || 600;

    const camera = new THREE.PerspectiveCamera(35, width / height, 0.1, 40);

    const getAspectCameraScale = (aspect: number, isFull: boolean) => {
      const portraitPullback =
        aspect < 1.15 ? THREE.MathUtils.clamp(1.18 / Math.max(0.42, aspect), 1.0, 2.35) : 1.0;
      const fsZoom = isFull && aspect >= 0.95 ? 0.9 : 1.0;
      return portraitPullback * fsZoom;
    };

    const initialAspect = width / Math.max(1, height);
    const initialAspectScale = getAspectCameraScale(initialAspect, propsRef.current.isFullscreen);

    let curAzimuth = 0.62;
    let curElevation = 0.24;
    let curRadius = 3.25 * initialAspectScale;
    const currentTarget = new THREE.Vector3(0, 0.02, 0.05);

    const applySphericalCamera = (az: number, el: number, rad: number, target: THREE.Vector3) => {
      const cosEl = Math.cos(el);
      camera.position.set(
        target.x + rad * cosEl * Math.sin(az),
        target.y + rad * Math.sin(el),
        target.z + rad * cosEl * Math.cos(az)
      );
    };
    applySphericalCamera(curAzimuth, curElevation, curRadius, currentTarget);

    const devMem =
      typeof navigator !== 'undefined' && 'deviceMemory' in navigator
        ? Number((navigator as Navigator & { deviceMemory?: number }).deviceMemory)
        : 8;
    const isConstrainedMobile = window.innerWidth < 768 || (Number.isFinite(devMem) && devMem <= 4);
    const texScale = isConstrainedMobile ? 0.5 : 1;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isConstrainedMobile || window.devicePixelRatio < 2,
      alpha: true,
      powerPreference: isConstrainedMobile ? 'default' : 'high-performance',
    });
    renderer.setPixelRatio(
      Math.min(
        window.devicePixelRatio,
        isConstrainedMobile ? RUNTIME_LIMITS.maxDprMobile : RUNTIME_LIMITS.maxDprDesktop
      )
    );
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.16;
    container.appendChild(renderer.domElement);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTexture = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTexture;

    const hemi = new THREE.HemisphereLight(0xffffff, 0xdbeafe, 1.15);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xffffff, 2.0);
    keyLight.position.set(4, 6, 5);
    scene.add(keyLight);

    const leftKeyLight = new THREE.DirectionalLight(0xf8fafc, 1.65);
    leftKeyLight.position.set(-4.5, 4, 3.5);
    scene.add(leftKeyLight);

    const metaRimLight = new THREE.DirectionalLight(0x38bdf8, 0.95);
    metaRimLight.position.set(0, 4, -5);
    scene.add(metaRimLight);

    const shadowTex = createContactShadowTexture(isConstrainedMobile ? 128 : 256);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    });
    const shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(3.4, 3.4),
      shadowMat
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = -0.68;
    scene.add(shadowPlane);

    const reticleMat = new THREE.MeshBasicMaterial({
      color: 0x0866ff,
      transparent: true,
      opacity: 0.18,
      side: THREE.DoubleSide,
    });
    const reticle = new THREE.Mesh(
      new THREE.RingGeometry(1.06, 1.078, 72),
      reticleMat
    );
    reticle.rotation.x = -Math.PI / 2;
    reticle.position.y = -0.675;
    scene.add(reticle);

    // Auto-adapt 3D studio lighting, shadow, exposure & reticle to System Light / Dark theme
    const mql = window.matchMedia('(prefers-color-scheme: dark)');
    const sync3DTheme = () => {
      const explicit = document.documentElement.getAttribute('data-theme');
      const isDark = explicit ? explicit === 'dark' : mql.matches;
      hemi.intensity = isDark ? 0.95 : 1.18;
      hemi.groundColor.setHex(isDark ? 0x1e293b : 0xdbeafe);
      metaRimLight.intensity = isDark ? 1.35 : 0.9;
      reticleMat.color.setHex(isDark ? 0x38bdf8 : 0x0866ff);
      reticleMat.opacity = isDark ? 0.24 : 0.18;
      shadowMat.opacity = isDark ? 0.55 : 0.95;
      renderer.toneMappingExposure = isDark ? 1.2 : 1.12;
    };
    sync3DTheme();
    mql.addEventListener('change', sync3DTheme);
    const themeAttrObs = new MutationObserver(sync3DTheme);
    themeAttrObs.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme'],
    });

    // Full 360° unconstrained OrbitControls (horizontal + full vertical + zoom in Free Orbit mode)
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.enableRotate = true;
    controls.rotateSpeed = 0.85;
    controls.minPolarAngle = 0.05;
    controls.maxPolarAngle = Math.PI - 0.05;
    controls.minAzimuthAngle = -Infinity;
    controls.maxAzimuthAngle = Infinity;
    controls.enableZoom = false;
    controls.enablePan = false;
    controls.minDistance = 1.25;
    controls.maxDistance = 8.5;
    controls.touches = {
      ONE: THREE.TOUCH.ROTATE,
      TWO: THREE.TOUCH.DOLLY_ROTATE,
    };
    controls.target.copy(currentTarget);

    // The moment the user grabs & spins the 3D glasses, yield auto-camera so full 360° rotation never snaps back!
    const onControlStart = () => {
      autoCameraActiveRef.current = false;
    };
    controls.addEventListener('start', onControlStart);

    const modelHolder = new THREE.Group();
    scene.add(modelHolder);

    interface PartRecord {
      specIndex: number;
      group: THREE.Object3D;
      basePos: THREE.Vector3;
      baseRot: THREE.Euler;
      baseCenter: THREE.Vector3;
      meshes: THREE.Mesh[];
      originalEmissive: Map<THREE.Mesh, { color: THREE.Color; intensity: number }>;
      explosionLine: THREE.Line;
      lineOpacity: number;
      pinOpacity: number;
      pinScale: number;
      highlightStrength: number;
      focusLift: number;
      lastLineP: number;
      accentColor: THREE.Color;
    }

    const parts: PartRecord[] = [];
    let cachedMeshes: THREE.Mesh[] = [];
    const textures = buildRealisticTextureSet(texScale);

    // Animated power/signal pulse orbs traveling along the internal cross-frame wire path
    const powerPulseCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.778, 0.148, -0.365),
      new THREE.Vector3(-0.756, 0.148, -0.22),
      new THREE.Vector3(-0.754, 0.148, 0.02),
      new THREE.Vector3(-0.752, 0.145, 0.26),
      new THREE.Vector3(-0.742, 0.162, 0.455),
      new THREE.Vector3(-0.715, 0.212, 0.494),
      new THREE.Vector3(-0.45, 0.289, 0.548),
      new THREE.Vector3(-0.16, 0.249, 0.570),
      new THREE.Vector3(0.0, 0.193, 0.574),
      new THREE.Vector3(0.16, 0.249, 0.570),
      new THREE.Vector3(0.45, 0.289, 0.548),
      new THREE.Vector3(0.715, 0.212, 0.494),
      new THREE.Vector3(0.742, 0.162, 0.455),
      new THREE.Vector3(0.755, 0.143, 0.24),
      new THREE.Vector3(0.758, 0.152, 0.04),
      new THREE.Vector3(0.785, 0.208, -0.14),
      new THREE.Vector3(0.862, 0.218, -0.238),
    ]);
    const pulseOrbGeo = new THREE.SphereGeometry(0.014, 12, 10);
    const pulseOrbMat = new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0,
    });
    const pulseOrbs = [0, 1, 2].map(() => {
      const m = new THREE.Mesh(pulseOrbGeo, pulseOrbMat);
      m.visible = false;
      return m;
    });

    let disposed = false;
    let contextLost = false;
    let retryCount = 0;
    let retryTimer = 0;

    const onContextLost = (e: Event) => {
      e.preventDefault();
      contextLost = true;
    };
    const onContextRestored = () => {
      contextLost = false;
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const loader = new GLTFLoader();
    const modelUrl = '/models/sensory-steps-glasses.glb?v=6';
    const loadModel = () => {
      if (disposed) return;
      if (!isSafeLocalAssetPath(modelUrl)) {
        setLoadStatus('error');
        return;
      }
      loader.load(
        modelUrl,
        (gltf) => {
          if (disposed) return;
          const loadedRoot = gltf.scene;
          modelHolder.add(loadedRoot);

          HARDWARE_COMPONENTS.forEach((spec, idx) => {
            const obj = loadedRoot.getObjectByName(spec.nodeName);
            if (!obj) return;

            const meshes: THREE.Mesh[] = [];
            const originalEmissive = new Map<
              THREE.Mesh,
              { color: THREE.Color; intensity: number }
            >();

            obj.traverse((child) => {
              if ((child as THREE.Mesh).isMesh) {
                const mesh = child as THREE.Mesh;
                mesh.userData.componentIndex = idx;
                if (mesh.material && !Array.isArray(mesh.material)) {
                  mesh.material = mesh.material.clone();
                  const std = mesh.material as THREE.MeshStandardMaterial;
                  const matName = std.name || '';

                  if (matName === 'mat_acetate_frame') {
                    std.roughnessMap = textures.acetateRough;
                  } else if (matName === 'mat_brushed_titanium' || matName === 'mat_brushed_steel') {
                    std.roughnessMap = textures.brushedRough;
                  } else if (matName === 'mat_pi_pcb') {
                    std.map = textures.piPcb;
                  } else if (matName === 'mat_pi_soc') {
                    std.map = textures.piSoc;
                  } else if (matName === 'mat_cam_pcb') {
                    std.map = textures.camPcb;
                  } else if (matName === 'mat_kapton_ribbon') {
                    std.map = textures.kapton;
                  } else if (matName === 'mat_ttp223_pcb') {
                    std.map = textures.ttpPcb;
                  } else if (matName === 'mat_lipo_pouch') {
                    std.map = textures.lipoLabel;
                  } else if (matName === 'mat_tp4056_pcb') {
                    std.map = textures.tp4056;
                  } else if (matName === 'mat_mic_grille') {
                    std.map = textures.micGrille;
                  } else if (matName === 'mat_polarized_lens' || matName === 'mat_cam_sapphire_glass') {
                    const phys = std as THREE.MeshPhysicalMaterial;
                    phys.iridescence = 0.42;
                    phys.iridescenceIOR = 1.33;
                  }
                  std.needsUpdate = true;

                  originalEmissive.set(mesh, {
                    color: std.emissive ? std.emissive.clone() : new THREE.Color(0x000000),
                    intensity: std.emissiveIntensity ?? 0,
                  });
                }
                meshes.push(mesh);
              }
            });

            // Attach animated power/signal tracer orbs AFTER traverse so they aren't treated as standard emissive part meshes
            if (spec.id === 'wiring') {
              pulseOrbs.forEach((orb) => obj.add(orb));
            }

            const anchor = new THREE.Vector3(...spec.calloutAnchor);
            const lineGeo = new THREE.BufferGeometry().setFromPoints([
              anchor.clone(),
              anchor.clone(),
            ]);
            const lineMat = new THREE.LineDashedMaterial({
              color: new THREE.Color(spec.accentColor),
              dashSize: 0.04,
              gapSize: 0.025,
              transparent: true,
              opacity: 0,
            });
            const explosionLine = new THREE.Line(lineGeo, lineMat);
            modelHolder.add(explosionLine);

            const baseCenter = new THREE.Vector3();
            if (spec.id === 'frame') {
              baseCenter.set(0.0, 0.04, 0.12);
            } else {
              new THREE.Box3().setFromObject(obj).getCenter(baseCenter);
            }

            parts.push({
              specIndex: idx,
              group: obj,
              basePos: obj.position.clone(),
              baseRot: obj.rotation.clone(),
              baseCenter,
              meshes,
              originalEmissive,
              explosionLine,
              lineOpacity: 0,
              pinOpacity: 0,
              pinScale: 0.86,
              highlightStrength: 0,
              focusLift: 0,
              lastLineP: -1,
              accentColor: new THREE.Color(spec.accentColor),
            });
          });

          cachedMeshes = parts.flatMap((p) => p.meshes);
          setLoadStatus('ready');
        },
        undefined,
        (err) => {
          if (disposed) return;
          if (retryCount < RUNTIME_LIMITS.maxModelRetries) {
            retryCount += 1;
            retryTimer = window.setTimeout(loadModel, 450 * retryCount);
            return;
          }
          console.error('Failed to load sensory-steps-glasses.glb:', err);
          setLoadStatus('error');
        }
      );
    };
    loadModel();

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };

    const onPointerMove = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(cachedMeshes, false);
      if (hits.length > 0) {
        hoveredRef.current = hits[0].object.userData.componentIndex as number;
        renderer.domElement.style.cursor = 'pointer';
      } else {
        hoveredRef.current = -1;
        renderer.domElement.style.cursor = 'grab';
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const onPointerUp = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y) > 6) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(cachedMeshes, false);
      if (hits.length > 0) {
        onSelectRef.current(hits[0].object.userData.componentIndex as number);
      }
    };

    let lastTouchLockMode = !(propsRef.current.freeOrbit || propsRef.current.isFullscreen);
    renderer.domElement.style.touchAction = lastTouchLockMode ? 'pan-y' : 'none';

    const onCapturePointerDown = (e: PointerEvent) => {
      if (e.pointerType === 'touch' && !propsRef.current.freeOrbit && !propsRef.current.isFullscreen) {
        controls.enabled = false;
      } else {
        controls.enabled = true;
      }
    };
    const restoreControlsOnPointerEnd = () => {
      controls.enabled = true;
    };
    renderer.domElement.addEventListener('pointerdown', onCapturePointerDown, true);
    window.addEventListener('pointerup', restoreControlsOnPointerEnd, true);
    window.addEventListener('pointercancel', restoreControlsOnPointerEnd, true);

    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    let canvasWidth = width;
    let canvasHeight = height;

    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const { width: w, height: h } = entry.contentRect;
      if (w <= 0 || h <= 0) return;
      canvasWidth = w;
      canvasHeight = h;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      if (!contextLost) {
        renderer.render(scene, camera);
      }
    });
    resizeObserver.observe(container);

    let isVisible = true;
    const io = new IntersectionObserver(
      (entries) => {
        isVisible = entries[0]?.isIntersecting ?? true;
      },
      { threshold: 0.01, rootMargin: '240px 0px' }
    );
    io.observe(wrapper);

    let smoothP = scrollMotionRef.current.progress;
    let currentExplode = explodeRef.current;
    let spinAzOffset = 0;
    let partDwellTime = 0;
    let lastCameraSliceIdx = -1;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const desiredTarget = new THREE.Vector3();
    const neighborTarget = new THREE.Vector3();
    const tmpVec = new THREE.Vector3();
    const tmpAnchor = new THREE.Vector3();
    const tmpOffset = new THREE.Vector3();
    const clock = new THREE.Clock();
    let rafId = 0;

    const partCount = HARDWARE_COMPONENTS.length;
    const staggerSpan = 0.034;
    const activeSpan = 1 - (partCount - 1) * staggerSpan;

    const evalPartProgress = (specIdx: number, explodeVal: number) =>
      smootherstep(THREE.MathUtils.clamp((explodeVal - specIdx * staggerSpan) / activeSpan, 0, 1));

    const getComponentTarget = (specIdx: number, explodeVal: number, out: THREE.Vector3) => {
      const spec = HARDWARE_COMPONENTS[specIdx];
      if (!spec || spec.id === 'frame') {
        out.set(0.0, 0.04, 0.12);
        return;
      }
      const p = parts.find((item) => item.specIndex === specIdx);
      if (p) {
        const pp = evalPartProgress(specIdx, explodeVal);
        const [ox, oy, oz] = spec.explodeOffset;
        out.set(p.baseCenter.x + ox * pp, p.baseCenter.y + oy * pp, p.baseCenter.z + oz * pp);
      } else {
        out.set(...spec.calloutAnchor);
      }
    };

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      if (contextLost || !isVisible || propsRef.current.paused) {
        clock.getDelta();
        return;
      }

      const dt = Math.min(clock.getDelta(), RUNTIME_LIMITS.maxFrameDeltaSec);
      const elapsed = clock.getElapsedTime();
      const {
        activeIndex: actIdx,
        freeOrbit: orbitMode,
        pipelineMode: pipe,
        autoRotate: spinMode,
        isFullscreen: fsMode,
      } = propsRef.current;
      const targetExplode = explodeRef.current;
      const scrollMotion = scrollMotionRef.current;
      const reduceMotion = reducedMotion.matches;

      controls.enableZoom = orbitMode;
      controls.autoRotate = Boolean(spinMode) && !reduceMotion;
      controls.autoRotateSpeed = 1.65;

      const touchLock = !(orbitMode || fsMode);
      if (touchLock !== lastTouchLockMode) {
        lastTouchLockMode = touchLock;
        renderer.domElement.style.touchAction = touchLock ? 'pan-y' : 'none';
      }

      // Unhurried, rate-limited damping for calm, velvety scroll flow & zero wobble
      const targetP = scrollMotion.progress;
      const pAlpha = 1 - Math.exp(-(reduceMotion ? 30 : 4.8) * dt);
      let pStep = (targetP - smoothP) * pAlpha;
      const maxPStep = 0.34 * dt;
      if (!reduceMotion && Math.abs(pStep) > maxPStep) {
        pStep = Math.sign(pStep) * maxPStep;
      }
      smoothP += pStep;

      const expAlpha = 1 - Math.exp(-(reduceMotion ? 30 : 5.8) * dt);
      currentExplode = THREE.MathUtils.clamp(
        currentExplode + (targetExplode - currentExplode) * expAlpha,
        0,
        1
      );

      // Re-engage auto-camera when crossing between assembled <-> overview threshold
      const isOverExploded = currentExplode > 0.55;
      if (isOverExploded !== lastExplodeBucketRef.current && !orbitMode && actIdx === -1) {
        lastExplodeBucketRef.current = isOverExploded;
        autoCameraActiveRef.current = true;
      }

      // Rock-steady studio float (smoothly fades out as soon as scroll disassembly begins)
      const heroIdleWeight = THREE.MathUtils.clamp(1 - smoothP / 0.08, 0, 1);
      const floatAmp = reduceMotion ? 0 : 0.011 * heroIdleWeight;
      modelHolder.position.y = Math.sin(elapsed * 1.25) * floatAmp;

      const rotLerp = 1 - Math.exp(-5.0 * dt);
      modelHolder.rotation.x = 0;
      modelHolder.rotation.z = 0;
      if (heroIdleWeight > 0.05 && autoCameraActiveRef.current && !orbitMode && !reduceMotion) {
        const targetRotY = Math.sin(elapsed * 0.4) * 0.075 * heroIdleWeight;
        modelHolder.rotation.y += (targetRotY - modelHolder.rotation.y) * rotLerp;
      } else {
        modelHolder.rotation.y += (0 - modelHolder.rotation.y) * rotLerp;
      }

      // Subtle steady studio reticle
      reticle.scale.setScalar(1 + currentExplode * 0.14);
      if (!reduceMotion) {
        reticle.rotation.z += dt * 0.08;
      }

      const w = canvasWidth;
      const h = canvasHeight;
      const smoothAlpha = 1 - Math.exp(-11 * dt);

      parts.forEach((part) => {
        const spec = HARDWARE_COMPONENTS[part.specIndex];
        const [ox, oy, oz] = spec.explodeOffset;
        const [rx, ry, rz] = spec.explodeRotation;

        const partProgress = evalPartProgress(part.specIndex, currentExplode);
        const isHighlighted = actIdx === part.specIndex || hoveredRef.current === part.specIndex;

        part.group.position.set(
          part.basePos.x + ox * partProgress,
          part.basePos.y + oy * partProgress,
          part.basePos.z + oz * partProgress
        );
        part.group.rotation.set(
          part.baseRot.x + rx * partProgress,
          part.baseRot.y + ry * partProgress,
          part.baseRot.z + rz * partProgress
        );

        tmpAnchor.set(...spec.calloutAnchor);
        const exX = tmpAnchor.x + ox * partProgress;
        const exY = tmpAnchor.y + oy * partProgress;
        const exZ = tmpAnchor.z + oz * partProgress;

        if (Math.abs(partProgress - part.lastLineP) > 1e-4) {
          part.lastLineP = partProgress;
          const lineAttr = part.explosionLine.geometry.getAttribute('position') as THREE.BufferAttribute;
          lineAttr.setXYZ(0, tmpAnchor.x, tmpAnchor.y, tmpAnchor.z);
          lineAttr.setXYZ(1, exX, exY, exZ);
          lineAttr.needsUpdate = true;
          part.explosionLine.computeLineDistances();
        }

        const targetLineOpacity = currentExplode > 0.08 ? (isHighlighted ? 0.9 : 0.28) : 0;
        part.lineOpacity += (targetLineOpacity - part.lineOpacity) * smoothAlpha;
        const lineMat = part.explosionLine.material as THREE.LineDashedMaterial;
        lineMat.opacity = part.lineOpacity;

        let pipelineBoost = 0;
        if (pipe !== 'idle') {
          const pulse = 0.5 + 0.5 * Math.sin(elapsed * 5.2 - part.specIndex * 1.1);
          if (pipe === 'power' && ['battery', 'wiring', 'pi', 'touch_mic'].includes(spec.id)) {
            pipelineBoost = pulse * 0.72;
          } else if (pipe === 'ocr' && ['camera', 'ribbon', 'pi', 'earbuds'].includes(spec.id)) {
            pipelineBoost = pulse * 0.65;
          } else if (pipe === 'detect' && ['camera', 'ribbon', 'pi', 'earbuds'].includes(spec.id)) {
            pipelineBoost = pulse * 0.65;
          } else if (pipe === 'translate' && ['touch_mic', 'wiring', 'pi', 'earbuds'].includes(spec.id)) {
            pipelineBoost = pulse * 0.65;
          }
        }

        const targetHighlight = isHighlighted
          ? 0.30 + 0.08 * Math.sin(elapsed * 4)
          : pipelineBoost;
        part.highlightStrength += (targetHighlight - part.highlightStrength) * smoothAlpha;

        part.meshes.forEach((mesh) => {
          const mat = mesh.material as THREE.MeshStandardMaterial;
          const orig = part.originalEmissive.get(mesh);
          if (!mat || !orig || !mat.emissive) return;
          if (part.highlightStrength > 0.01) {
            if (spec.id === 'wiring') {
              // Preserve each wire's distinct color (Red +5V, Black GND, Violet Touch, Cyan Mic) while glowing
              mat.emissive.copy(mat.color).lerp(part.accentColor, 0.22);
            } else {
              mat.emissive.copy(orig.color).lerp(part.accentColor, 0.72);
            }
            mat.emissiveIntensity = orig.intensity + part.highlightStrength;
          } else {
            mat.emissive.copy(orig.color);
            mat.emissiveIntensity = orig.intensity;
          }
        });

        // Animate current/signal tracer orbs traveling from left battery/touch -> brow bridge -> right Pi
        if (spec.id === 'wiring') {
          const activeSpecId = actIdx >= 0 ? HARDWARE_COMPONENTS[actIdx]?.id : '';
          const showPowerOrbs =
            pipe === 'power' ||
            pipe === 'translate' ||
            activeSpecId === 'wiring' ||
            activeSpecId === 'battery' ||
            activeSpecId === 'pi';

          if (showPowerOrbs && !reduceMotion) {
            pulseOrbMat.color.setHex(pipe === 'translate' ? 0xa855f7 : 0xfbbf24);
            pulseOrbMat.opacity = 0.92;
            const startT = pipe === 'translate' ? 0.24 : 0.0;
            pulseOrbs.forEach((orb, orbIdx) => {
              orb.visible = true;
              const rawT = (elapsed * 0.42 + orbIdx / pulseOrbs.length) % 1;
              const u = startT + rawT * (1 - startT);
              powerPulseCurve.getPointAt(u, tmpVec);
              orb.position.copy(tmpVec);
            });
          } else {
            pulseOrbMat.opacity = 0;
            pulseOrbs.forEach((orb) => {
              orb.visible = false;
            });
          }
        }

        const pinEl = pinRefs.current[part.specIndex];
        if (pinEl) {
          tmpVec.set(exX, exY, exZ).applyMatrix4(modelHolder.matrixWorld).project(camera);
          const showPin = tmpVec.z < 1 && currentExplode > 0.2;
          const targetPinOpacity = showPin ? 1 : 0;
          const targetPinScale = showPin ? (isHighlighted ? 1.09 : 1) : 0.84;
          part.pinOpacity += (targetPinOpacity - part.pinOpacity) * smoothAlpha;
          part.pinScale += (targetPinScale - part.pinScale) * smoothAlpha;

          if (part.pinOpacity > 0.02) {
            const padX = w < 520 ? 34 : 56;
            const px = THREE.MathUtils.clamp((tmpVec.x * 0.5 + 0.5) * w, padX, Math.max(padX, w - padX));
            const py = THREE.MathUtils.clamp((-tmpVec.y * 0.5 + 0.5) * h, 26, Math.max(26, h - 26));
            pinEl.style.opacity = part.pinOpacity.toFixed(3);
            pinEl.style.pointerEvents = showPin ? 'auto' : 'none';
            pinEl.style.transform = `translate3d(${px}px, ${py}px, 0) translate(-50%, -50%) scale(${part.pinScale.toFixed(
              3
            )})`;
          } else {
            pinEl.style.opacity = '0';
            pinEl.style.pointerEvents = 'none';
          }
        }
      });

      // Continuous monotonic scroll-choreographed camera with slow zoom-in & arcing switches
      if (!orbitMode && autoCameraActiveRef.current) {
        const p = smoothP;
        let targetAz = 0.62;
        let targetEl = 0.24;
        let targetRad = 3.15;

        const firstCenterP = 0.13 + (0.5 / partCount) * (0.88 - 0.13);
        const lastCenterP = 0.13 + ((partCount - 0.5) / partCount) * (0.88 - 0.13);

        // Track gentle dwell time when resting on a component for subtle slow macro zoom
        const isScrollingActive = Math.abs(targetP - smoothP) > 0.0025;
        if (isScrollingActive || p < 0.13 || p >= 0.88) {
          partDwellTime *= Math.exp(-3.2 * dt);
        } else {
          partDwellTime = Math.min(5.0, partDwellTime + dt);
        }

        if (p <= firstCenterP) {
          // Smooth hero -> frame transition with gentle breath arc
          lastCameraSliceIdx = -1;
          const u = smootherstep(p / firstCenterP);
          const breathArc = Math.sin(u * Math.PI);
          const firstSpec = HARDWARE_COMPONENTS[0];
          getComponentTarget(0, currentExplode, neighborTarget);
          desiredTarget.set(0.0, 0.02, 0.05).lerp(neighborTarget, u);
          targetAz = THREE.MathUtils.lerp(0.62, unwrapAngleNear(0.62, firstSpec.orbitAzimuth), u);
          targetEl = THREE.MathUtils.lerp(0.24, firstSpec.orbitElevation, u) + breathArc * 0.04;
          targetRad = THREE.MathUtils.lerp(3.15, firstSpec.orbitRadius, u) + breathArc * 0.25;
        } else if (p < lastCenterP) {
          // Monotonic dwell + wide S-curve arcing glide + slow zoom onto each component
          const slice = (p - 0.13) / (0.88 - 0.13);
          const compFloat = slice * partCount;
          const curIdx = Math.min(partCount - 1, Math.max(0, Math.floor(compFloat)));
          if (curIdx !== lastCameraSliceIdx) {
            lastCameraSliceIdx = curIdx;
            partDwellTime = 0;
          }
          const localT = THREE.MathUtils.clamp(compFloat - curIdx, 0, 1);

          const compPos = THREE.MathUtils.clamp(compFloat - 0.5, 0, partCount - 1);
          const i0 = Math.min(partCount - 2, Math.floor(compPos));
          const i1 = i0 + 1;
          const frac = compPos - i0;
          const blend = frac <= 0.15 ? 0 : frac >= 0.85 ? 1 : smootherstep((frac - 0.15) / 0.70);
          const switchArc = Math.sin(blend * Math.PI);

          const spec0 = HARDWARE_COMPONENTS[i0];
          const spec1 = HARDWARE_COMPONENTS[i1];
          getComponentTarget(i0, currentExplode, desiredTarget);
          getComponentTarget(i1, currentExplode, neighborTarget);
          desiredTarget.lerp(neighborTarget, blend);

          targetAz = THREE.MathUtils.lerp(
            spec0.orbitAzimuth,
            unwrapAngleNear(spec0.orbitAzimuth, spec1.orbitAzimuth),
            blend
          );
          targetEl = THREE.MathUtils.lerp(spec0.orbitElevation, spec1.orbitElevation, blend);
          targetRad = THREE.MathUtils.lerp(spec0.orbitRadius, spec1.orbitRadius, blend);

          // Bell-shaped slow zoom-in centered on each part (0 at boundaries -> peak zoom at center)
          const focusBell = Math.sin(localT * Math.PI);
          const scrollZoomIn = 1 - 0.13 * focusBell;
          const dwellZoomIn = reduceMotion
            ? 1
            : 1 - 0.075 * focusBell * (1 - Math.exp(-0.45 * partDwellTime));
          targetRad = targetRad * scrollZoomIn * dwellZoomIn + switchArc * 0.26;
          targetEl += switchArc * 0.05;
          targetAz += (localT - 0.5) * 0.08 * (1 - switchArc);
        } else {
          // Smooth glide from last module (Earbuds) into full Overview pose
          lastCameraSliceIdx = -1;
          const u = smootherstep((p - lastCenterP) / Math.max(0.01, 1 - lastCenterP));
          const breathArc = Math.sin(u * Math.PI);
          const lastSpec = HARDWARE_COMPONENTS[partCount - 1];
          getComponentTarget(partCount - 1, currentExplode, desiredTarget);
          neighborTarget.set(0.04, 0.02, 0.08);
          desiredTarget.lerp(neighborTarget, u);
          targetAz = THREE.MathUtils.lerp(
            lastSpec.orbitAzimuth,
            unwrapAngleNear(lastSpec.orbitAzimuth, 0.54),
            u
          );
          targetEl = THREE.MathUtils.lerp(lastSpec.orbitElevation, 0.30, u) + breathArc * 0.04;
          targetRad = THREE.MathUtils.lerp(lastSpec.orbitRadius, 3.76, u) + breathArc * 0.18;
        }

        if (spinMode && !reduceMotion) {
          spinAzOffset = (spinAzOffset + dt * 0.42) % (Math.PI * 2);
          targetAz += spinAzOffset;
        } else {
          spinAzOffset = 0;
        }

        // Cinema framing on desktop Full Screen and proportional pull-back on portrait/mobile viewports
        targetRad *= getAspectCameraScale(w / Math.max(1, h), fsMode);

        const camAlpha = 1 - Math.exp(-(reduceMotion ? 30 : 4.0) * dt);
        const unwrappedAz = unwrapAngleNear(curAzimuth, targetAz);
        curAzimuth += (unwrappedAz - curAzimuth) * camAlpha;
        curElevation += (targetEl - curElevation) * camAlpha;
        curRadius += (targetRad - curRadius) * camAlpha;
        currentTarget.lerp(desiredTarget, camAlpha);

        applySphericalCamera(curAzimuth, curElevation, curRadius, currentTarget);
        camera.lookAt(currentTarget);
        controls.target.copy(currentTarget);
      } else {
        spinAzOffset = 0;
        partDwellTime = 0;
        controls.update();

        // Sync trackers cleanly when user takes manual 360° control
        tmpOffset.copy(camera.position).sub(controls.target);
        curRadius = tmpOffset.length();
        curElevation = Math.asin(THREE.MathUtils.clamp(tmpOffset.y / Math.max(0.001, curRadius), -0.99, 0.99));
        curAzimuth = Math.atan2(tmpOffset.x, tmpOffset.z);
        currentTarget.copy(controls.target);
      }

      renderer.render(scene, camera);
    };

    animate();

    return () => {
      disposed = true;
      window.clearTimeout(retryTimer);
      cancelAnimationFrame(rafId);
      io.disconnect();
      resizeObserver.disconnect();
      mql.removeEventListener('change', sync3DTheme);
      themeAttrObs.disconnect();
      controls.removeEventListener('start', onControlStart);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      renderer.domElement.removeEventListener('pointerdown', onCapturePointerDown, true);
      window.removeEventListener('pointerup', restoreControlsOnPointerEnd, true);
      window.removeEventListener('pointercancel', restoreControlsOnPointerEnd, true);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      controls.dispose();
      pmremGenerator.dispose();
      envTexture.dispose();
      shadowTex.dispose();
      pulseOrbGeo.dispose();
      pulseOrbMat.dispose();
      Object.values(textures).forEach((t) => t.dispose());
      renderer.dispose();
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [explodeRef, scrollMotionRef, reloadNonce]);

  return (
    <div
      ref={wrapperRef}
      data-orbit-zoom={freeOrbit || isFullscreen ? 'true' : undefined}
      className="relative h-full w-full select-none"
    >
      <div ref={mountRef} className="h-full w-full" />

      {loadStatus === 'loading' && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className="flex items-center gap-3 rounded-full border border-[var(--border-accent)] bg-[var(--bg-surface)] px-5 py-2.5 text-sm font-medium text-[var(--text-main)] shadow-lg">
            <span className="h-2.5 w-2.5 animate-ping rounded-full bg-[var(--brand-blue)]" />
            Loading 3D Vision Glasses (.glb)...
          </div>
        </div>
      )}
      {loadStatus === 'error' && (
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="flex items-center gap-3 rounded-xl border border-rose-400/50 bg-[var(--bg-surface)] px-5 py-3 text-sm text-rose-500 shadow">
            <span>
              Could not load <code>/models/sensory-steps-glasses.glb</code>.
            </span>
            <button
              type="button"
              onClick={() => {
                setLoadStatus('loading');
                setReloadNonce((n) => n + 1);
              }}
              className="rounded-full bg-rose-500 px-3 py-1 text-xs font-semibold text-white transition hover:bg-rose-600"
            >
              Retry
            </button>
          </div>
        </div>
      )}

      {/* Direct-DOM-updated 3D Callout Pins */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {HARDWARE_COMPONENTS.map((spec, idx) => {
          const isActive = activeIndex === idx;
          return (
            <button
              key={spec.id}
              ref={(el) => {
                pinRefs.current[idx] = el;
              }}
              type="button"
              onClick={() => onSelectComponent(idx)}
              style={{
                opacity: 0,
                borderColor: isActive ? 'var(--brand-blue)' : 'var(--border-card)',
              }}
              className={`absolute left-0 top-0 flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-mono shadow-md transition-colors duration-150 ${
                isActive
                  ? 'bg-[var(--brand-blue)] text-white'
                  : 'bg-[var(--bg-surface)] text-[var(--text-main)] hover:border-[var(--brand-blue)] hover:text-[var(--brand-blue-text)]'
              }`}
            >
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: isActive ? '#FFFFFF' : spec.accentColor }}
              />
              <span className="font-semibold">{spec.stepNumber}</span>
              <span className="hidden sm:inline max-w-[120px] truncate font-sans font-medium">
                {spec.title.split('(')[0].trim()}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
