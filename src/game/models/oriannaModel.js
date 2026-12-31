import * as THREE from 'three';
import { createLoftedMeshGeometry, createRoundedJointGeometry } from './lowPolyMesh.js';
import { createPooledPointLight } from '../systems/LightPool.js';

// Matched to filikModel.js vertical landmarks (ground = 0, neck = 1.15, head = 1.29, hood peak ≈ 1.56)
const THIGH_LEN = 0.34;
const SHIN_LEN = 0.34;
const HIP_HEIGHT = THIGH_LEN + SHIN_LEN; // 0.68
const WAIST_Y = 0.78;
const SHOULDER_Y = 1.03;
const UPPER_ARM_LEN = 0.25;
const FOREARM_LEN = 0.23; // Relaxed arm hangs to wrist y ≈ 0.55 (upper-mid thigh)

export const ORIANNA_ANIMATIONS = ['idle', 'walk', 'run', 'cast', 'cheer'];

// Procedural dark forest green woven fabric texture (subtle low-poly painterliness)
function createRobeFabricTexture(baseHex = '#284532', darkHex = '#1c3123', accentHex = '#355840') {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0.0, accentHex);
  grad.addColorStop(0.5, baseHex);
  grad.addColorStop(1.0, darkHex);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 42; i++) {
    const cx = Math.random() * 256;
    const cy = Math.random() * 256;
    const r = 24 + Math.random() * 48;
    const rg = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    if (i % 2 === 0) {
      rg.addColorStop(0, 'rgba(180, 210, 175, 0.035)');
      rg.addColorStop(1, 'rgba(180, 210, 175, 0)');
    } else {
      rg.addColorStop(0, 'rgba(6, 14, 9, 0.055)');
      rg.addColorStop(1, 'rgba(6, 14, 9, 0)');
    }
    ctx.fillStyle = rg;
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// Aged dark yellow / ochre-gold flat trim texture
function createGoldTrimTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, 0, 64);
  grad.addColorStop(0.0, '#785e22');
  grad.addColorStop(0.22, '#ab8836');
  grad.addColorStop(0.50, '#be9b42');
  grad.addColorStop(0.78, '#9d7c2e');
  grad.addColorStop(1.0, '#6a521c');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 64);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// Warm muted blonde hair texture matching the character sheet
function createBlondeHairTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0.0, '#6e542f');
  grad.addColorStop(0.18, '#a6864f');
  grad.addColorStop(0.58, '#c8a96c');
  grad.addColorStop(0.90, '#b39154');
  grad.addColorStop(1.0, '#8d6f3c');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 256);

  for (let x = 0; x < 128; x += 4) {
    ctx.strokeStyle = x % 8 === 0 ? 'rgba(242, 222, 168, 0.22)' : 'rgba(72, 52, 24, 0.20)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.bezierCurveTo(x + 2, 85, x - 2, 170, x + 1, 256);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// Smooth fair lower-face skin texture with soft natural hood shadow across upper face
function createFaceSkinTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0.0, '#120c09'); // Soft deep shadow tucked under hood brow
  grad.addColorStop(0.28, '#2d201a');
  grad.addColorStop(0.46, '#7a5a47');
  grad.addColorStop(0.64, '#c9a185');
  grad.addColorStop(0.86, '#dbb79c');
  grad.addColorStop(1.0, '#c2997d');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 128);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// Gradient texture for staff crystal: warm golden-yellow base -> luminous cyan-aqua top
function createCrystalGradientTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  const grad = ctx.createLinearGradient(0, 128, 0, 0);
  grad.addColorStop(0.0, '#d9a438'); // Warm gold-yellow base
  grad.addColorStop(0.30, '#e8cb5c');
  grad.addColorStop(0.55, '#92e2cc');
  grad.addColorStop(0.82, '#5ad6e2'); // Cyan-aqua mid/upper
  grad.addColorStop(1.0, '#aaf4ff'); // Bright tip
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 128);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// Procedural weathered dark leather belt texture with subtle stitched edge lines
function createLeatherBeltTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, 0, 64);
  grad.addColorStop(0.0, '#1a1614');
  grad.addColorStop(0.22, '#342c28');
  grad.addColorStop(0.55, '#3e3530');
  grad.addColorStop(0.84, '#2a2420');
  grad.addColorStop(1.0, '#171311');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 64);

  // Subtle leather grain speckles
  for (let i = 0; i < 180; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 235, 210, 0.04)' : 'rgba(0, 0, 0, 0.12)';
    ctx.fillRect(Math.random() * 256, Math.random() * 64, 2 + Math.random() * 4, 1 + Math.random() * 2);
  }

  // Subtle top & bottom stitching dashes
  ctx.fillStyle = 'rgba(182, 152, 92, 0.38)';
  for (let x = 4; x < 256; x += 12) {
    ctx.fillRect(x, 8, 6, 2);
    ctx.fillRect(x, 54, 6, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// Smooth bevelled rectangular belt buckle geometry (matching filikModel.js craft)
function createBuckleGeometry(w, h, r, depth) {
  const hw = w / 2;
  const hh = h / 2;
  const shape = new THREE.Shape();
  shape.moveTo(-hw + r, -hh);
  shape.lineTo(hw - r, -hh);
  shape.quadraticCurveTo(hw, -hh, hw, -hh + r);
  shape.lineTo(hw, hh - r);
  shape.quadraticCurveTo(hw, hh, hw - r, hh);
  shape.lineTo(-hw + r, hh);
  shape.quadraticCurveTo(-hw, hh, -hw, hh - r);
  shape.lineTo(-hw, -hh + r);
  shape.quadraticCurveTo(-hw, -hh, -hw + r, -hh);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.006,
    bevelSegments: 4,
    curveSegments: 10,
  });
  geo.center();
  return geo;
}

// Helper to build a quad-strip BufferGeometry from two matching point arrays
function buildStripGeometry(edgeA, edgeB, flip = false) {
  const n = Math.min(edgeA.length, edgeB.length);
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i < n; i++) {
    const u = i / Math.max(1, n - 1);
    positions.push(edgeA[i][0], edgeA[i][1], edgeA[i][2]);
    uvs.push(u, 0);
    positions.push(edgeB[i][0], edgeB[i][1], edgeB[i][2]);
    uvs.push(u, 1);
  }
  for (let i = 0; i < n - 1; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    if (flip) indices.push(a, c, b, b, c, d);
    else indices.push(a, b, c, b, d, c);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds the thin, crisp, low-poly angular cowl hood matching the reference sheet's
 * Front (pointed diamond peak), Side (snug angular faceted cowl with rear crease),
 * and Back (clean low-poly hexagonal silhouette with subtle back fold).
 */
function createFittedAngularHood() {
  // Snug, thin-walled open-front cowl in head-local space (scale 0.5, head center at world y = 1.29)
  // Front brow physically overhangs forward and low to naturally shade/hide her eyes like Filik
  const frontEdge = [
    [-0.23, -0.24, 0.14], // Bottom left beside chin/hair
    [-0.26, -0.09, 0.22], // Left cheek
    [-0.24,  0.03, 0.29], // Left brow/temple
    [-0.14,  0.095, 0.33], // Left brow overhang
    [ 0.00,  0.115, 0.35], // Center brow peak naturally covering the eyes
    [ 0.14,  0.095, 0.33], // Right brow overhang
    [ 0.24,  0.03, 0.29], // Right brow/temple
    [ 0.26, -0.09, 0.22], // Right cheek
    [ 0.23, -0.24, 0.14], // Bottom right beside chin/hair
  ];

  // Mid crown ring hugging sides & top of skull tightly
  const midRing = [
    [-0.25, -0.24, -0.03],
    [-0.28, -0.06, -0.01],
    [-0.27,  0.12,  0.02],
    [-0.18,  0.29,  0.04],
    [ 0.00,  0.39,  0.04], // Snug top crown (world y = 1.485)
    [ 0.18,  0.29,  0.04],
    [ 0.27,  0.12,  0.02],
    [ 0.28, -0.06, -0.01],
    [ 0.25, -0.24, -0.03],
  ];

  // Rear ridge ring with safe clearance behind skull & inner lining (no clipping or z-fighting)
  const rearRing = [
    [-0.23, -0.24, -0.25],
    [-0.25, -0.08, -0.30],
    [-0.24,  0.11, -0.31],
    [-0.15,  0.27, -0.28],
    [ 0.00,  0.34, -0.23],
    [ 0.15,  0.27, -0.28],
    [ 0.24,  0.11, -0.31],
    [ 0.25, -0.08, -0.30],
    [ 0.23, -0.24, -0.25],
  ];

  // Back center seam converging smoothly behind rearRing with clean clearance
  const backSpine = [
    [0.0, -0.24, -0.28],
    [0.0, -0.08, -0.33],
    [0.0,  0.10, -0.34],
    [0.0,  0.23, -0.35],
    [0.0,  0.29, -0.29],
    [0.0,  0.23, -0.35],
    [0.0,  0.10, -0.34],
    [0.0, -0.08, -0.33],
    [0.0, -0.24, -0.28],
  ];

  const baseRings = [frontEdge, midRing, rearRing, backSpine];

  // Smoothly interpolate along both u (arch) and v (front-to-back) for high-quality curved hood geometry
  const sampleRingCurve = (pts, count) => {
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], p[1], p[2])));
    return curve.getPoints(count - 1).map((v) => [v.x, v.y, v.z]);
  };
  const uCount = 25;
  const vCount = 10;
  const smoothBase = baseRings.map((r) => sampleRingCurve(r, uCount));
  const rings = [];
  for (let vi = 0; vi < vCount; vi++) {
    const vf = vi / (vCount - 1);
    const scaled = vf * (smoothBase.length - 1);
    const i0 = Math.min(smoothBase.length - 2, Math.floor(scaled));
    const t = scaled - i0;
    const row = [];
    for (let ui = 0; ui < uCount; ui++) {
      const p0 = smoothBase[i0][ui];
      const p1 = smoothBase[i0 + 1][ui];
      row.push([
        p0[0] + (p1[0] - p0[0]) * t,
        p0[1] + (p1[1] - p0[1]) * t,
        p0[2] + (p1[2] - p0[2]) * t,
      ]);
    }
    rings.push(row);
  }

  const positions = [];
  const uvs = [];
  const indices = [];
  const n = uCount;

  for (let r = 0; r < rings.length; r++) {
    const ring = rings[r];
    const v = r / (rings.length - 1);
    for (let i = 0; i < n; i++) {
      const p = ring[i];
      positions.push(p[0], p[1], p[2]);
      uvs.push(i / (n - 1), v);
    }
  }
  for (let r = 0; r < rings.length - 1; r++) {
    for (let i = 0; i < n - 1; i++) {
      const a = r * n + i;
      const b = a + 1;
      const c = (r + 1) * n + i;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const hoodGeo = new THREE.BufferGeometry();
  hoodGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  hoodGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  hoodGeo.setIndex(indices);
  hoodGeo.computeVertexNormals();

  // Smooth thin flat dark-yellow/gold ribbon trim hugging ONLY the front opening edge
  const smoothFront = smoothBase[0];
  const trimOuter = smoothFront.map((p) => [p[0] * 1.03, p[1] + (p[1] > 0.04 ? 0.014 : 0), p[2] + 0.008]);
  const trimInner = smoothFront.map((p) => [p[0] * 0.94, p[1] - (p[1] > 0.04 ? 0.020 : 0), p[2] + 0.002]);
  const trimGeo = buildStripGeometry(trimInner, trimOuter, false);

  return { hoodGeo, trimGeo };
}

/**
 * Builds the open-front A-line dark green robe skirt with crisp inverted-V slit
 * and continuous flat gold trim along both parted front edges and bottom hem.
 */
function createSplitRobeSkirtGeometry() {
  const segs = 36;
  const ringRows = 10;
  const rings = [];
  for (let r = 0; r <= ringRows; r++) {
    const v = r / ringRows;
    rings.push({
      y: 0.78 - 0.67 * v,
      rx: 0.168 + 0.140 * v,
      rz: 0.148 + 0.124 * v,
      gap: 0.16 + 0.12 * v,
    });
  }

  const positions = [];
  const uvs = [];
  const indices = [];

  for (let r = 0; r < rings.length; r++) {
    const { y, rx, rz, gap } = rings[r];
    const v = r / (rings.length - 1);
    for (let i = 0; i <= segs; i++) {
      const u = i / segs;
      const a = gap + u * (Math.PI * 2 - gap * 2);
      const x = Math.sin(a) * rx;
      const z = Math.cos(a) * rz;
      positions.push(x, y, z);
      uvs.push(u, v);
    }
  }
  const stride = segs + 1;
  for (let r = 0; r < rings.length - 1; r++) {
    for (let i = 0; i < segs; i++) {
      const a = r * stride + i;
      const b = a + 1;
      const c = (r + 1) * stride + i;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const skirtGeo = new THREE.BufferGeometry();
  skirtGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  skirtGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  skirtGeo.setIndex(indices);
  skirtGeo.computeVertexNormals();

  // Bottom hem gold ribbon wrapping from left slit around the back to right slit
  const hemBot = [];
  const hemTop = [];
  const botRing = rings[rings.length - 1];
  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const a = botRing.gap + u * (Math.PI * 2 - botRing.gap * 2);
    const sx = Math.sin(a);
    const cz = Math.cos(a);
    hemBot.push([sx * (botRing.rx + 0.005), botRing.y - 0.002, cz * (botRing.rz + 0.005)]);
    hemTop.push([sx * (botRing.rx - 0.004), botRing.y + 0.044, cz * (botRing.rz - 0.004)]);
  }
  const hemGeo = buildStripGeometry(hemBot, hemTop, false);

  // Left & right vertical parted front edge gold trim ribbons
  const leftOuter = [];
  const leftInner = [];
  const rightOuter = [];
  const rightInner = [];
  const trimGap = 0.095;
  for (let r = 0; r < rings.length; r++) {
    const { y, rx, rz, gap } = rings[r];
    const rOutX = rx + 0.006;
    const rOutZ = rz + 0.006;
    leftOuter.push([Math.sin(gap) * rOutX, y, Math.cos(gap) * rOutZ]);
    leftInner.push([Math.sin(gap + trimGap) * rOutX, y, Math.cos(gap + trimGap) * rOutZ]);
    rightOuter.push([Math.sin(-gap) * rOutX, y, Math.cos(-gap) * rOutZ]);
    rightInner.push([Math.sin(-gap - trimGap) * rOutX, y, Math.cos(-gap - trimGap) * rOutZ]);
  }
  const leftTrimGeo = buildStripGeometry(leftOuter, leftInner, false);
  const rightTrimGeo = buildStripGeometry(rightInner, rightOuter, false);

  return { skirtGeo, hemGeo, leftTrimGeo, rightTrimGeo };
}

/**
 * Builds the trapezoidal back cape matching Side & Back views:
 * hangs cleanly off the shoulders down to y = 0.45 with gold borders on left, right, and bottom.
 */
function createBackCapeGeometry() {
  const cols = 20;
  const rows = 14;
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let r = 0; r <= rows; r++) {
    const v = r / rows;
    const halfW = 0.160 + 0.092 * v;
    const y = -0.62 * v; // Local y = 0 at shoulders (world 1.07) down to -0.62 (world 0.45)
    const zBase = -0.145 * v; // Subtle clean air gap behind skirt in Side view
    for (let c = 0; c <= cols; c++) {
      const u = c / cols;
      const nx = u * 2 - 1;
      const x = nx * halfW;
      const arch = (1 - nx * nx) * -0.022;
      const pleat = Math.cos(nx * Math.PI * 2) * 0.010 * v;
      positions.push(x, y, zBase + arch + pleat);
      uvs.push(u, v);
    }
  }
  const stride = cols + 1;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const a = r * stride + c;
      const b = a + 1;
      const cIdx = (r + 1) * stride + c;
      const d = cIdx + 1;
      indices.push(a, cIdx, b, b, cIdx, d);
    }
  }
  const capeGeo = new THREE.BufferGeometry();
  capeGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  capeGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  capeGeo.setIndex(indices);
  capeGeo.computeVertexNormals();

  // Helper to sample exact cape surface point with slight proud offset for zero Z-fighting
  const pt = (u, v, dz = -0.005) => {
    const nx = u * 2 - 1;
    const halfW = 0.160 + 0.092 * v;
    const y = -0.62 * v;
    const zBase = -0.145 * v;
    const arch = (1 - nx * nx) * -0.022;
    const pleat = Math.cos(nx * Math.PI * 2) * 0.010 * v;
    return [nx * halfW, y, zBase + arch + pleat + dz];
  };

  // Bottom horizontal gold trim
  const botA = [];
  const botB = [];
  for (let c = 0; c <= cols; c++) {
    const u = c / cols;
    botA.push(pt(u, 1.0));
    botB.push(pt(u, 0.94));
  }
  const botTrimGeo = buildStripGeometry(botA, botB, false);

  // Left & right side gold trims
  const lA = [];
  const lB = [];
  const rA = [];
  const rB = [];
  for (let r = 0; r <= rows; r++) {
    const v = r / rows;
    lA.push(pt(0.0, v));
    lB.push(pt(0.055, v));
    rA.push(pt(1.0, v));
    rB.push(pt(0.945, v));
  }
  const leftTrimGeo = buildStripGeometry(lA, lB, false);
  const rightTrimGeo = buildStripGeometry(rB, rA, false);

  return { capeGeo, botTrimGeo, leftTrimGeo, rightTrimGeo };
}

// Slightly oversized flowing robe sleeve seamlessly blended across shoulder & elbow with gold-trimmed cuff
function createSlimMageArm(shoulderPos, side, robeMat, trimGoldMat, skinMat, innerMat) {
  const shoulderPivot = new THREE.Group();
  shoulderPivot.position.copy(shoulderPos);

  // Smooth shoulder dome matched exactly to upper sleeve top radius (no protruding doll-joint ball!)
  const shoulderCap = new THREE.Mesh(createRoundedJointGeometry(0.072, 20, 16), robeMat);
  shoulderCap.castShadow = true;
  shoulderPivot.add(shoulderCap);

  // Seamless upper robe sleeve spanning smoothly from shoulder center (0.0) down past elbow (-UPPER_ARM_LEN)
  const upperArmGeo = createLoftedMeshGeometry(
    [
      { y: -UPPER_ARM_LEN - 0.015, rx: 0.066, rz: 0.066 },
      { y: -UPPER_ARM_LEN,         rx: 0.072, rz: 0.072 },
      { y: -UPPER_ARM_LEN * 0.50,  rx: 0.070, rz: 0.071 },
      { y: -0.02,                  rx: 0.072, rz: 0.072 },
      { y:  0.00,                  rx: 0.072, rz: 0.072 },
    ],
    22,
    { capBottom: true, capTop: true }
  );
  const upperArmMesh = new THREE.Mesh(upperArmGeo, robeMat);
  upperArmMesh.castShadow = true;
  upperArmMesh.receiveShadow = true;
  shoulderPivot.add(upperArmMesh);

  // Elbow pivot with matching seamless sphere joint cap so bending creates a soft continuous cloth fold
  const elbowPivot = new THREE.Group();
  elbowPivot.position.set(0, -UPPER_ARM_LEN, 0);
  shoulderPivot.add(elbowPivot);

  const elbowCap = new THREE.Mesh(createRoundedJointGeometry(0.072, 20, 16), robeMat);
  elbowCap.castShadow = true;
  elbowPivot.add(elbowCap);

  // Gently flared oversized forearm robe sleeve overlapping smoothly over elbowCap
  const forearmGeo = createLoftedMeshGeometry(
    [
      { y: -FOREARM_LEN + 0.012, rx: 0.088, rz: 0.090 },
      { y: -FOREARM_LEN * 0.65,  rx: 0.080, rz: 0.082 },
      { y: -FOREARM_LEN * 0.30,  rx: 0.074, rz: 0.075 },
      { y:  0.00,                rx: 0.072, rz: 0.072 },
      { y:  0.015,               rx: 0.066, rz: 0.066 },
    ],
    24,
    { capBottom: false, capTop: true }
  );
  const forearmMesh = new THREE.Mesh(forearmGeo, robeMat);
  forearmMesh.castShadow = true;
  forearmMesh.receiveShadow = true;
  elbowPivot.add(forearmMesh);

  // Dark inner sleeve cavity cap inside cuff so looking up into the flared opening never reveals hollow gaps
  const cuffInner = new THREE.Mesh(
    new THREE.CircleGeometry(0.086, 22),
    innerMat
  );
  cuffInner.rotation.x = Math.PI / 2;
  cuffInner.position.y = -FOREARM_LEN + 0.022;
  elbowPivot.add(cuffInner);

  // Smooth gold cuff trim ring wrapping the flared sleeve opening
  const cuffTrim = new THREE.Mesh(new THREE.TorusGeometry(0.087, 0.013, 12, 26), trimGoldMat);
  cuffTrim.rotation.x = Math.PI / 2;
  cuffTrim.position.y = -FOREARM_LEN + 0.016;
  elbowPivot.add(cuffTrim);

  const handPivot = new THREE.Group();
  handPivot.position.set(0, -FOREARM_LEN, 0);
  elbowPivot.add(handPivot);

  const palm = new THREE.Mesh(createRoundedJointGeometry(0.036, 16, 12), skinMat);
  palm.scale.set(0.80, 1.04, 0.96);
  palm.position.y = -0.020;
  palm.castShadow = true;
  handPivot.add(palm);

  const fingers = new THREE.Mesh(createRoundedJointGeometry(0.025, 14, 10), skinMat);
  fingers.scale.set(side === 1 ? 0.84 : 0.72, 1.0, 0.96);
  fingers.position.set(side === 1 ? -0.012 : 0, -0.046, 0.004);
  handPivot.add(fingers);

  return { shoulderPivot, elbowPivot, handPivot };
}

// Slender dark boots peeking beneath the robe hem
function createBootLeg(hipPos, darkRobeMat, leatherMat) {
  const hipPivot = new THREE.Group();
  hipPivot.position.copy(hipPos);

  const thighGeo = createLoftedMeshGeometry(
    [
      { y: -THIGH_LEN, rx: 0.064, rz: 0.068 },
      { y: -THIGH_LEN * 0.5, rx: 0.070, rz: 0.073 },
      { y: -0.02, rx: 0.076, rz: 0.078 },
    ],
    20
  );
  hipPivot.add(new THREE.Mesh(thighGeo, darkRobeMat));

  const kneePivot = new THREE.Group();
  kneePivot.position.set(0, -THIGH_LEN, 0);
  hipPivot.add(kneePivot);

  const shinGeo = createLoftedMeshGeometry(
    [
      { y: -SHIN_LEN,        z: 0.056, rx: 0.066, rz: 0.118 },
      { y: -SHIN_LEN + 0.08, z: 0.036, rx: 0.060, rz: 0.096 },
      { y: -SHIN_LEN * 0.55, z: 0.0,   rx: 0.058, rz: 0.064 },
      { y: -0.01,            z: 0.0,   rx: 0.062, rz: 0.066 },
    ],
    20
  );
  const shinMesh = new THREE.Mesh(shinGeo, leatherMat);
  shinMesh.castShadow = true;
  kneePivot.add(shinMesh);

  const sole = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.072, 0.032, 24), leatherMat);
  sole.scale.set(1.0, 1.0, 1.45);
  sole.position.set(0, -SHIN_LEN + 0.016, 0.054);
  kneePivot.add(sole);

  const toeCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.064, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2),
    leatherMat
  );
  toeCap.scale.set(1.0, 0.72, 1.25);
  toeCap.position.set(0, -SHIN_LEN + 0.032, 0.084);
  kneePivot.add(toeCap);

  return { hipPivot, kneePivot };
}

// Smooth sculpted wavy blonde hair lock
function createHairLock(points, radii, mat) {
  const sections = points.map((p, i) => ({
    x: p[0],
    y: p[1],
    z: p[2],
    rx: radii[i][0],
    rz: radii[i][1],
  }));
  const geo = createLoftedMeshGeometry(sections, 16, { capBottom: true, capTop: true, subdivisions: 3 });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  return mesh;
}

// Steel magic staff matching close-up: spiral leather grip, stepped steel collar, 4 angular forked prongs cradling cyan-gold crystal (NO floating parts)
function createMagicStaff(steelMat, darkSteelMat, leatherMat) {
  const staffGroup = new THREE.Group();

  // Tapered bottom shaft foot (bottom at y = -0.78 -> rests cleanly on floor y ≈ 0 in idle)
  const tipFoot = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.016, 0.14, 20), darkSteelMat);
  tipFoot.position.y = -0.71;
  staffGroup.add(tipFoot);

  // Straight sleek steel shaft (y = -0.64..0.58)
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.019, 1.22, 24), steelMat);
  shaft.position.y = -0.03;
  shaft.castShadow = true;
  staffGroup.add(shaft);

  // Diagonal/spiral wrapped dark leather handgrip bounded by thin steel collars
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.24, 24), leatherMat);
  grip.position.y = 0.0;
  staffGroup.add(grip);

  for (let i = 0; i < 4; i++) {
    const wrap = new THREE.Mesh(new THREE.TorusGeometry(0.025, 0.004, 10, 24), darkSteelMat);
    wrap.rotation.x = Math.PI / 2 + 0.24;
    wrap.position.y = -0.08 + i * 0.052;
    staffGroup.add(wrap);
  }
  for (const cy of [-0.125, 0.125]) {
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.027, 0.027, 0.022, 24), darkSteelMat);
    ring.position.y = cy;
    staffGroup.add(ring);
  }

  // Stepped steel crown collar at top of shaft (y = 0.54..0.64)
  const collarBase = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.025, 0.055, 24), steelMat);
  collarBase.position.y = 0.565;
  collarBase.castShadow = true;
  staffGroup.add(collarBase);

  const collarRim = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.044, 0.038, 24), darkSteelMat);
  collarRim.position.y = 0.608;
  collarRim.castShadow = true;
  staffGroup.add(collarRim);

  // --- Physically seated faceted crystal (gold-yellow base -> cyan-aqua tip, embedded inside collarRim at y = 0.60) ---
  const runeGroup = new THREE.Group();
  runeGroup.position.set(0, 0.72, 0);
  staffGroup.add(runeGroup);

  const crystalTex = createCrystalGradientTexture();
  const runeCoreMat = new THREE.MeshStandardMaterial({
    map: crystalTex,
    color: new THREE.Color('#c8f6ee'),
    emissive: new THREE.Color('#4eb8b4'),
    emissiveMap: crystalTex,
    emissiveIntensity: 1.25,
    roughness: 0.18,
    metalness: 0.15,
    flatShading: true,
  });

  // Elongated crisp 12-faceted crystal spanning local y = -0.12..+0.135 => world y = 0.60..0.855
  const runeCore = new THREE.Mesh(
    createLoftedMeshGeometry(
      [
        { y: -0.12, rx: 0.024, rz: 0.024 }, // Seated solidly inside steel collar
        { y: -0.02, rx: 0.052, rz: 0.046 }, // Mid crystal belly
        { y:  0.07, rx: 0.038, rz: 0.034 },
        { y:  0.135, rx: 0.002, rz: 0.002 }, // Crisp crystal tip
      ],
      12,
      { allowLowPoly: true, capBottom: true, capTop: true }
    ),
    runeCoreMat
  );
  runeCore.castShadow = true;
  runeGroup.add(runeCore);

  // 4 crisp smooth forked steel prongs seated inside the collar and tightly hugging the crystal facets
  for (let i = 0; i < 4; i++) {
    const angle = i * (Math.PI / 2); // +Z, +X, -Z, -X
    const dirX = Math.sin(angle);
    const dirZ = Math.cos(angle);
    const isSide = i % 2 === 1;
    const reach = isSide ? 0.068 : 0.060;
    const tipH = isSide ? 0.855 : 0.84;

    const prongCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(dirX * 0.028, 0.595, dirZ * 0.028), // Seated solidly inside steel collar
      new THREE.Vector3(dirX * reach, 0.675, dirZ * reach), // Hugs lower crystal flare
      new THREE.Vector3(dirX * (reach * 0.88), 0.775, dirZ * (reach * 0.88)), // Hugs crystal waist tightly
      new THREE.Vector3(dirX * 0.030, tipH, dirZ * 0.030), // Tapers right onto upper crystal facet
    ]);
    const prong = new THREE.Mesh(
      new THREE.TubeGeometry(prongCurve, 24, isSide ? 0.013 : 0.011, 12, false),
      steelMat
    );
    prong.castShadow = true;
    staffGroup.add(prong);
  }

  // Subtle localized cyan-gold crystal glow light
  const staffLight = createPooledPointLight(0x7fe0d0, 0.55, 3.2, 2);
  staffLight.position.set(0, 0.73, 0.08);
  staffGroup.add(staffLight);

  return {
    staffGroup,
    runeGroup,
    runeCore,
    runeRing: null,
    runeMat: null,
    runeCoreMat,
    staffLight,
  };
}

/**
 * Low-poly royal mage Orianna facing +Z, closely matching the approved Front/Side/Back/Staff reference sheet
 * with eyes hidden in deep shadow beneath the hood like Filik.
 */
export function createOriannaModel(textures) {
  const root = new THREE.Group();

  const robeTex = createRobeFabricTexture('#2c4a35', '#1d3223', '#365840');
  const underRobeTex = createRobeFabricTexture('#1e3124', '#132017', '#263e2e');
  const trimTex = createGoldTrimTexture();
  const hairTex = createBlondeHairTexture();

  const robeMat = new THREE.MeshStandardMaterial({
    map: robeTex,
    roughness: 0.84,
    metalness: 0.04,
    color: new THREE.Color('#ffffff'),
    side: THREE.DoubleSide,
  });

  const underRobeMat = new THREE.MeshStandardMaterial({
    map: underRobeTex,
    roughness: 0.88,
    metalness: 0.03,
    color: new THREE.Color('#ffffff'),
    side: THREE.DoubleSide,
  });

  const trimGoldMat = new THREE.MeshStandardMaterial({
    map: trimTex,
    roughness: 0.54,
    metalness: 0.28,
    color: new THREE.Color('#c8a64c'),
    side: THREE.DoubleSide,
  });

  const hairMat = new THREE.MeshStandardMaterial({
    map: hairTex,
    roughness: 0.62,
    metalness: 0.05,
    color: new THREE.Color('#e0c488'),
  });

  const steelMat = new THREE.MeshStandardMaterial({
    roughness: 0.30,
    metalness: 0.80,
    color: new THREE.Color('#a4acb2'),
  });

  const darkSteelMat = new THREE.MeshStandardMaterial({
    roughness: 0.40,
    metalness: 0.74,
    color: new THREE.Color('#5a6268'),
  });

  const beltMat = new THREE.MeshStandardMaterial({
    map: createLeatherBeltTexture(),
    roughness: 0.76,
    metalness: 0.10,
    color: new THREE.Color('#ffffff'),
  });

  const leatherMat = new THREE.MeshStandardMaterial({
    roughness: 0.84,
    metalness: 0.06,
    color: new THREE.Color('#2d2722'),
  });

  const skinMat = new THREE.MeshStandardMaterial({
    map: createFaceSkinTexture(),
    roughness: 0.72,
    metalness: 0.02,
    color: new THREE.Color('#e2c2a8'),
  });

  const faceShadowMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#090606'),
    roughness: 1.0,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });

  // Ground contact shadow
  const shadowDisc = new THREE.Mesh(
    new THREE.CircleGeometry(0.38, 32),
    new THREE.MeshBasicMaterial({ color: 0x040604, transparent: true, opacity: 0.48 })
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.002;
  root.add(shadowDisc);

  const body = new THREE.Group();
  root.add(body);

  // --- Hierarchical rig (ground = 0, hips = 0.68, waist = 0.78, shoulders = 1.03, neck = 1.15, head = 1.29) ---
  const hips = new THREE.Group();
  hips.position.set(0, HIP_HEIGHT, 0);
  body.add(hips);

  // Floating mage: no visible boots/feet (keep empty leg pivots for rig API compatibility)
  const leftLegPivot = new THREE.Group();
  leftLegPivot.position.set(-0.098, 0, 0);
  const leftKneePivot = new THREE.Group();
  leftKneePivot.position.set(0, -THIGH_LEN, 0);
  leftLegPivot.add(leftKneePivot);

  const rightLegPivot = new THREE.Group();
  rightLegPivot.position.set(0.098, 0, 0);
  const rightKneePivot = new THREE.Group();
  rightKneePivot.position.set(0, -THIGH_LEN, 0);
  rightLegPivot.add(rightKneePivot);
  hips.add(leftLegPivot, rightLegPivot);

  // --- Open-Front Dark Green Robe Skirt over Darker Inner Under-Skirt ---
  const skirtDecor = new THREE.Group();
  skirtDecor.position.set(0, -HIP_HEIGHT, 0);
  hips.add(skirtDecor);

  // Inner darker moss-green under-panel visible through the front slit
  const innerSkirtGeo = createLoftedMeshGeometry(
    [
      { y: 0.115, rx: 0.278, rz: 0.244 },
      { y: 0.34,  rx: 0.236, rz: 0.208 },
      { y: 0.56,  rx: 0.194, rz: 0.170 },
      { y: 0.78,  rx: 0.156, rz: 0.138 },
    ],
    32,
    { capBottom: false, capTop: true }
  );
  const innerSkirt = new THREE.Mesh(innerSkirtGeo, underRobeMat);
  innerSkirt.castShadow = true;
  skirtDecor.add(innerSkirt);

  // Recessed dark interior cap closing the underside of the floating skirt so upward angles show shadow, not empty sky
  const innerSkirtCapGeo = new THREE.CircleGeometry(0.268, 32);
  innerSkirtCapGeo.rotateX(Math.PI / 2);
  const innerSkirtCap = new THREE.Mesh(innerSkirtCapGeo, faceShadowMat);
  innerSkirtCap.scale.set(1.0, 1.0, 0.875);
  innerSkirtCap.position.y = 0.15;
  skirtDecor.add(innerSkirtCap);

  // Outer parted A-line skirt with crisp gold hem and front slit trim ribbons
  const { skirtGeo, hemGeo, leftTrimGeo, rightTrimGeo } = createSplitRobeSkirtGeometry();
  const outerSkirt = new THREE.Mesh(skirtGeo, robeMat);
  outerSkirt.castShadow = true;
  outerSkirt.receiveShadow = true;
  skirtDecor.add(
    outerSkirt,
    new THREE.Mesh(hemGeo, trimGoldMat),
    new THREE.Mesh(leftTrimGeo, trimGoldMat),
    new THREE.Mesh(rightTrimGeo, trimGoldMat)
  );

  // --- Bigger, Detailed Medieval Leather Waist Belt (bevelled steel buckle, prong, keeper loop, rivets & forged chape tail) ---
  const beltStrapGeo = createLoftedMeshGeometry(
    [
      { y: WAIST_Y - 0.036, rx: 0.180, rz: 0.158 },
      { y: WAIST_Y,         rx: 0.182, rz: 0.160 },
      { y: WAIST_Y + 0.034, rx: 0.176, rz: 0.155 },
    ],
    36,
    { uvScaleX: 3.0 }
  );
  const beltStrap = new THREE.Mesh(beltStrapGeo, beltMat);
  beltStrap.castShadow = true;
  beltStrap.receiveShadow = true;
  skirtDecor.add(beltStrap);

  // Domed steel rivets spaced neatly along the leather belt strap
  const rivetGeo = createRoundedJointGeometry(0.0085, 10, 8);
  for (const angle of [-1.25, -0.82, -0.44, 0.44, 0.82, 1.25, Math.PI - 0.55, Math.PI + 0.55]) {
    const rivet = new THREE.Mesh(rivetGeo, steelMat);
    rivet.position.set(Math.sin(angle) * 0.182, WAIST_Y, Math.cos(angle) * 0.160);
    skirtDecor.add(rivet);
  }

  // Bevelled framed steel buckle with hollow inner recess & center prong/tongue
  const buckleFrame = new THREE.Mesh(createBuckleGeometry(0.088, 0.074, 0.014, 0.024), steelMat);
  buckleFrame.position.set(0, WAIST_Y - 0.002, 0.164);
  buckleFrame.castShadow = true;
  skirtDecor.add(buckleFrame);

  const buckleInner = new THREE.Mesh(createBuckleGeometry(0.048, 0.038, 0.008, 0.028), beltMat);
  buckleInner.position.set(0, WAIST_Y - 0.002, 0.166);
  skirtDecor.add(buckleInner);

  const buckleProng = new THREE.Mesh(new THREE.BoxGeometry(0.010, 0.052, 0.012), steelMat);
  buckleProng.position.set(0, WAIST_Y - 0.002, 0.180);
  skirtDecor.add(buckleProng);

  // Steel keeper loop clasping the belt just left of the buckle
  const keeperLoop = new THREE.Mesh(createBuckleGeometry(0.022, 0.078, 0.006, 0.018), darkSteelMat);
  keeperLoop.position.set(-0.068, WAIST_Y - 0.002, 0.156);
  keeperLoop.rotation.y = -0.36;
  skirtDecor.add(keeperLoop);

  // Wider sculpted tapered leather belt tail hanging center-left with forged steel chape tip
  const tailGeo = createLoftedMeshGeometry(
    [
      { y: -0.17, rx: 0.022, rz: 0.009 },
      { y: -0.09, rx: 0.027, rz: 0.010 },
      { y:  0.00, rx: 0.028, rz: 0.010 },
    ],
    14
  );
  const beltTail = new THREE.Mesh(tailGeo, beltMat);
  beltTail.position.set(-0.014, WAIST_Y - 0.025, 0.172);
  beltTail.rotation.z = -0.12;
  beltTail.rotation.x = -0.16;
  beltTail.castShadow = true;
  skirtDecor.add(beltTail);

  const beltTailTip = new THREE.Mesh(new THREE.ConeGeometry(0.023, 0.040, 12), steelMat);
  beltTailTip.scale.set(1.0, 1.0, 0.48);
  beltTailTip.rotation.x = Math.PI - 0.16;
  beltTailTip.rotation.z = -0.12;
  beltTailTip.position.set(-0.036, WAIST_Y - 0.205, 0.198);
  skirtDecor.add(beltTailTip);

  // --- Spine / Waist pivot ---
  const spinePivot = new THREE.Group();
  spinePivot.position.set(0, WAIST_Y - HIP_HEIGHT, 0);
  hips.add(spinePivot);

  const spineOffset = new THREE.Group();
  spineOffset.position.set(0, -WAIST_Y, 0);
  spinePivot.add(spineOffset);

  const upperBody = new THREE.Group();
  spineOffset.add(upperBody);

  // Slim fitted dark green bodice (y = 0.78..1.15)
  const torsoGeo = createLoftedMeshGeometry(
    [
      { y: 0.78, rx: 0.156, rz: 0.136 },
      { y: 0.89, rx: 0.174, rz: 0.152 },
      { y: 0.99, rx: 0.194, rz: 0.164 },
      { y: 1.08, rx: 0.168, rz: 0.140 },
      { y: 1.15, rx: 0.095, rz: 0.088 },
    ],
    28
  );
  const torso = new THREE.Mesh(torsoGeo, robeMat);
  torso.castShadow = true;
  torso.receiveShadow = true;
  upperBody.add(torso);

  // Subtle angled neckline skin patch + dark charcoal choker strap (matching Front view)
  const neckSkin = new THREE.Mesh(
    new THREE.CylinderGeometry(0.062, 0.072, 0.13, 24),
    skinMat
  );
  neckSkin.position.set(0, 1.11, 0.055);
  upperBody.add(neckSkin);

  const choker = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.012, 12, 28), beltMat);
  choker.rotation.x = Math.PI / 2;
  choker.position.set(0, 1.135, 0.055);
  upperBody.add(choker);

  // Double vertical center gold trim running from waist up to neckline opening
  for (const side of [-1, 1]) {
    const stripCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.022, 0.79, 0.142),
      new THREE.Vector3(side * 0.022, 0.98, 0.166),
      new THREE.Vector3(side * 0.054, 1.06, 0.146),
      new THREE.Vector3(side * 0.062, 1.12, 0.118),
    ]);
    upperBody.add(new THREE.Mesh(new THREE.TubeGeometry(stripCurve, 20, 0.0085, 10, false), trimGoldMat));
  }

  // Smooth shoulder cowl collar blending hood base cleanly into back cape
  const cowlDrape = new THREE.Mesh(
    createLoftedMeshGeometry(
      [
        { y: 1.04, z: -0.04, rx: 0.205, rz: 0.160 },
        { y: 1.10, z: -0.02, rx: 0.180, rz: 0.140 },
        { y: 1.14, z: -0.01, rx: 0.132, rz: 0.118 },
      ],
      26
    ),
    robeMat
  );
  cowlDrape.scale.set(1.0, 1.0, 0.88);
  cowlDrape.castShadow = true;
  upperBody.add(cowlDrape);

  // --- Trapezoidal Back Cape with Gold Side & Bottom Trim ---
  const cloakPivot = new THREE.Group();
  cloakPivot.position.set(0, 1.07, -0.115);
  const { capeGeo, botTrimGeo, leftTrimGeo: cLeftGeo, rightTrimGeo: cRightGeo } = createBackCapeGeometry();
  const capeMesh = new THREE.Mesh(capeGeo, robeMat);
  capeMesh.castShadow = true;
  capeMesh.receiveShadow = true;
  cloakPivot.add(
    capeMesh,
    new THREE.Mesh(botTrimGeo, trimGoldMat),
    new THREE.Mesh(cLeftGeo, trimGoldMat),
    new THREE.Mesh(cRightGeo, trimGoldMat)
  );
  upperBody.add(cloakPivot);

  // --- Neck Pivot (y = 1.15) -> Thin Fitted Hooded Head (center y = 1.29, crown = 1.485) ---
  const neckPivot = new THREE.Group();
  neckPivot.position.set(0, 1.15, 0.01);
  upperBody.add(neckPivot);

  const head = new THREE.Group();
  head.position.set(0, 0.14, 0.01);
  head.scale.setScalar(0.5);
  neckPivot.add(head);

  // Slender fair lower face peeking beneath the lowered hood brow (safely clear of rear hood wall)
  const faceGeo = createLoftedMeshGeometry(
    [
      { y: -0.25, z: 0.03, rx: 0.155, rz: 0.175 },
      { y: -0.14, z: 0.035, rx: 0.208, rz: 0.216 },
      { y: -0.02, z: 0.03, rx: 0.232, rz: 0.226 },
      { y:  0.12, z: 0.015, rx: 0.234, rz: 0.224 },
      { y:  0.24, z: 0.005, rx: 0.194, rz: 0.194 },
    ],
    28
  );
  head.add(new THREE.Mesh(faceGeo, skinMat));

  // Subtle smooth nose bridge (no sharp dark cone underside speck)
  const nose = new THREE.Mesh(createRoundedJointGeometry(0.026, 16, 12), skinMat);
  nose.scale.set(0.72, 1.55, 0.85);
  nose.position.set(0, -0.052, 0.236);
  head.add(nose);

  // Rear dark hood cavity backing tucked safely inside the outer green hood wall (max rear z = -0.242 vs hood -0.34)
  const hoodLining = new THREE.Mesh(
    new THREE.SphereGeometry(0.222, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.65),
    faceShadowMat
  );
  hoodLining.rotation.x = -0.34;
  hoodLining.position.set(0, 0.02, -0.02);
  head.add(hoodLining);

  // Wavy blonde hair locks tucked cleanly inside the hood sides and curving outward only below the hood edge
  for (const side of [-1, 1]) {
    const mainLock = createHairLock(
      [
        [side * 0.16, -0.78, 0.27], // Pointed chest tip (world y ≈ 0.90)
        [side * 0.22, -0.56, 0.26], // Outward S-curve over front shoulder
        [side * 0.18, -0.36, 0.20], // Below hood bottom edge, sweeping neatly down
        [side * 0.17, -0.16, 0.15], // Cleanly inside hood opening (|x|+rx = 0.218 < hood 0.25)
        [side * 0.155, -0.02, 0.12], // Inside hood cavity beneath gold trim
        [side * 0.13,  0.14, 0.08], // Rooted deep inside hood
      ],
      [
        [0.015, 0.012],
        [0.052, 0.032],
        [0.058, 0.036],
        [0.048, 0.032],
        [0.044, 0.030],
        [0.032, 0.024],
      ],
      hairMat
    );
    head.add(mainLock);

    const innerLock = createHairLock(
      [
        [side * 0.12, -0.68, 0.27],
        [side * 0.15, -0.48, 0.25],
        [side * 0.14, -0.28, 0.19],
        [side * 0.145, -0.10, 0.14],
        [side * 0.12,  0.06, 0.11],
      ],
      [
        [0.014, 0.010],
        [0.038, 0.024],
        [0.042, 0.028],
        [0.036, 0.024],
        [0.028, 0.020],
      ],
      hairMat
    );
    head.add(innerLock);
  }

  // Thin crisp low-poly angular dark green hood + flat gold front-edge trim ribbon
  const { hoodGeo, trimGeo } = createFittedAngularHood();
  const hoodMesh = new THREE.Mesh(hoodGeo, robeMat);
  hoodMesh.castShadow = true;
  hoodMesh.receiveShadow = true;
  head.add(hoodMesh);

  const hoodTrim = new THREE.Mesh(trimGeo, trimGoldMat);
  head.add(hoodTrim);

  // Dark inner backing strictly scaled inside the hood shell (no negative Z shift -> zero rear clipping/z-fighting)
  const hoodInner = new THREE.Mesh(hoodGeo, faceShadowMat);
  hoodInner.scale.setScalar(0.93);
  hoodInner.position.set(0, -0.004, 0.0);
  head.add(hoodInner);

  // --- Seamless Oversized Robe Arms (shoulders embedded at ±0.175, y = 1.03 inside bodice/cowl) ---
  const rightArm = createSlimMageArm(
    new THREE.Vector3(0.175, SHOULDER_Y, 0.01),
    1,
    robeMat,
    trimGoldMat,
    skinMat,
    faceShadowMat
  );
  const rightArmPivot = rightArm.shoulderPivot;
  const rightElbowPivot = rightArm.elbowPivot;
  const rightHandPivot = rightArm.handPivot;

  const leftArm = createSlimMageArm(
    new THREE.Vector3(-0.175, SHOULDER_Y, 0.01),
    -1,
    robeMat,
    trimGoldMat,
    skinMat,
    faceShadowMat
  );
  const leftArmPivot = leftArm.shoulderPivot;
  const leftElbowPivot = leftArm.elbowPivot;
  const leftHandPivot = leftArm.handPivot;
  upperBody.add(rightArmPivot, leftArmPivot);

  // --- Steel Magic Staff with 4-Prong Cradle & Seated Cyan-Gold Crystal ---
  const {
    staffGroup,
    runeGroup,
    runeCore,
    runeRing,
    runeMat,
    runeCoreMat,
    staffLight,
  } = createMagicStaff(steelMat, darkSteelMat, leatherMat);

  staffGroup.position.set(-0.018, -0.035, 0.02);
  rightHandPivot.add(staffGroup);

  const flashableMaterials = [robeMat, underRobeMat, trimGoldMat];

  const clothMeshes = [
    { geo: innerSkirtGeo, kind: 'skirt', base: new Float32Array(innerSkirtGeo.attributes.position.array), offset: -0.008 },
    { geo: skirtGeo,      kind: 'skirt', base: new Float32Array(skirtGeo.attributes.position.array),      offset: 0 },
    { geo: hemGeo,        kind: 'skirt', base: new Float32Array(hemGeo.attributes.position.array),        offset: 0.005 },
    { geo: leftTrimGeo,   kind: 'skirt', base: new Float32Array(leftTrimGeo.attributes.position.array),   offset: 0.006 },
    { geo: rightTrimGeo,  kind: 'skirt', base: new Float32Array(rightTrimGeo.attributes.position.array),  offset: 0.006 },
    { geo: capeGeo,       kind: 'cape',  base: new Float32Array(capeGeo.attributes.position.array),       offset: 0 },
    { geo: botTrimGeo,    kind: 'cape',  base: new Float32Array(botTrimGeo.attributes.position.array),    offset: -0.005 },
    { geo: cLeftGeo,      kind: 'cape',  base: new Float32Array(cLeftGeo.attributes.position.array),      offset: -0.005 },
    { geo: cRightGeo,     kind: 'cape',  base: new Float32Array(cRightGeo.attributes.position.array),     offset: -0.005 },
  ];

  const model = {
    root,
    shadowDisc,
    body,
    hips,
    spinePivot,
    upperBody,
    neckPivot,
    head,
    leftLegPivot,
    rightLegPivot,
    leftKneePivot,
    rightKneePivot,
    leftArmPivot,
    rightArmPivot,
    weaponPivot: rightArmPivot,
    leftElbowPivot,
    rightElbowPivot,
    leftHandPivot,
    rightHandPivot,
    cloakPivot,
    staffGroup,
    runeGroup,
    runeCore,
    runeRing,
    runeMat,
    runeCoreMat,
    staffLight,
    clothMeshes,
    flashableMaterials,
    originalColors: flashableMaterials.map((m) => m.color.clone()),
    animTime: 0,
    update(dt, anim = 'idle', stridePhase = null) {
      this.animTime += dt;
      animateOrianna(this, anim, this.animTime, stridePhase);
    },
  };

  animateOrianna(model, 'idle', 0);
  return model;
}

function resetOriannaPose(m) {
  m.body.position.set(0, 0, 0);
  m.body.rotation.set(0, 0, 0);
  m.hips.position.set(0, HIP_HEIGHT, 0);
  m.hips.rotation.set(0, 0, 0);
  m.spinePivot.rotation.set(0, 0, 0);
  m.upperBody.position.set(0, 0, 0);
  m.neckPivot.rotation.set(0, 0, 0);
  m.leftLegPivot.rotation.set(0, 0, 0);
  m.rightLegPivot.rotation.set(0, 0, 0);
  m.leftKneePivot.rotation.set(0, 0, 0);
  m.rightKneePivot.rotation.set(0, 0, 0);
  m.leftArmPivot.rotation.set(0, 0, 0);
  m.leftElbowPivot.rotation.set(0, 0, 0);
  m.leftHandPivot.rotation.set(0, 0, 0);
  m.rightArmPivot.rotation.set(0, 0, 0);
  m.rightElbowPivot.rotation.set(0, 0, 0);
  m.rightHandPivot.rotation.set(0, 0, 0);
  m.cloakPivot.rotation.set(0, 0, 0);
  m.staffGroup.rotation.set(0, 0, 0);
}

// Computes dynamic floating cloth deformation for Orianna's robe skirt, trims, and back cape
function deformOriannaCloth(model, mode, t, castArc = 0) {
  if (!model.clothMeshes) return;

  const isRun = mode === 'run';
  const isWalk = mode === 'walk';
  const isCast = mode === 'cast';
  const isCheer = mode === 'cheer';

  const billow = isRun ? 0.095 : isWalk ? 0.045 : isCast ? (0.045 + castArc * 0.115) : isCheer ? 0.05 : 0.020;
  const drag = isRun ? 0.24 : isWalk ? 0.11 : isCast ? (0.04 + castArc * 0.055) : 0.015;
  const swayAmp = isRun ? 0.048 : isWalk ? 0.032 : isCast ? 0.022 : 0.014;
  const waveSpeed = isRun ? 7.8 : isWalk ? 4.6 : isCast ? 2.4 : 1.85;
  const waveAmp = isRun ? 0.028 : isWalk ? 0.016 : isCast ? (0.012 + castArc * 0.018) : 0.008;
  const swayX = Math.sin(t * (waveSpeed * 0.55)) * swayAmp;

  for (let mIdx = 0; mIdx < model.clothMeshes.length; mIdx++) {
    const entry = model.clothMeshes[mIdx];
    const posAttr = entry.geo.attributes.position;
    const arr = posAttr.array;
    const base = entry.base;
    const count = posAttr.count;

    if (entry.kind === 'skirt') {
      for (let i = 0; i < count; i++) {
        const idx = i * 3;
        const bx = base[idx];
        const by = base[idx + 1];
        const bz = base[idx + 2];

        const v = Math.max(0, Math.min(1, (WAIST_Y - by) / 0.67));
        if (v < 1e-4) {
          arr[idx] = bx;
          arr[idx + 1] = by;
          arr[idx + 2] = bz;
          continue;
        }
        const w = Math.pow(v, 1.28);
        const rLen = Math.hypot(bx, bz) || 1;
        const angle = Math.atan2(bx, bz);

        // Smooth radial billow/flare + flowing lateral sway + traveling wave ripple
        const ripple = Math.sin(t * waveSpeed - v * 4.2 + angle * 2.5) * waveAmp * w;
        const flare = billow * w + ripple;
        const nx = bx + (bx / rLen) * flare + swayX * w * w;
        const nz = bz + (bz / rLen) * flare - drag * w * w;
        // Slight lift on hem during fast glide or peak levitation float
        const liftY = (isRun ? 0.028 : isCast ? castArc * 0.045 : 0) * w * w;
        const ny = by + liftY;

        arr[idx] = nx;
        arr[idx + 1] = ny;
        arr[idx + 2] = nz;
      }
    } else {
      // Back cape cloth wave, lateral sway & trailing drag anchored strictly at shoulder y = 0
      const capeDrag = isRun ? 0.34 : isWalk ? 0.14 : isCast ? (0.07 + castArc * 0.16) : 0.022;
      const capeWave = isRun ? 0.042 : isWalk ? 0.020 : isCast ? (0.015 + castArc * 0.024) : 0.010;
      const capeLift = isRun ? 0.048 : isCast ? castArc * 0.12 : isWalk ? 0.016 : 0;
      for (let i = 0; i < count; i++) {
        const idx = i * 3;
        const bx = base[idx];
        const by = base[idx + 1];
        const bz = base[idx + 2];

        const v = Math.max(0, Math.min(1, -by / 0.62));
        if (v < 1e-4) {
          arr[idx] = bx;
          arr[idx + 1] = by;
          arr[idx + 2] = bz;
          continue;
        }
        const ripple = Math.sin(t * waveSpeed - v * 4.0 + bx * 6.5) * capeWave * v;
        const capeSway = swayX * 1.15 * v;
        arr[idx] = bx + capeSway;
        arr[idx + 1] = by + capeLift * v * v;
        arr[idx + 2] = bz - capeDrag * Math.pow(v, 1.22) + ripple;
      }
    }

    posAttr.needsUpdate = true;
    entry.geo.computeVertexNormals();
  }
}

/**
 * Animates floating mage Orianna across calm poses:
 *   'idle' | 'walk' | 'run' | 'cast' | 'cheer'
 * No visible feet/leg stepping; hovers gently in idle, glides smoothly in walk/run with dynamic
 * cloth billow/sway/drag, and performs a slow jump-float levitation arc during cast.
 */
export function animateOrianna(model, anim, t, stridePhase = null) {
  resetOriannaPose(model);
  const mode = anim || 'idle';

  const runePulse = 0.5 + 0.5 * Math.sin(t * 2.6);
  if (model.runeCoreMat) {
    model.runeCoreMat.emissiveIntensity = 1.05 + runePulse * 0.55;
  }
  if (model.staffLight) {
    model.staffLight.intensity = 0.42 + runePulse * 0.28;
  }

  const updateShadow = (hoverY) => {
    if (!model.shadowDisc) return;
    const s = Math.max(0.68, 1.0 - hoverY * 0.65);
    model.shadowDisc.scale.set(s, s, 1);
    if (model.shadowDisc.material) {
      model.shadowDisc.material.opacity = Math.max(0.24, 0.48 - hoverY * 0.42);
    }
  };

  if (mode === 'idle') {
    const hover = 0.10 + Math.sin(t * 1.65) * 0.035;
    const breath = Math.sin(t * 1.85);
    const sway = Math.sin(t * 0.92);
    const headScan = Math.sin(t * 0.62) * 0.08;

    model.body.position.y = hover;
    updateShadow(hover);
    model.hips.position.y = HIP_HEIGHT + breath * 0.005;
    model.hips.rotation.y = sway * 0.02;
    model.spinePivot.rotation.x = 0.015 + breath * 0.016;
    model.spinePivot.rotation.y = -sway * 0.025;
    model.neckPivot.rotation.y = headScan;
    model.neckPivot.rotation.x = -0.02 - breath * 0.012;

    // Right arm holds steel staff cleanly upright beside her hip
    model.rightArmPivot.rotation.set(-0.26 + breath * 0.012, 0.0, 0.24);
    model.rightElbowPivot.rotation.x = -1.26 - breath * 0.012;
    model.rightHandPivot.rotation.set(1.52, 0.0, -0.24);
    model.staffGroup.rotation.set(0.0, 0.0, 0.0);

    // Left arm poised gently down & out matching the reference sheet silhouette
    model.leftArmPivot.rotation.set(-0.08 + breath * 0.012, 0.08, -0.24);
    model.leftElbowPivot.rotation.x = -0.24;
    model.leftHandPivot.rotation.set(0.08, 0.08, 0.06);

    model.cloakPivot.rotation.x = 0.015 + Math.sin(t * 1.4) * 0.012;
    deformOriannaCloth(model, 'idle', t, 0);
    return;
  }

  if (mode === 'walk') {
    const phase = stridePhase !== null ? stridePhase : t * 4.2;
    const hover = 0.11 + Math.sin(phase) * 0.032;
    const sway = Math.sin(phase * 0.5);

    model.body.position.y = hover;
    model.body.rotation.x = 0.06;
    model.body.rotation.z = sway * 0.024;
    updateShadow(hover);

    model.hips.rotation.y = sway * 0.06;
    model.spinePivot.rotation.x = 0.03;
    model.spinePivot.rotation.y = -sway * 0.05;
    model.neckPivot.rotation.x = -0.05;

    model.rightArmPivot.rotation.set(-0.30 + sway * 0.04, 0.0, 0.24);
    model.rightElbowPivot.rotation.x = -1.22;
    model.rightHandPivot.rotation.set(1.52, 0.0, -0.24);
    model.staffGroup.rotation.set(0.08, 0, -0.02);

    model.leftArmPivot.rotation.set(-0.14 - sway * 0.10, 0.08, -0.24);
    model.leftElbowPivot.rotation.x = -0.34;

    model.cloakPivot.rotation.x = 0.06 + Math.abs(sway) * 0.02;
    deformOriannaCloth(model, 'walk', t, 0);
    return;
  }

  if (mode === 'run') {
    const phase = stridePhase !== null ? stridePhase : t * 6.4;
    const hover = 0.15 + Math.sin(phase) * 0.042;
    const sway = Math.sin(phase * 0.5);

    model.body.position.y = hover;
    model.body.rotation.x = 0.14;
    model.body.rotation.z = sway * 0.032;
    updateShadow(hover);

    model.hips.rotation.y = sway * 0.08;
    model.spinePivot.rotation.x = 0.08;
    model.spinePivot.rotation.y = -sway * 0.06;
    model.neckPivot.rotation.x = -0.14;

    model.rightArmPivot.rotation.set(-0.38 + sway * 0.05, 0.0, 0.26);
    model.rightElbowPivot.rotation.x = -1.16;
    model.rightHandPivot.rotation.set(1.54, 0.0, -0.24);
    model.staffGroup.rotation.set(0.24, 0, -0.04);

    model.leftArmPivot.rotation.set(-0.26 - sway * 0.12, 0.10, -0.28);
    model.leftElbowPivot.rotation.x = -0.48;

    model.cloakPivot.rotation.x = 0.12 + Math.sin(phase * 1.5) * 0.03;
    deformOriannaCloth(model, 'run', t, 0);
    return;
  }

  if (mode === 'cast') {
    // Slow graceful jump-float levitation arc rising up +0.34 above idle hover and settling slowly back down
    const cycle = (t * 0.42) % 1.0;
    const rawArc = Math.sin(cycle * Math.PI);
    const arc = rawArc * rawArc * (3 - 2 * rawArc);
    const hover = 0.10 + arc * 0.34;
    const wave = Math.sin(t * 2.4);

    model.body.position.y = hover;
    model.body.rotation.x = -0.03 * arc;
    updateShadow(hover);

    model.spinePivot.rotation.x = -0.05 * arc + 0.025 * wave;
    model.spinePivot.rotation.y = 0.10 * (0.4 + 0.6 * arc);
    model.neckPivot.rotation.y = -0.10 * (0.4 + 0.6 * arc);
    model.neckPivot.rotation.x = -0.08 * arc;

    model.rightArmPivot.rotation.set(-0.98 - arc * 0.28, 0.0, 0.22);
    model.rightElbowPivot.rotation.x = -0.60 + arc * 0.12;
    model.rightHandPivot.rotation.set(1.58 + arc * 0.16, 0, -0.22);
    model.staffGroup.rotation.set(0.16, 0, 0);

    model.leftArmPivot.rotation.set(-0.82 - arc * 0.28, 0.24, -0.28);
    model.leftElbowPivot.rotation.x = -0.56 + arc * 0.10;
    model.leftHandPivot.rotation.set(0.22, 0.22, 0.10);

    if (model.runeCoreMat) model.runeCoreMat.emissiveIntensity = 1.6 + arc * 1.4;
    if (model.staffLight) model.staffLight.intensity = 0.75 + arc * 0.85;

    model.cloakPivot.rotation.x = 0.05 + arc * 0.08;
    deformOriannaCloth(model, 'cast', t, arc);
    return;
  }

  if (mode === 'cheer') {
    const hop = Math.abs(Math.sin(t * 4.2));
    const sway = Math.sin(t * 4.2);
    const hover = 0.10 + hop * 0.12;

    model.body.position.y = hover;
    updateShadow(hover);
    model.spinePivot.rotation.x = -0.06;
    model.spinePivot.rotation.y = sway * 0.08;
    model.neckPivot.rotation.x = -0.10;

    model.rightArmPivot.rotation.set(-1.50 + sway * 0.10, 0.0, 0.24);
    model.rightElbowPivot.rotation.x = -0.35;
    model.rightHandPivot.rotation.set(1.85, 0, -0.24);

    model.leftArmPivot.rotation.set(-1.80 - sway * 0.14, 0.14, -0.24);
    model.leftElbowPivot.rotation.x = -0.32;

    model.cloakPivot.rotation.x = 0.05 + hop * 0.05;
    deformOriannaCloth(model, 'cheer', t, hop * 0.4);
  }
}

export default createOriannaModel;
