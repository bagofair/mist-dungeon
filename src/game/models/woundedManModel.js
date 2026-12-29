import * as THREE from 'three';
import { cloneTiledTexture } from '../textures.js';
import { createLoftedMeshGeometry } from './lowPolyMesh.js';

function addRivetRing(parent, radius, y, count, mat, startAngle = 0, endAngle = Math.PI * 2, rivetR = 0.012) {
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

function buildSmoothHand(skinMat, cuffMat) {
  const hand = new THREE.Group();

  const wrist = new THREE.Mesh(new THREE.SphereGeometry(0.044, 14, 10), cuffMat);
  wrist.scale.set(1.0, 0.85, 0.96);
  wrist.position.set(0, 0.008, 0);
  wrist.castShadow = true;
  hand.add(wrist);

  const palm = new THREE.Mesh(new THREE.SphereGeometry(0.046, 16, 12), skinMat);
  palm.scale.set(0.95, 1.05, 0.72);
  palm.position.set(0, -0.028, 0.008);
  palm.castShadow = true;
  hand.add(palm);

  const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.013, 0.028, 6, 10), skinMat);
  thumb.position.set(0.036, -0.022, 0.02);
  thumb.rotation.set(0.28, 0, -0.58);
  hand.add(thumb);

  const fingers = new THREE.Mesh(new THREE.CapsuleGeometry(0.028, 0.024, 6, 12), skinMat);
  fingers.scale.set(1.15, 0.9, 0.65);
  fingers.position.set(0, -0.058, 0.016);
  fingers.rotation.x = 0.25;
  fingers.castShadow = true;
  hand.add(fingers);

  return hand;
}

function buildSmoothBoot(leatherMat, armorMat, trimSteelMat) {
  const boot = new THREE.Group();

  const ankle = new THREE.Mesh(
    createLoftedMeshGeometry(
      [
        { y: -0.01, rx: 0.064, rz: 0.068 },
        { y: 0.04, rx: 0.068, rz: 0.072 },
        { y: 0.09, rx: 0.072, rz: 0.074 },
      ],
      16
    ),
    armorMat
  );
  ankle.position.set(0, 0.0, 0.0);
  ankle.castShadow = true;
  boot.add(ankle);

  const sole = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.072, 0.036, 18), leatherMat);
  sole.scale.set(0.95, 1.0, 1.58);
  sole.position.set(0, -0.028, 0.048);
  sole.castShadow = true;
  sole.receiveShadow = true;
  boot.add(sole);

  const toeCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.068, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
    trimSteelMat
  );
  toeCap.scale.set(0.96, 0.88, 1.44);
  toeCap.position.set(0, -0.014, 0.064);
  toeCap.castShadow = true;
  boot.add(toeCap);

  const heel = new THREE.Mesh(new THREE.SphereGeometry(0.062, 14, 10), leatherMat);
  heel.scale.set(0.94, 0.65, 1.0);
  heel.position.set(0, -0.01, -0.022);
  boot.add(heel);

  return boot;
}

// Builds a smooth articulated arm: Shoulder -> Upper Arm -> Elbow pivot -> Forearm -> Hand
function buildArticulatedArm({ upperLen, foreLen, upperRot, elbowRot, sleeveMat, cuffMat, skinMat }) {
  const shoulderGroup = new THREE.Group();

  const shoulderBall = new THREE.Mesh(new THREE.SphereGeometry(0.068, 16, 12), sleeveMat);
  shoulderBall.castShadow = true;
  shoulderGroup.add(shoulderBall);

  const upperPivot = new THREE.Group();
  upperPivot.rotation.set(upperRot[0], upperRot[1], upperRot[2]);
  shoulderGroup.add(upperPivot);

  const upperGeo = createLoftedMeshGeometry(
    [
      { y: -upperLen - 0.01, rx: 0.055, rz: 0.056 },
      { y: -upperLen * 0.62, rx: 0.064, rz: 0.066 },
      { y: -upperLen * 0.25, rx: 0.072, rz: 0.074 },
      { y: 0.02, rx: 0.066, rz: 0.066 },
    ],
    16
  );
  const upperMesh = new THREE.Mesh(upperGeo, sleeveMat);
  upperMesh.castShadow = true;
  upperPivot.add(upperMesh);

  const elbowPivot = new THREE.Group();
  elbowPivot.position.set(0, -upperLen, 0);
  elbowPivot.rotation.set(elbowRot[0], elbowRot[1], elbowRot[2]);
  upperPivot.add(elbowPivot);

  // Smooth elbow joint cap & small vambrace couter so bent arm has zero gap
  const elbowCap = new THREE.Mesh(new THREE.SphereGeometry(0.058, 16, 12), cuffMat);
  elbowCap.scale.set(0.98, 1.0, 1.08);
  elbowCap.castShadow = true;
  elbowPivot.add(elbowCap);

  const foreGeo = createLoftedMeshGeometry(
    [
      { y: -foreLen, rx: 0.044, rz: 0.046 },
      { y: -foreLen * 0.62, rx: 0.054, rz: 0.054 },
      { y: -foreLen * 0.22, rx: 0.058, rz: 0.06 },
      { y: 0.018, rx: 0.054, rz: 0.054 },
    ],
    16
  );
  const foreMesh = new THREE.Mesh(foreGeo, cuffMat);
  foreMesh.castShadow = true;
  elbowPivot.add(foreMesh);

  const hand = buildSmoothHand(skinMat, cuffMat);
  hand.position.set(0, -foreLen, 0);
  elbowPivot.add(hand);

  return { shoulderGroup, upperPivot, elbowPivot, hand };
}

// Builds a smooth articulated leg: Hip -> Thigh -> Knee pivot -> Shin -> Ankle pivot -> Boot
function buildArticulatedLeg({
  thighLen,
  shinLen,
  hipRot,
  kneeRot,
  ankleRot,
  thighMat,
  shinMat,
  kneeMat,
  bootLeatherMat,
  bootTrimMat,
}) {
  const hipGroup = new THREE.Group();

  const hipBall = new THREE.Mesh(new THREE.SphereGeometry(0.092, 16, 12), thighMat);
  hipBall.castShadow = true;
  hipGroup.add(hipBall);

  const thighPivot = new THREE.Group();
  thighPivot.rotation.set(hipRot[0], hipRot[1], hipRot[2]);
  hipGroup.add(thighPivot);

  const thighGeo = createLoftedMeshGeometry(
    [
      { y: -thighLen - 0.01, rx: 0.072, rz: 0.074 },
      { y: -thighLen * 0.55, rx: 0.088, rz: 0.09 },
      { y: -thighLen * 0.18, rx: 0.096, rz: 0.098 },
      { y: 0.02, rx: 0.092, rz: 0.094 },
    ],
    16
  );
  const thighMesh = new THREE.Mesh(thighGeo, thighMat);
  thighMesh.castShadow = true;
  thighPivot.add(thighMesh);

  const kneePivot = new THREE.Group();
  kneePivot.position.set(0, -thighLen, 0);
  kneePivot.rotation.set(kneeRot[0], kneeRot[1], kneeRot[2]);
  thighPivot.add(kneePivot);

  // Smooth inner knee ball prevents any gap when bent sharply
  const kneeBall = new THREE.Mesh(new THREE.SphereGeometry(0.071, 16, 12), thighMat);
  kneeBall.castShadow = true;
  kneePivot.add(kneeBall);

  // Rounded steel poleyn knee cap
  const poleyn = new THREE.Mesh(new THREE.SphereGeometry(0.064, 16, 12), kneeMat);
  poleyn.scale.set(1.02, 0.96, 0.78);
  poleyn.position.set(0, 0.0, 0.036);
  poleyn.castShadow = true;
  kneePivot.add(poleyn);

  const shinGeo = createLoftedMeshGeometry(
    [
      { y: -shinLen, rx: 0.056, rz: 0.06 },
      { y: -shinLen * 0.6, rx: 0.07, rz: 0.074 },
      { y: -shinLen * 0.2, rx: 0.076, rz: 0.08 },
      { y: 0.015, rx: 0.07, rz: 0.072 },
    ],
    16
  );
  const shinMesh = new THREE.Mesh(shinGeo, shinMat);
  shinMesh.castShadow = true;
  kneePivot.add(shinMesh);

  const anklePivot = new THREE.Group();
  anklePivot.position.set(0, -shinLen, 0);
  anklePivot.rotation.set(ankleRot[0], ankleRot[1], ankleRot[2]);
  kneePivot.add(anklePivot);

  const boot = buildSmoothBoot(bootLeatherMat, shinMat, bootTrimMat);
  anklePivot.add(boot);

  return { hipGroup, thighPivot, kneePivot, anklePivot };
}

function buildDrapedCloakGeometry(rows, cols, widthTop, widthBot, topY, botY, zOffset, curveFn) {
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let r = 0; r <= rows; r++) {
    const v = r / rows;
    const y = topY + (botY - topY) * v;
    const halfW = (widthTop + (widthBot - widthTop) * Math.pow(v, 0.85)) * 0.5;
    for (let c = 0; c <= cols; c++) {
      const u = c / cols;
      const x = (u - 0.5) * 2 * halfW;
      const z = zOffset + curveFn(u, v);
      const tatter = r === rows ? Math.sin(u * Math.PI * 3.0) * 0.032 - (1 - Math.abs(u - 0.5) * 2) * 0.045 : 0;
      positions.push(x, y + tatter, z);
      uvs.push(u, 1 - v);
    }
  }

  const stride = cols + 1;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const a = r * stride + c;
      const b = a + 1;
      const d = (r + 1) * stride + c;
      const e = d + 1;
      indices.push(a, d, e, a, e, b);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// Smooth Gothic 1 wounded mercenary (Bolgan) sitting & leaning back against the bonfire base.
export function createWoundedManModel(textures) {
  const root = new THREE.Group();

  const armorMat = new THREE.MeshStandardMaterial({
    map: cloneTiledTexture(textures.heroArmor, 1.4, 1.4),
    roughness: 0.52,
    metalness: 0.44,
    color: new THREE.Color('#c2bcb2'),
    emissive: new THREE.Color('#1c1a18'),
    emissiveIntensity: 0.22,
  });

  const trimSteelMat = new THREE.MeshStandardMaterial({
    map: cloneTiledTexture(textures.rustedBlade, 1.2, 1.2),
    roughness: 0.42,
    metalness: 0.54,
    color: new THREE.Color('#d4cec4'),
  });

  const tunicMat = new THREE.MeshStandardMaterial({
    map: cloneTiledTexture(textures.woodIron, 1.2, 1.2),
    roughness: 0.88,
    metalness: 0.06,
    color: new THREE.Color('#6a4e3a'),
  });

  const cloakMat = new THREE.MeshStandardMaterial({
    map: cloneTiledTexture(textures.cloakCrimson, 1.2, 1.4),
    roughness: 0.9,
    metalness: 0.04,
    color: new THREE.Color('#7a322d'),
    side: THREE.DoubleSide,
  });

  const skinMat = new THREE.MeshStandardMaterial({
    roughness: 0.82,
    metalness: 0.02,
    color: new THREE.Color('#c99d7c'),
  });

  const hairMat = new THREE.MeshStandardMaterial({
    roughness: 0.92,
    metalness: 0.02,
    color: new THREE.Color('#3a2a20'),
  });

  const bloodMat = new THREE.MeshStandardMaterial({
    roughness: 0.62,
    metalness: 0.06,
    color: new THREE.Color('#8a1e1e'),
  });

  // Ground contact shadow beneath sitting figure
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.58, 28),
    new THREE.MeshBasicMaterial({ color: 0x050404, transparent: true, opacity: 0.48 })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set(0, 0.02, 0.16);
  root.add(shadow);

  // --- Pelvis / hips group ---
  const pelvisGroup = new THREE.Group();
  pelvisGroup.position.set(0, 0.02, 0);
  root.add(pelvisGroup);

  const pelvisMesh = new THREE.Mesh(
    createLoftedMeshGeometry(
      [
        { y: 0.0, rx: 0.21, rz: 0.17 },
        { y: 0.1, rx: 0.23, rz: 0.18 },
        { y: 0.2, rx: 0.215, rz: 0.158 },
      ],
      20
    ),
    tunicMat
  );
  pelvisMesh.castShadow = true;
  pelvisMesh.receiveShadow = true;
  pelvisGroup.add(pelvisMesh);

  // --- Articulated seated legs parented to pelvis ---
  // Left leg: knee bent up naturally, foot planted flat on ground (y >= 0)
  const leftLeg = buildArticulatedLeg({
    thighLen: 0.34,
    shinLen: 0.33,
    hipRot: [-2.34, 0.16, -0.05],
    kneeRot: [2.04, 0, 0],
    ankleRot: [0.3, 0, 0.04],
    thighMat: tunicMat,
    shinMat: armorMat,
    kneeMat: trimSteelMat,
    bootLeatherMat: tunicMat,
    bootTrimMat: trimSteelMat,
  });
  leftLeg.hipGroup.position.set(-0.13, 0.11, 0.08);
  pelvisGroup.add(leftLeg.hipGroup);

  // Right leg: stretched more flat & relaxed out in front, heel resting cleanly on ground (y >= 0)
  const rightLeg = buildArticulatedLeg({
    thighLen: 0.35,
    shinLen: 0.34,
    hipRot: [-1.64, -0.18, 0.05],
    kneeRot: [0.22, 0, 0],
    ankleRot: [-0.22, -0.04, -0.02],
    thighMat: tunicMat,
    shinMat: armorMat,
    kneeMat: trimSteelMat,
    bootLeatherMat: tunicMat,
    bootTrimMat: trimSteelMat,
  });
  rightLeg.hipGroup.position.set(0.13, 0.095, 0.09);
  pelvisGroup.add(rightLeg.hipGroup);

  // --- Spine / Torso hierarchy (pelvis -> spinePivot -> chestPivot -> neckPivot -> headGroup) ---
  const spinePivot = new THREE.Group();
  spinePivot.position.set(0, 0.15, 0.0);
  spinePivot.rotation.x = -0.26;
  pelvisGroup.add(spinePivot);

  // Lower abdomen / waist under armor
  const waistMesh = new THREE.Mesh(
    createLoftedMeshGeometry(
      [
        { y: -0.02, rx: 0.19, rz: 0.145 },
        { y: 0.08, rx: 0.2, rz: 0.152 },
        { y: 0.18, rx: 0.215, rz: 0.162 },
        { y: 0.24, rx: 0.22, rz: 0.166 },
      ],
      20
    ),
    armorMat
  );
  waistMesh.castShadow = true;
  waistMesh.receiveShadow = true;
  spinePivot.add(waistMesh);

  // Thick leather belt with rounded steel buckle & soft leather pouch
  const belt = new THREE.Mesh(
    createLoftedMeshGeometry(
      [
        { y: 0.055, rx: 0.214, rz: 0.164 },
        { y: 0.135, rx: 0.222, rz: 0.17 },
      ],
      20
    ),
    tunicMat
  );
  spinePivot.add(belt);

  const buckleFrame = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.011, 10, 18), trimSteelMat);
  buckleFrame.scale.set(1.22, 0.92, 0.72);
  buckleFrame.position.set(0, 0.095, 0.168);
  spinePivot.add(buckleFrame);

  const bucklePin = new THREE.Mesh(new THREE.CapsuleGeometry(0.008, 0.044, 6, 10), trimSteelMat);
  bucklePin.rotation.z = Math.PI / 2;
  bucklePin.position.set(0, 0.095, 0.176);
  spinePivot.add(bucklePin);

  const pouch = new THREE.Mesh(new THREE.SphereGeometry(0.062, 16, 12), tunicMat);
  pouch.scale.set(0.82, 1.02, 0.92);
  pouch.position.set(-0.22, 0.085, 0.045);
  pouch.castShadow = true;
  spinePivot.add(pouch);

  // Upper chest / ribcage pivot for natural slumped curve & breathing heave
  const chestPivot = new THREE.Group();
  chestPivot.position.set(0, 0.19, 0.0);
  chestPivot.rotation.x = -0.08;
  spinePivot.add(chestPivot);

  const chest = new THREE.Mesh(
    createLoftedMeshGeometry(
      [
        { y: -0.03, rx: 0.212, rz: 0.158 },
        { y: 0.1, rx: 0.252, rz: 0.186 },
        { y: 0.25, rx: 0.272, rz: 0.196 },
        { y: 0.35, rx: 0.242, rz: 0.168 },
        { y: 0.42, rx: 0.132, rz: 0.122 },
      ],
      20
    ),
    armorMat
  );
  chest.castShadow = true;
  chest.receiveShadow = true;
  chestPivot.add(chest);

  // Smooth sculpted breastplate ridge
  const chestRidge = new THREE.Mesh(
    createLoftedMeshGeometry(
      [
        { y: 0.08, rx: 0.018, rz: 0.018 },
        { y: 0.2, rx: 0.065, rz: 0.032 },
        { y: 0.32, rx: 0.088, rz: 0.036 },
        { y: 0.36, rx: 0.045, rz: 0.022 },
      ],
      16
    ),
    trimSteelMat
  );
  chestRidge.position.set(0, 0.0, 0.172);
  chestPivot.add(chestRidge);

  const gorget = new THREE.Mesh(
    createLoftedMeshGeometry(
      [
        { y: 0.32, rx: 0.202, rz: 0.166 },
        { y: 0.41, rx: 0.146, rz: 0.135 },
      ],
      20
    ),
    trimSteelMat
  );
  chestPivot.add(gorget);
  addRivetRing(chestPivot, 0.196, 0.335, 8, trimSteelMat, -Math.PI * 0.4, Math.PI * 0.4, 0.011);

  // Smooth crimson wound stain on cuirass
  const woundSpot = new THREE.Mesh(new THREE.SphereGeometry(0.068, 16, 12), bloodMat);
  woundSpot.scale.set(1.18, 0.86, 0.18);
  woundSpot.position.set(0.055, 0.09, 0.178);
  chestPivot.add(woundSpot);

  // Smooth curved tattered mercenary cloak draped behind shoulders
  const cloakGeo = buildDrapedCloakGeometry(
    5,
    4,
    0.46,
    0.68,
    0.36,
    -0.28,
    -0.155,
    (u, v) => -v * 0.13 - Math.sin(u * Math.PI) * (0.045 + v * 0.03)
  );
  const cloak = new THREE.Mesh(cloakGeo, cloakMat);
  cloak.castShadow = true;
  chestPivot.add(cloak);

  // Layered domed steel shoulder pauldrons with smooth rim bands & rivets
  const pauldrons = [];
  for (const side of [-1, 1]) {
    const pGroup = new THREE.Group();
    pGroup.position.set(side * 0.255, 0.3, 0.0);
    pGroup.rotation.z = side * -0.34;

    const pDome = new THREE.Mesh(
      new THREE.SphereGeometry(0.125, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.6),
      armorMat
    );
    pDome.scale.set(1.08, 0.88, 1.05);
    pDome.castShadow = true;

    const pRim = new THREE.Mesh(new THREE.TorusGeometry(0.116, 0.015, 12, 22), trimSteelMat);
    pRim.rotation.x = Math.PI / 2;
    pRim.position.y = -0.015;

    const rivet = new THREE.Mesh(new THREE.SphereGeometry(0.015, 10, 8), trimSteelMat);
    rivet.position.set(side * 0.06, 0.04, 0.09);

    pGroup.add(pDome, pRim, rivet);
    chestPivot.add(pGroup);
    pauldrons.push(pGroup);
  }

  // --- Neck & sculpted human head ---
  const neckPivot = new THREE.Group();
  neckPivot.position.set(0, 0.4, 0.015);
  neckPivot.rotation.set(0.16, 0.02, -0.04);
  chestPivot.add(neckPivot);

  const neckMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.078, 0.09, 16), skinMat);
  neckMesh.position.y = 0.03;
  neckPivot.add(neckMesh);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.08, 0.015);
  headGroup.rotation.set(0.14, 0.06, -0.06);
  neckPivot.add(headGroup);

  const headSections = [
    { y: -0.13, z: 0.02, rx: 0.085, rz: 0.095 },
    { y: -0.05, z: 0.01, rx: 0.125, rz: 0.132 },
    { y: 0.04, z: 0.01, rx: 0.135, rz: 0.14 },
    { y: 0.12, z: -0.01, rx: 0.122, rz: 0.128 },
    { y: 0.17, z: -0.01, rx: 0.062, rz: 0.068 },
  ];
  const headGeo = createLoftedMeshGeometry(headSections, 20);
  const headMesh = new THREE.Mesh(headGeo, skinMat);
  headMesh.castShadow = true;
  headGroup.add(headMesh);

  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.028, 12, 10), skinMat);
    ear.scale.set(0.55, 1.1, 0.8);
    ear.position.set(side * 0.128, 0.0, -0.01);
    headGroup.add(ear);
  }

  // Clean sculpted gothic face (no face texture): strong brow ridge, recessed eyes, sculpted nose, weary mouth & beard
  const eyeSocketMat = new THREE.MeshStandardMaterial({
    roughness: 0.95,
    metalness: 0.0,
    color: new THREE.Color('#4a382c'),
  });
  const eyeBallMat = new THREE.MeshStandardMaterial({
    roughness: 0.35,
    metalness: 0.05,
    color: new THREE.Color('#181412'),
  });

  // Heavy furrowed brow ridge
  const browRidge = new THREE.Mesh(new THREE.CapsuleGeometry(0.017, 0.135, 6, 12), skinMat);
  browRidge.rotation.z = Math.PI / 2;
  browRidge.scale.set(1.0, 0.9, 1.15);
  browRidge.position.set(0, 0.052, 0.135);
  headGroup.add(browRidge);

  // Subtle recessed eye sockets, tired dark eyes & furrowed eyebrows
  for (const side of [-1, 1]) {
    const socket = new THREE.Mesh(new THREE.SphereGeometry(0.026, 12, 10), eyeSocketMat);
    socket.scale.set(1.18, 0.72, 0.45);
    socket.position.set(side * 0.048, 0.026, 0.132);
    headGroup.add(socket);

    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.013, 10, 8), eyeBallMat);
    eye.scale.set(1.15, 0.85, 0.75);
    eye.position.set(side * 0.048, 0.024, 0.141);
    headGroup.add(eye);

    const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.008, 0.038, 4, 8), hairMat);
    brow.rotation.z = Math.PI / 2 + side * -0.18;
    brow.position.set(side * 0.048, 0.048, 0.146);
    headGroup.add(brow);
  }

  // Sculpted nose bridge, tip, and wings
  const noseBridge = new THREE.Mesh(new THREE.CapsuleGeometry(0.013, 0.046, 6, 12), skinMat);
  noseBridge.rotation.x = 0.24;
  noseBridge.position.set(0, 0.004, 0.146);
  headGroup.add(noseBridge);

  const noseTip = new THREE.Mesh(new THREE.SphereGeometry(0.018, 12, 10), skinMat);
  noseTip.scale.set(1.05, 0.85, 1.12);
  noseTip.position.set(0, -0.022, 0.156);
  headGroup.add(noseTip);

  for (const side of [-1, 1]) {
    const nostril = new THREE.Mesh(new THREE.SphereGeometry(0.010, 8, 6), skinMat);
    nostril.position.set(side * 0.014, -0.025, 0.148);
    headGroup.add(nostril);
  }

  // Weary dark slightly-parted mouth recess
  const mouth = new THREE.Mesh(new THREE.CapsuleGeometry(0.006, 0.036, 4, 8), eyeSocketMat);
  mouth.rotation.z = Math.PI / 2;
  mouth.position.set(0, -0.056, 0.140);
  headGroup.add(mouth);

  // Full weathered beard hugging jaw & chin below the mouth
  const beard = new THREE.Mesh(
    createLoftedMeshGeometry(
      [
        { y: -0.145, z: 0.028, rx: 0.104, rz: 0.114 },
        { y: -0.105, z: 0.026, rx: 0.126, rz: 0.136 },
        { y: -0.072, z: 0.022, rx: 0.132, rz: 0.140 },
      ],
      20
    ),
    hairMat
  );
  headGroup.add(beard);

  // Smooth layered hair cap seated snugly on the skull (zero floating gap)
  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.148, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.54),
    hairMat
  );
  hairCap.scale.set(1.0, 0.96, 1.04);
  hairCap.position.set(0, 0.052, -0.012);
  hairCap.castShadow = true;
  headGroup.add(hairCap);

  // --- Articulated arms attached to chestPivot ---
  // Left arm braced weakly down onto the ground/side
  const leftArm = buildArticulatedArm({
    upperLen: 0.24,
    foreLen: 0.24,
    upperRot: [0.05, 0, -0.32],
    elbowRot: [-0.36, 0, 0.22],
    sleeveMat: tunicMat,
    cuffMat: armorMat,
    skinMat,
  });
  leftArm.shoulderGroup.position.set(-0.24, 0.29, 0.02);
  chestPivot.add(leftArm.shoulderGroup);

  // Right arm bent smoothly at the elbow clutching the wounded chest
  const rightArm = buildArticulatedArm({
    upperLen: 0.23,
    foreLen: 0.23,
    upperRot: [-0.35, 0, 0.36],
    elbowRot: [-1.18, 0, -0.82],
    sleeveMat: tunicMat,
    cuffMat: armorMat,
    skinMat,
  });
  rightArm.shoulderGroup.position.set(0.24, 0.29, 0.02);
  chestPivot.add(rightArm.shoulderGroup);

  // --- Dropped battered sword resting on the ground beside Bolgan ---
  const droppedSword = new THREE.Group();
  droppedSword.position.set(-0.44, 0.035, 0.28);
  droppedSword.rotation.set(Math.PI / 2 - 0.04, 0.12, -0.68);

  const sGrip = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.22, 16), tunicMat);
  droppedSword.add(sGrip);

  const sPommel = new THREE.Mesh(new THREE.SphereGeometry(0.036, 14, 12), trimSteelMat);
  sPommel.scale.set(1.0, 0.88, 1.0);
  sPommel.position.y = -0.13;
  droppedSword.add(sPommel);

  const sGuard = new THREE.Mesh(new THREE.CapsuleGeometry(0.019, 0.19, 8, 14), trimSteelMat);
  sGuard.rotation.z = Math.PI / 2;
  sGuard.scale.set(1.0, 1.0, 0.85);
  sGuard.position.y = 0.12;
  droppedSword.add(sGuard);

  const sBlade = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.044, 0.58, 4), trimSteelMat);
  sBlade.rotation.y = Math.PI / 4;
  sBlade.scale.set(1.0, 1, 0.3);
  sBlade.position.y = 0.42;
  sBlade.castShadow = true;
  droppedSword.add(sBlade);

  const sTip = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.14, 4), trimSteelMat);
  sTip.rotation.y = Math.PI / 4;
  sTip.scale.set(1.0, 1, 0.3);
  sTip.position.y = 0.78;
  droppedSword.add(sTip);

  root.add(droppedSword);

  // Base poses for layered breathing animation
  const baseSpineRotX = spinePivot.rotation.x;
  const baseChestRotX = chestPivot.rotation.x;
  const baseNeckRotX = neckPivot.rotation.x;
  const baseHeadRotX = headGroup.rotation.x;
  const baseHeadRotZ = headGroup.rotation.z;
  const baseLeftShoulderZ = leftArm.shoulderGroup.rotation.z;
  const baseRightShoulderZ = rightArm.shoulderGroup.rotation.z;
  const baseLeftUpperX = leftArm.upperPivot.rotation.x;
  const baseRightUpperX = rightArm.upperPivot.rotation.x;
  const baseLeftElbowX = leftArm.elbowPivot.rotation.x;
  const baseRightElbowX = rightArm.elbowPivot.rotation.x;
  const baseLeftPauldronY = pauldrons[0].position.y;
  const baseRightPauldronY = pauldrons[1].position.y;

  return {
    root,
    update(time) {
      // Heavy wounded breathing cycle with subtle phase lag up the spine
      const breath = Math.sin(time * 2.1);
      const breathLag = Math.sin(time * 2.1 - 0.35);
      const breathIn = (breath + 1) * 0.5;

      // Spine rocks slightly forward/back; chest expands softly
      spinePivot.rotation.x = baseSpineRotX + breath * 0.018;
      chestPivot.rotation.x = baseChestRotX - breath * 0.026;
      chestPivot.scale.set(1.0 + breathIn * 0.014, 1.0 + breathIn * 0.01, 1.0 + breathIn * 0.028);

      // Shoulders / pauldrons rise slightly on inhale
      const shoulderLift = breathIn * 0.012;
      pauldrons[0].position.y = baseLeftPauldronY + shoulderLift;
      pauldrons[1].position.y = baseRightPauldronY + shoulderLift;
      leftArm.shoulderGroup.rotation.z = baseLeftShoulderZ - breath * 0.016;
      rightArm.shoulderGroup.rotation.z = baseRightShoulderZ + breath * 0.02;

      // Arms & elbows respond subtly to chest expansion and brace
      leftArm.upperPivot.rotation.x = baseLeftUpperX - breath * 0.014;
      leftArm.elbowPivot.rotation.x = baseLeftElbowX + breath * 0.02;
      rightArm.upperPivot.rotation.x = baseRightUpperX - breathLag * 0.022;
      rightArm.elbowPivot.rotation.x = baseRightElbowX - breathLag * 0.032;

      // Neck & weary head shift subtly with delayed exhale dip
      neckPivot.rotation.x = baseNeckRotX + breathLag * 0.024;
      headGroup.rotation.x = baseHeadRotX + breathLag * 0.028;
      headGroup.rotation.z = baseHeadRotZ + Math.sin(time * 1.05) * 0.016;
    },
  };
}
