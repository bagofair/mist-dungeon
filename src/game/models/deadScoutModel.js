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

  const wrist = new THREE.Mesh(new THREE.SphereGeometry(0.039, 12, 10), cuffMat);
  wrist.scale.set(1.0, 0.85, 0.96);
  wrist.position.set(0, 0.008, 0);
  wrist.castShadow = true;
  hand.add(wrist);

  const palm = new THREE.Mesh(new THREE.SphereGeometry(0.042, 14, 10), skinMat);
  palm.scale.set(0.94, 1.04, 0.72);
  palm.position.set(0, -0.024, 0.006);
  palm.castShadow = true;
  hand.add(palm);

  const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.011, 0.024, 6, 10), skinMat);
  thumb.position.set(0.032, -0.02, 0.016);
  thumb.rotation.set(0.28, 0, -0.58);
  hand.add(thumb);

  const fingers = new THREE.Mesh(new THREE.CapsuleGeometry(0.024, 0.022, 6, 12), skinMat);
  fingers.scale.set(1.14, 0.88, 0.65);
  fingers.position.set(0, -0.052, 0.014);
  fingers.rotation.x = 0.25;
  fingers.castShadow = true;
  hand.add(fingers);

  return hand;
}

function buildSmoothBoot(darkLeatherMat, leatherMat) {
  const boot = new THREE.Group();

  const ankle = new THREE.Mesh(
    createLoftedMeshGeometry(
      [
        { y: -0.01, rx: 0.054, rz: 0.058 },
        { y: 0.04, rx: 0.058, rz: 0.062 },
        { y: 0.085, rx: 0.062, rz: 0.064 },
      ],
      16
    ),
    leatherMat
  );
  ankle.castShadow = true;
  boot.add(ankle);

  const sole = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.062, 0.032, 16), darkLeatherMat);
  sole.scale.set(0.92, 1.0, 1.56);
  sole.position.set(0, -0.024, 0.042);
  sole.castShadow = true;
  sole.receiveShadow = true;
  boot.add(sole);

  const toeCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.059, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
    darkLeatherMat
  );
  toeCap.scale.set(0.92, 0.88, 1.42);
  toeCap.position.set(0, -0.012, 0.056);
  toeCap.castShadow = true;
  boot.add(toeCap);

  const heel = new THREE.Mesh(new THREE.SphereGeometry(0.052, 14, 10), darkLeatherMat);
  heel.scale.set(0.92, 0.66, 1.0);
  heel.position.set(0, -0.008, -0.018);
  boot.add(heel);

  return boot;
}

function buildArticulatedArm({ upperLen, foreLen, upperRot, elbowRot, upperMat, lowerMat, skinMat }) {
  const shoulderGroup = new THREE.Group();

  const shoulderBall = new THREE.Mesh(new THREE.SphereGeometry(0.058, 16, 12), upperMat);
  shoulderBall.castShadow = true;
  shoulderGroup.add(shoulderBall);

  const upperPivot = new THREE.Group();
  upperPivot.rotation.set(upperRot[0], upperRot[1], upperRot[2]);
  shoulderGroup.add(upperPivot);

  const upperMesh = new THREE.Mesh(
    createLoftedMeshGeometry(
      [
        { y: -upperLen - 0.008, rx: 0.048, rz: 0.05 },
        { y: -upperLen * 0.55, rx: 0.06, rz: 0.062 },
        { y: -upperLen * 0.2, rx: 0.064, rz: 0.066 },
        { y: 0.02, rx: 0.058, rz: 0.06 },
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

  const elbowCap = new THREE.Mesh(new THREE.SphereGeometry(0.051, 16, 12), lowerMat);
  elbowCap.scale.set(0.98, 1.0, 1.06);
  elbowCap.castShadow = true;
  elbowPivot.add(elbowCap);

  const foreMesh = new THREE.Mesh(
    createLoftedMeshGeometry(
      [
        { y: -foreLen, rx: 0.039, rz: 0.041 },
        { y: -foreLen * 0.55, rx: 0.05, rz: 0.052 },
        { y: -foreLen * 0.2, rx: 0.053, rz: 0.055 },
        { y: 0.018, rx: 0.048, rz: 0.049 },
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
  bootDarkMat,
  bootMidMat,
}) {
  const hipGroup = new THREE.Group();

  const hipBall = new THREE.Mesh(new THREE.SphereGeometry(0.074, 16, 12), thighMat);
  hipBall.castShadow = true;
  hipGroup.add(hipBall);

  const thighPivot = new THREE.Group();
  thighPivot.rotation.set(hipRot[0], hipRot[1], hipRot[2]);
  hipGroup.add(thighPivot);

  const thighMesh = new THREE.Mesh(
    createLoftedMeshGeometry(
      [
        { y: -thighLen - 0.008, rx: 0.06, rz: 0.062 },
        { y: -thighLen * 0.55, rx: 0.074, rz: 0.076 },
        { y: -thighLen * 0.2, rx: 0.082, rz: 0.084 },
        { y: 0.02, rx: 0.078, rz: 0.08 },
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

  const kneeBall = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 12), thighMat);
  kneeBall.castShadow = true;
  kneePivot.add(kneeBall);

  const kneePad = new THREE.Mesh(new THREE.SphereGeometry(0.052, 14, 10), kneeMat);
  kneePad.scale.set(1.0, 0.95, 0.72);
  kneePad.position.set(0, 0, 0.028);
  kneePad.castShadow = true;
  kneePivot.add(kneePad);

  const shinMesh = new THREE.Mesh(
    createLoftedMeshGeometry(
      [
        { y: -shinLen, rx: 0.048, rz: 0.05 },
        { y: -shinLen * 0.55, rx: 0.06, rz: 0.062 },
        { y: -shinLen * 0.18, rx: 0.064, rz: 0.066 },
        { y: 0.015, rx: 0.058, rz: 0.06 },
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

  const boot = buildSmoothBoot(bootDarkMat, bootMidMat);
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
      const tatter = r === rows ? Math.sin(u * Math.PI * 3.0) * 0.024 - (1 - Math.abs(u - 0.5) * 2) * 0.036 : 0;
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

function buildHoodedHead(skinMat, hoodMat, hoodTrimMat) {
  const head = new THREE.Group();

  // Smooth shadowed inner face
  const face = new THREE.Mesh(
    createLoftedMeshGeometry(
      [
        { y: -0.09, rx: 0.075, rz: 0.082 },
        { y: 0.0, rx: 0.1, rz: 0.108 },
        { y: 0.08, rx: 0.102, rz: 0.11 },
        { y: 0.12, rx: 0.068, rz: 0.076 },
      ],
      18
    ),
    skinMat
  );
  face.scale.set(0.95, 1.0, 0.92);
  face.position.set(0, 0, 0.018);
  head.add(face);

  // Smooth pointed leather ranger hood covering brow, cheeks, and back of head
  const cowlShell = new THREE.Mesh(
    createLoftedMeshGeometry(
      [
        { y: -0.1, z: -0.01, rx: 0.135, rz: 0.14 },
        { y: 0.02, z: -0.015, rx: 0.145, rz: 0.155 },
        { y: 0.12, z: -0.03, rx: 0.122, rz: 0.15 },
        { y: 0.18, z: -0.085, rx: 0.055, rz: 0.09 },
      ],
      20
    ),
    hoodMat
  );
  cowlShell.castShadow = true;
  head.add(cowlShell);

  // Smooth tapered rear tail of the hood
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.092, 0.24, 16), hoodMat);
  tail.rotation.x = -Math.PI * 0.62;
  tail.position.set(0, 0.08, -0.145);
  tail.castShadow = true;
  head.add(tail);

  // Dark rounded inner opening rim around the face
  const hoodRim = new THREE.Mesh(new THREE.TorusGeometry(0.116, 0.02, 12, 24), hoodTrimMat);
  hoodRim.position.set(0, 0.015, 0.082);
  hoodRim.rotation.x = 0.2;
  head.add(hoodRim);

  return head;
}

function buildScoutTorsoHierarchy(leatherMat, darkLeatherMat, cloakMat, buckleMat) {
  const spinePivot = new THREE.Group();

  // Lower abdomen / waist jerkin
  const waist = new THREE.Mesh(
    createLoftedMeshGeometry(
      [
        { y: -0.02, rx: 0.155, rz: 0.12 },
        { y: 0.08, rx: 0.168, rz: 0.132 },
        { y: 0.18, rx: 0.18, rz: 0.142 },
      ],
      20
    ),
    leatherMat
  );
  waist.castShadow = true;
  waist.receiveShadow = true;
  spinePivot.add(waist);

  // Leather utility belt with rounded brass buckle & soft leather satchel
  const belt = new THREE.Mesh(
    createLoftedMeshGeometry(
      [
        { y: 0.04, rx: 0.172, rz: 0.134 },
        { y: 0.105, rx: 0.18, rz: 0.14 },
      ],
      20
    ),
    darkLeatherMat
  );
  spinePivot.add(belt);

  const buckleFrame = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.0085, 10, 16), buckleMat);
  buckleFrame.scale.set(1.25, 0.9, 0.72);
  buckleFrame.position.set(0, 0.072, 0.14);
  spinePivot.add(buckleFrame);

  const bucklePin = new THREE.Mesh(new THREE.CapsuleGeometry(0.006, 0.032, 6, 8), buckleMat);
  bucklePin.rotation.z = Math.PI / 2;
  bucklePin.position.set(0, 0.072, 0.146);
  spinePivot.add(bucklePin);

  const satchel = new THREE.Mesh(new THREE.SphereGeometry(0.068, 16, 12), darkLeatherMat);
  satchel.scale.set(0.76, 0.95, 0.92);
  satchel.position.set(-0.182, 0.05, 0.04);
  satchel.rotation.z = 0.18;
  satchel.castShadow = true;
  spinePivot.add(satchel);

  // Upper chest pivot for natural slumped torso curve
  const chestPivot = new THREE.Group();
  chestPivot.position.set(0, 0.16, 0);
  spinePivot.add(chestPivot);

  const chest = new THREE.Mesh(
    createLoftedMeshGeometry(
      [
        { y: -0.02, rx: 0.176, rz: 0.138 },
        { y: 0.14, rx: 0.214, rz: 0.156 },
        { y: 0.28, rx: 0.198, rz: 0.14 },
        { y: 0.37, rx: 0.116, rz: 0.106 },
      ],
      20
    ),
    leatherMat
  );
  chest.castShadow = true;
  chest.receiveShadow = true;
  chestPivot.add(chest);

  // Smooth rounded baldric strap wrapping around chest
  const strap = new THREE.Mesh(new THREE.TorusGeometry(0.188, 0.02, 10, 26), darkLeatherMat);
  strap.scale.set(1.06, 1.18, 0.84);
  strap.rotation.set(0.12, Math.PI * 0.5, 0.52);
  strap.position.set(0, 0.13, 0.005);
  chestPivot.add(strap);

  // Hood mantle / cowl collar over shoulders
  const mantle = new THREE.Mesh(
    createLoftedMeshGeometry(
      [
        { y: 0.22, rx: 0.252, rz: 0.182 },
        { y: 0.33, rx: 0.186, rz: 0.146 },
        { y: 0.38, rx: 0.136, rz: 0.125 },
      ],
      20
    ),
    cloakMat
  );
  mantle.castShadow = true;
  chestPivot.add(mantle);

  // Short curved scout cloak draped down back
  const cloakGeo = buildDrapedCloakGeometry(
    5,
    4,
    0.42,
    0.56,
    0.3,
    -0.34,
    -0.145,
    (u, v) => -v * 0.06 - Math.sin(u * Math.PI) * (0.04 + v * 0.02)
  );
  const cloak = new THREE.Mesh(cloakGeo, cloakMat);
  cloak.castShadow = true;
  chestPivot.add(cloak);

  // Quiver strapped diagonally on back
  const quiver = new THREE.Group();
  quiver.position.set(0.06, 0.14, -0.16);
  quiver.rotation.z = -0.5;
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.036, 0.36, 16), darkLeatherMat);
  tube.castShadow = true;
  quiver.add(tube);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.046, 0.01, 10, 18), buckleMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.17;
  quiver.add(rim);
  chestPivot.add(quiver);

  return { spinePivot, chestPivot };
}

function buildDagger(steelMat, leatherMat) {
  const g = new THREE.Group();
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.018, 0.14, 14), leatherMat);
  g.add(grip);

  const pommel = new THREE.Mesh(new THREE.SphereGeometry(0.022, 12, 10), steelMat);
  pommel.position.y = -0.075;
  g.add(pommel);

  const guard = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.092, 6, 12), steelMat);
  guard.rotation.z = Math.PI / 2;
  guard.position.y = 0.075;
  g.add(guard);

  const blade = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.28, 4), steelMat);
  blade.rotation.y = Math.PI / 4;
  blade.scale.set(1.0, 1.0, 0.28);
  blade.position.y = 0.22;
  blade.castShadow = true;
  g.add(blade);

  return g;
}

/**
 * Smooth fallen royal scout model in weathered leather armor with a pointed hood.
 * Supports 2 distinct pose variants:
 * - 0: Collapsed on side (curled low on the mud, hood drawn over face)
 * - 1: Slumped seated (head bowed heavily under the hood, limp hands, dropped dagger)
 */
export function createDeadScoutModel(textures, poseVariant = 0) {
  const variant = poseVariant === 1 ? 1 : 0;
  const root = new THREE.Group();

  const leatherMat = new THREE.MeshStandardMaterial({
    map: cloneTiledTexture(textures.woodIron, 1.4, 1.4),
    color: new THREE.Color('#6b4d34'),
    roughness: 0.86,
    metalness: 0.08,
  });

  const darkLeatherMat = new THREE.MeshStandardMaterial({
    map: cloneTiledTexture(textures.woodIron, 1.2, 1.2),
    color: new THREE.Color('#3b2a1e'),
    roughness: 0.9,
    metalness: 0.06,
  });

  const hoodCloakMat = new THREE.MeshStandardMaterial({
    map: cloneTiledTexture(textures.treeBark, 1.1, 1.1),
    color: new THREE.Color('#3b4a3b'),
    roughness: 0.92,
    metalness: 0.03,
    side: THREE.DoubleSide,
  });

  const hoodTrimMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#222620'),
    roughness: 0.94,
    metalness: 0.02,
  });

  const buckleMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#9c7b45'),
    roughness: 0.48,
    metalness: 0.64,
  });

  const steelMat = new THREE.MeshStandardMaterial({
    map: cloneTiledTexture(textures.rustedBlade, 1.1, 1.1),
    color: new THREE.Color('#8e8982'),
    roughness: 0.52,
    metalness: 0.56,
  });

  const skinMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#8e7564'),
    roughness: 0.88,
    metalness: 0.02,
  });

  const bloodMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#4f1111'),
    roughness: 0.44,
    metalness: 0.08,
    transparent: true,
    opacity: 0.86,
  });

  const shadowMat = new THREE.MeshBasicMaterial({
    color: 0x050404,
    transparent: true,
    opacity: 0.32,
    depthWrite: false,
  });

  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.44, 24), shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.scale.set(variant === 0 ? 0.92 : 0.82, variant === 0 ? 0.98 : 0.9, 1.0);
  shadow.position.set(0, 0.012, 0.06);
  root.add(shadow);

  const bloodPool = new THREE.Mesh(new THREE.CircleGeometry(0.32, 22), bloodMat);
  bloodPool.rotation.x = -Math.PI / 2;
  bloodPool.scale.set(1.2, 0.88, 1.0);
  bloodPool.position.set(variant === 0 ? -0.14 : 0.16, 0.018, variant === 0 ? 0.08 : 0.12);
  root.add(bloodPool);

  // Clean character rig hierarchy: pelvisGroup -> spinePivot -> chestPivot -> neckPivot -> head
  const pelvisGroup = new THREE.Group();
  root.add(pelvisGroup);

  const pelvisMesh = new THREE.Mesh(
    createLoftedMeshGeometry(
      [
        { y: -0.02, rx: 0.168, rz: 0.142 },
        { y: 0.08, rx: 0.184, rz: 0.15 },
        { y: 0.14, rx: 0.162, rz: 0.132 },
      ],
      20
    ),
    darkLeatherMat
  );
  pelvisMesh.castShadow = true;
  pelvisGroup.add(pelvisMesh);

  const { spinePivot, chestPivot } = buildScoutTorsoHierarchy(leatherMat, darkLeatherMat, hoodCloakMat, buckleMat);
  spinePivot.position.set(0, 0.1, 0);
  pelvisGroup.add(spinePivot);

  const neckPivot = new THREE.Group();
  neckPivot.position.set(0, 0.36, 0.01);
  chestPivot.add(neckPivot);

  const neckMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.068, 0.075, 14), skinMat);
  neckMesh.position.y = 0.025;
  neckPivot.add(neckMesh);

  const head = buildHoodedHead(skinMat, hoodCloakMat, hoodTrimMat);
  head.position.set(0, 0.07, 0.01);
  neckPivot.add(head);

  if (variant === 0) {
    // --- Pose 0: Collapsed curled on side ---
    pelvisGroup.position.set(-0.04, 0.15, 0.16);
    pelvisGroup.rotation.set(-Math.PI / 2 + 0.12, 0.92, -0.22);
    spinePivot.rotation.set(0.12, 0.0, 0.06);
    chestPivot.rotation.set(0.16, 0.08, 0.08);
    neckPivot.rotation.set(0.16, -0.18, -0.1);
    head.rotation.set(0.18, -0.2, -0.14);

    // Lower arm bent underneath chest
    const leftArm = buildArticulatedArm({
      upperLen: 0.23,
      foreLen: 0.22,
      upperRot: [0.35, 0.0, -0.58],
      elbowRot: [-0.85, 0.0, 0.42],
      upperMat: leatherMat,
      lowerMat: darkLeatherMat,
      skinMat,
    });
    leftArm.shoulderGroup.position.set(-0.2, 0.26, 0.02);
    chestPivot.add(leftArm.shoulderGroup);

    // Upper arm reaching slightly toward the ground in front
    const rightArm = buildArticulatedArm({
      upperLen: 0.23,
      foreLen: 0.22,
      upperRot: [-0.25, 0.0, 0.72],
      elbowRot: [0.65, 0.0, -0.45],
      upperMat: leatherMat,
      lowerMat: darkLeatherMat,
      skinMat,
    });
    rightArm.shoulderGroup.position.set(0.2, 0.26, 0.02);
    chestPivot.add(rightArm.shoulderGroup);

    // Knees drawn slightly forward in a fetal/collapsed slump
    const leftLeg = buildArticulatedLeg({
      thighLen: 0.28,
      shinLen: 0.27,
      hipRot: [0.42, 0.0, -0.18],
      kneeRot: [-0.92, 0.0, 0.12],
      ankleRot: [0.22, 0.0, 0.0],
      thighMat: darkLeatherMat,
      shinMat: leatherMat,
      kneeMat: darkLeatherMat,
      bootDarkMat: darkLeatherMat,
      bootMidMat: leatherMat,
    });
    leftLeg.hipGroup.position.set(-0.105, 0.02, 0.0);
    pelvisGroup.add(leftLeg.hipGroup);

    const rightLeg = buildArticulatedLeg({
      thighLen: 0.28,
      shinLen: 0.27,
      hipRot: [0.22, 0.0, 0.14],
      kneeRot: [-0.55, 0.0, 0.06],
      ankleRot: [0.16, 0.0, 0.0],
      thighMat: darkLeatherMat,
      shinMat: leatherMat,
      kneeMat: darkLeatherMat,
      bootDarkMat: darkLeatherMat,
      bootMidMat: leatherMat,
    });
    rightLeg.hipGroup.position.set(0.105, 0.02, 0.0);
    pelvisGroup.add(rightLeg.hipGroup);

    // Dropped dagger near front hand
    const dagger = buildDagger(steelMat, darkLeatherMat);
    dagger.position.set(0.36, 0.032, -0.16);
    dagger.rotation.set(Math.PI / 2, 0.04, 1.05);
    root.add(dagger);
  } else {
    // --- Pose 1: Seated slump, head bowed heavily under hood ---
    pelvisGroup.position.set(0, 0.03, -0.06);
    spinePivot.rotation.set(0.28, 0.04, -0.04);
    chestPivot.rotation.set(0.32, 0.04, -0.04);
    neckPivot.rotation.set(0.34, -0.08, 0.1);
    head.rotation.set(0.26, -0.06, 0.08);

    // Arms hanging limp beside slumped knees
    const leftArm = buildArticulatedArm({
      upperLen: 0.22,
      foreLen: 0.21,
      upperRot: [-0.42, 0.0, -0.34],
      elbowRot: [-0.36, 0.0, 0.22],
      upperMat: leatherMat,
      lowerMat: darkLeatherMat,
      skinMat,
    });
    leftArm.shoulderGroup.position.set(-0.2, 0.26, 0.02);
    chestPivot.add(leftArm.shoulderGroup);

    const rightArm = buildArticulatedArm({
      upperLen: 0.22,
      foreLen: 0.21,
      upperRot: [-0.48, 0.0, 0.42],
      elbowRot: [-0.48, 0.0, -0.3],
      upperMat: leatherMat,
      lowerMat: darkLeatherMat,
      skinMat,
    });
    rightArm.shoulderGroup.position.set(0.2, 0.26, 0.02);
    chestPivot.add(rightArm.shoulderGroup);

    // Connected seated legs attached directly to pelvis with knee pivots & zero gaps
    const leftLeg = buildArticulatedLeg({
      thighLen: 0.29,
      shinLen: 0.28,
      hipRot: [-1.18, 0.22, -0.14],
      kneeRot: [1.34, 0.0, 0.0],
      ankleRot: [-0.18, 0.0, 0.06],
      thighMat: darkLeatherMat,
      shinMat: leatherMat,
      kneeMat: darkLeatherMat,
      bootDarkMat: darkLeatherMat,
      bootMidMat: leatherMat,
    });
    leftLeg.hipGroup.position.set(-0.115, 0.075, 0.06);
    pelvisGroup.add(leftLeg.hipGroup);

    const rightLeg = buildArticulatedLeg({
      thighLen: 0.3,
      shinLen: 0.29,
      hipRot: [-1.46, -0.2, 0.1],
      kneeRot: [0.3, 0.0, 0.0],
      ankleRot: [-0.38, -0.08, -0.04],
      thighMat: darkLeatherMat,
      shinMat: leatherMat,
      kneeMat: darkLeatherMat,
      bootDarkMat: darkLeatherMat,
      bootMidMat: leatherMat,
    });
    rightLeg.hipGroup.position.set(0.115, 0.065, 0.06);
    pelvisGroup.add(rightLeg.hipGroup);

    // Dropped dagger beside right knee
    const dagger = buildDagger(steelMat, darkLeatherMat);
    dagger.position.set(0.42, 0.032, 0.24);
    dagger.rotation.set(Math.PI / 2, 0.0, -0.78);
    root.add(dagger);
  }

  return {
    root,
    modelType: 'scout',
    poseVariant: variant,
    dispose: createDisposer(root),
  };
}
