import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { HARDWARE_COMPONENTS } from '../data/projectData';

export type ActivePipelineMode = 'idle' | 'ocr' | 'detect' | 'translate';

interface GlassesCanvasProps {
  /** Continuous ref (0..1) read inside RAF without React re-renders */
  explodeRef: React.MutableRefObject<number>;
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
  /** Callback when user clicks a 3D part or pin directly */
  onSelectComponent: (index: number) => void;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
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
  srgb = true
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(canvas);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function buildRealisticTextureSet() {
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
    false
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
    false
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

function shortestAngleLerp(current: number, target: number, alpha: number): number {
  let diff = ((target - current + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * alpha;
}

export const GlassesCanvas: React.FC<GlassesCanvasProps> = ({
  explodeRef,
  activeIndex,
  freeOrbit,
  resetNonce,
  pipelineMode,
  paused = false,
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
  });

  // Tracks whether camera should auto-glide to preset (true on chapter switch / reset, yields immediately on user drag!)
  const autoCameraActiveRef = useRef<boolean>(true);
  const lastExplodeBucketRef = useRef<boolean>(false);

  const [loadStatus, setLoadStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const hoveredRef = useRef<number>(-1);
  const onSelectRef = useRef(onSelectComponent);

  useEffect(() => {
    propsRef.current = { activeIndex, freeOrbit, pipelineMode, paused };
    if (!freeOrbit) {
      autoCameraActiveRef.current = true;
    }
  }, [activeIndex, freeOrbit, pipelineMode, paused]);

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

    let curAzimuth = 0.62;
    let curElevation = 0.24;
    let curRadius = 3.45;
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

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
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

    const shadowTex = createContactShadowTexture();
    const shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(3.4, 3.4),
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false })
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

    // Auto-adapt 3D studio lighting & reticle to System Light / Dark theme
    const mql = window.matchMedia('(prefers-color-scheme: dark)');
    const sync3DTheme = () => {
      const explicit = document.documentElement.getAttribute('data-theme');
      const isDark = explicit ? explicit === 'dark' : mql.matches;
      hemi.intensity = isDark ? 0.95 : 1.15;
      hemi.groundColor.setHex(isDark ? 0x1e293b : 0xdbeafe);
      metaRimLight.intensity = isDark ? 1.35 : 0.95;
      reticleMat.color.setHex(isDark ? 0x38bdf8 : 0x0866ff);
      reticleMat.opacity = isDark ? 0.24 : 0.16;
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
    controls.maxDistance = 6.5;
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
      meshes: THREE.Mesh[];
      originalEmissive: Map<THREE.Mesh, { color: THREE.Color; intensity: number }>;
      explosionLine: THREE.Line;
    }

    const parts: PartRecord[] = [];
    let cachedMeshes: THREE.Mesh[] = [];
    const textures = buildRealisticTextureSet();

    const loader = new GLTFLoader();
    loader.load(
      '/models/sensory-steps-glasses.glb?v=5',
      (gltf) => {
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

          parts.push({
            specIndex: idx,
            group: obj,
            basePos: obj.position.clone(),
            baseRot: obj.rotation.clone(),
            meshes,
            originalEmissive,
            explosionLine,
          });
        });

        cachedMeshes = parts.flatMap((p) => p.meshes);
        setLoadStatus('ready');
      },
      undefined,
      (err) => {
        console.error('Failed to load sensory-steps-glasses.glb:', err);
        setLoadStatus('error');
      }
    );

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

    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const { width: w, height: h } = entry.contentRect;
      if (w <= 0 || h <= 0) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    let isVisible = true;
    const io = new IntersectionObserver(
      (entries) => {
        isVisible = entries[0]?.isIntersecting ?? true;
      },
      { threshold: 0.02 }
    );
    io.observe(wrapper);

    let currentExplode = 0;
    const desiredTarget = new THREE.Vector3();
    const partBox = new THREE.Box3();
    const partCenter = new THREE.Vector3();
    const tmpVec = new THREE.Vector3();
    const tmpAnchor = new THREE.Vector3();
    const tmpOffset = new THREE.Vector3();
    const clock = new THREE.Clock();
    let rafId = 0;

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      if (!isVisible || propsRef.current.paused) {
        clock.getDelta();
        return;
      }

      const dt = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.getElapsedTime();
      const { activeIndex: actIdx, freeOrbit: orbitMode, pipelineMode: pipe } = propsRef.current;
      const targetExplode = explodeRef.current;

      controls.enableZoom = orbitMode;

      const explodeAlpha = 1 - Math.exp(-9.5 * dt);
      currentExplode += (targetExplode - currentExplode) * explodeAlpha;

      // Re-engage auto-camera when crossing between assembled <-> overview threshold
      const isOverExploded = currentExplode > 0.55;
      if (isOverExploded !== lastExplodeBucketRef.current && !orbitMode && actIdx === -1) {
        lastExplodeBucketRef.current = isOverExploded;
        autoCameraActiveRef.current = true;
      }

      const floatAmp = THREE.MathUtils.lerp(0.016, 0.004, currentExplode);
      modelHolder.position.y = Math.sin(elapsed * 1.35) * floatAmp;

      // Keep modelHolder orientation stable so user's 360° OrbitControls rotation is crisp and predictable
      if (actIdx === -1 && autoCameraActiveRef.current && !orbitMode) {
        const targetRotY = Math.sin(elapsed * 0.4) * 0.08;
        modelHolder.rotation.y += (targetRotY - modelHolder.rotation.y) * (1 - Math.exp(-5 * dt));
      } else if (!autoCameraActiveRef.current || orbitMode || actIdx >= 0) {
        modelHolder.rotation.y += (0 - modelHolder.rotation.y) * (1 - Math.exp(-5 * dt));
      }

      const w = renderer.domElement.clientWidth;
      const h = renderer.domElement.clientHeight;

      let activePartRecord: PartRecord | null = null;

      parts.forEach((part) => {
        const spec = HARDWARE_COMPONENTS[part.specIndex];
        const [ox, oy, oz] = spec.explodeOffset;
        const [rx, ry, rz] = spec.explodeRotation;

        const partProgress = THREE.MathUtils.clamp(
          currentExplode * 1.06 - part.specIndex * 0.012,
          0,
          1
        );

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

        if (part.specIndex === actIdx) {
          activePartRecord = part;
        }

        const lineAttr = part.explosionLine.geometry.getAttribute('position') as THREE.BufferAttribute;
        tmpAnchor.set(...spec.calloutAnchor);
        const exX = tmpAnchor.x + ox * partProgress;
        const exY = tmpAnchor.y + oy * partProgress;
        const exZ = tmpAnchor.z + oz * partProgress;
        lineAttr.setXYZ(0, tmpAnchor.x, tmpAnchor.y, tmpAnchor.z);
        lineAttr.setXYZ(1, exX, exY, exZ);
        lineAttr.needsUpdate = true;
        part.explosionLine.computeLineDistances();

        const isHighlighted = actIdx === part.specIndex || hoveredRef.current === part.specIndex;
        const lineMat = part.explosionLine.material as THREE.LineDashedMaterial;
        lineMat.opacity = currentExplode > 0.08 ? (isHighlighted ? 0.88 : 0.28) : 0;

        let pipelineBoost = 0;
        if (pipe !== 'idle') {
          const pulse = 0.5 + 0.5 * Math.sin(elapsed * 5.2 - part.specIndex * 1.1);
          if (pipe === 'ocr' && ['camera', 'ribbon', 'pi', 'earbuds'].includes(spec.id)) {
            pipelineBoost = pulse * 0.65;
          } else if (pipe === 'detect' && ['camera', 'pi', 'earbuds'].includes(spec.id)) {
            pipelineBoost = pulse * 0.65;
          } else if (pipe === 'translate' && ['touch_mic', 'pi', 'earbuds'].includes(spec.id)) {
            pipelineBoost = pulse * 0.65;
          }
        }

        const accent = new THREE.Color(spec.accentColor);
        const highlightStrength = isHighlighted
          ? 0.30 + 0.08 * Math.sin(elapsed * 4)
          : pipelineBoost;

        part.meshes.forEach((mesh) => {
          const mat = mesh.material as THREE.MeshStandardMaterial;
          const orig = part.originalEmissive.get(mesh);
          if (!mat || !orig) return;
          if (highlightStrength > 0.01) {
            mat.emissive.copy(orig.color).lerp(accent, 0.72);
            mat.emissiveIntensity = orig.intensity + highlightStrength;
          } else {
            mat.emissive.copy(orig.color);
            mat.emissiveIntensity = orig.intensity;
          }
        });

        const pinEl = pinRefs.current[part.specIndex];
        if (pinEl) {
          tmpVec.set(exX, exY, exZ).applyMatrix4(modelHolder.matrixWorld).project(camera);
          const showPin = tmpVec.z < 1 && currentExplode > 0.22;
          if (showPin) {
            const px = (tmpVec.x * 0.5 + 0.5) * w;
            const py = (-tmpVec.y * 0.5 + 0.5) * h;
            pinEl.style.opacity = '1';
            pinEl.style.pointerEvents = 'auto';
            pinEl.style.transform = `translate3d(${px}px, ${py}px, 0) translate(-50%, -50%) scale(${
              isHighlighted ? 1.08 : 1
            })`;
          } else {
            pinEl.style.opacity = '0';
            pinEl.style.pointerEvents = 'none';
          }
        }
      });

      // Only glide camera automatically when autoCameraActiveRef is true; user drags release it for full 360° spin!
      if (!orbitMode && autoCameraActiveRef.current) {
        let targetAz = 0.62;
        let targetEl = 0.24;
        let targetRad = 3.15;

        if (activePartRecord) {
          const spec = HARDWARE_COMPONENTS[(activePartRecord as PartRecord).specIndex];
          if (spec.id === 'frame') {
            // Zoomed-out full-assembly view ONLY for Smart Eyewear Frame & PLA Pod
            desiredTarget.set(0.0, 0.04, 0.12);
          } else {
            modelHolder.updateMatrixWorld(true);
            partBox.setFromObject((activePartRecord as PartRecord).group);
            partBox.getCenter(partCenter);
            desiredTarget.copy(partCenter);
          }
          targetAz = spec.orbitAzimuth;
          targetEl = spec.orbitElevation;
          targetRad = spec.orbitRadius;
        } else if (currentExplode > 0.55) {
          desiredTarget.set(0.04, 0.02, 0.08);
          targetAz = 0.68;
          targetEl = 0.28;
          targetRad = 3.65;
        } else {
          desiredTarget.set(0.0, 0.02, 0.05);
          targetAz = 0.62;
          targetEl = 0.24;
          targetRad = 3.15;
        }

        const camLerp = 1 - Math.exp(-5.8 * dt);
        currentTarget.lerp(desiredTarget, camLerp);
        curAzimuth = shortestAngleLerp(curAzimuth, targetAz, camLerp);
        curElevation += (targetEl - curElevation) * camLerp;
        curRadius += (targetRad - curRadius) * camLerp;

        applySphericalCamera(curAzimuth, curElevation, curRadius, currentTarget);
        controls.target.copy(currentTarget);
      } else {
        // Sync spherical trackers without allocating a new Vector3 per frame
        tmpOffset.copy(camera.position).sub(controls.target);
        curRadius = tmpOffset.length();
        curElevation = Math.asin(THREE.MathUtils.clamp(tmpOffset.y / Math.max(0.001, curRadius), -0.99, 0.99));
        curAzimuth = Math.atan2(tmpOffset.x, tmpOffset.z);
        currentTarget.copy(controls.target);
      }

      controls.update();
      renderer.render(scene, camera);
    };

    animate();

    return () => {
      cancelAnimationFrame(rafId);
      io.disconnect();
      resizeObserver.disconnect();
      mql.removeEventListener('change', sync3DTheme);
      themeAttrObs.disconnect();
      controls.removeEventListener('start', onControlStart);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      controls.dispose();
      pmremGenerator.dispose();
      envTexture.dispose();
      shadowTex.dispose();
      Object.values(textures).forEach((t) => t.dispose());
      renderer.dispose();
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [explodeRef]);

  return (
    <div ref={wrapperRef} className="relative h-full w-full select-none">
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
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className="rounded-xl border border-rose-400/50 bg-[var(--bg-surface)] px-5 py-3 text-sm text-rose-500 shadow">
            Could not load <code>/models/sensory-steps-glasses.glb</code>.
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
