import * as THREE from 'three';
import { cloneTiledTexture } from '../textures.js';
import { createLoftedMeshGeometry } from './lowPolyMesh.js';

function addRivetRing(parent, radius, y, count, mat, startAngle = 0, endAngle = Math.PI * 2, rivetR = 0.012) {
  const geo = new THREE.OctahedronGeometry(rivetR, 0);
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

// Builds a continuous lofted two-segment arm (shoulder ball -> upper arm -> rounded elbow -> forearm -> hand)
function buildArticulatedArm({ upperLen, foreLen, upperRot, elbowRot, sleeveMat, cuffMat, skinMat }) {
  const shoulderGroup = new THREE.Group();

  const shoulderBall = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 8), sleeveMat);
  shoulderBall.castShadow = true;
  shoulderGroup.add(shoulderBall);

  const upperPivot = new THREE.Group();
  upperPivot.rotation.set(upperRot[0], upperRot[1], upperRot[2]);
  shoulderGroup.add(upperPivot);

  const upperGeo = createLoftedMeshGeometry(
    [
      { y: -upperLen,        rx: 0.056, rz: 0.056 },
      { y: -upperLen * 0.55, rx: 0.068, rz: 0.068 },
      { y: -upperLen * 0.18, rx: 0.072, rz: 0.072 },
      { y: 0.02,             rx: 0.064, rz: 0.064 },
    ],
    10
  );
  const upperMesh = new THREE.Mesh(upperGeo, sleeveMat);
  upperMesh.castShadow = true;
  upperPivot.add(upperMesh);

  const elbowPivot = new THREE.Group();
  elbowPivot.position.set(0, -upperLen, 0);
  elbowPivot.rotation.set(elbowRot[0], elbowRot[1], elbowRot[2]);
  upperPivot.add(elbowPivot);

  const elbowCap = new THREE.Mesh(new THREE.SphereGeometry(0.058, 10, 8), cuffMat);
  elbowCap.scale.set(0.96, 1.0, 1.05);
  elbowCap.castShadow = true;
  elbowPivot.add(elbowCap);

  const foreGeo = createLoftedMeshGeometry(
    [
      { y: -foreLen,        rx: 0.044, rz: 0.046 },
      { y: -foreLen * 0.65, rx: 0.056, rz: 0.054 },
      { y: -foreLen * 0.25, rx: 0.058, rz: 0.058 },
      { y: 0.02,            rx: 0.052, rz: 0.052 },
    ],
    10
  );
  const foreMesh = new THREE.Mesh(foreGeo, cuffMat);
  foreMesh.castShadow = true;
  elbowPivot.add(foreMesh);

  const hand = new THREE.Mesh(new THREE.DodecahedronGeometry(0.052, 1), skinMat);
  hand.scale.set(1.05, 0.88, 1.12);
  hand.position.set(0, -foreLen - 0.025, 0.01);
  hand.castShadow = true;
  elbowPivot.add(hand);

  return shoulderGroup;
}

// High-detail low-poly Gothic 1 wounded mercenary (Bolgan) sitting & leaning back against the bonfire base.
export function createWoundedManModel(textures) {
  const root = new THREE.Group();

  const armorMat = new THREE.MeshStandardMaterial({
    map: cloneTiledTexture(textures.heroArmor, 1.4, 1.4),
    roughness: 0.56,
    metalness: 0.44,
    color: new THREE.Color('#c2bcb2'),
    emissive: new THREE.Color('#1c1a18'),
    emissiveIntensity: 0.22,
    flatShading: true,
  });

  const trimSteelMat = new THREE.MeshStandardMaterial({
    map: cloneTiledTexture(textures.rustedBlade, 1.2, 1.2),
    roughness: 0.46,
    metalness: 0.52,
    color: new THREE.Color('#d4cec4'),
    flatShading: true,
  });

  const tunicMat = new THREE.MeshStandardMaterial({
    map: cloneTiledTexture(textures.woodIron, 1.2, 1.2),
    roughness: 0.9,
    metalness: 0.06,
    color: new THREE.Color('#6a4e3a'),
    flatShading: true,
  });

  const cloakMat = new THREE.MeshStandardMaterial({
    map: cloneTiledTexture(textures.cloakCrimson, 1.2, 1.4),
    roughness: 0.92,
    metalness: 0.04,
    color: new THREE.Color('#7a322d'),
    flatShading: true,
    side: THREE.DoubleSide,
  });

  const skinMat = new THREE.MeshStandardMaterial({
    roughness: 0.84,
    metalness: 0.02,
    color: new THREE.Color('#c99d7c'),
    flatShading: true,
  });

  const hairMat = new THREE.MeshStandardMaterial({
    roughness: 0.92,
    metalness: 0.02,
    color: new THREE.Color('#3a2a20'),
    flatShading: true,
  });

  const bloodMat = new THREE.MeshStandardMaterial({
    roughness: 0.68,
    metalness: 0.05,
    color: new THREE.Color('#8a1e1e'),
    flatShading: true,
  });

  // Ground contact shadow beneath sitting figure
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.56, 20),
    new THREE.MeshBasicMaterial({ color: 0x050404, transparent: true, opacity: 0.48 })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set(0, 0.02, 0.16);
  root.add(shadow);

  // --- Seated pelvis & hips ---
  const pelvis = new THREE.Mesh(
    createLoftedMeshGeometry(
      [
        { y: 0.0,  rx: 0.21, rz: 0.17 },
        { y: 0.12, rx: 0.23, rz: 0.18 },
        { y: 0.20, rx: 0.22, rz: 0.16 },
      ],
      12
    ),
    tunicMat
  );
  pelvis.position.set(0, 0.015, 0);
  pelvis.castShadow = true;
  pelvis.receiveShadow = true;
  root.add(pelvis);

  // --- Articulated seated legs with knee poleyns, steel greaves & rounded boots ---
  const thighGeo = createLoftedMeshGeometry(
    [
      { y: -0.20, rx: 0.072, rz: 0.074 },
      { y:  0.0,  rx: 0.086, rz: 0.088 },
      { y:  0.20, rx: 0.095, rz: 0.096 },
    ],
    10
  );
  const shinGeo = createLoftedMeshGeometry(
    [
      { y: -0.19, rx: 0.058, rz: 0.062 },
      { y:  0.0,  rx: 0.072, rz: 0.076 },
      { y:  0.19, rx: 0.074, rz: 0.078 },
    ],
    10
  );

  function buildBoot() {
    const g = new THREE.Group();
    const sole = new THREE.Mesh(new THREE.CylinderGeometry(0.074, 0.078, 0.04, 10), tunicMat);
    sole.scale.set(0.95, 1, 1.55);
    sole.position.set(0, -0.02, 0.045);
    g.add(sole);

    const toeCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.072, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.55),
      trimSteelMat
    );
    toeCap.scale.set(0.95, 0.88, 1.38);
    toeCap.position.set(0, -0.005, 0.065);
    toeCap.castShadow = true;
    g.add(toeCap);

    const ankle = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.072, 0.08, 10), armorMat);
    ankle.position.set(0, 0.035, 0.0);
    g.add(ankle);
    return g;
  }

  // Left leg: knee bent up slightly
  const leftThigh = new THREE.Mesh(thighGeo, tunicMat);
  leftThigh.position.set(-0.145, 0.175, 0.19);
  leftThigh.rotation.set(Math.PI * 0.35, 0, 0.12);
  leftThigh.castShadow = true;
  root.add(leftThigh);

  const leftKnee = new THREE.Mesh(new THREE.OctahedronGeometry(0.064, 1), trimSteelMat);
  leftKnee.scale.set(1.0, 0.95, 0.82);
  leftKnee.position.set(-0.165, 0.275, 0.37);
  leftKnee.castShadow = true;
  root.add(leftKnee);

  const leftShin = new THREE.Mesh(shinGeo, armorMat);
  leftShin.position.set(-0.175, 0.155, 0.41);
  leftShin.rotation.x = -Math.PI * 0.12;
  leftShin.castShadow = true;
  root.add(leftShin);

  const leftBoot = buildBoot();
  leftBoot.position.set(-0.175, 0.045, 0.46);
  root.add(leftBoot);

  // Right leg: stretched more flat on the ground
  const rightThigh = new THREE.Mesh(thighGeo, tunicMat);
  rightThigh.position.set(0.145, 0.11, 0.21);
  rightThigh.rotation.set(Math.PI * 0.46, 0, -0.14);
  rightThigh.castShadow = true;
  root.add(rightThigh);

  const rightKnee = new THREE.Mesh(new THREE.OctahedronGeometry(0.062, 1), trimSteelMat);
  rightKnee.scale.set(1.0, 0.92, 0.82);
  rightKnee.position.set(0.175, 0.11, 0.40);
  rightKnee.castShadow = true;
  root.add(rightKnee);

  const rightShin = new THREE.Mesh(shinGeo, armorMat);
  rightShin.position.set(0.205, 0.08, 0.56);
  rightShin.rotation.set(Math.PI * 0.44, 0, -0.12);
  rightShin.castShadow = true;
  root.add(rightShin);

  const rightBoot = buildBoot();
  rightBoot.position.set(0.24, 0.055, 0.72);
  rightBoot.rotation.y = -0.16;
  root.add(rightBoot);

  // --- Torso group (leans back against bonfire base; animates with slow wounded breathing) ---
  const torsoPivot = new THREE.Group();
  torsoPivot.position.set(0, 0.16, 0.0);
  torsoPivot.rotation.x = -0.32;
  root.add(torsoPivot);

  // Detailed steel cuirass (waist -> ribcage -> broad chest -> gorget collar)
  const torso = new THREE.Mesh(
    createLoftedMeshGeometry(
      [
        { y: 0.0,  rx: 0.19, rz: 0.14 },
        { y: 0.14, rx: 0.21, rz: 0.16 },
        { y: 0.30, rx: 0.25, rz: 0.185 },
        { y: 0.44, rx: 0.27, rz: 0.195 },
        { y: 0.54, rx: 0.24, rz: 0.165 },
        { y: 0.61, rx: 0.13, rz: 0.12 },
      ],
      12
    ),
    armorMat
  );
  torso.castShadow = true;
  torso.receiveShadow = true;
  torsoPivot.add(torso);

  // Breastplate ridge & riveted collar gorget
  const chestRidge = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.28, 4), trimSteelMat);
  chestRidge.rotation.x = Math.PI;
  chestRidge.scale.set(1.0, 1, 0.42);
  chestRidge.position.set(0, 0.38, 0.18);
  torsoPivot.add(chestRidge);

  const gorget = new THREE.Mesh(
    createLoftedMeshGeometry(
      [
        { y: 0.51, rx: 0.20, rz: 0.165 },
        { y: 0.60, rx: 0.145, rz: 0.135 },
      ],
      12
    ),
    trimSteelMat
  );
  torsoPivot.add(gorget);
  addRivetRing(torsoPivot, 0.195, 0.525, 8, trimSteelMat, -Math.PI * 0.4, Math.PI * 0.4, 0.011);

  // Thick leather belt with steel buckle & hip pouch
  const belt = new THREE.Mesh(
    createLoftedMeshGeometry(
      [
        { y: 0.06, rx: 0.215, rz: 0.162 },
        { y: 0.14, rx: 0.222, rz: 0.168 },
      ],
      12
    ),
    tunicMat
  );
  torsoPivot.add(belt);

  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.075, 0.032), trimSteelMat);
  buckle.position.set(0, 0.10, 0.17);
  torsoPivot.add(buckle);

  const pouch = new THREE.Mesh(new THREE.DodecahedronGeometry(0.062, 1), tunicMat);
  pouch.scale.set(0.85, 1.0, 1.0);
  pouch.position.set(-0.22, 0.09, 0.05);
  torsoPivot.add(pouch);

  // Flattened crimson wound stain on cuirass
  const woundSpot = new THREE.Mesh(new THREE.DodecahedronGeometry(0.068, 1), bloodMat);
  woundSpot.scale.set(1.15, 0.85, 0.16);
  woundSpot.position.set(0.055, 0.26, 0.175);
  torsoPivot.add(woundSpot);

  // Tattered mercenary cloak draped behind shoulders
  const cloakVerts = new Float32Array([
    -0.23, 0.54, -0.14,
    -0.08, 0.55, -0.17,
     0.08, 0.55, -0.17,
     0.23, 0.54, -0.14,
    -0.30, 0.18, -0.20,
    -0.11, 0.18, -0.24,
     0.11, 0.18, -0.24,
     0.30, 0.18, -0.20,
    -0.34, -0.10, -0.26,
     0.00, -0.14, -0.28,
     0.34, -0.10, -0.26,
  ]);
  const cloakIndices = [
    0, 4, 5,  0, 5, 1,
    1, 5, 6,  1, 6, 2,
    2, 6, 7,  2, 7, 3,
    4, 8, 9,  4, 9, 5,
    5, 9, 6,  6, 9, 10,
    6, 10, 7,
  ];
  const cloakGeo = new THREE.BufferGeometry();
  cloakGeo.setAttribute('position', new THREE.BufferAttribute(cloakVerts, 3));
  cloakGeo.setIndex(cloakIndices);
  cloakGeo.computeVertexNormals();
  const cloakUvs = new Float32Array((cloakVerts.length / 3) * 2);
  for (let i = 0; i < cloakVerts.length / 3; i++) {
    cloakUvs[i * 2] = (cloakVerts[i * 3] + 0.35) / 0.7;
    cloakUvs[i * 2 + 1] = 0.5 + cloakVerts[i * 3 + 1];
  }
  cloakGeo.setAttribute('uv', new THREE.BufferAttribute(cloakUvs, 2));
  const cloak = new THREE.Mesh(cloakGeo, cloakMat);
  cloak.castShadow = true;
  torsoPivot.add(cloak);

  // Layered domed steel shoulder pauldrons with rim bands & rivets
  for (const side of [-1, 1]) {
    const pGroup = new THREE.Group();
    pGroup.position.set(side * 0.255, 0.49, 0.0);
    pGroup.rotation.z = side * -0.34;

    const pDome = new THREE.Mesh(
      new THREE.SphereGeometry(0.125, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.6),
      armorMat
    );
    pDome.scale.set(1.08, 0.88, 1.05);
    pDome.castShadow = true;

    const pRim = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.016, 6, 10), trimSteelMat);
    pRim.rotation.x = Math.PI / 2;
    pRim.position.y = -0.015;

    const rivet = new THREE.Mesh(new THREE.OctahedronGeometry(0.016, 0), trimSteelMat);
    rivet.position.set(side * 0.06, 0.04, 0.09);

    pGroup.add(pDome, pRim, rivet);
    torsoPivot.add(pGroup);
  }

  // --- Sculpted low-poly human head (tilted weakly, weary expression, beard & hair) ---
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.66, 0.03);
  headGroup.rotation.set(0.28, 0.08, -0.1);
  torsoPivot.add(headGroup);

  const headGeo = createLoftedMeshGeometry(
    [
      { y: -0.13, z: 0.02,  rx: 0.085, rz: 0.095 }, // Chin / jaw
      { y: -0.05, z: 0.01,  rx: 0.125, rz: 0.132 }, // Cheeks
      { y:  0.04, z: 0.01,  rx: 0.135, rz: 0.140 }, // Brow
      { y:  0.12, z: -0.01, rx: 0.122, rz: 0.128 }, // Upper cranium
      { y:  0.17, z: -0.01, rx: 0.062, rz: 0.068 }, // Crown
    ],
    12
  );
  const headMesh = new THREE.Mesh(headGeo, skinMat);
  headMesh.castShadow = true;
  headGroup.add(headMesh);

  // Nose & ears
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.065, 5), skinMat);
  nose.rotation.x = Math.PI / 2 + 0.18;
  nose.position.set(0, -0.01, 0.142);
  headGroup.add(nose);

  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.028, 6, 5), skinMat);
    ear.scale.set(0.55, 1.1, 0.8);
    ear.position.set(side * 0.128, 0.0, -0.01);
    headGroup.add(ear);

    // Tired squinting/closed eyes
    const eyeLine = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.012, 0.015), hairMat);
    eyeLine.position.set(side * 0.046, 0.028, 0.13);
    eyeLine.rotation.z = side * -0.14;
    headGroup.add(eyeLine);
  }

  // Rugged dark beard along lower jaw (sized cleanly outside headMesh)
  const beard = new THREE.Mesh(
    createLoftedMeshGeometry(
      [
        { y: -0.145, z: 0.032, rx: 0.105, rz: 0.115 },
        { y: -0.055, z: 0.024, rx: 0.136, rz: 0.144 },
      ],
      12
    ),
    hairMat
  );
  headGroup.add(beard);

  // Full dark layered hair dome covering the crown
  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.156, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.48),
    hairMat
  );
  hairCap.scale.set(1.0, 0.96, 1.06);
  hairCap.position.set(0, 0.068, -0.014);
  hairCap.castShadow = true;
  headGroup.add(hairCap);

  // --- Articulated connected arms ---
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
  leftArm.position.set(-0.24, 0.48, 0.02);
  torsoPivot.add(leftArm);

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
  rightArm.position.set(0.24, 0.48, 0.02);
  torsoPivot.add(rightArm);

  // --- Dropped battered sword resting on the ground beside Bolgan ---
  const droppedSword = new THREE.Group();
  droppedSword.position.set(-0.44, 0.035, 0.28);
  droppedSword.rotation.set(Math.PI / 2 - 0.04, 0.12, -0.68);

  const sGrip = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.22, 6), tunicMat);
  droppedSword.add(sGrip);

  const sPommel = new THREE.Mesh(new THREE.OctahedronGeometry(0.038, 1), trimSteelMat);
  sPommel.position.y = -0.13;
  droppedSword.add(sPommel);

  const sGuard = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.035, 0.04), trimSteelMat);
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

  const baseHeadRotX = headGroup.rotation.x;
  const baseTorsoRotX = torsoPivot.rotation.x;

  return {
    root,
    update(time) {
      const breath = Math.sin(time * 2.1);
      torsoPivot.rotation.x = baseTorsoRotX + breath * 0.028;
      headGroup.rotation.x = baseHeadRotX + breath * 0.035;
    },
  };
}
