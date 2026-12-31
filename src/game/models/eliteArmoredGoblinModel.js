import * as THREE from 'three';
import { cloneTiledTexture } from '../textures.js';
import { createLoftedMeshGeometry } from './lowPolyMesh.js';

const UPPER_ARM_LEN = 0.33;
const FOREARM_LEN = 0.34;
const THIGH_LEN = 0.29;
const SHIN_LEN = 0.30;

function addRivetRing(parent, radius, y, count, mat, rivetR = 0.015) {
  const geo = new THREE.SphereGeometry(rivetR, 10, 8);
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    const r = new THREE.Mesh(geo, mat);
    r.position.set(Math.sin(a) * radius, y, Math.cos(a) * radius);
    parent.add(r);
  }
}

function createRoundedBeltBuckleGeometry(width, height, depth) {
  const hw = width * 0.5;
  const hh = height * 0.5;
  const r = Math.min(hw, hh) * 0.35;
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
    bevelThickness: depth * 0.32,
    bevelSize: r * 0.35,
    bevelSegments: 2,
    curveSegments: 6,
  });
  geo.translate(0, 0, -depth * 0.5);
  return geo;
}

/**
 * Builds a tapered curved horn geometry along a CatmullRomCurve3.
 */
function createCurvedHornGeometry(side, tubularSegments = 16, radialSegments = 10) {
  const pts = [
    new THREE.Vector3(side * 0.145, 0.06, 0.00),
    new THREE.Vector3(side * 0.265, 0.115, 0.015),
    new THREE.Vector3(side * 0.34, 0.225, 0.03),
    new THREE.Vector3(side * 0.345, 0.355, 0.05),
    new THREE.Vector3(side * 0.295, 0.47, 0.075),
  ];
  const curve = new THREE.CatmullRomCurve3(pts);
  const geo = new THREE.TubeGeometry(curve, tubularSegments, 0.044, radialSegments, false);

  const pos = geo.attributes.position;
  const center = new THREE.Vector3();
  const v = new THREE.Vector3();
  for (let i = 0; i <= tubularSegments; i++) {
    const t = i / tubularSegments;
    curve.getPointAt(t, center);
    // Smooth taper from stout horn base to sharp curved tip
    const scale = Math.max(0.06, Math.pow(1 - t, 0.88));
    for (let j = 0; j <= radialSegments; j++) {
      const idx = i * (radialSegments + 1) + j;
      v.fromBufferAttribute(pos, idx);
      v.sub(center).multiplyScalar(scale).add(center);
      pos.setXYZ(idx, v.x, v.y, v.z);
    }
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Smooth articulated armored arm matching playerModel.js proportions:
 *   shoulderPivot -> shoulderCap + upperArm -> elbowPivot -> elbowCap + couter + forearm + spiked vambrace -> handPivot -> gauntlet fist
 */
function createEliteArm(shoulderPos, side, armorMat, trimSteelMat, chainMat, leatherMat, spikeMat) {
  const shoulderPivot = new THREE.Group();
  shoulderPivot.position.copy(shoulderPos);

  const shoulderCap = new THREE.Mesh(new THREE.SphereGeometry(0.102, 18, 14), chainMat);
  shoulderCap.castShadow = true;
  shoulderPivot.add(shoulderCap);

  // Lofted armored upper arm (rerebrace)
  const upperArmGeo = createLoftedMeshGeometry(
    [
      { y: -UPPER_ARM_LEN, rx: 0.078, rz: 0.079 },
      { y: -UPPER_ARM_LEN * 0.65, rx: 0.092, rz: 0.090 },
      { y: -UPPER_ARM_LEN * 0.28, rx: 0.102, rz: 0.102 },
      { y: -0.02, rx: 0.104, rz: 0.104 },
    ],
    20
  );
  const upperArmMesh = new THREE.Mesh(upperArmGeo, armorMat);
  upperArmMesh.castShadow = true;
  upperArmMesh.receiveShadow = true;
  shoulderPivot.add(upperArmMesh);

  // Chainmail elbow band peeking beneath upper arm
  const elbowPivot = new THREE.Group();
  elbowPivot.position.set(0, -UPPER_ARM_LEN, 0);
  shoulderPivot.add(elbowPivot);

  const elbowCap = new THREE.Mesh(new THREE.SphereGeometry(0.082, 18, 14), chainMat);
  elbowCap.castShadow = true;
  elbowPivot.add(elbowCap);

  // Sculpted gothic couter guard on outer elbow
  const couter = new THREE.Mesh(
    new THREE.SphereGeometry(0.088, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.64),
    trimSteelMat
  );
  couter.rotation.x = -Math.PI * 0.54;
  couter.rotation.z = side * 0.26;
  couter.position.set(side * 0.015, 0.0, -0.022);
  couter.castShadow = true;
  elbowPivot.add(couter);

  const couterSpike = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.085, 8), spikeMat);
  couterSpike.rotation.z = -side * Math.PI * 0.45;
  couterSpike.rotation.x = -0.25;
  couterSpike.position.set(side * 0.098, 0.0, -0.028);
  couterSpike.castShadow = true;
  elbowPivot.add(couterSpike);

  const elbowStrap = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.013, 10, 20), leatherMat);
  elbowStrap.rotation.x = Math.PI / 2;
  elbowStrap.position.y = -0.018;
  elbowPivot.add(elbowStrap);

  // Lofted forearm / vambrace
  const forearmGeo = createLoftedMeshGeometry(
    [
      { y: -FOREARM_LEN, rx: 0.068, rz: 0.068 },
      { y: -FOREARM_LEN * 0.72, rx: 0.078, rz: 0.078 },
      { y: -FOREARM_LEN * 0.34, rx: 0.089, rz: 0.087 },
      { y: -0.02, rx: 0.080, rz: 0.080 },
    ],
    20
  );
  const forearmMesh = new THREE.Mesh(forearmGeo, armorMat);
  forearmMesh.castShadow = true;
  forearmMesh.receiveShadow = true;
  elbowPivot.add(forearmMesh);

  // Spiked vambrace ridge cuff (matches reference sheet spikes)
  const cuffGeo = createLoftedMeshGeometry(
    [
      { y: -FOREARM_LEN + 0.02, rx: 0.074, rz: 0.074 },
      { y: -FOREARM_LEN * 0.4, rx: 0.094, rz: 0.091 },
    ],
    20
  );
  const cuffMesh = new THREE.Mesh(cuffGeo, trimSteelMat);
  cuffMesh.castShadow = true;
  elbowPivot.add(cuffMesh);

  for (const sy of [-0.14, -0.23]) {
    const armSpike = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.078, 8), spikeMat);
    armSpike.rotation.z = -side * Math.PI * 0.48;
    armSpike.position.set(side * 0.095, sy, -0.01);
    armSpike.castShadow = true;
    elbowPivot.add(armSpike);
  }

  // Gauntleted hand pivot
  const handPivot = new THREE.Group();
  handPivot.position.set(0, -FOREARM_LEN, 0);
  elbowPivot.add(handPivot);

  const wristBall = new THREE.Mesh(new THREE.SphereGeometry(0.064, 14, 12), leatherMat);
  handPivot.add(wristBall);

  const fist = new THREE.Mesh(new THREE.SphereGeometry(0.082, 18, 14), leatherMat);
  fist.scale.set(1.04, 0.94, 1.1);
  fist.position.y = -0.028;
  fist.castShadow = true;
  handPivot.add(fist);

  const knuckleGuard = new THREE.Mesh(
    new THREE.SphereGeometry(0.084, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.48),
    trimSteelMat
  );
  knuckleGuard.rotation.x = Math.PI * 0.52;
  knuckleGuard.scale.set(1.06, 0.96, 0.74);
  knuckleGuard.position.set(0, -0.028, 0.016);
  handPivot.add(knuckleGuard);

  for (const ox of [-0.032, 0, 0.032]) {
    const ks = new THREE.Mesh(new THREE.ConeGeometry(0.011, 0.035, 6), spikeMat);
    ks.rotation.x = Math.PI * 0.5;
    ks.position.set(ox, -0.024, 0.09);
    handPivot.add(ks);
  }

  return { shoulderPivot, elbowPivot, handPivot };
}

/**
 * Smooth articulated armored leg matching playerModel.js proportions so feet sit cleanly at y = 0.0.
 */
function createEliteLeg(hipPos, side, armorMat, trimSteelMat, chainMat, leatherMat, spikeMat) {
  const hipPivot = new THREE.Group();
  hipPivot.position.copy(hipPos);

  const hipCap = new THREE.Mesh(new THREE.SphereGeometry(0.118, 18, 14), chainMat);
  hipCap.castShadow = true;
  hipPivot.add(hipCap);

  // Armored cuisse (thigh)
  const thighGeo = createLoftedMeshGeometry(
    [
      { y: -THIGH_LEN, rx: 0.098, rz: 0.100 },
      { y: -THIGH_LEN * 0.58, rx: 0.114, rz: 0.116 },
      { y: -THIGH_LEN * 0.22, rx: 0.124, rz: 0.126 },
      { y: -0.02, rx: 0.122, rz: 0.122 },
    ],
    20
  );
  const thighMesh = new THREE.Mesh(thighGeo, armorMat);
  thighMesh.castShadow = true;
  thighMesh.receiveShadow = true;
  hipPivot.add(thighMesh);

  const thighStrap = new THREE.Mesh(new THREE.TorusGeometry(0.112, 0.014, 10, 20), leatherMat);
  thighStrap.rotation.x = Math.PI / 2;
  thighStrap.position.y = -THIGH_LEN * 0.58;
  hipPivot.add(thighStrap);

  // Knee pivot
  const kneePivot = new THREE.Group();
  kneePivot.position.set(0, -THIGH_LEN, 0);
  hipPivot.add(kneePivot);

  const kneeCap = new THREE.Mesh(new THREE.SphereGeometry(0.096, 18, 14), chainMat);
  kneeCap.castShadow = true;
  kneePivot.add(kneeCap);

  // Sculpted gothic knee poleyn
  const poleyn = new THREE.Mesh(
    new THREE.SphereGeometry(0.104, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.62),
    trimSteelMat
  );
  poleyn.rotation.x = Math.PI * 0.48;
  poleyn.position.set(0, 0.0, 0.024);
  poleyn.castShadow = true;
  kneePivot.add(poleyn);

  const kneeSpike = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.068, 8), spikeMat);
  kneeSpike.rotation.z = -side * Math.PI * 0.45;
  kneeSpike.position.set(side * 0.105, 0.0, 0.018);
  kneePivot.add(kneeSpike);

  // Sculpted armored greave (shin)
  const shinGeo = createLoftedMeshGeometry(
    [
      { y: -SHIN_LEN + 0.05, rx: 0.076, rz: 0.080 },
      { y: -SHIN_LEN * 0.58, rx: 0.096, rz: 0.100 },
      { y: -SHIN_LEN * 0.24, rx: 0.102, rz: 0.106 },
      { y: -0.02, rx: 0.094, rz: 0.094 },
    ],
    20
  );
  const shinMesh = new THREE.Mesh(shinGeo, armorMat);
  shinMesh.castShadow = true;
  shinMesh.receiveShadow = true;
  kneePivot.add(shinMesh);

  const calfStrap = new THREE.Mesh(new THREE.TorusGeometry(0.092, 0.013, 10, 20), leatherMat);
  calfStrap.rotation.x = Math.PI / 2;
  calfStrap.position.y = -SHIN_LEN * 0.7;
  kneePivot.add(calfStrap);

  // Armored sabaton (boot) resting cleanly at y = -SHIN_LEN (world y = 0)
  const ankleBall = new THREE.Mesh(new THREE.SphereGeometry(0.078, 16, 12), chainMat);
  ankleBall.position.set(0, -SHIN_LEN + 0.055, 0);
  kneePivot.add(ankleBall);

  const bootGeo = createLoftedMeshGeometry(
    [
      { y: -SHIN_LEN, rx: 0.084, rz: 0.148, z: 0.052 },
      { y: -SHIN_LEN + 0.04, rx: 0.082, rz: 0.132, z: 0.042 },
      { y: -SHIN_LEN + 0.095, rx: 0.076, rz: 0.092, z: 0.014 },
    ],
    18
  );
  const bootMesh = new THREE.Mesh(bootGeo, trimSteelMat);
  bootMesh.castShadow = true;
  bootMesh.receiveShadow = true;
  kneePivot.add(bootMesh);

  const toeCap = new THREE.Mesh(new THREE.ConeGeometry(0.058, 0.085, 8), armorMat);
  toeCap.rotation.x = Math.PI * 0.5;
  toeCap.position.set(0, -SHIN_LEN + 0.028, 0.185);
  toeCap.scale.set(1.0, 1.0, 0.62);
  kneePivot.add(toeCap);

  return { hipPivot, kneePivot };
}

/**
 * Builds the heavy gothic greatsword held in the right hand, scaled to match the player's blade.
 */
function buildHeavyGreatsword(bladeMat, ironMat, leatherMat, goldMat) {
  const sword = new THREE.Group();

  // Long two-handed leather-wrapped grip along local +Y
  const gripGeo = createLoftedMeshGeometry(
    [
      { y: -0.18, rx: 0.024, rz: 0.028 },
      { y: 0.0, rx: 0.026, rz: 0.030 },
      { y: 0.19, rx: 0.025, rz: 0.029 },
    ],
    14
  );
  const grip = new THREE.Mesh(gripGeo, leatherMat);
  grip.castShadow = true;
  sword.add(grip);

  // Heavy gothic iron pommel
  const pommel = new THREE.Mesh(new THREE.OctahedronGeometry(0.052, 1), ironMat);
  pommel.scale.set(1.0, 1.25, 0.85);
  pommel.position.y = -0.215;
  pommel.castShadow = true;
  sword.add(pommel);

  // Wide rusted gothic crossguard with angled quillons
  const guardCore = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.052, 0.068), ironMat);
  guardCore.position.y = 0.21;
  guardCore.castShadow = true;
  sword.add(guardCore);

  for (const side of [-1, 1]) {
    const quillon = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.12, 6), ironMat);
    quillon.rotation.z = -side * (Math.PI * 0.42);
    quillon.position.set(side * 0.20, 0.228, 0);
    quillon.castShadow = true;
    sword.add(quillon);
  }

  const guardRivet = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), goldMat);
  guardRivet.position.set(0, 0.21, 0.038);
  sword.add(guardRivet);

  // Broad weathered greatsword blade (1.16m blade extending along +Y)
  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(-0.072, 0);
  bladeShape.lineTo(0.072, 0);
  bladeShape.lineTo(0.056, 0.96);
  bladeShape.lineTo(0, 1.18);
  bladeShape.lineTo(-0.056, 0.96);
  bladeShape.closePath();

  const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, {
    depth: 0.022,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.01,
    bevelSegments: 2,
  });
  bladeGeo.translate(0, 0, -0.011);

  const blade = new THREE.Mesh(bladeGeo, bladeMat);
  blade.position.y = 0.23;
  blade.castShadow = true;
  blade.receiveShadow = true;
  sword.add(blade);

  // Raised central fuller ridge down the blade
  const fullerGeo = new THREE.BoxGeometry(0.028, 0.86, 0.044);
  const fuller = new THREE.Mesh(fullerGeo, ironMat);
  fuller.position.set(0, 0.66, 0);
  sword.add(fuller);

  return sword;
}

/**
 * High-quality Elite Armored Goblin 3D model built to player scale (height ~1.8m),
 * based on the Nano Banana 3 horned dark-plate character turnaround sheet.
 */
export function createEliteArmoredGoblinModel(textures = {}) {
  const root = new THREE.Group();

  // Contact shadow disc grounded at y = 0.015
  const shadowDisc = new THREE.Mesh(
    new THREE.CircleGeometry(0.62, 24),
    new THREE.MeshBasicMaterial({
      color: 0x050608,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    })
  );
  shadowDisc.rotation.x = -Math.PI * 0.5;
  shadowDisc.position.y = 0.015;
  root.add(shadowDisc);

  // Materials matched to the Armored Goblin's weathered grey gothic steel readability
  const armorTex = textures.rustedBlade
    ? cloneTiledTexture(textures.rustedBlade, 1.4, 1.4)
    : textures.heroArmor
      ? cloneTiledTexture(textures.heroArmor, 1.4, 1.4)
      : null;
  const armorMat = new THREE.MeshStandardMaterial({
    map: armorTex,
    color: new THREE.Color('#c8c5be'), // Weathered grey iron plate matching Armored Goblin
    roughness: 0.42,
    metalness: 0.36,
    emissive: new THREE.Color('#282522'),
    emissiveIntensity: 0.28,
  });
  const trimSteelMat = new THREE.MeshStandardMaterial({
    map: armorTex,
    color: new THREE.Color('#e2dfd8'), // Highlighted beveled steel plates
    roughness: 0.38,
    metalness: 0.42,
    emissive: new THREE.Color('#2e2b28'),
    emissiveIntensity: 0.26,
  });
  const chainMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#545358'), // Dark grey iron mail under-layer
    roughness: 0.62,
    metalness: 0.38,
  });
  const spikeMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#706c6d'),
    roughness: 0.4,
    metalness: 0.46,
  });
  const leatherMat = new THREE.MeshStandardMaterial({
    map: textures.woodIron ? cloneTiledTexture(textures.woodIron, 1, 1) : null,
    color: new THREE.Color('#5a4232'),
    roughness: 0.86,
    metalness: 0.08,
  });
  const clothMat = new THREE.MeshStandardMaterial({
    map: textures.cloakCrimson ? cloneTiledTexture(textures.cloakCrimson, 1, 1) : null,
    color: new THREE.Color('#7d292a'), // Tattered dark crimson loincloth & cape accents
    roughness: 0.92,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    map: textures.goblinSkin ? cloneTiledTexture(textures.goblinSkin, 1, 1) : null,
    color: new THREE.Color('#6f8a4f'), // Olive-green goblin skin clearly visible inside helmet
    roughness: 0.78,
    metalness: 0.04,
  });
  const hornMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#a4967e'), // Lighter weathered bone horns
    roughness: 0.72,
    metalness: 0.14,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#a68b52'),
    roughness: 0.45,
    metalness: 0.72,
  });
  const bladeMat = new THREE.MeshStandardMaterial({
    map: textures.rustedBlade ? cloneTiledTexture(textures.rustedBlade, 1, 2) : null,
    color: new THREE.Color('#8e8a86'),
    roughness: 0.42,
    metalness: 0.78,
  });
  const eyeMat = new THREE.MeshBasicMaterial({
    color: 0xffb336, // Glowing amber-yellow eyes matching character sheet
  });
  const fangMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#cbc2a8'),
    roughness: 0.65,
    metalness: 0.05,
  });

  // Main body root (moves for jumps/bob/stagger)
  const body = new THREE.Group();
  root.add(body);

  // Pelvis / hips at playerModel height (0.59 so feet rest cleanly at world y = 0.0)
  const pelvis = new THREE.Group();
  pelvis.position.set(0, 0.59, 0);
  body.add(pelvis);

  // Armored pelvis core
  const pelvisGeo = createLoftedMeshGeometry(
    [
      { y: -0.06, rx: 0.21, rz: 0.17 },
      { y: 0.04, rx: 0.25, rz: 0.20 },
      { y: 0.14, rx: 0.24, rz: 0.19 },
    ],
    22
  );
  const pelvisMesh = new THREE.Mesh(pelvisGeo, chainMat);
  pelvisMesh.castShadow = true;
  pelvisMesh.receiveShadow = true;
  pelvis.add(pelvisMesh);

  // Heavy leather belt + rounded brass buckle
  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.245, 0.036, 12, 24), leatherMat);
  belt.rotation.x = Math.PI / 2;
  belt.scale.set(1.02, 0.84, 1);
  belt.position.y = 0.125;
  belt.castShadow = true;
  pelvis.add(belt);

  const buckle = new THREE.Mesh(createRoundedBeltBuckleGeometry(0.11, 0.088, 0.03), goldMat);
  buckle.position.set(0, 0.125, 0.222);
  buckle.castShadow = true;
  pelvis.add(buckle);

  // Overlapping armored faulds / side tassets
  for (const side of [-1, 1]) {
    const tasset = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.24, 0.048), armorMat);
    tasset.position.set(side * 0.21, 0.0, 0.09);
    tasset.rotation.set(-0.18, side * 0.42, side * 0.14);
    tasset.castShadow = true;
    pelvis.add(tasset);

    const tassetTrim = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.035, 0.056), trimSteelMat);
    tassetTrim.position.set(side * 0.21, -0.105, 0.105);
    tassetTrim.rotation.set(-0.18, side * 0.42, side * 0.14);
    pelvis.add(tassetTrim);
  }

  // Tattered dark crimson front loincloth tabard
  const frontTabardGeo = new THREE.PlaneGeometry(0.22, 0.42, 4, 4);
  const tabPos = frontTabardGeo.attributes.position;
  for (let i = 0; i < tabPos.count; i++) {
    const y = tabPos.getY(i);
    const x = tabPos.getX(i);
    if (y < -0.18) {
      tabPos.setY(i, y - Math.cos(x * 18) * 0.055);
    }
    tabPos.setZ(i, Math.cos(x * 10) * 0.014);
  }
  frontTabardGeo.computeVertexNormals();
  const frontTabard = new THREE.Mesh(frontTabardGeo, clothMat);
  frontTabard.position.set(0, -0.10, 0.218);
  frontTabard.rotation.x = -0.12;
  frontTabard.castShadow = true;
  pelvis.add(frontTabard);

  // Back tattered crimson tabard
  const backTabard = new THREE.Mesh(frontTabardGeo, clothMat);
  backTabard.position.set(0, -0.11, -0.205);
  backTabard.rotation.set(0.14, Math.PI, 0);
  backTabard.castShadow = true;
  pelvis.add(backTabard);

  // Articulated legs attached to pelvis (feet at world y = 0.0)
  const leftLeg = createEliteLeg(
    new THREE.Vector3(-0.145, 0.0, 0.0),
    -1,
    armorMat,
    trimSteelMat,
    chainMat,
    leatherMat,
    spikeMat
  );
  const rightLeg = createEliteLeg(
    new THREE.Vector3(0.145, 0.0, 0.0),
    1,
    armorMat,
    trimSteelMat,
    chainMat,
    leatherMat,
    spikeMat
  );
  const leftLegPivot = leftLeg.hipPivot;
  const leftKneePivot = leftLeg.kneePivot;
  const rightLegPivot = rightLeg.hipPivot;
  const rightKneePivot = rightLeg.kneePivot;
  pelvis.add(leftLegPivot, rightLegPivot);

  // Spine pivot sitting atop pelvis (twists/leans for immersive animations)
  const spine = new THREE.Group();
  spine.position.set(0, 0.14, 0);
  pelvis.add(spine);

  // Sculpted gothic breastplate / cuirass
  const cuirassGeo = createLoftedMeshGeometry(
    [
      { y: -0.02, rx: 0.225, rz: 0.180 },
      { y: 0.14, rx: 0.265, rz: 0.210 },
      { y: 0.34, rx: 0.305, rz: 0.225 },
      { y: 0.48, rx: 0.275, rz: 0.205 },
      { y: 0.56, rx: 0.185, rz: 0.160 },
    ],
    26
  );
  const cuirass = new THREE.Mesh(cuirassGeo, armorMat);
  cuirass.castShadow = true;
  cuirass.receiveShadow = true;
  spine.add(cuirass);

  // Central beveled chest keel plate
  const chestPlate = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.34, 0.11), trimSteelMat);
  chestPlate.position.set(0, 0.32, 0.19);
  chestPlate.rotation.x = -0.08;
  chestPlate.castShadow = true;
  spine.add(chestPlate);

  const keelRidge = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.36, 4), trimSteelMat);
  keelRidge.position.set(0, 0.32, 0.255);
  keelRidge.rotation.y = Math.PI * 0.25;
  keelRidge.scale.set(0.65, 1, 0.72);
  spine.add(keelRidge);

  // Steel neck gorget collar
  const gorget = new THREE.Mesh(new THREE.TorusGeometry(0.175, 0.042, 12, 22), trimSteelMat);
  gorget.rotation.x = Math.PI * 0.5;
  gorget.position.set(0, 0.555, 0.01);
  gorget.castShadow = true;
  spine.add(gorget);
  addRivetRing(spine, 0.195, 0.52, 8, goldMat, 0.014);

  // Back crossed leather straps (matches character sheet back view)
  for (const side of [-1, 1]) {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.58, 0.025), leatherMat);
    strap.position.set(0, 0.31, -0.225);
    strap.rotation.z = side * 0.68;
    spine.add(strap);
  }

  // Subtle tattered crimson shoulder cape strips draping down back
  const capeGeo = new THREE.PlaneGeometry(0.56, 0.66, 6, 5);
  const cp = capeGeo.attributes.position;
  for (let i = 0; i < cp.count; i++) {
    const x = cp.getX(i);
    const y = cp.getY(i);
    const v = (0.33 - y) / 0.66;
    const tatter = y < -0.28 ? Math.sin(x * 16) * 0.065 : 0;
    cp.setY(i, y + tatter);
    cp.setZ(i, -v * 0.16 + Math.cos(x * 11) * 0.022 * v);
  }
  capeGeo.computeVertexNormals();
  const capeMesh = new THREE.Mesh(capeGeo, clothMat);
  capeMesh.position.set(0, 0.22, -0.235);
  capeMesh.castShadow = true;
  spine.add(capeMesh);

  // Layered spiked gothic pauldrons on both shoulders (animated bounce on heavy steps)
  const pauldrons = [];
  for (const side of [-1, 1]) {
    const pauldronGroup = new THREE.Group();
    const baseY = 0.48;
    const baseRotZ = -side * 0.28;
    pauldronGroup.position.set(side * 0.315, baseY, 0.02);
    pauldronGroup.rotation.z = baseRotZ;
    pauldrons.push({ group: pauldronGroup, baseY, baseRotZ, side });

    const mainDome = new THREE.Mesh(
      new THREE.SphereGeometry(0.165, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.58),
      armorMat
    );
    mainDome.scale.set(1.1, 0.92, 1.05);
    mainDome.castShadow = true;
    pauldronGroup.add(mainDome);

    const upperLame = new THREE.Mesh(
      new THREE.TorusGeometry(0.155, 0.022, 10, 20),
      trimSteelMat
    );
    upperLame.rotation.x = Math.PI * 0.5;
    upperLame.position.y = 0.02;
    pauldronGroup.add(upperLame);

    const lowerLame = new THREE.Mesh(
      new THREE.SphereGeometry(0.145, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.45),
      trimSteelMat
    );
    lowerLame.position.set(side * 0.045, -0.075, 0);
    lowerLame.rotation.z = -side * 0.35;
    lowerLame.castShadow = true;
    pauldronGroup.add(lowerLame);

    // Three menacing shoulder spikes (matches character sheet)
    const spikeConfigs = [
      { pos: [side * 0.02, 0.14, 0.0], rot: [0, 0, -side * 0.15], h: 0.14 },
      { pos: [side * 0.095, 0.10, 0.055], rot: [0.35, 0, -side * 0.55], h: 0.11 },
      { pos: [side * 0.095, 0.10, -0.055], rot: [-0.35, 0, -side * 0.55], h: 0.11 },
    ];
    for (const sc of spikeConfigs) {
      const sp = new THREE.Mesh(new THREE.ConeGeometry(0.026, sc.h, 8), spikeMat);
      sp.position.set(sc.pos[0], sc.pos[1], sc.pos[2]);
      sp.rotation.set(sc.rot[0], sc.rot[1], sc.rot[2]);
      sp.castShadow = true;
      pauldronGroup.add(sp);
    }

    spine.add(pauldronGroup);
  }

  // Articulated arms attached to spine
  const rightArm = createEliteArm(
    new THREE.Vector3(0.32, 0.44, 0.02),
    1,
    armorMat,
    trimSteelMat,
    chainMat,
    leatherMat,
    spikeMat
  );
  const leftArm = createEliteArm(
    new THREE.Vector3(-0.32, 0.44, 0.02),
    -1,
    armorMat,
    trimSteelMat,
    chainMat,
    leatherMat,
    spikeMat
  );
  const weaponPivot = rightArm.shoulderPivot;
  const rightElbowPivot = rightArm.elbowPivot;
  const rightHandPivot = rightArm.handPivot;
  const leftArmPivot = leftArm.shoulderPivot;
  const leftElbowPivot = leftArm.elbowPivot;
  const leftHandPivot = leftArm.handPivot;
  spine.add(weaponPivot, leftArmPivot);

  // Heavy weathered gothic greatsword attached cleanly in right hand
  const sword = buildHeavyGreatsword(bladeMat, spikeMat, leatherMat, goldMat);
  sword.position.set(0.0, -0.03, 0.04);
  sword.rotation.set(Math.PI * 0.48, 0, 0);
  rightHandPivot.add(sword);

  // Head pivot with fierce snarling goblin face & gothic horned helmet
  const head = new THREE.Group();
  head.position.set(0, 0.72, 0.02);
  spine.add(head);

  // Olive-green goblin head inside the helmet opening
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.16, 20, 16), skinMat);
  skull.scale.set(0.96, 1.05, 1.0);
  skull.castShadow = true;
  head.add(skull);

  // Snarling jaw & fangs
  const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.085, 0.14), skinMat);
  jaw.position.set(0, -0.095, 0.075);
  head.add(jaw);

  const mouthRecess = new THREE.Mesh(
    new THREE.BoxGeometry(0.115, 0.032, 0.04),
    new THREE.MeshBasicMaterial({ color: 0x160a0a })
  );
  mouthRecess.position.set(0, -0.085, 0.135);
  head.add(mouthRecess);

  for (const fx of [-0.038, -0.012, 0.014, 0.038]) {
    const fang = new THREE.Mesh(new THREE.ConeGeometry(0.009, 0.026, 6), fangMat);
    fang.position.set(fx, -0.092, 0.15);
    head.add(fang);
  }

  // Sculpted fierce nose & furrowed brow
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.075, 7), skinMat);
  nose.rotation.x = Math.PI * 0.46;
  nose.position.set(0, -0.02, 0.165);
  head.add(nose);

  const brow = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.038, 0.065), skinMat);
  brow.position.set(0, 0.048, 0.14);
  brow.rotation.x = 0.24;
  head.add(brow);

  // Glowing amber-yellow eyes (deep-set under the dark visor)
  const eyeGeo = new THREE.SphereGeometry(0.021, 10, 8);
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(eyeGeo, eyeMat);
    eye.scale.set(1.25, 0.72, 0.85);
    eye.position.set(side * 0.056, 0.02, 0.148);
    head.add(eye);
  }

  // Heavy gothic iron helmet dome (open over front face to expose the snarling goblin face)
  const helmDome = new THREE.Mesh(
    new THREE.SphereGeometry(0.188, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.62),
    armorMat
  );
  helmDome.position.set(0, 0.02, -0.01);
  helmDome.scale.set(1.04, 1.08, 1.06);
  helmDome.castShadow = true;
  head.add(helmDome);

  // Raised central helmet crest ridge
  const crest = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.16, 0.34), trimSteelMat);
  crest.position.set(0, 0.135, -0.01);
  crest.rotation.x = 0.12;
  crest.castShadow = true;
  head.add(crest);

  // Visor brow guard sloping down to a fierce V-point
  const browGuard = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.065, 0.16), trimSteelMat);
  browGuard.position.set(0, 0.088, 0.12);
  browGuard.rotation.x = 0.26;
  browGuard.castShadow = true;
  head.add(browGuard);

  const nasalPoint = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.10, 4), trimSteelMat);
  nasalPoint.rotation.x = Math.PI;
  nasalPoint.rotation.y = Math.PI * 0.25;
  nasalPoint.position.set(0, 0.042, 0.195);
  head.add(nasalPoint);

  // Cheek plates framing the goblin face & back neck guard
  for (const side of [-1, 1]) {
    const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.22, 0.17), armorMat);
    cheek.position.set(side * 0.155, -0.04, 0.03);
    cheek.rotation.y = side * 0.22;
    cheek.castShadow = true;
    head.add(cheek);
  }
  const neckGuard = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.215, 0.15, 16, 1, true, Math.PI * 0.65, Math.PI * 0.7),
    armorMat
  );
  neckGuard.position.set(0, -0.095, -0.02);
  neckGuard.material.side = THREE.DoubleSide;
  head.add(neckGuard);

  // Prominent curved left & right helmet horns (key silhouette feature from reference sheet)
  for (const side of [-1, 1]) {
    const horn = new THREE.Mesh(createCurvedHornGeometry(side), hornMat);
    horn.castShadow = true;
    head.add(horn);

    // Iron base collar anchoring each horn into the helmet
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.048, 0.014, 10, 16), trimSteelMat);
    collar.position.set(side * 0.165, 0.068, 0.008);
    collar.rotation.y = Math.PI * 0.5;
    collar.rotation.x = side * 0.25;
    head.add(collar);
  }

  // Overhead HP bar positioned cleanly above horned helmet
  const hpBarGroup = new THREE.Group();
  hpBarGroup.position.set(0, 2.08, 0);
  const hpBorder = new THREE.Mesh(
    new THREE.PlaneGeometry(1.06, 0.145),
    new THREE.MeshBasicMaterial({ color: 0x0b0a0a, side: THREE.DoubleSide })
  );
  const hpBg = new THREE.Mesh(
    new THREE.PlaneGeometry(0.98, 0.09),
    new THREE.MeshBasicMaterial({ color: 0x2a1414, side: THREE.DoubleSide })
  );
  hpBg.position.z = 0.002;
  const fillGeo = new THREE.PlaneGeometry(0.98, 0.09);
  fillGeo.translate(0.49, 0, 0);
  const hpFill = new THREE.Mesh(
    fillGeo,
    new THREE.MeshBasicMaterial({ color: 0xc92c2c, side: THREE.DoubleSide })
  );
  hpFill.position.set(-0.49, 0, 0.005);
  hpBarGroup.add(hpBorder, hpBg, hpFill);
  root.add(hpBarGroup);

  // Directional tapered crescent sword trail matching playerModel.js
  const slashCanvas = document.createElement('canvas');
  slashCanvas.width = 128;
  slashCanvas.height = 32;
  const sCtx = slashCanvas.getContext('2d');
  const sGrad = sCtx.createLinearGradient(0, 0, 128, 0);
  sGrad.addColorStop(0.0, 'rgba(255, 224, 192, 0.0)');
  sGrad.addColorStop(0.35, 'rgba(255, 212, 168, 0.25)');
  sGrad.addColorStop(0.82, 'rgba(255, 232, 198, 0.95)');
  sGrad.addColorStop(0.95, 'rgba(255, 248, 232, 1.0)');
  sGrad.addColorStop(1.0, 'rgba(255, 248, 232, 0.0)');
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
  const arcPositions = [];
  const arcUvs = [];
  const arcIndices = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const angle = -1.18 + t * 2.36;
    const outerR = 2.05 * (0.86 + 0.12 * Math.sin(t * Math.PI * 0.65));
    const innerR = Math.max(0.55, outerR - (0.14 + 0.92 * Math.pow(t, 1.35)));
    const sinA = Math.sin(angle);
    const cosA = Math.cos(angle);
    arcPositions.push(sinA * innerR, 0, cosA * innerR);
    arcPositions.push(sinA * outerR, 0, cosA * outerR);
    arcUvs.push(t, 0, t, 1);
    if (i < segs) {
      const b = i * 2;
      arcIndices.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
    }
  }
  const arcGeo = new THREE.BufferGeometry();
  arcGeo.setAttribute('position', new THREE.Float32BufferAttribute(arcPositions, 3));
  arcGeo.setAttribute('uv', new THREE.Float32BufferAttribute(arcUvs, 2));
  arcGeo.setIndex(arcIndices);

  const arcMat = new THREE.MeshBasicMaterial({
    map: slashTex,
    color: 0xffcfa0,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const slashPivot = new THREE.Group();
  slashPivot.position.y = 0.92;
  const slashArc = new THREE.Mesh(arcGeo, arcMat);
  slashPivot.add(slashArc);
  root.add(slashPivot);

  const flashableMaterials = [armorMat, trimSteelMat, skinMat, clothMat];

  // Compatibility no-op setters matching goblinModel.js interface
  function setArmored() {}
  function setArcher() {}
  function setArrowNocked() {}

  return {
    root,
    shadowDisc,
    body,
    // Articulated spine/limb hierarchy
    pelvis,
    spine,
    head,
    leftLegPivot,
    rightLegPivot,
    leftHipPivot: leftLegPivot,
    rightHipPivot: rightLegPivot,
    leftKneePivot,
    rightKneePivot,
    leftArmPivot,
    weaponPivot,
    leftShoulderPivot: leftArmPivot,
    rightShoulderPivot: weaponPivot,
    leftElbowPivot,
    rightElbowPivot,
    leftHandPivot,
    rightHandPivot,
    // Sword trail effect
    slashPivot,
    slashArc,
    arcMat,
    // Materials & UI
    pauldrons,
    eyeMat,
    hpBarGroup,
    hpFill,
    setArmored,
    setArcher,
    setArrowNocked,
    flashableMaterials,
    originalColors: flashableMaterials.map((m) => m.color.clone()),
  };
}
