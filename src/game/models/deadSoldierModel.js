import * as THREE from 'three';
import { cloneTiledTexture } from '../textures.js';
import { createLoftedMeshGeometry } from './lowPolyMesh.js';

function createDisposer(root) {
  const seenGeo = new Set();
  const seenMat = new Set();
  root.traverse((obj) => {
    if (obj.isMesh) {
      if (obj.geometry) seenGeo.add(obj.geometry);
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (m) {
          seenMat.add(m);
          if (m.map) seenMat.add(m.map);
        }
      }
    }
  });
  return () => {
    for (const g of seenGeo) g.dispose?.();
    for (const m of seenMat) m.dispose?.();
  };
}

function buildSmoothHand(skinMat, cuffMat) {
  const hand = new THREE.Group();

  const wrist = new THREE.Mesh(new THREE.SphereGeometry(0.042, 12, 10), cuffMat);
  wrist.scale.set(1.0, 0.85, 0.96);
  wrist.position.set(0, 0.008, 0);
  wrist.castShadow = true;
  hand.add(wrist);

  const palm = new THREE.Mesh(new THREE.SphereGeometry(0.045, 14, 10), skinMat);
  palm.scale.set(0.95, 1.04, 0.72);
  palm.position.set(0, -0.026, 0.008);
  palm.castShadow = true;
  hand.add(palm);

  const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.026, 6, 10), skinMat);
  thumb.position.set(0.035, -0.022, 0.018);
  thumb.rotation.set(0.28, 0, -0.58);
  hand.add(thumb);

  const fingers = new THREE.Mesh(new THREE.CapsuleGeometry(0.026, 0.024, 6, 12), skinMat);
  fingers.scale.set(1.15, 0.88, 0.65);
  fingers.position.set(0, -0.056, 0.016);
  fingers.rotation.x = 0.25;
  fingers.castShadow = true;
  hand.add(fingers);

  return hand;
}

function buildSmoothBoot(leatherMat, armorMat, trimMat) {
  const boot = new THREE.Group();

  const ankle = new THREE.Mesh(
    createLoftedMeshGeometry(
      [
        { y: -0.01, rx: 0.06, rz: 0.064 },
        { y: 0.04, rx: 0.065, rz: 0.069 },
        { y: 0.09, rx: 0.068, rz: 0.072 },
      ],
      16
    ),
    armorMat
  );
  ankle.castShadow = true;
  boot.add(ankle);

  const sole = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.069, 0.035, 16), leatherMat);
  sole.scale.set(0.95, 1.0, 1.58);
  sole.position.set(0, -0.026, 0.046);
  sole.castShadow = true;
  sole.receiveShadow = true;
  boot.add(sole);

  const toeCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.065, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
    trimMat
  );
  toeCap.scale.set(0.96, 0.88, 1.44);
  toeCap.position.set(0, -0.014, 0.062);
  toeCap.castShadow = true;
  boot.add(toeCap);

  const heel = new THREE.Mesh(new THREE.SphereGeometry(0.058, 14, 10), leatherMat);
  heel.scale.set(0.94, 0.65, 1.0);
  heel.position.set(0, -0.01, -0.02);
  boot.add(heel);

  return boot;
}

function buildArticulatedArm({ upperLen, foreLen, upperRot, elbowRot, upperMat, lowerMat, skinMat }) {
  const shoulderGroup = new THREE.Group();

  const shoulderBall = new THREE.Mesh(new THREE.SphereGeometry(0.064, 16, 12), upperMat);
  shoulderBall.castShadow = true;
  shoulderGroup.add(shoulderBall);

  const upperPivot = new THREE.Group();
  upperPivot.rotation.set(upperRot[0], upperRot[1], upperRot[2]);
  shoulderGroup.add(upperPivot);

  const upperMesh = new THREE.Mesh(
    createLoftedMeshGeometry(
      [
        { y: -upperLen - 0.008, rx: 0.055, rz: 0.056 },
        { y: -upperLen * 0.55, rx: 0.068, rz: 0.07 },
        { y: -upperLen * 0.2, rx: 0.072, rz: 0.074 },
        { y: 0.02, rx: 0.066, rz: 0.066 },
      ],
      16
    ),
    upperMat
  );
  upperMesh.castShadow = true;
  upperPivot.add(upperMesh);

  const elbowPivot = new THREE.Group();
  elbowPivot.position.set(0, -upperLen, 0);
  elbowPivot.rotation.set(elbowRot[0], elbowRot[1], elbowRot[2]);
  upperPivot.add(elbowPivot);

  const elbowCap = new THREE.Mesh(new THREE.SphereGeometry(0.058, 16, 12), lowerMat);
  elbowCap.scale.set(0.98, 1.0, 1.08);
  elbowCap.castShadow = true;
  elbowPivot.add(elbowCap);

  const foreMesh = new THREE.Mesh(
    createLoftedMeshGeometry(
      [
        { y: -foreLen, rx: 0.044, rz: 0.046 },
        { y: -foreLen * 0.55, rx: 0.058, rz: 0.06 },
        { y: -foreLen * 0.2, rx: 0.06, rz: 0.062 },
        { y: 0.018, rx: 0.054, rz: 0.054 },
      ],
      16
    ),
    lowerMat
  );
  foreMesh.castShadow = true;
  elbowPivot.add(foreMesh);

  const hand = buildSmoothHand(skinMat, lowerMat);
  hand.position.set(0, -foreLen, 0);
  elbowPivot.add(hand);

  return { shoulderGroup, upperPivot, elbowPivot };
}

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

  const hipBall = new THREE.Mesh(new THREE.SphereGeometry(0.084, 16, 12), thighMat);
  hipBall.castShadow = true;
  hipGroup.add(hipBall);

  const thighPivot = new THREE.Group();
  thighPivot.rotation.set(hipRot[0], hipRot[1], hipRot[2]);
  hipGroup.add(thighPivot);

  const thighMesh = new THREE.Mesh(
    createLoftedMeshGeometry(
      [
        { y: -thighLen - 0.01, rx: 0.066, rz: 0.068 },
        { y: -thighLen * 0.55, rx: 0.082, rz: 0.084 },
        { y: -thighLen * 0.2, rx: 0.09, rz: 0.092 },
        { y: 0.02, rx: 0.086, rz: 0.088 },
      ],
      16
    ),
    thighMat
  );
  thighMesh.castShadow = true;
  thighPivot.add(thighMesh);

  const kneePivot = new THREE.Group();
  kneePivot.position.set(0, -thighLen, 0);
  kneePivot.rotation.set(kneeRot[0], kneeRot[1], kneeRot[2]);
  thighPivot.add(kneePivot);

  const kneeBall = new THREE.Mesh(new THREE.SphereGeometry(0.065, 16, 12), thighMat);
  kneeBall.castShadow = true;
  kneePivot.add(kneeBall);

  const poleyn = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 12), kneeMat);
  poleyn.scale.set(1.02, 0.96, 0.78);
  poleyn.position.set(0, 0.0, 0.032);
  poleyn.castShadow = true;
  kneePivot.add(poleyn);

  const shinMesh = new THREE.Mesh(
    createLoftedMeshGeometry(
      [
        { y: -shinLen, rx: 0.052, rz: 0.056 },
        { y: -shinLen * 0.55, rx: 0.066, rz: 0.07 },
        { y: -shinLen * 0.2, rx: 0.07, rz: 0.074 },
        { y: 0.016, rx: 0.064, rz: 0.068 },
      ],
      16
    ),
    shinMat
  );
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
      const tatter = r === rows ? Math.sin(u * Math.PI * 3.0) * 0.028 - (1 - Math.abs(u - 0.5) * 2) * 0.04 : 0;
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

function buildSoldierSword(steelMat, leatherMat) {
  const g = new THREE.Group();
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.024, 0.22, 16), leatherMat);
  g.add(grip);

  const pommel = new THREE.Mesh(new THREE.SphereGeometry(0.034, 14, 12), steelMat);
  pommel.scale.set(1.0, 0.88, 1.0);
  pommel.position.y = -0.125;
  g.add(pommel);

  const guard = new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 0.19, 8, 14), steelMat);
  guard.rotation.z = Math.PI / 2;
  guard.scale.set(1.0, 1.0, 0.85);
  guard.position.y = 0.12;
  g.add(guard);

  const blade = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.042, 0.56, 4), steelMat);
  blade.rotation.y = Math.PI / 4;
  blade.scale.set(1.0, 1.0, 0.28);
  blade.position.y = 0.41;
  blade.castShadow = true;
  g.add(blade);

  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.14, 4), steelMat);
  tip.rotation.y = Math.PI / 4;
  tip.scale.set(1.0, 1.0, 0.28);
  tip.position.y = 0.76;
  g.add(tip);

  return g;
}

function buildKiteShield(woodMat, steelMat, cloakMat) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.15, 0.04, 24), woodMat);
  body.scale.set(1.0, 1.0, 1.45);
  body.castShadow = true;
  g.add(body);

  const crest = new THREE.Mesh(new THREE.CapsuleGeometry(0.056, 0.22, 8, 14), cloakMat);
  crest.rotation.x = Math.PI / 2;
  crest.scale.set(1.3, 1.0, 0.36);
  crest.position.set(0, 0.016, 0);
  g.add(crest);

  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.017, 12, 28), steelMat);
  rim.rotation.x = Math.PI / 2;
  rim.scale.set(1.0, 1.42, 1.0);
  rim.position.y = 0.01;
  g.add(rim);

  const boss = new THREE.Mesh(new THREE.SphereGeometry(0.046, 16, 12), steelMat);
  boss.scale.set(1, 0.56, 1);
  boss.position.y = 0.026;
  g.add(boss);

  return g;
}

function buildSoldierHead(skinMat, steelMat, trimMat) {
  const head = new THREE.Group();

  const cranium = new THREE.Mesh(
    createLoftedMeshGeometry(
      [
        { y: -0.1, rx: 0.085, rz: 0.092 },
        { y: -0.01, rx: 0.115, rz: 0.12 },
        { y: 0.08, rx: 0.118, rz: 0.122 },
        { y: 0.14, rx: 0.068, rz: 0.072 },
      ],
      20
    ),
    skinMat
  );
  cranium.castShadow = true;
  head.add(cranium);

  // Smooth iron kettle/sallet helmet with wide curved brim
  const helmDome = new THREE.Mesh(
    new THREE.SphereGeometry(0.132, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.58),
    steelMat
  );
  helmDome.position.set(0, 0.035, -0.005);
  helmDome.castShadow = true;
  head.add(helmDome);

  const helmBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.146, 0.195, 0.045, 24), trimMat);
  helmBrim.position.set(0, 0.028, -0.008);
  helmBrim.castShadow = true;
  head.add(helmBrim);

  const helmBand = new THREE.Mesh(new THREE.TorusGeometry(0.134, 0.01, 10, 24), trimMat);
  helmBand.rotation.x = Math.PI / 2;
  helmBand.position.set(0, 0.05, -0.005);
  head.add(helmBand);

  const nasal = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.068, 6, 10), trimMat);
  nasal.scale.set(1.0, 1.0, 0.72);
  nasal.position.set(0, -0.015, 0.124);
  head.add(nasal);

  return head;
}

function buildSoldierTorsoHierarchy(armorMat, trimMat, leatherMat, cloakMat) {
  const spinePivot = new THREE.Group();

  // Lower waist / fauld
  const waist = new THREE.Mesh(
    createLoftedMeshGeometry(
      [
        { y: -0.02, rx: 0.18, rz: 0.135 },
        { y: 0.08, rx: 0.198, rz: 0.148 },
        { y: 0.18, rx: 0.212, rz: 0.16 },
      ],
      20
    ),
    armorMat
  );
  waist.castShadow = true;
  waist.receiveShadow = true;
  spinePivot.add(waist);

  const belt = new THREE.Mesh(
    createLoftedMeshGeometry(
      [
        { y: 0.04, rx: 0.198, rz: 0.148 },
        { y: 0.11, rx: 0.205, rz: 0.154 },
      ],
      20
    ),
    leatherMat
  );
  spinePivot.add(belt);

  const buckleFrame = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.0095, 10, 18), trimMat);
  buckleFrame.scale.set(1.22, 0.92, 0.72);
  buckleFrame.position.set(0, 0.075, 0.156);
  spinePivot.add(buckleFrame);

  const bucklePin = new THREE.Mesh(new THREE.CapsuleGeometry(0.007, 0.038, 6, 10), trimMat);
  bucklePin.rotation.z = Math.PI / 2;
  bucklePin.position.set(0, 0.075, 0.164);
  spinePivot.add(bucklePin);

  // Upper chest / breastplate pivot
  const chestPivot = new THREE.Group();
  chestPivot.position.set(0, 0.17, 0);
  spinePivot.add(chestPivot);

  const chest = new THREE.Mesh(
    createLoftedMeshGeometry(
      [
        { y: -0.02, rx: 0.21, rz: 0.158 },
        { y: 0.16, rx: 0.256, rz: 0.186 },
        { y: 0.3, rx: 0.232, rz: 0.162 },
        { y: 0.38, rx: 0.126, rz: 0.116 },
      ],
      20
    ),
    armorMat
  );
  chest.castShadow = true;
  chest.receiveShadow = true;
  chestPivot.add(chest);

  // Smooth sculpted breastplate ridge
  const ridge = new THREE.Mesh(
    createLoftedMeshGeometry(
      [
        { y: 0.04, rx: 0.016, rz: 0.016 },
        { y: 0.16, rx: 0.056, rz: 0.028 },
        { y: 0.27, rx: 0.078, rz: 0.032 },
        { y: 0.31, rx: 0.04, rz: 0.02 },
      ],
      16
    ),
    trimMat
  );
  ridge.position.set(0, 0.0, 0.168);
  chestPivot.add(ridge);

  // Smooth curved tattered crimson royal surcoat/cloak behind back
  const cloakGeo = buildDrapedCloakGeometry(
    5,
    4,
    0.44,
    0.62,
    0.32,
    -0.44,
    -0.155,
    (u, v) => -v * 0.06 - Math.sin(u * Math.PI) * (0.045 + v * 0.02)
  );
  const cloak = new THREE.Mesh(cloakGeo, cloakMat);
  cloak.castShadow = true;
  chestPivot.add(cloak);

  // Smooth domed shoulder pauldrons with rim bands
  for (const side of [-1, 1]) {
    const pGroup = new THREE.Group();
    pGroup.position.set(side * 0.245, 0.28, 0.0);
    pGroup.rotation.z = side * -0.35;

    const pDome = new THREE.Mesh(
      new THREE.SphereGeometry(0.118, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.6),
      armorMat
    );
    pDome.scale.set(1.06, 0.88, 1.05);
    pDome.castShadow = true;

    const pRim = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.014, 10, 22), trimMat);
    pRim.rotation.x = Math.PI / 2;
    pRim.position.y = -0.014;

    pGroup.add(pDome, pRim);
    chestPivot.add(pGroup);
  }

  return { spinePivot, chestPivot };
}

/**
 * Smooth fallen royal soldier model in weathered steel plate & kettle helm.
 * Supports 2 distinct pose variants:
 * - 0: Fallen on back (sprawled upward with shield & dropped blade)
 * - 1: Slumped face-down (collapsed forward reaching toward dropped sword)
 */
export function createDeadSoldierModel(textures, poseVariant = 0) {
  const variant = poseVariant === 1 ? 1 : 0;
  const root = new THREE.Group();

  const armorMat = new THREE.MeshStandardMaterial({
    map: cloneTiledTexture(textures.heroArmor, 1.3, 1.3),
    color: new THREE.Color('#9e9a94'),
    roughness: 0.62,
    metalness: 0.44,
  });

  const trimSteelMat = new THREE.MeshStandardMaterial({
    map: cloneTiledTexture(textures.rustedBlade, 1.1, 1.1),
    color: new THREE.Color('#8e857a'),
    roughness: 0.56,
    metalness: 0.5,
  });

  const leatherMat = new THREE.MeshStandardMaterial({
    map: cloneTiledTexture(textures.woodIron, 1.2, 1.2),
    color: new THREE.Color('#4d392b'),
    roughness: 0.88,
    metalness: 0.06,
  });

  const cloakMat = new THREE.MeshStandardMaterial({
    map: cloneTiledTexture(textures.cloakCrimson, 1.2, 1.2),
    color: new THREE.Color('#662624'),
    roughness: 0.92,
    metalness: 0.03,
    side: THREE.DoubleSide,
  });

  const skinMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#a88c78'),
    roughness: 0.88,
    metalness: 0.02,
  });

  const bloodMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#4f1111'),
    roughness: 0.44,
    metalness: 0.08,
    transparent: true,
    opacity: 0.88,
  });

  const shadowMat = new THREE.MeshBasicMaterial({
    color: 0x050404,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
  });

  // Ground contact shadow & dark dried blood pool
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.48, 24), shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.scale.set(0.85, 1.05, 1.0);
  shadow.position.set(0, 0.012, 0.04);
  root.add(shadow);

  const bloodPool = new THREE.Mesh(new THREE.CircleGeometry(0.38, 22), bloodMat);
  bloodPool.rotation.x = -Math.PI / 2;
  bloodPool.scale.set(1.22, 0.92, 1.0);
  bloodPool.position.set(variant === 0 ? 0.14 : -0.1, 0.018, variant === 0 ? -0.06 : 0.16);
  root.add(bloodPool);

  // Clean character rig hierarchy: pelvisGroup -> spinePivot -> chestPivot -> neckPivot -> head
  const pelvisGroup = new THREE.Group();
  root.add(pelvisGroup);

  const pelvisMesh = new THREE.Mesh(
    createLoftedMeshGeometry(
      [
        { y: -0.02, rx: 0.185, rz: 0.145 },
        { y: 0.08, rx: 0.2, rz: 0.155 },
        { y: 0.14, rx: 0.18, rz: 0.138 },
      ],
      20
    ),
    leatherMat
  );
  pelvisMesh.castShadow = true;
  pelvisGroup.add(pelvisMesh);

  const { spinePivot, chestPivot } = buildSoldierTorsoHierarchy(armorMat, trimSteelMat, leatherMat, cloakMat);
  spinePivot.position.set(0, 0.1, 0);
  pelvisGroup.add(spinePivot);

  const neckPivot = new THREE.Group();
  neckPivot.position.set(0, 0.37, 0.012);
  chestPivot.add(neckPivot);

  const neckMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.074, 0.082, 14), skinMat);
  neckMesh.position.y = 0.028;
  neckPivot.add(neckMesh);

  const head = buildSoldierHead(skinMat, armorMat, trimSteelMat);
  head.position.set(0, 0.08, 0.01);
  neckPivot.add(head);

  if (variant === 0) {
    // --- Pose 0: Collapsed on back (sprawled upward) ---
    pelvisGroup.position.set(0, 0.165, 0.2);
    pelvisGroup.rotation.set(-Math.PI / 2 + 0.05, 0.08, 0.1);
    spinePivot.rotation.set(-0.04, 0.0, 0.02);
    chestPivot.rotation.set(0.06, 0.04, 0.02);
    neckPivot.rotation.set(0.08, 0.18, -0.08);
    head.rotation.set(0.1, 0.24, -0.12);

    // Left arm flung wide
    const leftArm = buildArticulatedArm({
      upperLen: 0.25,
      foreLen: 0.24,
      upperRot: [0.08, 0.0, -1.05],
      elbowRot: [-0.28, 0.0, -0.32],
      upperMat: leatherMat,
      lowerMat: armorMat,
      skinMat,
    });
    leftArm.shoulderGroup.position.set(-0.23, 0.27, 0.02);
    chestPivot.add(leftArm.shoulderGroup);

    // Right arm limp across ribs
    const rightArm = buildArticulatedArm({
      upperLen: 0.25,
      foreLen: 0.23,
      upperRot: [0.18, 0.0, 0.38],
      elbowRot: [0.42, 0.0, -0.78],
      upperMat: leatherMat,
      lowerMat: armorMat,
      skinMat,
    });
    rightArm.shoulderGroup.position.set(0.23, 0.27, 0.02);
    chestPivot.add(rightArm.shoulderGroup);

    // Left leg straight out, right leg slightly bent sideways
    const leftLeg = buildArticulatedLeg({
      thighLen: 0.3,
      shinLen: 0.29,
      hipRot: [-0.04, 0.0, -0.18],
      kneeRot: [0.12, 0.0, 0.08],
      ankleRot: [0.08, 0.0, 0.0],
      thighMat: leatherMat,
      shinMat: armorMat,
      kneeMat: trimSteelMat,
      bootLeatherMat: leatherMat,
      bootTrimMat: trimSteelMat,
    });
    leftLeg.hipGroup.position.set(-0.12, 0.02, 0.0);
    pelvisGroup.add(leftLeg.hipGroup);

    const rightLeg = buildArticulatedLeg({
      thighLen: 0.3,
      shinLen: 0.29,
      hipRot: [0.22, -0.25, 0.26],
      kneeRot: [-0.36, 0.0, 0.14],
      ankleRot: [0.12, -0.1, 0.0],
      thighMat: leatherMat,
      shinMat: armorMat,
      kneeMat: trimSteelMat,
      bootLeatherMat: leatherMat,
      bootTrimMat: trimSteelMat,
    });
    rightLeg.hipGroup.position.set(0.12, 0.02, 0.0);
    pelvisGroup.add(rightLeg.hipGroup);

    // Dropped sword near right side & kite shield tilted near left
    const sword = buildSoldierSword(trimSteelMat, leatherMat);
    sword.position.set(0.46, 0.04, -0.18);
    sword.rotation.set(Math.PI / 2 - 0.02, 0.06, 0.72);
    root.add(sword);

    const shield = buildKiteShield(leatherMat, trimSteelMat, cloakMat);
    shield.position.set(-0.56, 0.075, -0.02);
    shield.rotation.set(0.24, 0.4, -0.22);
    root.add(shield);
  } else {
    // --- Pose 1: Fallen face-down (slumped prone reaching forward) ---
    pelvisGroup.position.set(0, 0.155, -0.16);
    pelvisGroup.rotation.set(Math.PI / 2 - 0.06, -0.1, -0.16);
    spinePivot.rotation.set(0.04, 0.0, -0.02);
    chestPivot.rotation.set(-0.05, -0.04, -0.02);
    neckPivot.rotation.set(-0.08, -0.26, 0.08);
    head.rotation.set(-0.06, -0.32, 0.1);

    // Left arm tucked slightly beneath shoulder
    const leftArm = buildArticulatedArm({
      upperLen: 0.24,
      foreLen: 0.23,
      upperRot: [-0.12, 0.0, -0.55],
      elbowRot: [-0.18, 0.0, 0.75],
      upperMat: leatherMat,
      lowerMat: armorMat,
      skinMat,
    });
    leftArm.shoulderGroup.position.set(-0.23, 0.27, 0.02);
    chestPivot.add(leftArm.shoulderGroup);

    // Right arm stretched forward as if reaching for weapon
    const rightArm = buildArticulatedArm({
      upperLen: 0.25,
      foreLen: 0.24,
      upperRot: [-0.1, 0.0, 2.35],
      elbowRot: [0.06, 0.0, -0.3],
      upperMat: leatherMat,
      lowerMat: armorMat,
      skinMat,
    });
    rightArm.shoulderGroup.position.set(0.23, 0.27, 0.02);
    chestPivot.add(rightArm.shoulderGroup);

    // Legs trailing behind unevenly
    const leftLeg = buildArticulatedLeg({
      thighLen: 0.3,
      shinLen: 0.29,
      hipRot: [0.06, 0.0, -0.14],
      kneeRot: [-0.1, 0.0, 0.08],
      ankleRot: [0.1, 0.0, 0.0],
      thighMat: leatherMat,
      shinMat: armorMat,
      kneeMat: trimSteelMat,
      bootLeatherMat: leatherMat,
      bootTrimMat: trimSteelMat,
    });
    leftLeg.hipGroup.position.set(-0.12, 0.02, 0.0);
    pelvisGroup.add(leftLeg.hipGroup);

    const rightLeg = buildArticulatedLeg({
      thighLen: 0.3,
      shinLen: 0.29,
      hipRot: [0.08, 0.0, 0.32],
      kneeRot: [-0.24, 0.0, -0.2],
      ankleRot: [0.14, 0.0, 0.0],
      thighMat: leatherMat,
      shinMat: armorMat,
      kneeMat: trimSteelMat,
      bootLeatherMat: leatherMat,
      bootTrimMat: trimSteelMat,
    });
    rightLeg.hipGroup.position.set(0.12, 0.02, 0.0);
    pelvisGroup.add(rightLeg.hipGroup);

    // Dropped sword just beyond outstretched right hand
    const sword = buildSoldierSword(trimSteelMat, leatherMat);
    sword.position.set(0.36, 0.036, 0.62);
    sword.rotation.set(Math.PI / 2, 0.0, -0.45);
    root.add(sword);
  }

  return {
    root,
    modelType: 'soldier',
    poseVariant: variant,
    dispose: createDisposer(root),
  };
}
