import * as THREE from 'three';
import { PLAYER } from '../config.js';
import { cloneTiledTexture } from '../textures.js';
import { createLoftedMeshGeometry } from './lowPolyMesh.js';

const UPPER_ARM_LEN = 0.33;
const FOREARM_LEN = 0.34;
const THIGH_LEN = 0.29;
const SHIN_LEN = 0.30;

// Procedural texture for the greathelm's perforated cheek breathing holes
function createFaceplateTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#b4aea6';
  ctx.fillRect(0, 0, 256, 128);

  // Subtle gritty speckle for worn Gothic steel
  for (let i = 0; i < 650; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 128;
    const s = 1 + Math.random() * 2.5;
    ctx.fillStyle = Math.random() < 0.5 ? 'rgba(40,36,34,0.12)' : 'rgba(240,235,225,0.08)';
    ctx.fillRect(x, y, s, s);
  }

  // Dark breathing holes arranged on both cheeks (avoiding center vertical ridge)
  ctx.fillStyle = '#181414';
  const rows = [
    { y: 38, xs: [28, 52, 76, 180, 204, 228], r: 5.5 },
    { y: 62, xs: [20, 44, 68, 92, 164, 188, 212, 236], r: 5.5 },
    { y: 86, xs: [32, 56, 80, 176, 200, 224], r: 5.2 },
    { y: 108, xs: [46, 70, 186, 210], r: 4.5 },
  ];
  for (const row of rows) {
    for (const x of row.xs) {
      ctx.beginPath();
      ctx.arc(x, row.y, row.r, 0, Math.PI * 2);
      ctx.fill();
      // Tiny inner bevel highlight
      ctx.strokeStyle = 'rgba(220,215,205,0.22)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// Smooth articulated arm: Shoulder pivot -> Upper Arm -> Elbow pivot -> Forearm -> Hand/Wrist
function createArticulatedArm(shoulderPos, side, armorMat, trimSteelMat, ironMat, leatherMat) {
  const shoulderPivot = new THREE.Group();
  shoulderPivot.position.copy(shoulderPos);

  // Smooth shoulder ball cap inside pauldron (prevents any gap at extreme angles)
  const shoulderCap = new THREE.Mesh(new THREE.SphereGeometry(0.095, 20, 14), ironMat);
  shoulderCap.castShadow = true;
  shoulderPivot.add(shoulderCap);

  // Smooth lofted upper arm (bicep / rerebrace) from shoulder (0) to elbow (-UPPER_ARM_LEN)
  const upperArmGeo = createLoftedMeshGeometry(
    [
      { y: -UPPER_ARM_LEN, rx: 0.072, rz: 0.074 },
      { y: -UPPER_ARM_LEN * 0.65, rx: 0.084, rz: 0.084 },
      { y: -UPPER_ARM_LEN * 0.30, rx: 0.094, rz: 0.094 },
      { y: -0.02, rx: 0.096, rz: 0.096 },
    ],
    20
  );
  const upperArmMesh = new THREE.Mesh(upperArmGeo, armorMat);
  upperArmMesh.castShadow = true;
  upperArmMesh.receiveShadow = true;
  shoulderPivot.add(upperArmMesh);

  // Elbow pivot at the end of the upper arm
  const elbowPivot = new THREE.Group();
  elbowPivot.position.set(0, -UPPER_ARM_LEN, 0);
  shoulderPivot.add(elbowPivot);

  // Smooth elbow joint cap (eliminates gap at any elbow bend angle)
  const elbowCap = new THREE.Mesh(new THREE.SphereGeometry(0.076, 18, 14), ironMat);
  elbowCap.castShadow = true;
  elbowPivot.add(elbowCap);

  // Sculpted Gothic elbow couter (guard) on the outer/back side
  const couter = new THREE.Mesh(
    new THREE.SphereGeometry(0.082, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.62),
    trimSteelMat
  );
  couter.rotation.x = -Math.PI * 0.55;
  couter.rotation.z = side * 0.25;
  couter.position.set(side * 0.012, 0.0, -0.018);
  couter.castShadow = true;
  elbowPivot.add(couter);

  const elbowStrap = new THREE.Mesh(new THREE.TorusGeometry(0.076, 0.012, 10, 20), leatherMat);
  elbowStrap.rotation.x = Math.PI / 2;
  elbowStrap.position.y = -0.015;
  elbowPivot.add(elbowStrap);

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

  // Armored vambrace cuff around lower forearm
  const cuffGeo = createLoftedMeshGeometry(
    [
      { y: -FOREARM_LEN + 0.02, rx: 0.069, rz: 0.069 },
      { y: -FOREARM_LEN * 0.42, rx: 0.087, rz: 0.085 },
    ],
    20
  );
  const cuffMesh = new THREE.Mesh(cuffGeo, trimSteelMat);
  cuffMesh.castShadow = true;
  elbowPivot.add(cuffMesh);

  // Wrist / hand pivot at the end of the forearm
  const handPivot = new THREE.Group();
  handPivot.position.set(0, -FOREARM_LEN, 0);
  elbowPivot.add(handPivot);

  // Smooth sculpted gauntleted fist
  const wristBall = new THREE.Mesh(new THREE.SphereGeometry(0.060, 14, 12), leatherMat);
  handPivot.add(wristBall);

  const fist = new THREE.Mesh(new THREE.SphereGeometry(0.076, 18, 14), leatherMat);
  fist.scale.set(1.02, 0.92, 1.08);
  fist.position.y = -0.028;
  fist.castShadow = true;
  handPivot.add(fist);

  const knuckleGuard = new THREE.Mesh(
    new THREE.SphereGeometry(0.078, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.48),
    trimSteelMat
  );
  knuckleGuard.rotation.x = Math.PI * 0.52;
  knuckleGuard.scale.set(1.04, 0.95, 0.72);
  knuckleGuard.position.set(0, -0.028, 0.014);
  handPivot.add(knuckleGuard);

  return { shoulderPivot, elbowPivot, handPivot };
}

// Smooth articulated leg: Hip pivot -> Thigh -> Knee pivot -> Shin/Greave -> Boot/Foot
function createArticulatedLeg(hipPos, armorMat, trimSteelMat, ironMat, leatherMat) {
  const hipPivot = new THREE.Group();
  hipPivot.position.copy(hipPos);

  // Smooth hip joint ball cap (inside skirt/fauld, prevents any gap at any stride angle)
  const hipCap = new THREE.Mesh(new THREE.SphereGeometry(0.105, 20, 14), ironMat);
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

  // Knee pivot at bottom of thigh (world y = 0.40 - 0.195 = 0.205)
  const kneePivot = new THREE.Group();
  kneePivot.position.set(0, -THIGH_LEN, 0);
  hipPivot.add(kneePivot);

  // Smooth spherical knee joint cap (eliminates any gap when knee bends back)
  const kneeCap = new THREE.Mesh(new THREE.SphereGeometry(0.096, 18, 14), ironMat);
  kneeCap.castShadow = true;
  kneePivot.add(kneeCap);

  // Smooth domed steel knee poleyn
  const kneeGuard = new THREE.Mesh(
    new THREE.SphereGeometry(0.086, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.58),
    trimSteelMat
  );
  kneeGuard.rotation.x = Math.PI / 2;
  kneeGuard.scale.set(1.04, 0.96, 0.78);
  kneeGuard.position.set(0, 0.01, 0.048);
  kneeGuard.castShadow = true;
  kneePivot.add(kneeGuard);

  const kneeRim = new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.012, 10, 20), ironMat);
  kneeRim.position.set(0, 0.01, 0.056);
  kneePivot.add(kneeRim);

  // Smooth lofted shin/greave & boot from knee (0) down to ground (-SHIN_LEN)
  const shinGeo = createLoftedMeshGeometry(
    [
      { y: -SHIN_LEN,        z: 0.08, rx: 0.114, rz: 0.178 },  // Wide sturdy boot sole
      { y: -SHIN_LEN + 0.08, z: 0.06, rx: 0.110, rz: 0.162 },  // Rounded boot vamp
      { y: -SHIN_LEN * 0.62, z: 0.0,  rx: 0.092, rz: 0.102 },  // Ankle cuff
      { y: -SHIN_LEN * 0.30, z: 0.0,  rx: 0.098, rz: 0.104 },  // Mid greave / calf
      { y: -0.01,            z: 0.0,  rx: 0.098, rz: 0.102 },  // Upper greave
    ],
    24
  );
  const shinMesh = new THREE.Mesh(shinGeo, armorMat);
  shinMesh.castShadow = true;
  shinMesh.receiveShadow = true;
  kneePivot.add(shinMesh);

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

// Helper to place smooth domed decorative rivets along a circular arc
function addRivetRing(parent, radius, y, count, mat, startAngle = 0, endAngle = Math.PI * 2, rivetR = 0.017) {
  const geo = new THREE.SphereGeometry(rivetR, 10, 8);
  const full = Math.abs(endAngle - startAngle) >= Math.PI * 1.99;
  const steps = full ? count : count - 1;
  for (let i = 0; i < count; i++) {
    const t = steps > 0 ? i / steps : 0;
    const a = startAngle + (endAngle - startAngle) * t;
    const r = new THREE.Mesh(geo, mat);
    r.position.set(Math.sin(a) * radius, y, Math.cos(a) * radius);
    parent.add(r);
  }
}

// Create a smooth rounded rectangular bevelled buckle shape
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

// Smooth articulated chibi-Gothic knight facing +Z so mesh.rotation.y = Math.atan2(dx, dz)
export function createPlayerModel(textures) {
  const root = new THREE.Group();

  // Smooth shading across all curved armor, body, cloth, helmet, iron, and leather materials
  const armorMat = new THREE.MeshStandardMaterial({
    map: cloneTiledTexture(textures.heroArmor, 1.5, 1.5),
    roughness: 0.44,
    metalness: 0.46,
    color: new THREE.Color('#d6d0c6'),
    emissive: new THREE.Color('#22201d'),
    emissiveIntensity: 0.25,
  });

  const trimSteelMat = new THREE.MeshStandardMaterial({
    map: cloneTiledTexture(textures.rustedBlade, 1.2, 1.2),
    roughness: 0.38,
    metalness: 0.56,
    color: new THREE.Color('#dfd9ce'),
    emissive: new THREE.Color('#262320'),
    emissiveIntensity: 0.22,
  });

  const faceplateMat = new THREE.MeshStandardMaterial({
    map: createFaceplateTexture(),
    roughness: 0.44,
    metalness: 0.44,
    color: new THREE.Color('#d8d2c8'),
  });

  const cloakMat = new THREE.MeshStandardMaterial({
    map: cloneTiledTexture(textures.cloakCrimson, 1.2, 1.5),
    roughness: 0.86,
    metalness: 0.04,
    color: new THREE.Color('#c83b36'),
    side: THREE.DoubleSide,
  });

  // Crisp faceted steel strictly for the sharp sword blade planes
  const bladeMat = new THREE.MeshStandardMaterial({
    map: cloneTiledTexture(textures.rustedBlade, 1, 2.2),
    roughness: 0.32,
    metalness: 0.74,
    color: new THREE.Color('#ece6dc'),
    flatShading: true,
  });

  const ironMat = new THREE.MeshStandardMaterial({
    map: cloneTiledTexture(textures.rustedBlade, 1, 1),
    roughness: 0.46,
    metalness: 0.60,
    color: new THREE.Color('#8a8278'),
  });

  const leatherMat = new THREE.MeshStandardMaterial({
    map: cloneTiledTexture(textures.woodIron, 1, 1),
    roughness: 0.86,
    metalness: 0.08,
    color: new THREE.Color('#6a4c38'),
  });

  // Ground contact shadow
  const shadowDisc = new THREE.Mesh(
    new THREE.CircleGeometry(PLAYER.radius * 1.22, 32),
    new THREE.MeshBasicMaterial({ color: 0x050404, transparent: true, opacity: 0.48 })
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.002;
  root.add(shadowDisc);

  // Faint auto-attack reach ring
  const rangeRingMat = new THREE.MeshBasicMaterial({
    color: 0xd9b36c,
    transparent: true,
    opacity: 0.08,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const rangeRing = new THREE.Mesh(
    new THREE.RingGeometry(PLAYER.attackRange - 0.05, PLAYER.attackRange, 48),
    rangeRingMat
  );
  rangeRing.rotation.x = -Math.PI / 2;
  rangeRing.position.y = 0.004;
  root.add(rangeRing);

  // Body pivot for walk bob, dash lean, recoil & death fall
  const body = new THREE.Group();
  root.add(body);

  // --- Hierarchical rig: hips/pelvis -> spinePivot -> upperBody/chest -> neckPivot -> head ---
  const hips = new THREE.Group();
  hips.position.set(0, THIGH_LEN + SHIN_LEN, 0);
  body.add(hips);

  // Articulated legs mounted on hips/pelvis (world y = THIGH_LEN + SHIN_LEN = 0.59, same height as Filik)
  const leftLeg = createArticulatedLeg(new THREE.Vector3(-0.165, 0, 0), armorMat, trimSteelMat, ironMat, leatherMat);
  const rightLeg = createArticulatedLeg(new THREE.Vector3(0.165, 0, 0), armorMat, trimSteelMat, ironMat, leatherMat);
  const leftLegPivot = leftLeg.hipPivot;
  const rightLegPivot = rightLeg.hipPivot;
  const leftKneePivot = leftLeg.kneePivot;
  const rightKneePivot = rightLeg.kneePivot;
  hips.add(leftLegPivot, rightLegPivot);

  // Pelvis-attached armor skirt, belt, straps, pouch & lantern (offset so local coords match original body space)
  const pelvisDecor = new THREE.Group();
  pelvisDecor.position.set(0, -0.40, 0);
  hips.add(pelvisDecor);

  // Lower flared crimson tunic skirt under belt
  const skirtGeo = createLoftedMeshGeometry(
    [
      { y: 0.34, z: 0.0, rx: 0.30, rz: 0.25 },
      { y: 0.44, z: 0.0, rx: 0.275, rz: 0.23 },
      { y: 0.54, z: 0.0, rx: 0.265, rz: 0.222 },
    ],
    28
  );
  const skirt = new THREE.Mesh(skirtGeo, cloakMat);
  skirt.castShadow = true;
  skirt.receiveShadow = true;
  pelvisDecor.add(skirt);

  // Scalloped steel-trimmed bottom hem/fauld around the crimson tunic skirt
  const hemBandGeo = createLoftedMeshGeometry(
    [
      { y: 0.27, z: 0.0, rx: 0.34, rz: 0.28 },
      { y: 0.36, z: 0.0, rx: 0.31, rz: 0.255 },
    ],
    28
  );
  const hemBand = new THREE.Mesh(hemBandGeo, trimSteelMat);
  hemBand.castShadow = true;
  pelvisDecor.add(hemBand);
  {
    const hemRivetGeo = new THREE.SphereGeometry(0.015, 10, 8);
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      const r = new THREE.Mesh(hemRivetGeo, ironMat);
      r.position.set(Math.sin(a) * 0.326, 0.315, Math.cos(a) * 0.268);
      pelvisDecor.add(r);
    }
  }

  // Thick leather belt with rounded bevelled buckle & side pouch
  const beltGeo = createLoftedMeshGeometry(
    [
      { y: 0.50, z: 0.0, rx: 0.292, rz: 0.244 },
      { y: 0.59, z: 0.0, rx: 0.292, rz: 0.244 },
    ],
    28
  );
  const belt = new THREE.Mesh(beltGeo, leatherMat);
  belt.castShadow = true;
  pelvisDecor.add(belt);

  const buckleFrame = new THREE.Mesh(createBuckleGeometry(0.125, 0.098, 0.018, 0.032), trimSteelMat);
  buckleFrame.position.set(0, 0.545, 0.242);
  pelvisDecor.add(buckleFrame);

  const buckleInner = new THREE.Mesh(createBuckleGeometry(0.068, 0.050, 0.010, 0.036), leatherMat);
  buckleInner.position.set(0, 0.545, 0.244);
  pelvisDecor.add(buckleInner);

  // Smooth rounded hanging leather belt straps (front-left & front-right)
  const strapGeo = createLoftedMeshGeometry(
    [
      { y: -0.10, rx: 0.022, rz: 0.012 },
      { y: -0.07, rx: 0.028, rz: 0.014 },
      { y: 0.08, rx: 0.028, rz: 0.014 },
      { y: 0.10, rx: 0.024, rz: 0.012 },
    ],
    14
  );
  for (const side of [-1, 1]) {
    const strap = new THREE.Mesh(strapGeo, leatherMat);
    strap.position.set(side * 0.125, 0.41, 0.245);
    strap.rotation.z = side * 0.12;
    strap.rotation.x = -0.14;
    pelvisDecor.add(strap);
  }

  // Smooth sculpted leather belt pouch on knight's right hip
  const pouch = new THREE.Mesh(new THREE.SphereGeometry(0.076, 18, 14), leatherMat);
  pouch.scale.set(0.84, 1.0, 1.05);
  pouch.position.set(0.30, 0.49, 0.05);
  pouch.castShadow = true;
  pelvisDecor.add(pouch);

  const pouchFlap = new THREE.Mesh(
    new THREE.SphereGeometry(0.078, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.42),
    ironMat
  );
  pouchFlap.scale.set(0.86, 0.85, 1.08);
  pouchFlap.position.set(0.30, 0.505, 0.05);
  pelvisDecor.add(pouchFlap);

  // --- Hip-mounted gothic iron lantern on knight's left belt ---
  const lanternHook = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.12, 12), ironMat);
  lanternHook.rotation.z = Math.PI / 2;
  lanternHook.position.set(-0.29, 0.54, 0.08);
  pelvisDecor.add(lanternHook);

  const lanternPivot = new THREE.Group();
  lanternPivot.position.set(-0.35, 0.53, 0.11);

  const lanternCap = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.09, 16), ironMat);
  lanternCap.position.y = -0.06;
  lanternCap.castShadow = true;
  lanternPivot.add(lanternCap);

  const lanternBase = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.04, 16), ironMat);
  lanternBase.position.y = -0.25;
  lanternBase.castShadow = true;
  lanternPivot.add(lanternBase);

  const lanternCoreMat = new THREE.MeshStandardMaterial({
    color: 0xffcf7a,
    emissive: new THREE.Color(0xff9d3b),
    emissiveIntensity: 1.7,
    roughness: 0.3,
    metalness: 0.05,
    transparent: true,
    opacity: 0.94,
  });
  const lanternCore = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.15, 16), lanternCoreMat);
  lanternCore.position.y = -0.16;
  lanternPivot.add(lanternCore);

  for (let i = 0; i < 4; i++) {
    const angle = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.16, 8), ironMat);
    strut.position.set(Math.cos(angle) * 0.066, -0.16, Math.sin(angle) * 0.066);
    lanternPivot.add(strut);
  }

  const lanternFlameMat = new THREE.MeshBasicMaterial({
    color: 0xffe6a3,
    transparent: true,
    opacity: 0.95,
  });
  const lanternFlame = new THREE.Mesh(new THREE.SphereGeometry(0.036, 12, 10), lanternFlameMat);
  lanternFlame.scale.set(0.85, 1.35, 0.85);
  lanternFlame.position.y = -0.16;
  lanternPivot.add(lanternFlame);

  pelvisDecor.add(lanternPivot);

  // --- Spine/Waist pivot at world y = 0.54 (child of hips at y = 0.40) ---
  const spinePivot = new THREE.Group();
  spinePivot.position.set(0, 0.14, 0);
  hips.add(spinePivot);

  // Offset so upperBody rests at local (0, 0, 0) for full sandbox.js compatibility
  const spineOffset = new THREE.Group();
  spineOffset.position.set(0, -0.54, 0);
  spinePivot.add(spineOffset);

  const upperBody = new THREE.Group();
  spineOffset.add(upperBody);

  // --- Smooth upper torso cuirass / surcoat ---
  const torsoGeo = createLoftedMeshGeometry(
    [
      { y: 0.50, z: 0.0,  rx: 0.258, rz: 0.218 }, // Waist overlap tucked inside belt
      { y: 0.58, z: 0.0,  rx: 0.270, rz: 0.222 }, // Lower ribs
      { y: 0.70, z: 0.008, rx: 0.298, rz: 0.240 }, // Mid chest
      { y: 0.79, z: 0.01, rx: 0.312, rz: 0.250 }, // Broad compact chest
      { y: 0.90, z: 0.0,  rx: 0.280, rz: 0.220 }, // Shoulders
      { y: 0.98, z: 0.0,  rx: 0.170, rz: 0.150 }, // Neck collar
    ],
    28
  );
  const torso = new THREE.Mesh(torsoGeo, cloakMat);
  torso.castShadow = true;
  torso.receiveShadow = true;
  upperBody.add(torso);

  // Riveted smooth steel gorget collar around neck/chest top
  const gorgetGeo = createLoftedMeshGeometry(
    [
      { y: 0.80, z: 0.01, rx: 0.285, rz: 0.235 },
      { y: 0.87, z: 0.005, rx: 0.252, rz: 0.212 },
      { y: 0.93, z: 0.0,  rx: 0.210, rz: 0.185 },
      { y: 0.99, z: 0.0,  rx: 0.185, rz: 0.165 },
    ],
    28
  );
  const gorget = new THREE.Mesh(gorgetGeo, trimSteelMat);
  gorget.castShadow = true;
  upperBody.add(gorget);
  addRivetRing(upperBody, 0.272, 0.85, 9, ironMat, -Math.PI * 0.42, Math.PI * 0.42, 0.014);

  // Layered smooth riveted gothic pauldrons on both shoulders
  let leftPauldron = null;
  let rightPauldron = null;
  for (const side of [-1, 1]) {
    const pauldronGroup = new THREE.Group();
    pauldronGroup.position.set(side * 0.305, 0.855, 0.0);
    pauldronGroup.rotation.z = side * -0.34;

    const topPlate = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.62),
      armorMat
    );
    topPlate.scale.set(1.08, 0.9, 1.05);
    topPlate.castShadow = true;
    topPlate.receiveShadow = true;

    const lowerLame = new THREE.Mesh(
      new THREE.SphereGeometry(0.162, 22, 12, 0, Math.PI * 2, Math.PI * 0.32, Math.PI * 0.34),
      armorMat
    );
    lowerLame.scale.set(1.05, 0.92, 1.04);
    lowerLame.position.y = -0.045;
    lowerLame.castShadow = true;

    const rimBand = new THREE.Mesh(new THREE.TorusGeometry(0.166, 0.022, 12, 24), trimSteelMat);
    rimBand.rotation.x = Math.PI / 2;
    rimBand.position.y = -0.02;

    const rivet = new THREE.Mesh(new THREE.SphereGeometry(0.020, 10, 8), ironMat);
    rivet.position.set(side * 0.08, 0.06, 0.13);

    pauldronGroup.add(topPlate, lowerLame, rimBand, rivet);
    upperBody.add(pauldronGroup);
    if (side === -1) leftPauldron = pauldronGroup;
    else rightPauldron = pauldronGroup;
  }

  // --- Neck pivot -> Smooth Chibi-Gothic Greathelm ---
  const neckPivot = new THREE.Group();
  neckPivot.position.set(0, 0.96, 0.01);
  upperBody.add(neckPivot);

  const head = new THREE.Group();
  head.position.set(0, 0.14, 0.01); // world y = 1.10, z = 0.02
  head.scale.setScalar(0.5);
  neckPivot.add(head);

  // Smooth steel helmet dome
  const domeGeo = createLoftedMeshGeometry(
    [
      { y: -0.27, z: 0.0,   rx: 0.335, rz: 0.335 },
      { y: -0.14, z: 0.0,   rx: 0.355, rz: 0.350 },
      { y: 0.04,  z: 0.0,   rx: 0.365, rz: 0.355 },
      { y: 0.13,  z: -0.005, rx: 0.360, rz: 0.352 },
      { y: 0.22,  z: -0.01, rx: 0.335, rz: 0.330 },
      { y: 0.31,  z: -0.01, rx: 0.295, rz: 0.290 },
      { y: 0.39,  z: -0.01, rx: 0.235, rz: 0.232 },
      { y: 0.45,  z: -0.01, rx: 0.155, rz: 0.155 },
      { y: 0.49,  z: -0.01, rx: 0.068, rz: 0.068 },
    ],
    32
  );
  const helmDome = new THREE.Mesh(domeGeo, armorMat);
  helmDome.castShadow = true;
  helmDome.receiveShadow = true;
  head.add(helmDome);

  // Perforated faceplate arc wrapping front lower half of helmet
  const faceplateGeo = new THREE.CylinderGeometry(0.362, 0.346, 0.23, 32, 1, true, -Math.PI * 0.44, Math.PI * 0.88);
  const faceplate = new THREE.Mesh(faceplateGeo, faceplateMat);
  faceplate.position.set(0, -0.115, 0.0);
  head.add(faceplate);

  // Dark recessed horizontal visor eye slit
  const visorMat = new THREE.MeshBasicMaterial({ color: 0x0a0808 });
  const visorBandGeo = new THREE.CylinderGeometry(0.364, 0.364, 0.058, 32, 1, true, -Math.PI * 0.40, Math.PI * 0.80);
  const visorBand = new THREE.Mesh(visorBandGeo, visorMat);
  visorBand.position.set(0, 0.032, 0.0);
  head.add(visorBand);

  // Thick riveted horizontal brow band wrapping entire helmet
  const browBandGeo = new THREE.CylinderGeometry(0.382, 0.380, 0.085, 32);
  const browBand = new THREE.Mesh(browBandGeo, trimSteelMat);
  browBand.position.set(0, 0.105, 0.0);
  browBand.castShadow = true;
  head.add(browBand);
  addRivetRing(head, 0.385, 0.105, 16, ironMat, 0, Math.PI * 2, 0.018);

  // Side circular ear bosses
  for (const side of [-1, 1]) {
    const earBoss = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.095, 0.05, 24), trimSteelMat);
    earBoss.rotation.z = Math.PI / 2;
    earBoss.position.set(side * 0.37, 0.03, -0.02);
    head.add(earBoss);
  }

  // Smooth vertical riveted central ridge arch running over top
  const crestArch = new THREE.Mesh(new THREE.TorusGeometry(0.372, 0.042, 14, 32, Math.PI), trimSteelMat);
  crestArch.rotation.y = Math.PI / 2;
  crestArch.position.set(0, 0.13, -0.01);
  crestArch.castShadow = true;
  head.add(crestArch);

  // Smooth rounded vertical front nasal/ridge bar (replacing BoxGeometry)
  const frontBarGeo = createLoftedMeshGeometry(
    [
      { y: -0.21, rx: 0.036, rz: 0.028 },
      { y: 0.0, rx: 0.038, rz: 0.030 },
      { y: 0.21, rx: 0.036, rz: 0.028 },
    ],
    14
  );
  const frontBar = new THREE.Mesh(frontBarGeo, trimSteelMat);
  frontBar.position.set(0, -0.055, 0.376);
  head.add(frontBar);

  const noseTip = new THREE.Mesh(new THREE.ConeGeometry(0.052, 0.12, 14), trimSteelMat);
  noseTip.rotation.x = Math.PI;
  noseTip.scale.set(1.0, 1, 0.65);
  noseTip.position.set(0, -0.275, 0.368);
  head.add(noseTip);

  // Smooth domed rivets down front vertical ridge bar
  for (const ry of [0.105, -0.04, -0.19]) {
    const r = new THREE.Mesh(new THREE.SphereGeometry(0.020, 10, 8), ironMat);
    r.position.set(0, ry, 0.408);
    head.add(r);
  }

  // --- Smoothly subdivided tattered crimson cloak draped behind torso back ---
  const cloakPivot = new THREE.Group();
  cloakPivot.position.set(0, 0.90, -0.21);

  const cloakCols = 10;
  const cloakRows = 6;
  const cloakPositions = [];
  const cloakUvs = [];
  const cloakIndices = [];

  for (let r = 0; r <= cloakRows; r++) {
    const v = r / cloakRows;
    const width = 0.27 + 0.17 * v;
    const baseY = 0.02 - 0.72 * v;
    const baseZ = 0.01 - 0.21 * v - 0.03 * Math.sin(v * Math.PI);
    for (let c = 0; c <= cloakCols; c++) {
      const u = c / cloakCols;
      const nx = u * 2 - 1; // -1..1
      const x = nx * width;
      // Subtle cloth folds + tattered bottom edge
      const fold = Math.cos(nx * Math.PI * 2.5) * 0.022 * v;
      const tatter = r === cloakRows ? Math.sin(u * Math.PI * 5) * 0.045 - (1 - Math.abs(nx)) * 0.05 : 0;
      const arch = (1 - nx * nx) * 0.03 * (1 - v);
      cloakPositions.push(x, baseY + tatter + arch, baseZ + fold - (1 - nx * nx) * 0.05);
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

  // --- Articulated arms with real Shoulder -> Upper Arm -> Elbow -> Forearm -> Hand ---
  const rightArm = createArticulatedArm(
    new THREE.Vector3(0.285, 0.82, 0.02),
    1,
    armorMat,
    trimSteelMat,
    ironMat,
    leatherMat
  );
  const leftArm = createArticulatedArm(
    new THREE.Vector3(-0.285, 0.82, 0.02),
    -1,
    armorMat,
    trimSteelMat,
    ironMat,
    leatherMat
  );
  const rightArmPivot = rightArm.shoulderPivot;
  const rightElbowPivot = rightArm.elbowPivot;
  const rightHandPivot = rightArm.handPivot;
  const leftArmPivot = leftArm.shoulderPivot;
  const leftElbowPivot = leftArm.elbowPivot;
  const leftHandPivot = leftArm.handPivot;
  upperBody.add(rightArmPivot, leftArmPivot);

  // --- Two-handed gothic greatsword pivot in front of compact chest ---
  const swordSwingPivot = new THREE.Group();
  swordSwingPivot.position.set(0, 0.72, 0.18);
  upperBody.add(swordSwingPivot);

  const sword = new THREE.Group();
  sword.position.set(0, -0.06, 0.25);
  sword.rotation.set(0.24, 0, -0.1);

  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.046, 0.44, 16), leatherMat);
  grip.position.y = -0.04;
  sword.add(grip);

  const pommel = new THREE.Mesh(new THREE.SphereGeometry(0.078, 18, 14), trimSteelMat);
  pommel.scale.set(1, 1.15, 0.75);
  pommel.position.y = -0.29;
  sword.add(pommel);

  const crossCore = new THREE.Mesh(new THREE.SphereGeometry(0.072, 16, 12), trimSteelMat);
  crossCore.scale.set(1.2, 0.78, 0.78);
  crossCore.position.y = 0.20;
  sword.add(crossCore);

  for (const side of [-1, 1]) {
    const quillon = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.24, 12), trimSteelMat);
    quillon.rotation.z = side * -(Math.PI / 2 + 0.18);
    quillon.position.set(side * 0.14, 0.22, 0);
    sword.add(quillon);
  }

  // Broad chunky gothic greatsword blade (diamond cross-section aligned inline with ±X crossguard)
  const bladeGeo = new THREE.CylinderGeometry(0.072, 0.11, 1.02, 4);
  bladeGeo.rotateY(Math.PI / 4);
  const blade = new THREE.Mesh(bladeGeo, bladeMat);
  blade.scale.set(1.05, 1, 0.34);
  blade.position.y = 0.73;
  blade.castShadow = true;
  sword.add(blade);

  const bladeTipGeo = new THREE.ConeGeometry(0.072, 0.28, 4);
  bladeTipGeo.rotateY(Math.PI / 4);
  const bladeTip = new THREE.Mesh(bladeTipGeo, bladeMat);
  bladeTip.scale.set(1.05, 1, 0.34);
  bladeTip.position.y = 1.38;
  sword.add(bladeTip);

  swordSwingPivot.add(sword);

  // --- Analytical 2-bone IK solver so articulated elbows bend naturally to grip the sword ---
  const rightGripLocal = new THREE.Vector3(0, 0.06, 0);
  const leftGripLocal = new THREE.Vector3(0, -0.11, 0);
  const _targetPos = new THREE.Vector3();
  const _armDelta = new THREE.Vector3();
  const _u = new THREE.Vector3();
  const _pole = new THREE.Vector3();
  const _bendDir = new THREE.Vector3();
  const _dir1 = new THREE.Vector3();
  const _dir2 = new THREE.Vector3();
  const _yAxis = new THREE.Vector3();
  const _zAxis = new THREE.Vector3();
  const _xAxis = new THREE.Vector3();
  const _basis = new THREE.Matrix4();

  function solveArmIK(shoulderPivot, elbowPivot, localGrip, side) {
    _targetPos.copy(localGrip).applyMatrix4(sword.matrix).applyMatrix4(swordSwingPivot.matrix);
    _armDelta.subVectors(_targetPos, shoulderPivot.position);

    const rawDist = _armDelta.length();
    if (rawDist < 0.001) return;

    const minReach = Math.abs(UPPER_ARM_LEN - FOREARM_LEN) + 0.04;
    const maxReach = UPPER_ARM_LEN + FOREARM_LEN - 0.003;
    const dist = Math.max(minReach, Math.min(maxReach, rawDist));

    _u.copy(_armDelta).divideScalar(rawDist);

    const cosAlpha = Math.max(
      -1,
      Math.min(1, (UPPER_ARM_LEN * UPPER_ARM_LEN + dist * dist - FOREARM_LEN * FOREARM_LEN) / (2 * UPPER_ARM_LEN * dist))
    );
    const sinAlpha = Math.sqrt(Math.max(0, 1 - cosAlpha * cosAlpha));

    const cosBeta = Math.max(
      -1,
      Math.min(1, (UPPER_ARM_LEN * UPPER_ARM_LEN + FOREARM_LEN * FOREARM_LEN - dist * dist) / (2 * UPPER_ARM_LEN * FOREARM_LEN))
    );
    const elbowBend = Math.PI - Math.acos(cosBeta);

    // Anatomical pole vector: elbows point outward, slightly down & back
    _pole.set(side * 0.85, -0.35, -0.45).normalize();
    _bendDir.copy(_pole).addScaledVector(_u, -_pole.dot(_u));
    if (_bendDir.lengthSq() < 0.0001) {
      _bendDir.set(side, 0, 0);
    } else {
      _bendDir.normalize();
    }

    // Upper arm unit direction (shoulder -> elbow)
    _dir1.copy(_u).multiplyScalar(cosAlpha).addScaledVector(_bendDir, sinAlpha).normalize();
    // Forearm unit direction (elbow -> hand target)
    _dir2.copy(_u).multiplyScalar(dist).addScaledVector(_dir1, -UPPER_ARM_LEN).normalize();

    // Build basis where local -Y = _dir1 and rotating elbow around +X by -elbowBend aims -Y along _dir2
    _yAxis.copy(_dir1).negate();
    _zAxis.copy(_dir2).addScaledVector(_dir1, -_dir2.dot(_dir1));
    if (_zAxis.lengthSq() < 0.0001) {
      _zAxis.copy(_bendDir).negate();
    } else {
      _zAxis.normalize();
    }
    _xAxis.crossVectors(_yAxis, _zAxis).normalize();
    _zAxis.crossVectors(_xAxis, _yAxis).normalize();

    _basis.makeBasis(_xAxis, _yAxis, _zAxis);
    shoulderPivot.quaternion.setFromRotationMatrix(_basis);
    shoulderPivot.scale.set(1, 1, 1);

    elbowPivot.rotation.set(-elbowBend, 0, 0);
  }

  function syncArms() {
    swordSwingPivot.updateMatrix();
    sword.updateMatrix();
    solveArmIK(rightArmPivot, rightElbowPivot, rightGripLocal, 1);
    solveArmIK(leftArmPivot, leftElbowPivot, leftGripLocal, -1);
  }

  syncArms();

  // Directional tapered crescent slash trail
  const slashCanvas = document.createElement('canvas');
  slashCanvas.width = 128;
  slashCanvas.height = 32;
  const sCtx = slashCanvas.getContext('2d');
  const sGrad = sCtx.createLinearGradient(0, 0, 128, 0);
  sGrad.addColorStop(0.0, 'rgba(255, 240, 205, 0.0)');
  sGrad.addColorStop(0.35, 'rgba(255, 232, 185, 0.25)');
  sGrad.addColorStop(0.82, 'rgba(255, 244, 214, 0.95)');
  sGrad.addColorStop(0.95, 'rgba(255, 255, 240, 1.0)');
  sGrad.addColorStop(1.0, 'rgba(255, 255, 240, 0.0)');
  sCtx.fillStyle = sGrad;
  sCtx.fillRect(0, 0, 128, 32);

  sCtx.globalCompositeOperation = 'destination-in';
  const rGrad = sCtx.createLinearGradient(0, 32, 0, 0);
  rGrad.addColorStop(0.0, 'rgba(255,255,255,0.05)');
  rGrad.addColorStop(0.75, 'rgba(255,255,255,0.85)');
  rGrad.addColorStop(0.92, 'rgba(255,255,255,1.0)');
  rGrad.addColorStop(1.0, 'rgba(255,255,255,0.0)');
  sCtx.fillStyle = rGrad;
  sCtx.fillRect(0, 0, 128, 32);

  const slashTex = new THREE.CanvasTexture(slashCanvas);
  slashTex.needsUpdate = true;

  const segs = 28;
  const positions = [];
  const uvs = [];
  const indices = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const angle = -1.18 + t * 2.36;
    const outerR = PLAYER.attackRange * (0.86 + 0.12 * Math.sin(t * Math.PI * 0.65));
    const innerR = Math.max(0.55, outerR - (0.14 + 1.02 * Math.pow(t, 1.35)));
    const sinA = Math.sin(angle);
    const cosA = Math.cos(angle);
    positions.push(sinA * innerR, 0, cosA * innerR);
    positions.push(sinA * outerR, 0, cosA * outerR);
    uvs.push(t, 0, t, 1);
    if (i < segs) {
      const b = i * 2;
      indices.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
    }
  }
  const arcGeo = new THREE.BufferGeometry();
  arcGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  arcGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  arcGeo.setIndex(indices);

  const arcMat = new THREE.MeshBasicMaterial({
    map: slashTex,
    color: 0xf2d399,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const slashPivot = new THREE.Group();
  slashPivot.position.y = 0.78;
  const slashArc = new THREE.Mesh(arcGeo, arcMat);
  slashPivot.add(slashArc);
  root.add(slashPivot);

  const flashableMaterials = [armorMat, trimSteelMat, cloakMat, bladeMat];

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
    leftElbowPivot,
    rightElbowPivot,
    leftHandPivot,
    rightHandPivot,
    cloakPivot,
    lanternPivot,
    lanternCoreMat,
    lanternFlame,
    lanternFlameMat,
    swordSwingPivot,
    sword,
    syncArms,
    slashPivot,
    slashArc,
    arcMat,
    rangeRingMat,
    flashableMaterials,
    originalColors: flashableMaterials.map((m) => m.color.clone()),
  };
}
