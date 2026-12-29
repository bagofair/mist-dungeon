import * as THREE from 'three';
import { cloneTiledTexture } from '../textures.js';
import { createLoftedMeshGeometry } from './lowPolyMesh.js';

// Builds a smooth, articulated long troll arm:
// Shoulder cap -> Upper Arm -> Elbow pivot (with cap) -> Forearm -> Heavy Fist & Claws
function buildLongTrollArm(skinMat, wrapMat, clawMat, side = 1, upperLen = 0.56, foreLen = 0.68) {
  const armGroup = new THREE.Group();

  // Rounded muscular shoulder deltoid cap
  const shoulderCap = new THREE.Mesh(new THREE.SphereGeometry(0.19, 20, 16), skinMat);
  shoulderCap.scale.set(1.04, 0.94, 1.02);
  shoulderCap.position.set(0, 0.02, 0);
  shoulderCap.castShadow = true;
  shoulderCap.receiveShadow = true;
  armGroup.add(shoulderCap);

  // Upper arm angling outward sideways (+X for anatomical left, -X for anatomical right)
  const upperPivot = new THREE.Group();
  upperPivot.rotation.set(0.0, 0, side * 0.34);
  armGroup.add(upperPivot);

  const upperGeo = createLoftedMeshGeometry(
    [
      { y: -upperLen - 0.02, rx: 0.122, rz: 0.124 }, // Overlaps elbow cap smoothly
      { y: -upperLen * 0.72, rx: 0.138, rz: 0.140 }, // Lower bicep
      { y: -upperLen * 0.48, rx: 0.156, rz: 0.154 }, // Peak bulging bicep
      { y: -upperLen * 0.22, rx: 0.162, rz: 0.158 }, // Upper arm mass
      { y: 0.05,             rx: 0.152, rz: 0.152 }, // Inside shoulder cap
    ],
    20
  );
  const upperMesh = new THREE.Mesh(upperGeo, skinMat);
  upperMesh.castShadow = true;
  upperMesh.receiveShadow = true;
  upperPivot.add(upperMesh);

  // Articulated elbow joint pivot with spherical cap so no gap appears when bent
  const elbowPivot = new THREE.Group();
  elbowPivot.position.set(0, -upperLen, 0);
  elbowPivot.rotation.set(-0.22, 0, side * -0.52);
  upperPivot.add(elbowPivot);

  const elbowCap = new THREE.Mesh(new THREE.SphereGeometry(0.142, 18, 14), skinMat);
  elbowCap.scale.set(0.98, 1.02, 1.08);
  elbowCap.position.set(0, 0.0, -0.02);
  elbowCap.castShadow = true;
  elbowCap.receiveShadow = true;
  elbowPivot.add(elbowCap);

  // Heavy bulging forearm tapering smoothly down to wrist & oversized hand
  const foreGeo = createLoftedMeshGeometry(
    [
      { y: -foreLen - 0.06, z: 0.03, rx: 0.138, rz: 0.144 }, // Hand base
      { y: -foreLen * 0.84, z: 0.02, rx: 0.108, rz: 0.108 }, // Thick wrist
      { y: -foreLen * 0.56, z: 0.03, rx: 0.134, rz: 0.134 }, // Mid forearm
      { y: -foreLen * 0.30, z: 0.02, rx: 0.148, rz: 0.146 }, // Thick forearm muscle
      { y: -foreLen * 0.10, z: 0.01, rx: 0.130, rz: 0.132 }, // Below elbow
      { y: 0.05,            z: 0.0,  rx: 0.120, rz: 0.122 }, // Inside elbow cap
    ],
    20
  );
  const foreMesh = new THREE.Mesh(foreGeo, skinMat);
  foreMesh.castShadow = true;
  foreMesh.receiveShadow = true;
  elbowPivot.add(foreMesh);

  // Smooth leather wrist bindings
  const cuffGeo = createLoftedMeshGeometry(
    [
      { y: -foreLen * 0.90, z: 0.02, rx: 0.120, rz: 0.120 },
      { y: -foreLen * 0.80, z: 0.025, rx: 0.130, rz: 0.130 },
      { y: -foreLen * 0.68, z: 0.03, rx: 0.140, rz: 0.140 },
    ],
    18
  );
  const cuffMesh = new THREE.Mesh(cuffGeo, wrapMat);
  cuffMesh.castShadow = true;
  elbowPivot.add(cuffMesh);

  // Hand mount node (for claws or club attachment)
  const handMount = new THREE.Group();
  handMount.position.set(0, -foreLen - 0.04, 0.04);
  elbowPivot.add(handMount);

  // Smooth heavy fist/knuckle mass
  const fist = new THREE.Mesh(new THREE.SphereGeometry(0.15, 18, 14), skinMat);
  fist.scale.set(1.08, 0.92, 1.12);
  fist.castShadow = true;
  fist.receiveShadow = true;
  handMount.add(fist);

  // Rounded thumb ridge for silhouette clarity
  const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.042, 0.075, 8, 12), skinMat);
  thumb.position.set(-side * 0.12, -0.02, 0.08);
  thumb.rotation.set(0.55, 0, side * -0.45);
  thumb.castShadow = true;
  handMount.add(thumb);

  // 4 smooth thick curved claws
  for (let i = -1.5; i <= 1.5; i += 1) {
    const claw = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.14, 12), clawMat);
    claw.rotation.x = Math.PI - 0.35;
    claw.position.set(i * 0.055, -0.12, 0.06);
    claw.castShadow = true;
    handMount.add(claw);
  }

  return { armGroup, upperPivot, handMount, elbowPivot };
}

// Builds a smooth, articulated troll leg:
// Hip cap -> Thigh -> Knee pivot (with cap) -> Shin -> Wide clawed foot
function buildTrollLeg(skinMat, boneMat, side = 1) {
  const hipPivot = new THREE.Group();
  hipPivot.position.set(side * 0.26, -0.02, -0.02); // relative to pelvisPivot (world y ≈ 0.58)

  // Smooth hip socket cap so no gap appears when thigh swings forward/back
  const hipCap = new THREE.Mesh(new THREE.SphereGeometry(0.185, 18, 14), skinMat);
  hipCap.scale.set(1.0, 0.96, 1.0);
  hipCap.position.set(0, 0.01, 0);
  hipCap.castShadow = true;
  hipCap.receiveShadow = true;
  hipPivot.add(hipCap);

  // Thick muscular thigh overlapping hip cap down into knee cap
  const thighGeo = createLoftedMeshGeometry(
    [
      { y: -0.28, z: 0.03, rx: 0.156, rz: 0.160 }, // Inside knee cap
      { y: -0.16, z: 0.02, rx: 0.178, rz: 0.180 }, // Mid thigh
      { y: -0.05, z: 0.01, rx: 0.192, rz: 0.190 }, // Upper thigh
      { y:  0.07, z: 0.0,  rx: 0.170, rz: 0.170 }, // Inside hip cap
    ],
    20
  );
  const thighMesh = new THREE.Mesh(thighGeo, skinMat);
  thighMesh.castShadow = true;
  thighMesh.receiveShadow = true;
  hipPivot.add(thighMesh);

  // Articulated knee pivot with smooth spherical joint cap
  const kneePivot = new THREE.Group();
  kneePivot.position.set(0, -0.26, 0.03);
  hipPivot.add(kneePivot);

  const kneeCap = new THREE.Mesh(new THREE.SphereGeometry(0.156, 18, 14), skinMat);
  kneeCap.scale.set(0.98, 1.0, 1.06);
  kneeCap.position.set(0, 0.0, 0.015);
  kneeCap.castShadow = true;
  kneeCap.receiveShadow = true;
  kneePivot.add(kneeCap);

  // Heavy calf & shin tapering down to ankle
  const shinGeo = createLoftedMeshGeometry(
    [
      { y: -0.32, z: 0.04, rx: 0.148, rz: 0.165 }, // Foot base
      { y: -0.22, z: 0.02, rx: 0.138, rz: 0.155 }, // Thick ankle
      { y: -0.10, z: -0.01, rx: 0.162, rz: 0.168 }, // Heavy calf
      { y:  0.05, z: 0.0,  rx: 0.148, rz: 0.152 }, // Inside knee cap
    ],
    20
  );
  const shinMesh = new THREE.Mesh(shinGeo, skinMat);
  shinMesh.castShadow = true;
  shinMesh.receiveShadow = true;
  kneePivot.add(shinMesh);

  // Broad planted foot seated flush at y = -0.32 relative to knee (-0.58 relative to hip)
  const foot = new THREE.Mesh(new THREE.SphereGeometry(0.17, 18, 14), skinMat);
  foot.scale.set(1.04, 0.56, 1.42);
  foot.position.set(0, -0.255, 0.09);
  foot.castShadow = true;
  foot.receiveShadow = true;
  kneePivot.add(foot);

  // 3 smooth thick clawed toes
  for (let t = -1; t <= 1; t++) {
    const toe = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.135, 12), boneMat);
    toe.rotation.x = Math.PI / 2;
    toe.position.set(t * 0.075, -0.285, 0.28);
    toe.castShadow = true;
    kneePivot.add(toe);
  }

  return { hipPivot, kneePivot };
}

// Builds a chunky gnarled wooden troll club with leather grip, smooth iron bands, and studs
function buildWoodenClub(woodMat, wrapMat, ironMat) {
  const club = new THREE.Group();

  // Continuous smooth tapered log silhouette (pommel -> slim handle -> heavy bulbous head)
  const logGeo = createLoftedMeshGeometry(
    [
      { y: -0.22, rx: 0.068, rz: 0.068 }, // Pommel knob
      { y: -0.14, rx: 0.056, rz: 0.056 }, // Pommel taper
      { y: -0.08, rx: 0.052, rz: 0.052 }, // Bottom grip
      { y:  0.14, rx: 0.058, rz: 0.058 }, // Upper grip
      { y:  0.34, rx: 0.088, rz: 0.084 }, // Expanding shaft
      { y:  0.58, rx: 0.155, rz: 0.145 }, // Heavy lower club head
      { y:  0.84, rx: 0.195, rz: 0.180 }, // Thickest impact belly
      { y:  1.04, rx: 0.168, rz: 0.158 }, // Upper club head
      { y:  1.15, rx: 0.105, rz: 0.100 }, // Rounded gnarled crown
      { y:  1.19, rx: 0.048, rz: 0.045 }, // Crown tip
    ],
    20
  );
  const logMesh = new THREE.Mesh(logGeo, woodMat);
  logMesh.castShadow = true;
  logMesh.receiveShadow = true;
  club.add(logMesh);

  // Leather grip wrap around handle
  const gripGeo = createLoftedMeshGeometry(
    [
      { y: -0.10, rx: 0.062, rz: 0.062 },
      { y:  0.03, rx: 0.065, rz: 0.065 },
      { y:  0.16, rx: 0.066, rz: 0.066 },
    ],
    18
  );
  const gripMesh = new THREE.Mesh(gripGeo, wrapMat);
  gripMesh.castShadow = true;
  club.add(gripMesh);

  // Two hammered iron reinforcing bands around the club head
  for (const [bandY, bandR] of [[0.62, 0.164], [0.96, 0.184]]) {
    const band = new THREE.Mesh(new THREE.CylinderGeometry(bandR, bandR * 0.96, 0.065, 22), ironMat);
    band.position.y = bandY;
    band.castShadow = true;
    club.add(band);

    // 4 smooth iron studs around each band
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + bandY;
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.11, 10), ironMat);
      spike.position.set(Math.sin(a) * (bandR + 0.045), bandY, Math.cos(a) * (bandR + 0.045));
      spike.rotation.set(Math.cos(a) * Math.PI / 2, 0, -Math.sin(a) * Math.PI / 2);
      spike.castShadow = true;
      club.add(spike);
    }
  }

  return club;
}

// Towering smooth ash-blue cave troll with articulated spine, knees, and elbows facing +Z
export function createTrollModel(textures) {
  const root = new THREE.Group();

  const skinMat = new THREE.MeshStandardMaterial({
    map: cloneTiledTexture(textures.mossyRock, 1.6, 1.6),
    roughness: 0.84,
    metalness: 0.06,
    color: new THREE.Color('#7f9ec4'), // Crisp gritty ash-blue cave troll skin
    emissive: new THREE.Color('#182434'),
    emissiveIntensity: 0.28,
  });

  const darkHideMat = new THREE.MeshStandardMaterial({
    map: cloneTiledTexture(textures.woodIron, 1.2, 1.2),
    roughness: 0.95,
    metalness: 0.04,
    color: new THREE.Color('#4a382c'),
  });

  const boneMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#cfc6ab'),
    roughness: 0.62,
    metalness: 0.02,
  });

  const ironMat = new THREE.MeshStandardMaterial({
    map: cloneTiledTexture(textures.rustedBlade, 1, 1),
    roughness: 0.55,
    metalness: 0.58,
    color: new THREE.Color('#7a7268'),
  });

  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xa8e8ff }); // Pale icy glow

  // Large ground contact shadow
  const shadowDisc = new THREE.Mesh(
    new THREE.CircleGeometry(0.92, 32),
    new THREE.MeshBasicMaterial({ color: 0x050404, transparent: true, opacity: 0.5 })
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.02;
  root.add(shadowDisc);

  const body = new THREE.Group();
  root.add(body);

  // --- Pelvis / Hips root (y = 0.60) ---
  const pelvisPivot = new THREE.Group();
  pelvisPivot.position.set(0, 0.60, 0);
  body.add(pelvisPivot);

  const pelvisGeo = createLoftedMeshGeometry(
    [
      { y: -0.14, z: 0.0,  rx: 0.34, rz: 0.26 }, // Pelvis base
      { y:  0.04, z: 0.0,  rx: 0.42, rz: 0.33 }, // Hips
      { y:  0.20, z: 0.01, rx: 0.41, rz: 0.32 }, // Upper pelvis overlapping spine
      { y:  0.28, z: 0.02, rx: 0.38, rz: 0.30 }, // Smooth tuck inside lower belly
    ],
    22
  );
  const pelvisMesh = new THREE.Mesh(pelvisGeo, skinMat);
  pelvisMesh.castShadow = true;
  pelvisMesh.receiveShadow = true;
  pelvisPivot.add(pelvisMesh);

  // Rugged hide belt, smooth rounded buckle & tattered loincloth anchored to pelvis
  const beltGeo = createLoftedMeshGeometry(
    [
      { y: 0.02, z: 0.0, rx: 0.44, rz: 0.345 },
      { y: 0.10, z: 0.0, rx: 0.445, rz: 0.35 },
      { y: 0.18, z: 0.0, rx: 0.43, rz: 0.34 },
    ],
    22
  );
  const beltMesh = new THREE.Mesh(beltGeo, darkHideMat);
  beltMesh.castShadow = true;
  pelvisPivot.add(beltMesh);

  // Smooth rounded iron belt buckle (replaces blocky BoxGeometry)
  const buckle = new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.022, 12, 20), ironMat);
  buckle.scale.set(1.25, 0.96, 0.65);
  buckle.position.set(0, 0.10, 0.352);
  buckle.castShadow = true;
  pelvisPivot.add(buckle);

  const bucklePlate = new THREE.Mesh(new THREE.SphereGeometry(0.062, 14, 12), ironMat);
  bucklePlate.scale.set(1.15, 0.82, 0.28);
  bucklePlate.position.set(0, 0.10, 0.348);
  pelvisPivot.add(bucklePlate);

  const loinSkirt = createLoftedMeshGeometry(
    [
      { y: -0.22, z: 0.0, rx: 0.47, rz: 0.365 },
      { y: -0.08, z: 0.0, rx: 0.455, rz: 0.355 },
      { y:  0.04, z: 0.0, rx: 0.44, rz: 0.345 },
    ],
    22
  );
  const skirtMesh = new THREE.Mesh(loinSkirt, darkHideMat);
  skirtMesh.castShadow = true;
  pelvisPivot.add(skirtMesh);

  for (const dir of [-1, 1]) {
    const flap = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.38, 12), darkHideMat);
    flap.rotation.x = dir === 1 ? Math.PI + 0.12 : Math.PI - 0.12;
    flap.scale.set(1.15, 1, 0.24);
    flap.position.set(0, -0.22, dir * 0.25);
    flap.castShadow = true;
    pelvisPivot.add(flap);
  }

  // --- Articulated legs with Hip pivot -> Thigh -> Knee pivot -> Shin -> Foot ---
  const leftLegBuilt = buildTrollLeg(skinMat, boneMat, -1); // -X side (preserves legacy leftLegPivot naming)
  const rightLegBuilt = buildTrollLeg(skinMat, boneMat, 1); // +X side (preserves legacy rightLegPivot naming)
  const leftLegPivot = leftLegBuilt.hipPivot;
  const rightLegPivot = rightLegBuilt.hipPivot;
  const leftKneePivot = leftLegBuilt.kneePivot;
  const rightKneePivot = rightLegBuilt.kneePivot;
  pelvisPivot.add(leftLegPivot, rightLegPivot);

  // --- Spine / Lumbar pivot (y = 0.16 relative to pelvis -> world y ≈ 0.76) ---
  // Also exposed as `upperBody` for full compatibility with existing naming
  const spinePivot = new THREE.Group();
  spinePivot.position.set(0, 0.16, 0);
  pelvisPivot.add(spinePivot);

  const abdomenGeo = createLoftedMeshGeometry(
    [
      { y: -0.08, z: 0.0,  rx: 0.39, rz: 0.31 }, // Overlaps deeply into pelvis
      { y:  0.08, z: 0.02, rx: 0.41, rz: 0.33 }, // Lower belly
      { y:  0.22, z: 0.04, rx: 0.44, rz: 0.35 }, // Upper abdomen
      { y:  0.36, z: 0.05, rx: 0.45, rz: 0.36 }, // Overlaps deeply into chest
    ],
    22
  );
  const abdomenMesh = new THREE.Mesh(abdomenGeo, skinMat);
  abdomenMesh.castShadow = true;
  abdomenMesh.receiveShadow = true;
  spinePivot.add(abdomenMesh);

  // --- Chest / Upper Torso pivot (y = 0.28 relative to spine -> world y ≈ 1.04) ---
  const chestPivot = new THREE.Group();
  chestPivot.position.set(0, 0.28, 0);
  spinePivot.add(chestPivot);

  const chestGeo = createLoftedMeshGeometry(
    [
      { y: -0.14, z: 0.03, rx: 0.43, rz: 0.34 }, // Overlaps abdomen smoothly
      { y:  0.08, z: 0.07, rx: 0.50, rz: 0.39 }, // Broad barrel chest
      { y:  0.26, z: 0.07, rx: 0.54, rz: 0.40 }, // Upper ribcage / shoulder line
      { y:  0.38, z: 0.06, rx: 0.50, rz: 0.37 }, // Massive hunched trapezius
      { y:  0.50, z: 0.06, rx: 0.34, rz: 0.28 }, // Thick neck base
    ],
    24
  );
  const chestMesh = new THREE.Mesh(chestGeo, skinMat);
  chestMesh.castShadow = true;
  chestMesh.receiveShadow = true;
  chestPivot.add(chestMesh);

  // Smooth organic muscular back hump (replaces DodecahedronGeometry)
  const hump = new THREE.Mesh(new THREE.SphereGeometry(0.38, 22, 18), skinMat);
  hump.scale.set(1.18, 0.88, 0.96);
  hump.position.set(0, 0.38, -0.14);
  hump.castShadow = true;
  hump.receiveShadow = true;
  chestPivot.add(hump);

  // --- Neck pivot (y = 0.44, z = 0.10 relative to chest -> world y ≈ 1.48) ---
  const neckPivot = new THREE.Group();
  neckPivot.position.set(0, 0.44, 0.10);
  chestPivot.add(neckPivot);

  const neckGeo = createLoftedMeshGeometry(
    [
      { y: -0.10, z: -0.04, rx: 0.28, rz: 0.25 }, // Anchored inside chest
      { y:  0.04, z:  0.02, rx: 0.22, rz: 0.20 }, // Mid neck
      { y:  0.16, z:  0.06, rx: 0.18, rz: 0.17 }, // Upper neck inside skull
    ],
    18
  );
  const neckMesh = new THREE.Mesh(neckGeo, skinMat);
  neckMesh.castShadow = true;
  neckMesh.receiveShadow = true;
  neckPivot.add(neckMesh);

  // --- Small goblin-like head tucked forward into the massive hunched shoulders ---
  const head = new THREE.Group();
  head.position.set(0, 0.08, 0.16);
  head.scale.setScalar(0.85);
  neckPivot.add(head);

  const skullGeo = createLoftedMeshGeometry(
    [
      { y: -0.22, z: 0.08,  rx: 0.22, rz: 0.24 }, // Heavy underbite jaw
      { y: -0.09, z: 0.05,  rx: 0.27, rz: 0.28 }, // Cheekbones
      { y:  0.05, z: 0.02,  rx: 0.30, rz: 0.30 }, // Thick furrowed brow
      { y:  0.19, z: -0.01, rx: 0.26, rz: 0.27 }, // Cranium
      { y:  0.29, z: -0.02, rx: 0.16, rz: 0.18 }, // Upper skull
    ],
    20
  );
  const skull = new THREE.Mesh(skullGeo, skinMat);
  skull.castShadow = true;
  skull.receiveShadow = true;
  head.add(skull);

  // Smooth rounded protruding brow ridge (replaces BoxGeometry)
  const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.26, 10, 16), skinMat);
  brow.rotation.z = Math.PI / 2;
  brow.scale.set(0.88, 1.0, 1.15);
  brow.position.set(0, 0.078, 0.26);
  brow.rotation.x = 0.20;
  brow.castShadow = true;
  head.add(brow);

  // Broad hooked nose (smooth higher-segment cone)
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.28, 14), skinMat);
  nose.rotation.x = Math.PI / 2 + 0.36;
  nose.position.set(0, -0.03, 0.33);
  nose.castShadow = true;
  head.add(nose);

  // Snarling underbite mouth (smooth capsule recess replaces BoxGeometry)
  const mouthMat = new THREE.MeshBasicMaterial({ color: 0x10141a });
  const mouth = new THREE.Mesh(new THREE.CapsuleGeometry(0.042, 0.19, 8, 14), mouthMat);
  mouth.rotation.z = Math.PI / 2;
  mouth.scale.set(0.95, 1.0, 0.65);
  mouth.position.set(0, -0.145, 0.255);
  head.add(mouth);

  for (const side of [-1, 1]) {
    // Smooth prominent lower tusks
    const tusk = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.12, 12), boneMat);
    tusk.rotation.x = -0.25;
    tusk.rotation.z = side * -0.16;
    tusk.position.set(side * 0.10, -0.115, 0.29);
    tusk.castShadow = true;
    head.add(tusk);

    // Wide pointed goblin-like troll ears (smooth cone)
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.10, 0.38, 14), skinMat);
    ear.scale.set(0.9, 1, 0.38);
    ear.position.set(side * 0.37, 0.07, -0.02);
    ear.rotation.z = side * -1.26;
    ear.rotation.y = side * -0.25;
    ear.castShadow = true;
    head.add(ear);

    // Smooth sunken glowing icy-cyan eyes
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.048, 16, 12), eyeMat);
    eye.scale.set(1.2, 0.72, 0.55);
    eye.rotation.z = side * -0.22;
    eye.position.set(side * 0.12, 0.02, 0.28);
    head.add(eye);
  }

  // --- Signature extra-long bent muscular arms with elbows + heavy wooden club ---
  const clubWoodMat = new THREE.MeshStandardMaterial({
    map: cloneTiledTexture(textures.woodIron, 1.2, 2.0),
    roughness: 0.88,
    metalness: 0.05,
    color: new THREE.Color('#8f603a'),
  });

  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(0.55, 0.28, 0.04); // relative to chestPivot (world y ≈ 1.32)
  const leftArmBuilt = buildLongTrollArm(skinMat, darkHideMat, boneMat, 1, 0.56, 0.68);
  leftArmPivot.add(leftArmBuilt.armGroup);
  chestPivot.add(leftArmPivot);

  const weaponPivot = new THREE.Group();
  weaponPivot.position.set(-0.55, 0.28, 0.04); // relative to chestPivot (world y ≈ 1.32)
  const rightArmBuilt = buildLongTrollArm(skinMat, darkHideMat, boneMat, -1, 0.56, 0.68);
  // Slight extra forward bend on the weapon arm while keeping the elbow flared sideways
  rightArmBuilt.elbowPivot.rotation.set(-0.36, 0, 0.52);
  const club = buildWoodenClub(clubWoodMat, darkHideMat, ironMat);
  club.position.set(-0.02, -0.02, 0.08);
  club.rotation.set(Math.PI * 0.42, 0, 0.14);
  rightArmBuilt.handMount.add(club);
  weaponPivot.add(rightArmBuilt.armGroup);
  chestPivot.add(weaponPivot);

  // World-space mini HP bar above troll head
  const hpBarGroup = new THREE.Group();
  hpBarGroup.position.set(0, 2.38, 0);
  const hpBg = new THREE.Mesh(
    new THREE.PlaneGeometry(1.36, 0.14),
    new THREE.MeshBasicMaterial({ color: 0x161110, side: THREE.DoubleSide })
  );
  const hpBorder = new THREE.Mesh(
    new THREE.PlaneGeometry(1.42, 0.18),
    new THREE.MeshBasicMaterial({ color: 0x5c4f41, side: THREE.DoubleSide })
  );
  hpBorder.position.z = -0.005;

  const hpFillGeo = new THREE.PlaneGeometry(1.30, 0.09);
  hpFillGeo.translate(0.65, 0, 0);
  const hpFill = new THREE.Mesh(
    hpFillGeo,
    new THREE.MeshBasicMaterial({ color: 0xa63329, side: THREE.DoubleSide })
  );
  hpFill.position.set(-0.65, 0, 0.005);
  hpBarGroup.add(hpBorder, hpBg, hpFill);
  root.add(hpBarGroup);

  const flashableMaterials = [skinMat, darkHideMat];

  return {
    root,
    body,
    pelvisPivot,
    spinePivot,
    chestPivot,
    neckPivot,
    upperBody: spinePivot, // Backwards-compatible alias for spine pivot
    head,
    shadowDisc,
    leftLegPivot,
    rightLegPivot,
    leftKneePivot,
    rightKneePivot,
    leftArmPivot,
    weaponPivot,
    leftElbowPivot: leftArmBuilt.elbowPivot,
    rightElbowPivot: rightArmBuilt.elbowPivot,
    club,
    eyeMat,
    hpBarGroup,
    hpFill,
    flashableMaterials,
    originalColors: flashableMaterials.map((m) => m.color.clone()),
  };
}
