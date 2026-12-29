import * as THREE from 'three';
import { cloneTiledTexture } from '../textures.js';
import { createLoftedMeshGeometry, createRoundedJointGeometry } from './lowPolyMesh.js';

const UPPER_ARM_LEN = 0.33;
const FOREARM_LEN = 0.34;
const THIGH_LEN = 0.29;
const SHIN_LEN = 0.30;

export const FILIK_ANIMATIONS = ['idle', 'walk', 'run', 'attack', 'dodge', 'stagger', 'cheer'];

// Procedural weathered skin texture for Filik's lower jaw/chin with subtle stubble
function createFaceSkinTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  // Warm fair weathered skin tone
  const grad = ctx.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0.0, '#120b09'); // Deep shadow right beneath hood brow
  grad.addColorStop(0.28, '#2d1e18');
  grad.addColorStop(0.50, '#b98d6e');
  grad.addColorStop(0.80, '#c89b7a');
  grad.addColorStop(1.0, '#9e755a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 128);

  // Soft gritty stubble along jaw/chin
  for (let i = 0; i < 420; i++) {
    const x = 40 + Math.random() * 176;
    const y = 78 + Math.random() * 48;
    const a = 0.08 + Math.random() * 0.14;
    ctx.fillStyle = `rgba(38, 26, 20, ${a})`;
    ctx.fillRect(x, y, 1.5, 2.2);
  }

  // Determined straight mouth line
  ctx.strokeStyle = 'rgba(66, 38, 28, 0.72)';
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(106, 86);
  ctx.quadraticCurveTo(128, 84, 150, 86);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// Smooth rounded rectangular bevelled buckle shape (matching playerModel.js)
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
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 4,
    curveSegments: 8,
  });
  geo.center();
  return geo;
}

// Helper to place smooth domed decorative rivets along a circular arc
function addRivetRing(parent, radiusX, radiusZ, y, count, mat, startAngle = 0, endAngle = Math.PI * 2, rivetR = 0.014) {
  const geo = createRoundedJointGeometry(rivetR, 10, 8);
  const full = Math.abs(endAngle - startAngle) >= Math.PI * 1.99;
  const steps = full ? count : Math.max(1, count - 1);
  for (let i = 0; i < count; i++) {
    const t = i / steps;
    const a = startAngle + (endAngle - startAngle) * t;
    const r = new THREE.Mesh(geo, mat);
    r.position.set(Math.sin(a) * radiusX, y, Math.cos(a) * radiusZ);
    parent.add(r);
  }
}

// Smooth articulated arm matching playerModel.js proportions & joint quality
function createArticulatedArm(shoulderPos, side, armorMat, trimSteelMat, ironMat, chainmailMat, leatherMat) {
  const shoulderPivot = new THREE.Group();
  shoulderPivot.position.copy(shoulderPos);

  // Smooth shoulder ball cap inside pauldron (prevents any gap at extreme angles)
  const shoulderCap = new THREE.Mesh(createRoundedJointGeometry(0.095, 20, 14), chainmailMat);
  shoulderCap.castShadow = true;
  shoulderPivot.add(shoulderCap);

  // Smooth lofted upper arm (bicep / chainmail sleeve + steel rerebrace band)
  const upperArmGeo = createLoftedMeshGeometry(
    [
      { y: -UPPER_ARM_LEN, rx: 0.072, rz: 0.074 },
      { y: -UPPER_ARM_LEN * 0.65, rx: 0.084, rz: 0.084 },
      { y: -UPPER_ARM_LEN * 0.30, rx: 0.094, rz: 0.094 },
      { y: -0.02, rx: 0.096, rz: 0.096 },
    ],
    20
  );
  const upperArmMesh = new THREE.Mesh(upperArmGeo, chainmailMat);
  upperArmMesh.castShadow = true;
  upperArmMesh.receiveShadow = true;
  shoulderPivot.add(upperArmMesh);

  // Steel rerebrace cuff around lower bicep
  const bicepPlateGeo = createLoftedMeshGeometry(
    [
      { y: -UPPER_ARM_LEN + 0.04, rx: 0.079, rz: 0.080 },
      { y: -UPPER_ARM_LEN * 0.42, rx: 0.094, rz: 0.094 },
    ],
    20
  );
  const bicepPlate = new THREE.Mesh(bicepPlateGeo, armorMat);
  bicepPlate.castShadow = true;
  shoulderPivot.add(bicepPlate);

  // Elbow pivot at the end of the upper arm
  const elbowPivot = new THREE.Group();
  elbowPivot.position.set(0, -UPPER_ARM_LEN, 0);
  shoulderPivot.add(elbowPivot);

  // Smooth elbow joint cap (eliminates gap at any elbow bend angle)
  const elbowCap = new THREE.Mesh(createRoundedJointGeometry(0.076, 18, 14), ironMat);
  elbowCap.castShadow = true;
  elbowPivot.add(elbowCap);

  // Sculpted Gothic elbow couter guard on the outer/back side
  const couter = new THREE.Mesh(
    new THREE.SphereGeometry(0.084, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.62),
    trimSteelMat
  );
  couter.rotation.x = -Math.PI * 0.55;
  couter.rotation.z = side * 0.28;
  couter.position.set(side * 0.014, 0.0, -0.018);
  couter.castShadow = true;
  elbowPivot.add(couter);

  const couterRim = new THREE.Mesh(new THREE.TorusGeometry(0.076, 0.011, 10, 20), leatherMat);
  couterRim.rotation.x = Math.PI / 2;
  couterRim.position.y = -0.015;
  elbowPivot.add(couterRim);

  // Smooth lofted forearm / vambrace from elbow (0) to wrist (-FOREARM_LEN)
  const forearmGeo = createLoftedMeshGeometry(
    [
      { y: -FOREARM_LEN, rx: 0.062, rz: 0.062 },
      { y: -FOREARM_LEN * 0.72, rx: 0.072, rz: 0.072 },
      { y: -FOREARM_LEN * 0.35, rx: 0.082, rz: 0.080 },
      { y: -0.02, rx: 0.074, rz: 0.074 },
    ],
    20
  );
  const forearmMesh = new THREE.Mesh(forearmGeo, armorMat);
  forearmMesh.castShadow = true;
  forearmMesh.receiveShadow = true;
  elbowPivot.add(forearmMesh);

  // Sculpted armored vambrace cuff with steel ridge trim
  const cuffGeo = createLoftedMeshGeometry(
    [
      { y: -FOREARM_LEN + 0.02, rx: 0.069, rz: 0.069 },
      { y: -FOREARM_LEN * 0.40, rx: 0.088, rz: 0.086 },
    ],
    20
  );
  const cuffMesh = new THREE.Mesh(cuffGeo, trimSteelMat);
  cuffMesh.castShadow = true;
  elbowPivot.add(cuffMesh);

  const wristStrap = new THREE.Mesh(new THREE.TorusGeometry(0.066, 0.011, 10, 18), leatherMat);
  wristStrap.rotation.x = Math.PI / 2;
  wristStrap.position.y = -FOREARM_LEN + 0.04;
  elbowPivot.add(wristStrap);

  // Wrist / hand pivot at the end of the forearm
  const handPivot = new THREE.Group();
  handPivot.position.set(0, -FOREARM_LEN, 0);
  elbowPivot.add(handPivot);

  // Smooth sculpted leather ranger glove / gauntleted fist
  const wristBall = new THREE.Mesh(createRoundedJointGeometry(0.058, 14, 12), leatherMat);
  handPivot.add(wristBall);

  const fist = new THREE.Mesh(createRoundedJointGeometry(0.074, 18, 14), leatherMat);
  fist.scale.set(1.0, 0.94, 1.08);
  fist.position.y = -0.028;
  fist.castShadow = true;
  handPivot.add(fist);

  const knuckleGuard = new THREE.Mesh(
    new THREE.SphereGeometry(0.076, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.48),
    trimSteelMat
  );
  knuckleGuard.rotation.x = Math.PI * 0.52;
  knuckleGuard.scale.set(1.02, 0.94, 0.72);
  knuckleGuard.position.set(0, -0.026, 0.014);
  handPivot.add(knuckleGuard);

  return { shoulderPivot, elbowPivot, handPivot };
}

// Smooth articulated leg matching playerModel.js proportions & joint quality
function createArticulatedLeg(hipPos, armorMat, trimSteelMat, ironMat, leatherMat) {
  const hipPivot = new THREE.Group();
  hipPivot.position.copy(hipPos);

  const hipCap = new THREE.Mesh(createRoundedJointGeometry(0.105, 20, 14), ironMat);
  hipPivot.add(hipCap);

  // Smooth lofted thigh (cuisse) from hip (0) to knee (-THIGH_LEN)
  const thighGeo = createLoftedMeshGeometry(
    [
      { y: -THIGH_LEN, rx: 0.095, rz: 0.098 },
      { y: -THIGH_LEN * 0.55, rx: 0.108, rz: 0.110 },
      { y: -0.02, rx: 0.112, rz: 0.112 },
    ],
    22
  );
  const thighMesh = new THREE.Mesh(thighGeo, armorMat);
  thighMesh.castShadow = true;
  thighMesh.receiveShadow = true;
  hipPivot.add(thighMesh);

  // Knee pivot at bottom of thigh
  const kneePivot = new THREE.Group();
  kneePivot.position.set(0, -THIGH_LEN, 0);
  hipPivot.add(kneePivot);

  const kneeCap = new THREE.Mesh(createRoundedJointGeometry(0.096, 18, 14), ironMat);
  kneeCap.castShadow = true;
  kneePivot.add(kneeCap);

  // Domed Gothic steel knee poleyn with trim rim
  const kneeGuard = new THREE.Mesh(
    new THREE.SphereGeometry(0.088, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.58),
    trimSteelMat
  );
  kneeGuard.rotation.x = Math.PI / 2;
  kneeGuard.scale.set(1.04, 1.0, 0.80);
  kneeGuard.position.set(0, 0.01, 0.048);
  kneeGuard.castShadow = true;
  kneePivot.add(kneeGuard);

  const kneeRim = new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.012, 10, 20), ironMat);
  kneeRim.position.set(0, 0.01, 0.056);
  kneePivot.add(kneeRim);

  // Smooth lofted shin/greave & boot from knee (0) down to ground (-SHIN_LEN)
  const shinGeo = createLoftedMeshGeometry(
    [
      { y: -SHIN_LEN,        z: 0.08, rx: 0.114, rz: 0.178 },
      { y: -SHIN_LEN + 0.08, z: 0.06, rx: 0.110, rz: 0.162 },
      { y: -SHIN_LEN * 0.62, z: 0.0,  rx: 0.092, rz: 0.102 },
      { y: -SHIN_LEN * 0.30, z: 0.0,  rx: 0.098, rz: 0.104 },
      { y: -0.01,            z: 0.0,  rx: 0.098, rz: 0.102 },
    ],
    24
  );
  const shinMesh = new THREE.Mesh(shinGeo, armorMat);
  shinMesh.castShadow = true;
  shinMesh.receiveShadow = true;
  kneePivot.add(shinMesh);

  // Leather greave straps around calf
  for (const sy of [-0.10, -0.20]) {
    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.099, 0.011, 8, 22), leatherMat);
    strap.rotation.x = Math.PI / 2;
    strap.position.set(0, sy, 0.0);
    kneePivot.add(strap);
  }

  // Boot rim sole
  const sole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.126, 0.052, 24), leatherMat);
  sole.scale.set(1.0, 1, 1.48);
  sole.position.set(0, -SHIN_LEN + 0.026, 0.075);
  kneePivot.add(sole);

  // Rounded steel toe cap dome
  const toeCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.114, 22, 14, 0, Math.PI * 2, 0, Math.PI / 2),
    trimSteelMat
  );
  toeCap.scale.set(1.0, 0.85, 1.25);
  toeCap.position.set(0, -SHIN_LEN + 0.05, 0.11);
  toeCap.castShadow = true;
  kneePivot.add(toeCap);

  return { hipPivot, kneePivot };
}

// Helper to build a single wooden arrow with crimson red feather fletching
function createArrowMesh(arrowShaftMat, fletchMat, arrowheadMat, includeTip = true) {
  const arrow = new THREE.Group();

  // Smooth ash shaft aligned along +Z (nock at z = 0, tip at z = 0.72)
  const shaftLen = 0.68;
  const shaft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.011, 0.010, shaftLen, 10),
    arrowShaftMat
  );
  shaft.rotation.x = Math.PI / 2;
  shaft.position.z = shaftLen * 0.5;
  shaft.castShadow = true;
  arrow.add(shaft);

  // Nock notch collar at tail
  const nock = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.012, 0.032, 10), fletchMat);
  nock.rotation.x = Math.PI / 2;
  nock.position.z = 0.012;
  arrow.add(nock);

  // 3 crimson red feathered fletching vanes
  const vaneShape = new THREE.Shape();
  vaneShape.moveTo(0, 0);
  vaneShape.lineTo(0.13, 0);
  vaneShape.lineTo(0.105, 0.038);
  vaneShape.lineTo(0.018, 0.026);
  vaneShape.closePath();
  const vaneGeo = new THREE.ShapeGeometry(vaneShape);

  for (let i = 0; i < 3; i++) {
    const vane = new THREE.Mesh(vaneGeo, fletchMat);
    const holder = new THREE.Group();
    holder.rotation.z = (i / 3) * Math.PI * 2;
    vane.rotation.y = -Math.PI / 2;
    vane.position.set(0, 0.010, 0.165);
    holder.add(vane);
    arrow.add(holder);
  }

  // Smooth tapered steel bodkin arrowhead
  if (includeTip) {
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.088, 10), arrowheadMat);
    tip.rotation.x = Math.PI / 2;
    tip.scale.set(1.0, 1.0, 0.52);
    tip.position.z = shaftLen + 0.038;
    tip.castShadow = true;
    arrow.add(tip);

    const ferrule = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.011, 0.03, 10), arrowheadMat);
    ferrule.rotation.x = Math.PI / 2;
    ferrule.position.z = shaftLen - 0.005;
    arrow.add(ferrule);
  }

  return arrow;
}

// Helper to orient a thin cylinder between two points pA and pB
const _segDir = new THREE.Vector3();
const _segMid = new THREE.Vector3();
const _upVec = new THREE.Vector3(0, 1, 0);
function alignCylinderBetween(mesh, pA, pB) {
  _segDir.subVectors(pB, pA);
  const len = _segDir.length();
  _segMid.addVectors(pA, pB).multiplyScalar(0.5);
  mesh.position.copy(_segMid);
  mesh.scale.set(1, Math.max(0.001, len), 1);
  if (len > 1e-5) {
    _segDir.divideScalar(len);
    mesh.quaternion.setFromUnitVectors(_upVec, _segDir);
  }
}

// Smooth articulated chibi-Gothic hooded ranger/archer facing +Z
export function createFilikModel(textures) {
  const root = new THREE.Group();

  // All body, armor, cloth, hood, leather & bow materials use smooth shading (no flatShading!)
  const armorMat = new THREE.MeshStandardMaterial({
    map: cloneTiledTexture(textures.heroArmor, 1.5, 1.5),
    roughness: 0.42,
    metalness: 0.48,
    color: new THREE.Color('#d6d0c6'),
    emissive: new THREE.Color('#22201d'),
    emissiveIntensity: 0.24,
  });

  const trimSteelMat = new THREE.MeshStandardMaterial({
    map: cloneTiledTexture(textures.rustedBlade, 1.2, 1.2),
    roughness: 0.36,
    metalness: 0.58,
    color: new THREE.Color('#e2dcd2'),
    emissive: new THREE.Color('#262320'),
    emissiveIntensity: 0.22,
  });

  const ironMat = new THREE.MeshStandardMaterial({
    map: cloneTiledTexture(textures.rustedBlade, 1, 1),
    roughness: 0.46,
    metalness: 0.62,
    color: new THREE.Color('#827a70'),
  });

  const chainmailMat = new THREE.MeshStandardMaterial({
    map: cloneTiledTexture(textures.heroArmor, 3.6, 3.6),
    roughness: 0.58,
    metalness: 0.52,
    color: new THREE.Color('#5a5552'),
  });

  const cloakMat = new THREE.MeshStandardMaterial({
    map: cloneTiledTexture(textures.cloakCrimson, 1.2, 1.5),
    roughness: 0.86,
    metalness: 0.04,
    color: new THREE.Color('#b63430'),
    side: THREE.DoubleSide,
  });

  const hoodMat = new THREE.MeshStandardMaterial({
    map: cloneTiledTexture(textures.cloakCrimson, 1.1, 1.2),
    roughness: 0.88,
    metalness: 0.03,
    color: new THREE.Color('#ad2f2c'),
    side: THREE.DoubleSide,
  });

  const scarfMat = new THREE.MeshStandardMaterial({
    map: cloneTiledTexture(textures.cloakCrimson, 1.4, 0.9),
    roughness: 0.90,
    metalness: 0.02,
    color: new THREE.Color('#9f2825'),
  });

  const leatherMat = new THREE.MeshStandardMaterial({
    map: cloneTiledTexture(textures.woodIron, 1, 1),
    roughness: 0.84,
    metalness: 0.08,
    color: new THREE.Color('#6a4a36'),
  });

  const darkLeatherMat = new THREE.MeshStandardMaterial({
    map: cloneTiledTexture(textures.woodIron, 1.2, 1.2),
    roughness: 0.86,
    metalness: 0.06,
    color: new THREE.Color('#473123'),
  });

  const bowWoodMat = new THREE.MeshStandardMaterial({
    map: cloneTiledTexture(textures.woodIron, 1, 1.8),
    roughness: 0.62,
    metalness: 0.06,
    color: new THREE.Color('#805734'),
  });

  const bowStringMat = new THREE.MeshStandardMaterial({
    roughness: 0.82,
    metalness: 0.05,
    color: new THREE.Color('#d2c8b6'),
  });

  const arrowShaftMat = new THREE.MeshStandardMaterial({
    map: cloneTiledTexture(textures.woodIron, 1, 1),
    roughness: 0.72,
    metalness: 0.04,
    color: new THREE.Color('#9b724b'),
  });

  const fletchMat = new THREE.MeshStandardMaterial({
    roughness: 0.84,
    metalness: 0.02,
    color: new THREE.Color('#b82b27'),
    side: THREE.DoubleSide,
  });

  const skinMat = new THREE.MeshStandardMaterial({
    map: createFaceSkinTexture(),
    roughness: 0.74,
    metalness: 0.02,
    color: new THREE.Color('#d6b296'),
  });

  const faceShadowMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#090606'),
    roughness: 1.0,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });

  const vialGlassMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#d6e0e4'),
    roughness: 0.16,
    metalness: 0.22,
    transparent: true,
    opacity: 0.68,
  });

  const vialLiquidMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#b8cfd2'),
    emissive: new THREE.Color('#5f8a92'),
    emissiveIntensity: 0.45,
    roughness: 0.28,
    metalness: 0.05,
  });

  // Ground contact shadow
  const shadowDisc = new THREE.Mesh(
    new THREE.CircleGeometry(0.46, 32),
    new THREE.MeshBasicMaterial({ color: 0x050404, transparent: true, opacity: 0.48 })
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.002;
  root.add(shadowDisc);

  // Body pivot for walk bob, dodge hop, recoil & cheer
  const body = new THREE.Group();
  root.add(body);

  // --- Hierarchical rig matching playerModel.js ---
  const hips = new THREE.Group();
  hips.position.set(0, THIGH_LEN + SHIN_LEN, 0); // y = 0.59
  body.add(hips);

  // Articulated legs mounted on hips/pelvis
  const leftLeg = createArticulatedLeg(new THREE.Vector3(-0.165, 0, 0), armorMat, trimSteelMat, ironMat, leatherMat);
  const rightLeg = createArticulatedLeg(new THREE.Vector3(0.165, 0, 0), armorMat, trimSteelMat, ironMat, leatherMat);
  const leftLegPivot = leftLeg.hipPivot;
  const rightLegPivot = rightLeg.hipPivot;
  const leftKneePivot = leftLeg.kneePivot;
  const rightKneePivot = rightLeg.kneePivot;
  hips.add(leftLegPivot, rightLegPivot);

  // Pelvis-attached crimson tabard, steel tassets, leather belt, pouches & glass vial
  const pelvisDecor = new THREE.Group();
  pelvisDecor.position.set(0, -0.40, 0);
  hips.add(pelvisDecor);

  // Dark chainmail under-skirt around hips
  const mailSkirtGeo = createLoftedMeshGeometry(
    [
      { y: 0.34, rx: 0.295, rz: 0.242 },
      { y: 0.44, rx: 0.275, rz: 0.228 },
      { y: 0.54, rx: 0.264, rz: 0.218 },
    ],
    26
  );
  const mailSkirt = new THREE.Mesh(mailSkirtGeo, chainmailMat);
  mailSkirt.castShadow = true;
  mailSkirt.receiveShadow = true;
  pelvisDecor.add(mailSkirt);

  // Crimson front tabard / split skirt panel with tattered bottom
  const tabardCols = 6;
  const tabardRows = 5;
  const tabardPos = [];
  const tabardUvs = [];
  const tabardIdx = [];
  for (let r = 0; r <= tabardRows; r++) {
    const v = r / tabardRows;
    const width = 0.135 + 0.032 * v;
    const y = 0.53 - 0.30 * v;
    const zCurve = 0.232 + 0.036 * v;
    for (let c = 0; c <= tabardCols; c++) {
      const u = c / tabardCols;
      const nx = u * 2 - 1;
      const tatter = r === tabardRows ? Math.sin(u * Math.PI * 3) * 0.024 - Math.abs(nx) * 0.02 : 0;
      const fold = Math.cos(nx * Math.PI * 2) * 0.008 * v;
      tabardPos.push(nx * width, y + tatter, zCurve + fold - nx * nx * 0.024);
      tabardUvs.push(u, 1 - v);
    }
  }
  for (let r = 0; r < tabardRows; r++) {
    for (let c = 0; c < tabardCols; c++) {
      const a = r * (tabardCols + 1) + c;
      const b = a + 1;
      const d = a + (tabardCols + 1);
      const e = d + 1;
      tabardIdx.push(a, d, e, a, e, b);
    }
  }
  const tabardGeo = new THREE.BufferGeometry();
  tabardGeo.setAttribute('position', new THREE.Float32BufferAttribute(tabardPos, 3));
  tabardGeo.setAttribute('uv', new THREE.Float32BufferAttribute(tabardUvs, 2));
  tabardGeo.setIndex(tabardIdx);
  tabardGeo.computeVertexNormals();
  const frontTabard = new THREE.Mesh(tabardGeo, cloakMat);
  frontTabard.castShadow = true;
  pelvisDecor.add(frontTabard);

  // Back crimson tabard tail peeking beneath belt
  const backTabard = new THREE.Mesh(tabardGeo, cloakMat);
  backTabard.rotation.y = Math.PI;
  backTabard.scale.set(1.15, 0.92, 0.98);
  backTabard.castShadow = true;
  pelvisDecor.add(backTabard);

  // Sculpted Gothic hip tassets (left & right layered steel plates with trim rims & rivets)
  for (const side of [-1, 1]) {
    const tassetGroup = new THREE.Group();
    tassetGroup.position.set(side * 0.215, 0.42, 0.065);
    tassetGroup.rotation.y = side * 0.42;
    tassetGroup.rotation.z = side * 0.14;

    const tassetGeo = createLoftedMeshGeometry(
      [
        { y: -0.145, rx: 0.118, rz: 0.032 },
        { y: -0.055, rx: 0.132, rz: 0.036 },
        { y: 0.065,  rx: 0.120, rz: 0.032 },
      ],
      18
    );
    const tassetPlate = new THREE.Mesh(tassetGeo, armorMat);
    tassetPlate.castShadow = true;
    tassetGroup.add(tassetPlate);

    // Horizontal steel lame ridge bands
    for (const ry of [-0.085, -0.005]) {
      const band = new THREE.Mesh(
        createLoftedMeshGeometry(
          [
            { y: ry - 0.012, rx: 0.128, rz: 0.040 },
            { y: ry + 0.012, rx: 0.128, rz: 0.040 },
          ],
          18
        ),
        trimSteelMat
      );
      tassetGroup.add(band);
    }

    // Domed rivets along tasset edges
    const rivetGeo = createRoundedJointGeometry(0.012, 8, 6);
    for (const rx of [-0.08, 0.0, 0.08]) {
      for (const ry of [0.03, -0.045, -0.115]) {
        const rivet = new THREE.Mesh(rivetGeo, ironMat);
        rivet.position.set(rx, ry, 0.036);
        tassetGroup.add(rivet);
      }
    }
    pelvisDecor.add(tassetGroup);
  }

  // Thick leather belt with rounded bevelled steel buckle
  const beltGeo = createLoftedMeshGeometry(
    [
      { y: 0.50, rx: 0.292, rz: 0.244 },
      { y: 0.59, rx: 0.292, rz: 0.244 },
    ],
    28
  );
  const belt = new THREE.Mesh(beltGeo, leatherMat);
  belt.castShadow = true;
  pelvisDecor.add(belt);

  // Secondary angled ranger strap across belt
  const crossBelt = new THREE.Mesh(new THREE.TorusGeometry(0.268, 0.020, 10, 28), darkLeatherMat);
  crossBelt.scale.set(1.10, 0.92, 1.0);
  crossBelt.rotation.x = Math.PI / 2 + 0.10;
  crossBelt.rotation.y = 0.08;
  crossBelt.position.set(0, 0.505, 0);
  pelvisDecor.add(crossBelt);

  const buckleFrame = new THREE.Mesh(createBuckleGeometry(0.118, 0.094, 0.018, 0.032), trimSteelMat);
  buckleFrame.position.set(0, 0.545, 0.242);
  pelvisDecor.add(buckleFrame);

  const buckleInner = new THREE.Mesh(createBuckleGeometry(0.062, 0.048, 0.010, 0.036), darkLeatherMat);
  buckleInner.position.set(0, 0.545, 0.244);
  pelvisDecor.add(buckleInner);

  // Smooth rounded hanging leather belt straps (front)
  const strapGeo = createLoftedMeshGeometry(
    [
      { y: -0.10, rx: 0.022, rz: 0.012 },
      { y: -0.06, rx: 0.027, rz: 0.014 },
      { y: 0.08,  rx: 0.027, rz: 0.014 },
      { y: 0.10,  rx: 0.023, rz: 0.012 },
    ],
    14
  );
  for (const side of [-1, 1]) {
    const strap = new THREE.Mesh(strapGeo, leatherMat);
    strap.position.set(side * 0.125, 0.42, 0.246);
    strap.rotation.z = side * 0.16;
    strap.rotation.x = -0.14;
    pelvisDecor.add(strap);
  }

  // Side leather belt pouches on both hips (matching character sheet)
  for (const side of [-1, 1]) {
    const pouchGroup = new THREE.Group();
    pouchGroup.position.set(side * 0.295, 0.485, 0.055);
    pouchGroup.rotation.y = side * 0.18;

    const pouchBody = new THREE.Mesh(createRoundedJointGeometry(0.072, 16, 12), leatherMat);
    pouchBody.scale.set(0.76, 1.0, 1.04);
    pouchBody.castShadow = true;
    pouchGroup.add(pouchBody);

    const pouchFlap = new THREE.Mesh(
      new THREE.SphereGeometry(0.074, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.44),
      darkLeatherMat
    );
    pouchFlap.scale.set(0.80, 0.86, 1.08);
    pouchFlap.position.y = 0.014;
    pouchGroup.add(pouchFlap);

    const stud = new THREE.Mesh(createRoundedJointGeometry(0.014, 10, 8), trimSteelMat);
    stud.position.set(side * 0.054, 0.008, 0.02);
    pouchGroup.add(stud);

    pelvisDecor.add(pouchGroup);
  }

  // Small corked glass potion vial/flask strapped to front-right belt (character sheet detail)
  const vialGroup = new THREE.Group();
  vialGroup.position.set(0.165, 0.465, 0.232);
  vialGroup.rotation.z = -0.14;
  vialGroup.rotation.x = 0.12;

  const vialBulb = new THREE.Mesh(createRoundedJointGeometry(0.052, 16, 14), vialGlassMat);
  vialBulb.scale.set(1.0, 0.94, 0.96);
  vialBulb.castShadow = true;
  vialGroup.add(vialBulb);

  const vialLiquid = new THREE.Mesh(createRoundedJointGeometry(0.042, 14, 12), vialLiquidMat);
  vialLiquid.scale.set(1.0, 0.84, 0.95);
  vialLiquid.position.y = -0.006;
  vialGroup.add(vialLiquid);

  const vialNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.048, 12), vialGlassMat);
  vialNeck.position.y = 0.056;
  vialGroup.add(vialNeck);

  const vialRim = new THREE.Mesh(new THREE.TorusGeometry(0.020, 0.005, 8, 14), vialGlassMat);
  vialRim.rotation.x = Math.PI / 2;
  vialRim.position.y = 0.078;
  vialGroup.add(vialRim);

  const vialCork = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.014, 0.028, 12), leatherMat);
  vialCork.position.y = 0.086;
  vialGroup.add(vialCork);

  const vialStrap = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.008, 8, 18), darkLeatherMat);
  vialStrap.rotation.x = Math.PI / 2;
  vialStrap.position.y = 0.018;
  vialGroup.add(vialStrap);

  pelvisDecor.add(vialGroup);

  // --- Spine / Waist pivot at world y = 0.54 ---
  const spinePivot = new THREE.Group();
  spinePivot.position.set(0, 0.14, 0);
  hips.add(spinePivot);

  const spineOffset = new THREE.Group();
  spineOffset.position.set(0, -0.54, 0);
  spinePivot.add(spineOffset);

  const upperBody = new THREE.Group();
  spineOffset.add(upperBody);

  // --- Weathered Gothic Steel Plate Cuirass ---
  const torsoGeo = createLoftedMeshGeometry(
    [
      { y: 0.50, z: 0.0,   rx: 0.258, rz: 0.216 },
      { y: 0.58, z: 0.004, rx: 0.272, rz: 0.224 },
      { y: 0.70, z: 0.012, rx: 0.300, rz: 0.244 },
      { y: 0.79, z: 0.014, rx: 0.314, rz: 0.254 },
      { y: 0.90, z: 0.0,   rx: 0.282, rz: 0.222 },
      { y: 0.98, z: 0.0,   rx: 0.172, rz: 0.152 },
    ],
    28
  );
  const torso = new THREE.Mesh(torsoGeo, armorMat);
  torso.castShadow = true;
  torso.receiveShadow = true;
  upperBody.add(torso);

  // Crimson cloth waist sash peeking between belt and cuirass
  const sashGeo = createLoftedMeshGeometry(
    [
      { y: 0.56, z: 0.002, rx: 0.278, rz: 0.228 },
      { y: 0.62, z: 0.006, rx: 0.286, rz: 0.234 },
    ],
    26
  );
  const waistSash = new THREE.Mesh(sashGeo, scarfMat);
  upperBody.add(waistSash);

  // Sculpted scalloped chestplate relief plates (matching Gothic pointed breastplate on sheet)
  const chestPlateGeo = createLoftedMeshGeometry(
    [
      { y: 0.61, z: 0.012, rx: 0.232, rz: 0.244 },
      { y: 0.70, z: 0.022, rx: 0.282, rz: 0.258 },
      { y: 0.78, z: 0.024, rx: 0.296, rz: 0.264 },
      { y: 0.85, z: 0.014, rx: 0.262, rz: 0.240 },
    ],
    24
  );
  const chestPlate = new THREE.Mesh(chestPlateGeo, trimSteelMat);
  chestPlate.scale.set(0.95, 1.0, 0.96);
  chestPlate.castShadow = true;
  upperBody.add(chestPlate);

  // Central sculpted vertical breastplate ridge
  const chestRidgeGeo = createLoftedMeshGeometry(
    [
      { y: 0.60, rx: 0.022, rz: 0.018 },
      { y: 0.73, rx: 0.032, rz: 0.024 },
      { y: 0.86, rx: 0.024, rz: 0.016 },
    ],
    14
  );
  const chestRidge = new THREE.Mesh(chestRidgeGeo, trimSteelMat);
  chestRidge.position.set(0, 0.0, 0.264);
  upperBody.add(chestRidge);

  // Scalloped gothic waist fauld trim arcs & rivets
  const fauldBandGeo = createLoftedMeshGeometry(
    [
      { y: 0.61, z: 0.008, rx: 0.282, rz: 0.236 },
      { y: 0.64, z: 0.010, rx: 0.289, rz: 0.242 },
    ],
    26
  );
  const fauldBand = new THREE.Mesh(fauldBandGeo, trimSteelMat);
  upperBody.add(fauldBand);
  addRivetRing(upperBody, 0.292, 0.245, 0.626, 7, ironMat, -Math.PI * 0.38, Math.PI * 0.38, 0.012);

  // Riveted gorget upper chest collar
  const gorgetGeo = createLoftedMeshGeometry(
    [
      { y: 0.82, z: 0.012, rx: 0.278, rz: 0.230 },
      { y: 0.89, z: 0.006, rx: 0.246, rz: 0.208 },
      { y: 0.95, z: 0.0,   rx: 0.206, rz: 0.182 },
    ],
    26
  );
  const gorget = new THREE.Mesh(gorgetGeo, trimSteelMat);
  gorget.castShadow = true;
  upperBody.add(gorget);
  addRivetRing(upperBody, 0.268, 0.222, 0.86, 9, ironMat, -Math.PI * 0.42, Math.PI * 0.42, 0.013);

  // Layered Gothic riveted steel pauldrons on both shoulders
  let leftPauldron = null;
  let rightPauldron = null;
  for (const side of [-1, 1]) {
    const pauldronGroup = new THREE.Group();
    pauldronGroup.position.set(side * 0.305, 0.855, 0.0);
    pauldronGroup.rotation.z = side * -0.34;

    const topPlate = new THREE.Mesh(
      new THREE.SphereGeometry(0.182, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.62),
      armorMat
    );
    topPlate.scale.set(1.08, 0.90, 1.06);
    topPlate.castShadow = true;
    topPlate.receiveShadow = true;

    const lowerLame = new THREE.Mesh(
      new THREE.SphereGeometry(0.164, 22, 12, 0, Math.PI * 2, Math.PI * 0.32, Math.PI * 0.34),
      armorMat
    );
    lowerLame.scale.set(1.06, 0.92, 1.04);
    lowerLame.position.y = -0.045;
    lowerLame.castShadow = true;

    const rimBand = new THREE.Mesh(new THREE.TorusGeometry(0.168, 0.022, 12, 24), trimSteelMat);
    rimBand.rotation.x = Math.PI / 2;
    rimBand.position.y = -0.02;

    const lowerRim = new THREE.Mesh(new THREE.TorusGeometry(0.156, 0.014, 10, 22), trimSteelMat);
    lowerRim.rotation.x = Math.PI / 2;
    lowerRim.position.y = -0.085;

    const rivet1 = new THREE.Mesh(createRoundedJointGeometry(0.018, 10, 8), ironMat);
    rivet1.position.set(side * 0.08, 0.06, 0.13);
    const rivet2 = new THREE.Mesh(createRoundedJointGeometry(0.015, 10, 8), ironMat);
    rivet2.position.set(side * 0.11, -0.015, 0.115);

    pauldronGroup.add(topPlate, lowerLame, rimBand, lowerRim, rivet1, rivet2);
    upperBody.add(pauldronGroup);
    if (side === -1) leftPauldron = pauldronGroup;
    else rightPauldron = pauldronGroup;
  }

  // --- Sculpted Crimson Red Scarf / Cowl Collar around neck ---
  const scarfGroup = new THREE.Group();
  scarfGroup.position.set(0, 0.925, 0.01);

  const scarfLowerGeo = createLoftedMeshGeometry(
    [
      { y: -0.065, z: 0.025, rx: 0.238, rz: 0.214 },
      { y: -0.01,  z: 0.018, rx: 0.228, rz: 0.206 },
      { y: 0.055,  z: 0.008, rx: 0.212, rz: 0.194 },
    ],
    26
  );
  const scarfBase = new THREE.Mesh(scarfLowerGeo, scarfMat);
  scarfBase.castShadow = true;
  scarfGroup.add(scarfBase);

  // Draped folded scarf rings for cozy layered crimson cowl silhouette
  for (let i = 0; i < 2; i++) {
    const fold = new THREE.Mesh(
      new THREE.TorusGeometry(0.205 - i * 0.012, 0.044 - i * 0.006, 14, 28),
      i === 0 ? hoodMat : scarfMat
    );
    fold.rotation.x = Math.PI / 2 + (i === 0 ? 0.16 : -0.08);
    fold.scale.set(1.06, 0.96, 0.92);
    fold.position.set(0, 0.018 + i * 0.042, 0.022 - i * 0.006);
    fold.castShadow = true;
    scarfGroup.add(fold);
  }
  upperBody.add(scarfGroup);

  // --- Tattered Crimson Red Cloak draped behind torso ---
  const cloakPivot = new THREE.Group();
  cloakPivot.position.set(0, 0.90, -0.205);

  const cloakCols = 12;
  const cloakRows = 7;
  const cloakPositions = [];
  const cloakUvs = [];
  const cloakIndices = [];

  for (let r = 0; r <= cloakRows; r++) {
    const v = r / cloakRows;
    const width = 0.28 + 0.19 * v;
    const baseY = 0.02 - 0.74 * v;
    const baseZ = 0.01 - 0.22 * v - 0.03 * Math.sin(v * Math.PI);
    for (let c = 0; c <= cloakCols; c++) {
      const u = c / cloakCols;
      const nx = u * 2 - 1;
      const x = nx * width;
      const fold = Math.cos(nx * Math.PI * 2.5) * 0.024 * v;
      // Distinct ragged tattered ranger hem matching character sheet
      const tatter =
        r === cloakRows
          ? Math.sin(u * Math.PI * 7) * 0.052 + Math.cos(u * Math.PI * 4) * 0.026 - (1 - Math.abs(nx)) * 0.055
          : 0;
      const arch = (1 - nx * nx) * 0.032 * (1 - v);
      cloakPositions.push(x, baseY + tatter + arch, baseZ + fold - (1 - nx * nx) * 0.048);
      cloakUvs.push(u, 1 - v);
    }
  }
  for (let r = 0; r < cloakRows; r++) {
    for (let c = 0; c < cloakCols; c++) {
      const a = r * (cloakCols + 1) + c;
      const b = a + 1;
      const d = a + (cloakCols + 1);
      const e = d + 1;
      cloakIndices.push(a, d, e, a, e, b);
    }
  }
  const cloakGeo = new THREE.BufferGeometry();
  cloakGeo.setAttribute('position', new THREE.Float32BufferAttribute(cloakPositions, 3));
  cloakGeo.setAttribute('uv', new THREE.Float32BufferAttribute(cloakUvs, 2));
  cloakGeo.setIndex(cloakIndices);
  cloakGeo.computeVertexNormals();

  const cloakMesh = new THREE.Mesh(cloakGeo, cloakMat);
  cloakMesh.castShadow = true;
  cloakPivot.add(cloakMesh);
  upperBody.add(cloakPivot);

  // --- Leather Quiver strapped diagonally across back (over crimson cloak) ---
  const quiverGroup = new THREE.Group();
  quiverGroup.position.set(0.06, 0.72, -0.325);
  quiverGroup.rotation.z = -0.52;
  quiverGroup.rotation.x = 0.22;

  const quiverBodyGeo = createLoftedMeshGeometry(
    [
      { y: -0.26, rx: 0.072, rz: 0.064 },
      { y: -0.10, rx: 0.088, rz: 0.078 },
      { y: 0.14,  rx: 0.102, rz: 0.090 },
      { y: 0.26,  rx: 0.112, rz: 0.098 },
    ],
    20
  );
  const quiverBody = new THREE.Mesh(quiverBodyGeo, leatherMat);
  quiverBody.castShadow = true;
  quiverGroup.add(quiverBody);

  // Reinforced leather collar & bottom cap on quiver
  const quiverTopRim = new THREE.Mesh(new THREE.TorusGeometry(0.108, 0.018, 10, 22), darkLeatherMat);
  quiverTopRim.rotation.x = Math.PI / 2;
  quiverTopRim.scale.set(1.0, 0.90, 1.0);
  quiverTopRim.position.y = 0.25;
  quiverGroup.add(quiverTopRim);

  const quiverMidBand = new THREE.Mesh(new THREE.TorusGeometry(0.094, 0.014, 8, 22), darkLeatherMat);
  quiverMidBand.rotation.x = Math.PI / 2;
  quiverMidBand.scale.set(1.0, 0.90, 1.0);
  quiverMidBand.position.y = 0.04;
  quiverGroup.add(quiverMidBand);

  const quiverBottomCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.074, 16, 10, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5),
    darkLeatherMat
  );
  quiverBottomCap.scale.set(1.0, 0.65, 0.90);
  quiverBottomCap.position.y = -0.25;
  quiverGroup.add(quiverBottomCap);

  // 6 red-fletched wooden arrows sticking out of the quiver over Filik's right shoulder
  const quiverArrowOffsets = [
    [-0.04, 0.02, 0.06, -0.05],
    [0.0, 0.03, -0.02, 0.04],
    [0.045, 0.015, -0.07, 0.06],
    [-0.03, -0.03, 0.09, 0.02],
    [0.025, -0.025, -0.05, -0.07],
    [0.0, 0.0, 0.03, 0.01],
  ];
  for (const [ax, az, rotZ, rotX] of quiverArrowOffsets) {
    const qArrow = createArrowMesh(arrowShaftMat, fletchMat, trimSteelMat, false);
    // Point arrow tail upward (+Y in quiver space) so red feathers fan out heroically
    qArrow.rotation.x = Math.PI / 2 + rotX;
    qArrow.rotation.z = rotZ;
    qArrow.position.set(ax, 0.54, az);
    qArrow.scale.setScalar(0.76);
    quiverGroup.add(qArrow);
  }
  upperBody.add(quiverGroup);

  // Diagonal leather shoulder cross-strap holding quiver across chest & back
  const crossStrapBack = new THREE.Mesh(new THREE.TorusGeometry(0.282, 0.020, 10, 28), darkLeatherMat);
  crossStrapBack.scale.set(0.95, 1.05, 0.86);
  crossStrapBack.position.set(0, 0.74, -0.02);
  crossStrapBack.rotation.z = 0.68;
  crossStrapBack.rotation.y = Math.PI / 2;
  upperBody.add(crossStrapBack);

  // --- Neck pivot -> Hooded Head (NO helmet!) ---
  const neckPivot = new THREE.Group();
  neckPivot.position.set(0, 0.96, 0.01);
  upperBody.add(neckPivot);

  const head = new THREE.Group();
  head.position.set(0, 0.14, 0.01);
  head.scale.setScalar(0.5);
  neckPivot.add(head);

  // Smooth sculpted inner head / lower face peeking out below hood shadow
  const faceGeo = createLoftedMeshGeometry(
    [
      { y: -0.255, z: 0.02, rx: 0.195, rz: 0.215 }, // Defined jaw / chin
      { y: -0.155, z: 0.03, rx: 0.262, rz: 0.268 }, // Jawline / lower cheeks
      { y: -0.03,  z: 0.02, rx: 0.286, rz: 0.282 }, // Mid face
      { y: 0.12,   z: 0.0,  rx: 0.292, rz: 0.285 }, // Brow / forehead
      { y: 0.28,   z: -0.01, rx: 0.245, rz: 0.245 }, // Upper skull
    ],
    28
  );
  const faceMesh = new THREE.Mesh(faceGeo, skinMat);
  faceMesh.castShadow = true;
  head.add(faceMesh);

  // Subtle sculpted nose bridge peeking right out of the shadow line
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.135, 14), skinMat);
  nose.rotation.x = Math.PI * 0.42;
  nose.scale.set(0.85, 1.0, 0.72);
  nose.position.set(0, -0.055, 0.292);
  head.add(nose);

  // Deep shadow recess over eyes & upper face (matching character sheet!)
  const eyeShadowBand = new THREE.Mesh(
    new THREE.CylinderGeometry(0.298, 0.296, 0.165, 26, 1, true, -Math.PI * 0.44, Math.PI * 0.88),
    faceShadowMat
  );
  eyeShadowBand.position.set(0, 0.055, 0.012);
  head.add(eyeShadowBand);

  // Inner dark hood cavity backing so sides never show light leaks
  const hoodLining = new THREE.Mesh(
    new THREE.SphereGeometry(0.325, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.68),
    faceShadowMat
  );
  hoodLining.rotation.x = -0.25;
  hoodLining.position.set(0, 0.06, -0.03);
  head.add(hoodLining);

  // --- Sculpted Deep Crimson Red Pointed Ranger Hood ---
  const hoodGeo = createLoftedMeshGeometry(
    [
      { y: -0.28, z: -0.04, rx: 0.365, rz: 0.365 },
      { y: -0.10, z: -0.02, rx: 0.392, rz: 0.405 },
      { y: 0.08,  z: -0.01, rx: 0.402, rz: 0.428 },
      { y: 0.24,  z: -0.03, rx: 0.372, rz: 0.415 },
      { y: 0.38,  z: -0.08, rx: 0.302, rz: 0.368 },
      { y: 0.49,  z: -0.14, rx: 0.212, rz: 0.285 },
      { y: 0.56,  z: -0.20, rx: 0.108, rz: 0.155 },
      { y: 0.59,  z: -0.25, rx: 0.036, rz: 0.052 },
    ],
    30
  );
  // Carve the front face opening cleanly inward/forward on the hood outer shell?
  // Even better: build a sculpted open-front hood cowl so the lower face shows crisply
  // while the outer rim hangs dramatically forward over the brow!
  const hoodOpenPos = hoodGeo.getAttribute('position');
  for (let i = 0; i < hoodOpenPos.count; i++) {
    let x = hoodOpenPos.getX(i);
    let y = hoodOpenPos.getY(i);
    let z = hoodOpenPos.getZ(i);
    const frontFactor = Math.max(0, z / 0.42);
    // Pointed draped peak overhanging the brow
    if (y > 0.22 && z > 0.0) {
      z += 0.11 * frontFactor * Math.max(0, 1 - Math.abs(x) * 2.2);
      y += 0.04 * frontFactor * Math.max(0, 1 - Math.abs(x) * 2.6);
    }
    // Pull front face opening back cleanly around cheeks & chin so lower face is unobstructed
    if (y < 0.22 && z > 0.12 && Math.abs(x) < 0.265) {
      const openWeight = (1 - Math.abs(x) / 0.265) * Math.min(1, (0.22 - y) / 0.18);
      z -= openWeight * 0.28;
    }
    // Soft backward droop at rear point
    if (y > 0.34 && z < -0.10) {
      const rearWeight = Math.min(1, (y - 0.34) / 0.25);
      z -= rearWeight * 0.14;
      y -= rearWeight * 0.07;
    }
    hoodOpenPos.setXYZ(i, x, y, z);
  }
  hoodGeo.computeVertexNormals();
  const hoodMesh = new THREE.Mesh(hoodGeo, hoodMat);
  hoodMesh.castShadow = true;
  hoodMesh.receiveShadow = true;
  head.add(hoodMesh);

  // Soft sculpted pointed back tip of the ranger hood
  const hoodPointGeo = createLoftedMeshGeometry(
    [
      { y: 0.0,  rx: 0.185, rz: 0.185 },
      { y: 0.16, rx: 0.125, rz: 0.128 },
      { y: 0.31, rx: 0.056, rz: 0.058 },
      { y: 0.38, rx: 0.016, rz: 0.016 },
    ],
    20
  );
  const hoodPoint = new THREE.Mesh(hoodPointGeo, hoodMat);
  hoodPoint.rotation.x = -Math.PI * 0.56;
  hoodPoint.position.set(0, 0.36, -0.26);
  hoodPoint.castShadow = true;
  head.add(hoodPoint);

  // Front framing hood drape flaps along left/right cheeks for crisp silhouette
  for (const side of [-1, 1]) {
    const flapGeo = createLoftedMeshGeometry(
      [
        { y: -0.28, rx: 0.058, rz: 0.078 },
        { y: -0.10, rx: 0.068, rz: 0.095 },
        { y: 0.12,  rx: 0.062, rz: 0.092 },
        { y: 0.26,  rx: 0.048, rz: 0.072 },
      ],
      16
    );
    const flap = new THREE.Mesh(flapGeo, hoodMat);
    flap.position.set(side * 0.285, -0.01, 0.215);
    flap.rotation.z = side * 0.20;
    flap.rotation.y = side * -0.28;
    flap.castShadow = true;
    head.add(flap);
  }

  // Sculpted peaked front hood brow arch
  const browRim = new THREE.Mesh(
    new THREE.TorusGeometry(0.325, 0.036, 12, 28, Math.PI * 1.15),
    hoodMat
  );
  browRim.rotation.z = -Math.PI * 0.075;
  browRim.rotation.x = 0.28;
  browRim.position.set(0, 0.105, 0.245);
  browRim.castShadow = true;
  head.add(browRim);

  // --- Articulated Arms (exact playerModel.js structure) ---
  const rightArm = createArticulatedArm(
    new THREE.Vector3(0.285, 0.82, 0.02),
    1,
    armorMat,
    trimSteelMat,
    ironMat,
    chainmailMat,
    leatherMat
  );
  // Expose rightArm.shoulderPivot directly as weaponPivot per rig spec
  const rightArmPivot = rightArm.shoulderPivot;
  const rightElbowPivot = rightArm.elbowPivot;
  const rightHandPivot = rightArm.handPivot;
  const leftArm = createArticulatedArm(
    new THREE.Vector3(-0.285, 0.82, 0.02),
    -1,
    armorMat,
    trimSteelMat,
    ironMat,
    chainmailMat,
    leatherMat
  );
  const leftArmPivot = leftArm.shoulderPivot;
  const leftElbowPivot = leftArm.elbowPivot;
  const leftHandPivot = leftArm.handPivot;
  upperBody.add(rightArmPivot, leftArmPivot);

  // --- Curved Wooden Gothic Recurve Bow held in leftHandPivot ---
  // In leftHandPivot local space, when leftArmPivot.rotation.x = -Math.PI/2 (aim straight +Z):
  //   local -Y => world +Z (straight forward toward target!)
  //   local +Z => world +Y (straight up)
  //   local -Z => world -Y (straight down)
  //   local +X => world +X (character's right / draw side)
  const bowGroup = new THREE.Group();
  bowGroup.position.set(0, -0.04, 0.0);
  leftHandPivot.add(bowGroup);

  // Sculpted Gothic recurve bow limbs via smooth CatmullRomCurve3 + TubeGeometry
  const bowCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.12, -0.58),   // Bottom recurve tip (sweeps back toward string)
    new THREE.Vector3(0, -0.01, -0.51),  // Lower recurve knee
    new THREE.Vector3(0, -0.14, -0.34),  // Lower belly forward arc
    new THREE.Vector3(0, -0.06, -0.12),  // Lower riser curve
    new THREE.Vector3(0, -0.02, 0.0),    // Leather grip center
    new THREE.Vector3(0, -0.06, 0.12),   // Upper riser curve
    new THREE.Vector3(0, -0.14, 0.34),   // Upper belly forward arc
    new THREE.Vector3(0, -0.01, 0.51),   // Upper recurve knee
    new THREE.Vector3(0, 0.12, 0.58),    // Top recurve tip
  ]);
  const bowLimbsGeo = new THREE.TubeGeometry(bowCurve, 44, 0.024, 12, false);
  const bowLimbs = new THREE.Mesh(bowLimbsGeo, bowWoodMat);
  bowLimbs.scale.set(0.72, 1.0, 1.0);
  bowLimbs.castShadow = true;
  bowGroup.add(bowLimbs);

  // Steel riser guard collars & limb reinforcement bands
  const gripWrap = new THREE.Mesh(new THREE.CylinderGeometry(0.029, 0.029, 0.15, 14), darkLeatherMat);
  gripWrap.rotation.x = Math.PI / 2;
  gripWrap.position.set(0, -0.02, 0);
  bowGroup.add(gripWrap);

  for (const sz of [-0.11, 0.11]) {
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.028, 0.045, 14), trimSteelMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.set(0, -0.055, sz);
    bowGroup.add(collar);
  }
  for (const sz of [-0.565, 0.565]) {
    const tipCap = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.065, 12), trimSteelMat);
    tipCap.rotation.x = sz > 0 ? Math.PI * 0.15 : -Math.PI * 0.15;
    tipCap.position.set(0, 0.115, sz);
    bowGroup.add(tipCap);
  }

  // Dynamic taut bowstring (2 smooth cylinder segments meeting at movable nock point)
  const bowStringTopAnchor = new THREE.Vector3(0, 0.115, 0.56);
  const bowStringBotAnchor = new THREE.Vector3(0, 0.115, -0.56);
  const bowStringMidPoint = new THREE.Vector3(0, 0.115, 0);

  const stringSegGeo = new THREE.CylinderGeometry(0.006, 0.006, 1.0, 8);
  const bowString = new THREE.Group();
  const stringUpper = new THREE.Mesh(stringSegGeo, bowStringMat);
  const stringLower = new THREE.Mesh(stringSegGeo, bowStringMat);
  bowString.add(stringUpper, stringLower);
  bowGroup.add(bowString);

  // Nocked wooden arrow pointing straight forward (-Y local => +Z world when aiming!)
  const arrow = createArrowMesh(arrowShaftMat, fletchMat, trimSteelMat, true);
  // createArrowMesh points along +Z; rotate around X by +Math.PI/2 so +Z maps to -Y!
  arrow.rotation.x = Math.PI / 2;
  arrow.position.set(0, 0.115, 0.02);
  arrow.visible = false;
  bowGroup.add(arrow);

  function updateBowString(pullAmount) {
    const pull = Math.max(0, Math.min(1, pullAmount));
    // Max draw pulls nock point 0.44 units back toward Filik's right cheek (+Y in bowGroup)
    const pullOffset = pull * 0.44;
    bowStringMidPoint.set(0, 0.115 + pullOffset, 0);
    alignCylinderBetween(stringUpper, bowStringTopAnchor, bowStringMidPoint);
    alignCylinderBetween(stringLower, bowStringBotAnchor, bowStringMidPoint);
    arrow.position.set(0, 0.115 + pullOffset, 0.02);
  }
  updateBowString(0);

  let isArrowNocked = false;
  function setArrowNocked(nocked, pullProgress = 0) {
    isArrowNocked = Boolean(nocked);
    arrow.visible = isArrowNocked;
    updateBowString(isArrowNocked ? pullProgress : 0);
  }

  const flashableMaterials = [armorMat, trimSteelMat, cloakMat, hoodMat, scarfMat];

  return {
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
    leftPauldron,
    rightPauldron,
    leftArmPivot,
    rightArmPivot,
    weaponPivot: rightArmPivot,
    leftElbowPivot,
    rightElbowPivot,
    leftHandPivot,
    rightHandPivot,
    cloakPivot,
    quiverGroup,
    bowGroup,
    bowString,
    arrow,
    setArrowNocked,
    flashableMaterials,
    originalColors: flashableMaterials.map((m) => m.color.clone()),
  };
}

// Reset all rig joints to clean base state before applying animation pose
function resetFilikPose(m) {
  m.body.position.set(0, 0, 0);
  m.body.rotation.set(0, 0, 0);
  m.hips.position.set(0, THIGH_LEN + SHIN_LEN, 0);
  m.hips.rotation.set(0, 0, 0);
  m.spinePivot.rotation.set(0, 0, 0);
  m.upperBody.position.set(0, 0, 0);
  m.neckPivot.rotation.set(0, 0, 0);
  m.leftPauldron.position.y = 0.855;
  m.rightPauldron.position.y = 0.855;
  m.leftPauldron.rotation.set(0, 0, 0.34);
  m.rightPauldron.rotation.set(0, 0, -0.34);
  m.leftLegPivot.rotation.set(0, 0, 0);
  m.rightLegPivot.rotation.set(0, 0, 0);
  m.leftKneePivot.rotation.set(0, 0, 0);
  m.rightKneePivot.rotation.set(0, 0, 0);
  m.leftArmPivot.rotation.order = 'XYZ';
  m.leftArmPivot.rotation.set(0, 0, 0);
  m.leftElbowPivot.rotation.set(0, 0, 0);
  m.leftHandPivot.rotation.set(0, 0, 0);
  m.weaponPivot.rotation.set(0, 0, 0);
  m.rightElbowPivot.rotation.set(0, 0, 0);
  m.rightHandPivot.rotation.set(0, 0, 0);
  m.cloakPivot.rotation.set(0, 0, 0);
}

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

/**
 * Animates Filik across all required combat & locomotion poses (no death animation):
 *   'idle' | 'walk' | 'run' | 'attack' | 'dodge' | 'stagger' | 'cheer'
 */
export function animateFilik(model, anim, t, stridePhase = null) {
  resetFilikPose(model);
  const mode = anim || 'idle';

  if (mode === 'idle') {
    const breath = Math.sin(t * 2.1);
    const sway = Math.sin(t * 1.15);
    const headScan = Math.sin(t * 0.72) * 0.16;

    model.hips.position.y = THIGH_LEN + SHIN_LEN - 0.012 + breath * 0.01;
    model.hips.rotation.y = sway * 0.04;
    model.spinePivot.rotation.x = 0.05 + breath * 0.028;
    model.spinePivot.rotation.y = -sway * 0.045;
    model.neckPivot.rotation.y = headScan;
    model.neckPivot.rotation.x = -0.04 - breath * 0.018;
    model.leftPauldron.position.y = 0.855 + breath * 0.008;
    model.rightPauldron.position.y = 0.855 + breath * 0.008;

    // Slight alert ranger stance with flexed knees
    model.leftLegPivot.rotation.set(-0.08, 0, -0.04);
    model.leftKneePivot.rotation.x = 0.14;
    model.rightLegPivot.rotation.set(0.06, 0, 0.04);
    model.rightKneePivot.rotation.x = 0.09;

    // Relaxed bow carry at left side (matching character sheet!)
    model.leftArmPivot.rotation.set(-0.14 + breath * 0.02, 0.10, -0.14);
    model.leftElbowPivot.rotation.x = -0.34;
    model.leftHandPivot.rotation.set(0.18, 0.12, 0.12);

    // Right arm poised loosely
    model.weaponPivot.rotation.set(-0.06 - breath * 0.02, 0, 0.14);
    model.rightElbowPivot.rotation.x = -0.28 + breath * 0.02;

    model.cloakPivot.rotation.x = 0.08 + Math.sin(t * 1.9) * 0.045;
    model.setArrowNocked(false, 0);
    return;
  }

  if (mode === 'walk') {
    const phase = stridePhase !== null ? stridePhase : t * 6.4;
    const s = Math.sin(phase);
    const c = Math.cos(phase);
    const bob = Math.abs(s) * 0.036;

    model.hips.position.y = THIGH_LEN + SHIN_LEN - 0.018 + bob;
    model.hips.rotation.y = s * 0.13;
    model.hips.rotation.z = c * 0.04;
    model.spinePivot.rotation.x = 0.08 + Math.abs(c) * 0.025;
    model.spinePivot.rotation.y = -s * 0.14;
    model.neckPivot.rotation.y = s * 0.06;
    model.neckPivot.rotation.x = -0.06;

    // Balanced stride with active knee bend on recovery phase
    model.leftLegPivot.rotation.x = s * 0.44;
    model.leftKneePivot.rotation.x = Math.max(0.06, Math.max(0, -c) * 0.62 + 0.08);
    model.rightLegPivot.rotation.x = -s * 0.44;
    model.rightKneePivot.rotation.x = Math.max(0.06, Math.max(0, c) * 0.62 + 0.08);

    // Bow arm held steadier & slightly angled downward
    model.leftArmPivot.rotation.set(-0.22 - s * 0.18, 0.12, -0.16);
    model.leftElbowPivot.rotation.x = -0.38;
    model.leftHandPivot.rotation.set(0.18, 0.10, 0.08);

    // Free draw arm swings opposite left leg
    model.weaponPivot.rotation.set(s * 0.34, 0, 0.14);
    model.rightElbowPivot.rotation.x = -0.36 - Math.max(0, -s) * 0.24;

    model.cloakPivot.rotation.x = 0.18 + Math.abs(s) * 0.10;
    model.setArrowNocked(false, 0);
    return;
  }

  if (mode === 'run') {
    const phase = stridePhase !== null ? stridePhase : t * 11.2;
    const s = Math.sin(phase);
    const c = Math.cos(phase);

    // Match player run body lean, vertical jump, and delayed upper-body bounce
    model.body.rotation.x = 0.12;
    model.body.position.y = Math.abs(s) * 0.048;
    model.upperBody.position.y = Math.abs(Math.sin(phase - 0.38)) * 0.065;

    // Delayed pauldron/shoulder jump & sway on a separate phase from the upper body (matches Player.js)
    const pPhase = phase - 1.1;
    const bounce = Math.abs(Math.sin(pPhase)) * 0.060;
    const sway = Math.sin(pPhase) * 0.022;
    model.leftPauldron.position.y = 0.855 + bounce + sway;
    model.rightPauldron.position.y = 0.855 + bounce - sway;

    model.hips.position.y = THIGH_LEN + SHIN_LEN - 0.025;
    model.hips.rotation.y = s * 0.18;
    model.hips.rotation.z = c * 0.05;
    model.spinePivot.rotation.x = 0.16 + Math.abs(s) * 0.04;
    model.spinePivot.rotation.y = -s * 0.20;
    model.neckPivot.rotation.x = -0.18;
    model.neckPivot.rotation.y = s * 0.08;

    // Athletic running stride with deeper knee drive
    model.leftLegPivot.rotation.x = s * 0.78;
    model.leftKneePivot.rotation.x = Math.max(0.12, Math.max(0, -c) * 1.12 + 0.14);
    model.rightLegPivot.rotation.x = -s * 0.78;
    model.rightKneePivot.rotation.x = Math.max(0.12, Math.max(0, c) * 1.12 + 0.14);

    // Left arm carries bow tucked close & slightly forward while sprinting
    model.leftArmPivot.rotation.set(-0.36 - s * 0.28, 0.16, -0.20);
    model.leftElbowPivot.rotation.x = -0.68;
    model.leftHandPivot.rotation.set(0.24, 0.18, 0.12);

    // Pumping right arm
    model.weaponPivot.rotation.set(s * 0.64 - 0.12, 0, 0.16);
    model.rightElbowPivot.rotation.x = -0.88 - Math.max(0, -s) * 0.34;

    model.cloakPivot.rotation.x = 0.44 + Math.sin(phase * 2) * 0.09;
    model.setArrowNocked(false, 0);
    return;
  }

  if (mode === 'attack') {
    // Realistic archer draw -> aim -> release -> follow-through cycle (1.85s)
    const cycle = (t % 1.85) / 1.85;
    const raiseIn = smoothstep(0.0, 0.22, cycle);
    const drawAmt = smoothstep(0.22, 0.60, cycle);
    const release = smoothstep(0.75, 0.79, cycle);
    const recover = smoothstep(0.84, 1.0, cycle);

    const stance = raiseIn * (1 - recover);
    const pull = drawAmt * (1 - release);
    const recoil = release * (1 - recover);
    const holdShake = cycle > 0.58 && cycle < 0.76 ? Math.sin(t * 48) * 0.008 : 0;

    // Slight athletic side-on stance while keeping eyes & bow locked dead straight (+Z)
    model.hips.position.y = THIGH_LEN + SHIN_LEN - 0.032 * stance;
    model.hips.rotation.y = 0.20 * stance;
    model.spinePivot.rotation.y = 0.42 * stance - recoil * 0.05;
    model.spinePivot.rotation.x = 0.03 * stance - recoil * 0.04;
    model.neckPivot.rotation.y = -(model.hips.rotation.y + model.spinePivot.rotation.y);
    model.neckPivot.rotation.x = -0.03 * stance + holdShake * 0.6;

    // Braced legs
    model.leftLegPivot.rotation.set(-0.22 * stance, 0, -0.08 * stance);
    model.leftKneePivot.rotation.x = 0.28 * stance;
    model.rightLegPivot.rotation.set(0.20 * stance, 0, 0.08 * stance);
    model.rightKneePivot.rotation.x = 0.22 * stance;

    // YXZ order so vertical counter-yaw runs BEFORE X pitch:
    // left bow arm stays perfectly vertical & aims the bow straight forward (+Z)!
    const bowYaw = -(model.hips.rotation.y + model.spinePivot.rotation.y);
    model.leftArmPivot.rotation.order = 'YXZ';
    model.leftArmPivot.rotation.set(
      lerp(-0.14, -Math.PI / 2 + holdShake, stance) - recoil * 0.05,
      lerp(0.10, bowYaw, stance),
      lerp(-0.14, 0.0, stance)
    );
    model.leftElbowPivot.rotation.x = lerp(-0.34, -0.02, stance);
    model.leftHandPivot.rotation.set(lerp(0.18, 0.0, stance), lerp(0.12, 0.0, stance), lerp(0.12, 0.0, stance));

    // Update bowstring & arrow nock position BEFORE solving right-hand IK
    // Use a 0.26 max draw so the bowstring stops cleanly in front of the chestplate, never inside it
    const nocked = cycle >= 0.08 && cycle < 0.76;
    const drawScale = nocked ? pull * 0.58 : 0;
    model.setArrowNocked(nocked, drawScale);

    // Compute exact bowstring nock point in upperBody local space so the right draw hand touches the string
    model.root.updateMatrixWorld(true);
    const nockLocal = new THREE.Vector3(0, 0.115 + drawScale * 0.44, 0);
    const nockWorld = nockLocal.applyMatrix4(model.bowGroup.matrixWorld);
    const nockInUpper = model.upperBody.worldToLocal(nockWorld.clone());

    // Keep the hand cleanly outside the chestplate front surface (z ≈ 0.254)
    nockInUpper.z = Math.max(0.31, nockInUpper.z);
    nockInUpper.x = Math.max(0.08, nockInUpper.x);

    // After release, pull hand slightly back & right in follow-through
    if (recoil > 0.001) {
      nockInUpper.z += recoil * 0.02;
      nockInUpper.x += recoil * 0.14;
    }

    // Blend between relaxed rest hand and the bowstring nock point
    const gripBlend = Math.min(1, stance * 1.15);
    const restRightHand = new THREE.Vector3(0.36, 0.18, 0.14);
    const targetHand = restRightHand.lerp(nockInUpper, gripBlend);

    // Analytical 2-bone IK for right arm (shoulder -> elbow -> hand touching bowstring)
    const shoulder = model.weaponPivot.position;
    const delta = new THREE.Vector3().subVectors(targetHand, shoulder);
    const rawDist = delta.length();
    if (rawDist > 0.001) {
      const minReach = Math.abs(UPPER_ARM_LEN - FOREARM_LEN) + 0.04;
      const maxReach = UPPER_ARM_LEN + FOREARM_LEN - 0.005;
      const dist = Math.max(minReach, Math.min(maxReach, rawDist));
      const u = delta.clone().divideScalar(rawDist);

      const cosA = Math.max(-1, Math.min(1, (UPPER_ARM_LEN * UPPER_ARM_LEN + dist * dist - FOREARM_LEN * FOREARM_LEN) / (2 * UPPER_ARM_LEN * dist)));
      const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));
      const cosB = Math.max(-1, Math.min(1, (UPPER_ARM_LEN * UPPER_ARM_LEN + FOREARM_LEN * FOREARM_LEN - dist * dist) / (2 * UPPER_ARM_LEN * FOREARM_LEN)));
      const elbowBend = Math.PI - Math.acos(cosB);

      // Archer draw elbow points wide right (+X) and slightly up so arm clears the chestplate
      const pole = new THREE.Vector3(1.0, 0.24, -0.10).normalize();
      const bendDir = pole.clone().addScaledVector(u, -pole.dot(u));
      if (bendDir.lengthSq() < 0.0001) bendDir.set(1, 0, 0);
      else bendDir.normalize();

      const dir1 = u.clone().multiplyScalar(cosA).addScaledVector(bendDir, sinA).normalize();
      const dir2 = u.clone().multiplyScalar(dist).addScaledVector(dir1, -UPPER_ARM_LEN).normalize();

      const yAxis = dir1.clone().negate();
      const zAxis = dir2.clone().addScaledVector(dir1, -dir2.dot(dir1));
      if (zAxis.lengthSq() < 0.0001) zAxis.copy(bendDir).negate();
      else zAxis.normalize();
      const xAxis = new THREE.Vector3().crossVectors(yAxis, zAxis).normalize();
      zAxis.crossVectors(xAxis, yAxis).normalize();

      const basis = new THREE.Matrix4().makeBasis(xAxis, yAxis, zAxis);
      model.weaponPivot.quaternion.setFromRotationMatrix(basis);
      model.rightElbowPivot.rotation.set(-elbowBend, 0, 0);
      model.rightHandPivot.rotation.set(0, 0, 0);
    }

    model.cloakPivot.rotation.x = 0.10 + 0.08 * stance + recoil * 0.12;
    model.cloakPivot.rotation.y = -0.18 * stance;
    return;
  }

  if (mode === 'dodge') {
    const cycle = (t % 0.85) / 0.85;
    const arc = Math.sin(cycle * Math.PI);

    // Directionless in-place evasive hop (movement direction is driven externally)
    model.body.position.set(0, arc * 0.20, 0);
    model.hips.position.y = THIGH_LEN + SHIN_LEN - 0.10 * arc;
    model.hips.rotation.y = 0;
    model.hips.rotation.z = 0;
    model.spinePivot.rotation.x = 0.36 * arc;
    model.spinePivot.rotation.z = 0;
    model.neckPivot.rotation.x = -0.26 * arc;

    // Symmetrical agile tucked knees
    model.leftLegPivot.rotation.x = -0.56 * arc;
    model.leftKneePivot.rotation.x = 0.96 * arc;
    model.rightLegPivot.rotation.x = -0.56 * arc;
    model.rightKneePivot.rotation.x = 0.96 * arc;

    // Arms tucked protectively close (no side bias)
    model.leftArmPivot.rotation.set(-0.56 * arc, 0.16, -0.34 * arc - 0.14);
    model.leftElbowPivot.rotation.x = -0.92 * arc - 0.30;
    model.weaponPivot.rotation.set(-0.56 * arc, -0.16, 0.34 * arc + 0.14);
    model.rightElbowPivot.rotation.x = -0.92 * arc - 0.30;

    // Flowing cloak straight behind
    model.cloakPivot.rotation.x = 0.56 * arc + 0.10;
    model.cloakPivot.rotation.z = 0;
    model.setArrowNocked(false, 0);
    return;
  }

  if (mode === 'stagger') {
    const cycle = (t % 0.9) / 0.9;
    const hit = Math.sin(cycle * Math.PI);
    const snap = Math.pow(hit, 0.65);

    // Recoil snapping spine & head back
    model.body.position.z = -0.10 * snap;
    model.hips.position.y = THIGH_LEN + SHIN_LEN - 0.055 * snap;
    model.spinePivot.rotation.x = -0.38 * snap;
    model.spinePivot.rotation.y = -0.18 * snap;
    model.neckPivot.rotation.x = -0.26 * snap;

    // Braced knee stance catching balance
    model.leftLegPivot.rotation.set(-0.32 * snap, 0, -0.10 * snap);
    model.leftKneePivot.rotation.x = 0.42 * snap;
    model.rightLegPivot.rotation.set(0.24 * snap, 0, 0.08 * snap);
    model.rightKneePivot.rotation.x = 0.28 * snap;

    // Raised guard arm + dipped bow arm
    model.leftArmPivot.rotation.set(-0.38 * snap - 0.12, 0.16, -0.34 * snap - 0.12);
    model.leftElbowPivot.rotation.x = -0.58 * snap - 0.30;
    model.weaponPivot.rotation.set(-1.12 * snap, -0.25 * snap, 0.48 * snap + 0.12);
    model.rightElbowPivot.rotation.x = -1.25 * snap - 0.25;

    model.cloakPivot.rotation.x = -0.10 * snap + 0.14;
    model.setArrowNocked(false, 0);
    return;
  }

  if (mode === 'cheer') {
    const hop = Math.abs(Math.sin(t * 5.6));
    const wave = Math.sin(t * 5.6);
    const kneeFlex = Math.max(0, 1 - hop * 1.45);

    model.body.position.y = hop * 0.16;
    model.hips.position.y = THIGH_LEN + SHIN_LEN - kneeFlex * 0.055;
    model.spinePivot.rotation.x = -0.10 - hop * 0.08;
    model.spinePivot.rotation.y = wave * 0.10;
    model.neckPivot.rotation.x = -0.16;

    model.leftLegPivot.rotation.x = -0.12 * kneeFlex - hop * 0.14;
    model.leftKneePivot.rotation.x = 0.28 * kneeFlex + hop * 0.24;
    model.rightLegPivot.rotation.x = -0.10 * kneeFlex - hop * 0.12;
    model.rightKneePivot.rotation.x = 0.26 * kneeFlex + hop * 0.22;

    // Bow raised high in triumph!
    model.leftArmPivot.rotation.set(-2.35 + wave * 0.16, 0.18, -0.28);
    model.leftElbowPivot.rotation.x = -0.28;
    model.leftHandPivot.rotation.set(0.15, 0.0, 0.0);

    // Right fist pumping overhead!
    model.weaponPivot.rotation.set(-2.20 - wave * 0.24, -0.14, 0.34);
    model.rightElbowPivot.rotation.x = -0.68 + wave * 0.36;

    model.cloakPivot.rotation.x = 0.18 + hop * 0.24;
    model.setArrowNocked(false, 0);
  }
}
