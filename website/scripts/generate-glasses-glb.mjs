import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';

if (typeof globalThis.FileReader === 'undefined') {
  globalThis.FileReader = class NodeFileReader {
    readAsArrayBuffer(blob) {
      blob.arrayBuffer().then((buf) => {
        this.result = buf;
        if (typeof this.onloadend === 'function') this.onloadend({ target: this });
        if (typeof this.onload === 'function') this.onload({ target: this });
      });
    }
    readAsDataURL(blob) {
      blob.arrayBuffer().then((buf) => {
        const b64 = Buffer.from(buf).toString('base64');
        this.result = `data:${blob.type || 'application/octet-stream'};base64,${b64}`;
        if (typeof this.onloadend === 'function') this.onloadend({ target: this });
        if (typeof this.onload === 'function') this.onload({ target: this });
      });
    }
  };
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_PATH = path.resolve(__dirname, '../public/models/sensory-steps-glasses.glb');

function applyWrapCurve(geometry, curveAmount = 0.14) {
  const pos = geometry.attributes.position;
  const norm = geometry.attributes.normal;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    pos.setZ(i, z - curveAmount * x * x);

    // Rotate existing clean ExtrudeGeometry normals analytically around Y instead of
    // calling computeVertexNormals(), eliminating diagonal shading facets on front acetate faces
    if (norm) {
      const slope = -2 * curveAmount * x;
      const angle = Math.atan(slope);
      const c = Math.cos(angle);
      const s = Math.sin(angle);
      const nx = norm.getX(i);
      const nz = norm.getZ(i);
      norm.setX(i, nx * c + nz * s);
      norm.setZ(i, -nx * s + nz * c);
    }
  }
  pos.needsUpdate = true;
  if (norm) norm.needsUpdate = true;
  return geometry;
}

function makeRoundedRectShape(w, h, r) {
  const s = new THREE.Shape();
  const hw = w / 2;
  const hh = h / 2;
  s.moveTo(-hw + r, -hh);
  s.lineTo(hw - r, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + r);
  s.lineTo(hw, hh - r);
  s.quadraticCurveTo(hw, hh, hw - r, hh);
  s.lineTo(-hw + r, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - r);
  s.lineTo(-hw, -hh + r);
  s.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
  return s;
}

function makeLensPath(cx, cy, w, h, sign, isHole = false) {
  const p = isHole ? new THREE.Path() : new THREE.Shape();
  const hw = w / 2;
  const hh = h / 2;
  p.moveTo(cx - sign * hw * 0.86, cy + hh * 0.88);
  p.bezierCurveTo(
    cx - sign * hw * 0.18, cy + hh * 0.98,
    cx + sign * hw * 0.56, cy + hh * 0.96,
    cx + sign * hw * 0.94, cy + hh * 0.72
  );
  p.bezierCurveTo(
    cx + sign * hw * 1.04, cy + hh * 0.22,
    cx + sign * hw * 0.92, cy - hh * 0.58,
    cx + sign * hw * 0.58, cy - hh * 0.86
  );
  p.bezierCurveTo(
    cx + sign * hw * 0.12, cy - hh * 1.00,
    cx - sign * hw * 0.52, cy - hh * 0.92,
    cx - sign * hw * 0.80, cy - hh * 0.48
  );
  p.bezierCurveTo(
    cx - sign * hw * 0.96, cy - hh * 0.04,
    cx - sign * hw * 0.94, cy + hh * 0.54,
    cx - sign * hw * 0.86, cy + hh * 0.88
  );

  // Enforce canonical CCW for Shape and CW for holes so left & right holes bevel identically!
  const pts = p.getPoints(40);
  const area = THREE.ShapeUtils.area(pts);
  if ((isHole && area > 0) || (!isHole && area < 0)) {
    pts.reverse();
    const fixed = isHole ? new THREE.Path() : new THREE.Shape();
    fixed.setFromPoints(pts);
    return fixed;
  }
  return p;
}

/**
 * Builds a smoothly curved, double-sided optical meniscus lens whose perimeter
 * matches the frame's lens aperture (`curveSegments = 40`) and sits flush inside
 * the frame groove without clipping the inner bevels or leaving wrap gaps.
 */
function buildFittedCurvedLensGeometry(cx, cy, w, h, sign, curveAmount = 0.14, thickness = 0.012) {
  const path = makeLensPath(cx, cy, w, h, sign, false);
  const perimeter = path.getPoints(40);
  // Remove duplicate closing point if present
  if (
    perimeter.length > 1 &&
    perimeter[0].distanceTo(perimeter[perimeter.length - 1]) < 1e-5
  ) {
    perimeter.pop();
  }

  // Ensure consistent CCW orientation in XY for clean outward normals
  const signedArea = THREE.ShapeUtils.area(perimeter);
  if (signedArea < 0) perimeter.reverse();

  const n = perimeter.length;
  const rings = 8; // Radial subdivisions so wrap curve & subtle meniscus dome are smooth
  const positions = [];
  const indices = [];

  const evalZ = (x, rNorm, sideSign) => {
    const wrapZ = -curveAmount * x * x;
    const dome = 0.010 * (1 - rNorm * rNorm); // Subtle natural curved sunglass meniscus
    return wrapZ + dome + sideSign * (thickness / 2);
  };

  // Build front (+1) and back (-1) surfaces
  for (const sideSign of [1, -1]) {
    const baseVertexOffset = positions.length / 3;

    // Center point
    positions.push(cx, cy, evalZ(cx, 0, sideSign));

    // Concentric rings from inner (r=1/rings) out to perimeter (r=1)
    for (let ring = 1; ring <= rings; ring++) {
      const rNorm = ring / rings;
      for (let i = 0; i < n; i++) {
        const pt = perimeter[i];
        const x = cx + (pt.x - cx) * rNorm;
        const y = cy + (pt.y - cy) * rNorm;
        positions.push(x, y, evalZ(x, rNorm, sideSign));
      }
    }

    // Center fan triangles
    const firstRingStart = baseVertexOffset + 1;
    for (let i = 0; i < n; i++) {
      const next = (i + 1) % n;
      if (sideSign === 1) {
        indices.push(baseVertexOffset, firstRingStart + i, firstRingStart + next);
      } else {
        indices.push(baseVertexOffset, firstRingStart + next, firstRingStart + i);
      }
    }

    // Ring quads
    for (let ring = 1; ring < rings; ring++) {
      const r0 = baseVertexOffset + 1 + (ring - 1) * n;
      const r1 = baseVertexOffset + 1 + ring * n;
      for (let i = 0; i < n; i++) {
        const next = (i + 1) % n;
        if (sideSign === 1) {
          indices.push(r0 + i, r1 + i, r1 + next);
          indices.push(r0 + i, r1 + next, r0 + next);
        } else {
          indices.push(r0 + i, r1 + next, r1 + i);
          indices.push(r0 + i, r0 + next, r1 + next);
        }
      }
    }
  }

  // Stitch outer edge between front and back rings
  const frontOuterStart = 1 + (rings - 1) * n;
  const backOuterStart = (positions.length / 3) / 2 + 1 + (rings - 1) * n;
  for (let i = 0; i < n; i++) {
    const next = (i + 1) % n;
    indices.push(frontOuterStart + i, backOuterStart + i, backOuterStart + next);
    indices.push(frontOuterStart + i, backOuterStart + next, frontOuterStart + next);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildFrameChassis() {
  const group = new THREE.Group();
  group.name = 'frame_chassis';

  const acetateMat = new THREE.MeshPhysicalMaterial({
    name: 'mat_acetate_frame',
    color: 0x161920,
    roughness: 0.14,
    metalness: 0.06,
    clearcoat: 0.92,
    clearcoatRoughness: 0.09,
  });

  const nosePadMat = new THREE.MeshStandardMaterial({
    name: 'mat_silicone_pad',
    color: 0x242a36,
    roughness: 0.65,
    metalness: 0.04,
  });

  const titaniumMat = new THREE.MeshStandardMaterial({
    name: 'mat_brushed_titanium',
    color: 0xe2e8f0,
    roughness: 0.20,
    metalness: 0.94,
  });

  const lensMat = new THREE.MeshPhysicalMaterial({
    name: 'mat_polarized_lens',
    color: 0x102236,
    roughness: 0.03,
    metalness: 0.04,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    transparent: true,
    opacity: 0.40,
  });

  const plaPodMat = new THREE.MeshStandardMaterial({
    name: 'mat_pla_enclosure',
    color: 0x2c3444,
    roughness: 0.45,
    metalness: 0.10,
    transparent: true,
    opacity: 0.36,
  });

  const frontShape = new THREE.Shape();
  frontShape.moveTo(-0.77, 0.21);
  frontShape.bezierCurveTo(-0.62, 0.265, -0.28, 0.265, -0.12, 0.19);
  frontShape.quadraticCurveTo(0, 0.155, 0.12, 0.19);
  frontShape.bezierCurveTo(0.28, 0.265, 0.62, 0.265, 0.77, 0.21);
  frontShape.bezierCurveTo(0.84, 0.18, 0.85, 0.05, 0.77, -0.04);
  frontShape.bezierCurveTo(0.70, -0.23, 0.50, -0.285, 0.24, -0.245);
  frontShape.bezierCurveTo(0.13, -0.21, 0.11, -0.02, 0.075, 0.045);
  frontShape.quadraticCurveTo(0, 0.095, -0.075, 0.045);
  frontShape.bezierCurveTo(-0.11, -0.02, -0.13, -0.21, -0.24, -0.245);
  frontShape.bezierCurveTo(-0.50, -0.285, -0.70, -0.23, -0.77, -0.04);
  frontShape.bezierCurveTo(-0.85, 0.05, -0.84, 0.18, -0.77, 0.21);

  // Ensure frontShape is strictly CCW (opposite of CW holes!) so ExtrudeGeometry bevels both holes inward symmetrically
  const frontPts = frontShape.getPoints(40);
  const canonicalFront = new THREE.Shape();
  if (THREE.ShapeUtils.area(frontPts) < 0) frontPts.reverse();
  canonicalFront.setFromPoints(frontPts);

  canonicalFront.holes.push(makeLensPath(-0.415, -0.005, 0.53, 0.43, -1, true));
  canonicalFront.holes.push(makeLensPath(0.415, -0.005, 0.53, 0.43, 1, true));

  const frontGeo = new THREE.ExtrudeGeometry(canonicalFront, {
    depth: 0.042,
    bevelEnabled: true,
    bevelSegments: 6,
    steps: 1,
    bevelSize: 0.011,
    bevelThickness: 0.011,
    curveSegments: 40,
  });
  frontGeo.translate(0, 0, -0.021);
  applyWrapCurve(frontGeo, 0.14);

  const frontMesh = new THREE.Mesh(frontGeo, acetateMat);
  frontMesh.name = 'frame_front_rim';
  frontMesh.position.set(0, 0.06, 0.58);
  frontMesh.rotation.x = 0.06;
  group.add(frontMesh);

  for (const side of [-1, 1]) {
    // Size (0.524 x 0.424) seats snugly inside the 0.53 x 0.43 mid-groove behind the 0.508 x 0.408 bevel lip — zero air gaps!
    const lGeo = buildFittedCurvedLensGeometry(side * 0.415, -0.005, 0.524, 0.424, side, 0.14, 0.012);
    const lens = new THREE.Mesh(lGeo, lensMat);
    lens.name = side === -1 ? 'lens_left' : 'lens_right';
    lens.position.set(0, 0.06, 0.58);
    lens.rotation.x = 0.06;
    group.add(lens);
  }

  for (const side of [-1, 1]) {
    const pad = new THREE.Mesh(new THREE.CapsuleGeometry(0.016, 0.045, 4, 14), nosePadMat);
    pad.position.set(side * 0.092, 0.035, 0.535);
    pad.rotation.z = side * 0.22;
    pad.rotation.x = -0.35;
    group.add(pad);
  }

  // Hinges tucked cleanly at z=0.455 behind front frame lug so camera mount at z=0.56 has zero collision
  for (const side of [-1, 1]) {
    if (side === -1) {
      const rivet = new THREE.Mesh(new THREE.CapsuleGeometry(0.011, 0.036, 4, 12), titaniumMat);
      rivet.rotation.z = Math.PI / 2;
      rivet.position.set(-0.73, 0.185, 0.535);
      group.add(rivet);
    }

    const hinge = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.048, 18), titaniumMat);
    hinge.position.set(side * 0.745, 0.135, 0.455);
    group.add(hinge);

    const screw = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.008, 12), titaniumMat);
    screw.position.set(side * 0.745, 0.162, 0.455);
    group.add(screw);
  }

  // Contoured temple arms
  for (const side of [-1, 1]) {
    const armShape = new THREE.Shape();
    armShape.moveTo(0.455, 0.172);
    armShape.lineTo(-0.48, 0.155);
    armShape.bezierCurveTo(-0.72, 0.145, -0.92, 0.04, -1.03, -0.19);
    armShape.bezierCurveTo(-1.05, -0.23, -1.08, -0.235, -1.095, -0.20);
    armShape.bezierCurveTo(-0.98, -0.02, -0.78, 0.065, -0.48, 0.075);
    armShape.lineTo(0.455, 0.09);
    armShape.closePath();

    const armGeo = new THREE.ExtrudeGeometry(armShape, {
      depth: 0.036,
      bevelEnabled: true,
      bevelSegments: 4,
      steps: 1,
      bevelSize: 0.008,
      bevelThickness: 0.008,
      curveSegments: 26,
    });
    armGeo.rotateY(-Math.PI / 2);

    const arm = new THREE.Mesh(armGeo, acetateMat);
    arm.name = side === -1 ? 'temple_arm_left' : 'temple_arm_right';
    arm.position.set(side * 0.745 + 0.018, 0.02, 0);
    group.add(arm);

    const trim = new THREE.Mesh(new THREE.BoxGeometry(0.009, 0.018, 0.13), titaniumMat);
    trim.position.set(side * 0.766, 0.135, 0.37);
    group.add(trim);
  }

  // Protective 3D-printed PLA cradle sitting cleanly between temple arm (0.76) and Pi board (0.815)
  const podShape = makeRoundedRectShape(0.62, 0.22, 0.04);
  const podGeo = new THREE.ExtrudeGeometry(podShape, {
    depth: 0.032,
    bevelEnabled: true,
    bevelSegments: 3,
    bevelSize: 0.008,
    bevelThickness: 0.008,
  });
  podGeo.rotateY(Math.PI / 2);
  const cradleShell = new THREE.Mesh(podGeo, plaPodMat);
  cradleShell.name = 'pla_enclosure_shell';
  cradleShell.position.set(0.798, 0.115, -0.02);
  group.add(cradleShell);

  return group;
}

function buildCameraModule() {
  const group = new THREE.Group();
  group.name = 'camera_module';

  const pcbDarkMat = new THREE.MeshStandardMaterial({
    name: 'mat_cam_pcb',
    color: 0x0f172a,
    roughness: 0.36,
    metalness: 0.24,
  });

  const anodizedAlumMat = new THREE.MeshStandardMaterial({
    name: 'mat_cam_barrel',
    color: 0x222731,
    roughness: 0.26,
    metalness: 0.86,
  });

  const titaniumBezelMat = new THREE.MeshStandardMaterial({
    name: 'mat_brushed_titanium',
    color: 0xe2e8f0,
    roughness: 0.16,
    metalness: 0.94,
  });

  const sapphireLensMat = new THREE.MeshPhysicalMaterial({
    name: 'mat_cam_sapphire_glass',
    color: 0x0b3a66,
    roughness: 0.02,
    metalness: 0.08,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
  });

  const statusLedMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 1.5,
  });

  // Positioned cleanly in front of the right brow corner (z=0.555, x=0.775) with zero overlap with frame or hinge!
  const boardGeo = new THREE.ExtrudeGeometry(makeRoundedRectShape(0.155, 0.155, 0.018), {
    depth: 0.016,
    bevelEnabled: true,
    bevelSegments: 2,
    bevelSize: 0.003,
    bevelThickness: 0.003,
  });
  const board = new THREE.Mesh(boardGeo, pcbDarkMat);
  board.name = 'cam_pcb_board';
  board.position.set(0.775, 0.145, 0.555);
  board.rotation.y = -0.10;
  group.add(board);

  for (const dx of [-0.054, 0.054]) {
    for (const dy of [-0.054, 0.054]) {
      const screw = new THREE.Mesh(new THREE.CylinderGeometry(0.010, 0.010, 0.020, 12), titaniumBezelMat);
      screw.rotation.x = Math.PI / 2;
      screw.position.set(0.775 + dx, 0.145 + dy, 0.563);
      group.add(screw);
    }
  }

  // ZIF ribbon socket cleanly on outer-right edge of camera PCB (x=0.858, z=0.55)
  const zif = new THREE.Mesh(
    new THREE.BoxGeometry(0.022, 0.086, 0.024),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 })
  );
  zif.position.set(0.858, 0.145, 0.55);
  group.add(zif);

  // Optical barrel protruding forward cleanly from z=0.58 to z=0.635
  const outerRing = new THREE.Mesh(
    new THREE.CylinderGeometry(0.054, 0.058, 0.056, 36),
    anodizedAlumMat
  );
  outerRing.rotation.x = Math.PI / 2;
  outerRing.position.set(0.775, 0.145, 0.60);
  group.add(outerRing);

  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.006, 0.026), anodizedAlumMat);
    rib.position.set(0.775 + Math.cos(a) * 0.056, 0.145 + Math.sin(a) * 0.056, 0.602);
    rib.rotation.z = a;
    group.add(rib);
  }

  const silverRim = new THREE.Mesh(new THREE.TorusGeometry(0.051, 0.005, 12, 36), titaniumBezelMat);
  silverRim.position.set(0.775, 0.145, 0.629);
  group.add(silverRim);

  const innerBaffle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.042, 0.044, 0.022, 32),
    new THREE.MeshStandardMaterial({ color: 0x080c12, roughness: 0.72, metalness: 0.08 })
  );
  innerBaffle.rotation.x = Math.PI / 2;
  innerBaffle.position.set(0.775, 0.145, 0.618);
  group.add(innerBaffle);

  const glassDome = new THREE.Mesh(
    new THREE.SphereGeometry(0.036, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.42),
    sapphireLensMat
  );
  glassDome.rotation.x = Math.PI / 2;
  glassDome.position.set(0.775, 0.145, 0.602);
  group.add(glassDome);

  const led = new THREE.Mesh(new THREE.SphereGeometry(0.0085, 12, 10), statusLedMat);
  led.position.set(0.775, 0.21, 0.595);
  group.add(led);

  return group;
}

function buildCSIRibbon() {
  const group = new THREE.Group();
  group.name = 'csi_ribbon';

  const kaptonMat = new THREE.MeshStandardMaterial({
    name: 'mat_kapton_ribbon',
    color: 0xe67312,
    roughness: 0.28,
    metalness: 0.42,
    side: THREE.DoubleSide,
  });

  const latchMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.48,
    metalness: 0.15,
  });

  // Clean outer routing arc clearing hinge (x=0.745), PLA pod (x=0.80), and Pi GPIO (x=0.848)
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.864, 0.145, 0.545),
    new THREE.Vector3(0.915, 0.145, 0.42),
    new THREE.Vector3(0.925, 0.132, 0.18),
    new THREE.Vector3(0.910, 0.120, -0.10),
    new THREE.Vector3(0.865, 0.112, -0.31),
  ]);

  const segments = 42;
  const ribbonHeight = 0.078;
  const positions = [];
  const uvs = [];
  const indices = [];
  const up = new THREE.Vector3(0, 1, 0);

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const pt = curve.getPointAt(t);
    const top = pt.clone().addScaledVector(up, ribbonHeight / 2);
    const bot = pt.clone().addScaledVector(up, -ribbonHeight / 2);
    positions.push(top.x, top.y, top.z, bot.x, bot.y, bot.z);
    uvs.push(t, 1, t, 0);

    if (i < segments) {
      const a = i * 2;
      const b = i * 2 + 1;
      const c = (i + 1) * 2;
      const d = (i + 1) * 2 + 1;
      indices.push(a, b, c, b, d, c);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const ribbonMesh = new THREE.Mesh(geo, kaptonMat);
  ribbonMesh.name = 'csi_ribbon_strip';
  group.add(ribbonMesh);

  const tabFront = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.080, 0.030), latchMat);
  tabFront.position.set(0.864, 0.145, 0.542);
  const tabRear = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.080, 0.030), latchMat);
  tabRear.position.set(0.865, 0.112, -0.31);
  group.add(tabFront, tabRear);

  return group;
}

function buildRaspberryPi() {
  const group = new THREE.Group();
  group.name = 'raspberry_pi';

  const piGreenMat = new THREE.MeshStandardMaterial({
    name: 'mat_pi_pcb',
    color: 0x0b6e37,
    roughness: 0.34,
    metalness: 0.18,
  });

  const siliconMat = new THREE.MeshStandardMaterial({
    name: 'mat_pi_soc',
    color: 0x11151d,
    roughness: 0.32,
    metalness: 0.28,
  });

  const silverShieldMat = new THREE.MeshStandardMaterial({
    name: 'mat_brushed_steel',
    color: 0xe2e8f0,
    roughness: 0.22,
    metalness: 0.90,
  });

  const goldMat = new THREE.MeshStandardMaterial({
    name: 'mat_gold_pins',
    color: 0xf59e0b,
    roughness: 0.20,
    metalness: 0.94,
  });

  const ledGreenMat = new THREE.MeshStandardMaterial({
    color: 0x22c55e,
    emissive: 0x16a34a,
    emissiveIntensity: 1.5,
  });

  const pcbShape = makeRoundedRectShape(0.60, 0.25, 0.026);
  const pcbGeo = new THREE.ExtrudeGeometry(pcbShape, {
    depth: 0.018,
    bevelEnabled: true,
    bevelSegments: 2,
    bevelSize: 0.003,
    bevelThickness: 0.003,
  });
  pcbGeo.rotateY(Math.PI / 2);

  const pcb = new THREE.Mesh(pcbGeo, piGreenMat);
  pcb.name = 'pi_pcb_board';
  pcb.position.set(0.828, 0.115, -0.02);
  group.add(pcb);

  for (const dz of [-0.265, 0.265]) {
    for (const dy of [-0.092, 0.092]) {
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.024, 14), goldMat);
      ring.rotation.z = Math.PI / 2;
      ring.position.set(0.837, 0.115 + dy, -0.02 + dz);
      group.add(ring);
    }
  }

  const headerBase = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.042, 0.48), siliconMat);
  headerBase.position.set(0.850, 0.215, -0.02);
  group.add(headerBase);

  for (let i = 0; i < 20; i++) {
    for (let row = 0; row < 2; row++) {
      const pin = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.007, 0.007), goldMat);
      pin.position.set(0.866, 0.205 + row * 0.02, -0.238 + i * 0.023);
      group.add(pin);
    }
  }

  const soc = new THREE.Mesh(new THREE.BoxGeometry(0.020, 0.115, 0.115), siliconMat);
  soc.name = 'pi_soc_chip';
  soc.position.set(0.849, 0.105, 0.01);
  group.add(soc);

  const rfShield = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.078, 0.088), silverShieldMat);
  rfShield.position.set(0.848, 0.095, 0.145);
  group.add(rfShield);

  const sdCage = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.102, 0.10), silverShieldMat);
  sdCage.position.set(0.850, 0.105, 0.245);
  group.add(sdCage);

  const hdmi = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.032, 0.08), silverShieldMat);
  hdmi.position.set(0.850, 0.0, 0.12);
  const usb1 = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.028, 0.062), silverShieldMat);
  usb1.position.set(0.850, 0.0, -0.04);
  const usb2 = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.028, 0.062), silverShieldMat);
  usb2.position.set(0.850, 0.0, -0.14);
  group.add(hdmi, usb1, usb2);

  const csiConn = new THREE.Mesh(
    new THREE.BoxGeometry(0.024, 0.112, 0.038),
    new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.35 })
  );
  csiConn.position.set(0.852, 0.112, -0.31);
  group.add(csiConn);

  const actLed = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.012, 0.020), ledGreenMat);
  actLed.position.set(0.852, 0.175, -0.25);
  group.add(actLed);

  return group;
}

function buildTouchMicModule() {
  const group = new THREE.Group();
  group.name = 'touch_mic_module';

  const ttpBlueMat = new THREE.MeshStandardMaterial({
    name: 'mat_ttp223_pcb',
    color: 0x0a4ea8,
    roughness: 0.32,
    metalness: 0.20,
  });

  const copperPadMat = new THREE.MeshStandardMaterial({
    name: 'mat_gold_pins',
    color: 0xf59e0b,
    roughness: 0.20,
    metalness: 0.90,
  });

  const micMetalMat = new THREE.MeshStandardMaterial({
    name: 'mat_brushed_steel',
    color: 0x475569,
    roughness: 0.25,
    metalness: 0.86,
  });

  const grilleMat = new THREE.MeshStandardMaterial({
    name: 'mat_mic_grille',
    color: 0x0f172a,
    roughness: 0.72,
    metalness: 0.25,
  });

  const ledMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xdc2626,
    emissiveIntensity: 1.4,
  });

  const touchBoard = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.12, 0.17), ttpBlueMat);
  touchBoard.name = 'ttp223_board';
  touchBoard.position.set(-0.785, 0.125, 0.22);
  group.add(touchBoard);

  const padOuter = new THREE.Mesh(new THREE.CylinderGeometry(0.040, 0.040, 0.008, 28), copperPadMat);
  padOuter.rotation.z = Math.PI / 2;
  padOuter.position.set(-0.795, 0.125, 0.238);
  const padRing = new THREE.Mesh(new THREE.TorusGeometry(0.030, 0.0038, 8, 28), ttpBlueMat);
  padRing.rotation.y = Math.PI / 2;
  padRing.position.set(-0.799, 0.125, 0.238);
  group.add(padOuter, padRing);

  for (let i = -1; i <= 1; i++) {
    const pin = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.009, 0.009), copperPadMat);
    pin.position.set(-0.803, 0.125 + i * 0.025, 0.145);
    group.add(pin);
  }

  const ttpIc = new THREE.Mesh(
    new THREE.BoxGeometry(0.01, 0.024, 0.024),
    new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.4 })
  );
  ttpIc.position.set(-0.797, 0.09, 0.18);
  const touchLed = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.012, 0.012), ledMat);
  touchLed.position.set(-0.797, 0.162, 0.175);
  group.add(ttpIc, touchLed);

  const micBody = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.027, 0.10, 24), micMetalMat);
  micBody.rotation.x = Math.PI / 2.2;
  micBody.position.set(-0.77, 0.062, 0.39);
  group.add(micBody);

  const micCollar = new THREE.Mesh(
    new THREE.TorusGeometry(0.031, 0.004, 8, 24),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.9, roughness: 0.2 })
  );
  micCollar.position.set(-0.77, 0.055, 0.43);
  group.add(micCollar);

  const micGrille = new THREE.Mesh(new THREE.SphereGeometry(0.030, 18, 14), grilleMat);
  micGrille.name = 'mic_grille';
  micGrille.position.set(-0.77, 0.052, 0.438);
  group.add(micGrille);

  return group;
}

function buildBatteryPowerModule() {
  const group = new THREE.Group();
  group.name = 'battery_power_module';

  const lipoFoilMat = new THREE.MeshStandardMaterial({
    name: 'mat_lipo_pouch',
    color: 0xdce3ec,
    roughness: 0.26,
    metalness: 0.78,
  });

  const kaptonTapeMat = new THREE.MeshStandardMaterial({
    name: 'mat_kapton_ribbon',
    color: 0xf59e0b,
    roughness: 0.32,
    metalness: 0.18,
    transparent: true,
    opacity: 0.92,
  });

  const tpBlueMat = new THREE.MeshStandardMaterial({
    name: 'mat_tp4056_pcb',
    color: 0x0854c4,
    roughness: 0.34,
    metalness: 0.22,
  });

  const icMat = new THREE.MeshStandardMaterial({
    color: 0x111827,
    roughness: 0.38,
    metalness: 0.25,
  });

  const silverMat = new THREE.MeshStandardMaterial({
    name: 'mat_brushed_steel',
    color: 0xf1f5f9,
    roughness: 0.18,
    metalness: 0.92,
  });

  const cellGeo = new THREE.ExtrudeGeometry(makeRoundedRectShape(0.36, 0.135, 0.024), {
    depth: 0.048,
    bevelEnabled: true,
    bevelSegments: 3,
    bevelSize: 0.007,
    bevelThickness: 0.007,
  });
  cellGeo.rotateY(Math.PI / 2);
  const cell = new THREE.Mesh(cellGeo, lipoFoilMat);
  cell.name = 'lipo_battery_cell';
  cell.position.set(-0.81, 0.115, -0.13);
  group.add(cell);

  const kaptonCollar = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.145, 0.050), kaptonTapeMat);
  kaptonCollar.position.set(-0.788, 0.115, -0.31);
  group.add(kaptonCollar);

  const redLead = new THREE.Mesh(
    new THREE.CylinderGeometry(0.005, 0.005, 0.075, 8),
    new THREE.MeshStandardMaterial({ color: 0xef4444 })
  );
  redLead.rotation.x = Math.PI / 2;
  redLead.position.set(-0.79, 0.132, -0.35);
  const blkLead = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.075, 8), icMat);
  blkLead.rotation.x = Math.PI / 2;
  blkLead.position.set(-0.79, 0.098, -0.35);
  group.add(redLead, blkLead);

  const tpBoard = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.13, 0.21), tpBlueMat);
  tpBoard.name = 'tp4056_board';
  tpBoard.position.set(-0.788, 0.115, -0.46);
  group.add(tpBoard);

  const usbc = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.044, 0.070), silverMat);
  usbc.position.set(-0.80, 0.115, -0.54);
  group.add(usbc);

  const ic1 = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.040, 0.046), icMat);
  ic1.position.set(-0.801, 0.13, -0.43);
  const ic2 = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.028, 0.028), icMat);
  ic2.position.set(-0.801, 0.085, -0.39);
  const chgLed = new THREE.Mesh(
    new THREE.BoxGeometry(0.012, 0.012, 0.014),
    new THREE.MeshStandardMaterial({ color: 0x3b82f6, emissive: 0x2563eb, emissiveIntensity: 1.4 })
  );
  chgLed.position.set(-0.801, 0.155, -0.49);
  group.add(ic1, ic2, chgLed);

  return group;
}

/** True Wireless Audio Output Earbuds + Open-Ear Bluetooth Temple Transmitters (zero wires!) */
function buildAudioEarbuds() {
  const group = new THREE.Group();
  group.name = 'audio_earbuds';

  const budShellMat = new THREE.MeshPhysicalMaterial({
    name: 'mat_earbud_shell',
    color: 0x1a1f29,
    roughness: 0.12,
    metalness: 0.22,
    clearcoat: 0.94,
    clearcoatRoughness: 0.08,
  });

  const metaAccentMat = new THREE.MeshStandardMaterial({
    color: 0x0866ff,
    emissive: 0x0044b3,
    emissiveIntensity: 0.4,
    roughness: 0.18,
    metalness: 0.85,
  });

  const titaniumRingMat = new THREE.MeshStandardMaterial({
    name: 'mat_brushed_titanium',
    color: 0xe2e8f0,
    roughness: 0.16,
    metalness: 0.94,
  });

  const siliconeTipMat = new THREE.MeshStandardMaterial({
    name: 'mat_silicone_pad',
    color: 0x293242,
    roughness: 0.78,
    metalness: 0.02,
  });

  const meshGrilleMat = new THREE.MeshStandardMaterial({
    name: 'mat_mic_grille',
    color: 0x0f172a,
    roughness: 0.6,
    metalness: 0.4,
  });

  const chamberPoints = [
    new THREE.Vector2(0.001, -0.055),
    new THREE.Vector2(0.036, -0.045),
    new THREE.Vector2(0.056, -0.015),
    new THREE.Vector2(0.058, 0.022),
    new THREE.Vector2(0.042, 0.050),
    new THREE.Vector2(0.001, 0.058),
  ];
  const chamberGeo = new THREE.LatheGeometry(chamberPoints, 28);

  for (const side of [-1, 1]) {
    const budGroup = new THREE.Group();

    // Flush Bluetooth / open-ear acoustic badge integrated cleanly on rear temple
    const templeTx = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.026, 0.095), metaAccentMat);
    templeTx.position.set(side * 0.732, 0.082, -0.55);
    budGroup.add(templeTx);

    // Completely wireless sleek earbud pod floating cleanly beside ear position
    const stem = new THREE.Mesh(new THREE.CapsuleGeometry(0.019, 0.12, 6, 18), budShellMat);
    stem.position.set(side * 0.615, -0.255, -0.45);
    stem.rotation.z = side * 0.14;
    stem.rotation.x = 0.22;
    budGroup.add(stem);

    // Metallic touch/status ring & charging contact pin at stem bottom
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.004, 10, 28), titaniumRingMat);
    ring.position.set(side * 0.605, -0.20, -0.44);
    ring.rotation.x = Math.PI / 2;
    budGroup.add(ring);

    const chargeCap = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.014, 0.012, 16), titaniumRingMat);
    chargeCap.position.set(side * 0.625, -0.322, -0.465);
    chargeCap.rotation.z = side * 0.14;
    chargeCap.rotation.x = 0.22;
    budGroup.add(chargeCap);

    // Sculpted wireless acoustic bulb + outer acoustic vent grille
    const chamber = new THREE.Mesh(chamberGeo, budShellMat);
    chamber.position.set(side * 0.585, -0.175, -0.425);
    chamber.rotation.z = side * (Math.PI / 2.6);
    budGroup.add(chamber);

    const vent = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.020, 0.008, 16), meshGrilleMat);
    vent.rotation.z = Math.PI / 2;
    vent.position.set(side * 0.638, -0.175, -0.425);
    budGroup.add(vent);

    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.032, 0.055, 20), budShellMat);
    nozzle.rotation.z = side * (Math.PI / 2.3);
    nozzle.position.set(side * 0.525, -0.175, -0.418);
    budGroup.add(nozzle);

    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.039, 20, 14), siliconeTipMat);
    tip.scale.set(0.75, 1.0, 1.0);
    tip.position.set(side * 0.495, -0.175, -0.414);
    budGroup.add(tip);

    group.add(budGroup);
  }

  return group;
}

async function generate() {
  const root = new THREE.Group();
  root.name = 'sensory_steps_assembly';

  root.add(buildFrameChassis());
  root.add(buildCameraModule());
  root.add(buildCSIRibbon());
  root.add(buildRaspberryPi());
  root.add(buildTouchMicModule());
  root.add(buildBatteryPowerModule());
  root.add(buildAudioEarbuds());

  const box = new THREE.Box3().setFromObject(root);
  const center = new THREE.Vector3();
  box.getCenter(center);
  root.children.forEach((child) => {
    child.position.sub(center);
  });

  const exporter = new GLTFExporter();
  const glbBuffer = await new Promise((resolve, reject) => {
    exporter.parse(
      root,
      (result) => {
        if (result instanceof ArrayBuffer) {
          resolve(Buffer.from(result));
        } else {
          reject(new Error('Expected ArrayBuffer from binary GLTFExporter'));
        }
      },
      (err) => reject(err),
      { binary: true }
    );
  });

  fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
  fs.writeFileSync(OUT_PATH, glbBuffer);

  console.log(`Generated wireless-earbuds GLB: ${OUT_PATH} (${(glbBuffer.byteLength / 1024).toFixed(1)} KB)`);
}

generate().catch((err) => {
  console.error(err);
  process.exit(1);
});
