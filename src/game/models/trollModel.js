import * as THREE from 'three';
import { cloneTiledTexture } from '../textures.js';
import { createLoftedMeshGeometry } from './lowPolyMesh.js';

// Builds an articulated, bent long troll arm (upper arm -> rounded elbow -> bent forearm -> clawed hand)
function buildLongTrollArm(skinMat, wrapMat, clawMat, side = 1, upperLen = 0.56, foreLen = 0.68) {
  const armGroup = new THREE.Group();

  // Rounded muscular shoulder deltoid cap
  const shoulderCap = new THREE.Mesh(new THREE.SphereGeometry(0.175, 10, 8), skinMat);
  shoulderCap.scale.set(1.02, 0.92, 1.0);
  shoulderCap.position.set(0, 0.02, 0);
  shoulderCap.castShadow = true;
  armGroup.add(shoulderCap);

  // Upper arm angling outward sideways (+X for right, -X for left) to the elbow
  const upperPivot = new THREE.Group();
  upperPivot.rotation.set(0.0, 0, side * 0.34);
  armGroup.add(upperPivot);

  const upperGeo = createLoftedMeshGeometry(
    [
      { y: -upperLen,        rx: 0.118, rz: 0.120 }, // Lower bicep / elbow base
      { y: -upperLen * 0.62, rx: 0.142, rz: 0.144 }, // Bulging bicep
      { y: -upperLen * 0.25, rx: 0.156, rz: 0.152 }, // Upper bicep
      { y: 0.04,             rx: 0.145, rz: 0.145 }, // Shoulder socket
    ],
    12
  );
  const upperMesh = new THREE.Mesh(upperGeo, skinMat);
  upperMesh.castShadow = true;
  upperMesh.receiveShadow = true;
  upperPivot.add(upperMesh);

  // Distinct rounded elbow joint cap
  const elbowPivot = new THREE.Group();
  elbowPivot.position.set(0, -upperLen, 0);
  // Bend forearm back inward from the sideways-flared elbow
  elbowPivot.rotation.set(-0.22, 0, side * -0.52);
  upperPivot.add(elbowPivot);

  const elbowCap = new THREE.Mesh(new THREE.SphereGeometry(0.132, 10, 8), skinMat);
  elbowCap.scale.set(0.98, 1.0, 1.08);
  elbowCap.position.set(0, 0.0, -0.025);
  elbowCap.castShadow = true;
  elbowPivot.add(elbowCap);

  // Heavy bulging forearm tapering down to wrist & oversized clawed hand
  const foreGeo = createLoftedMeshGeometry(
    [
      { y: -foreLen - 0.08, z: 0.03, rx: 0.142, rz: 0.150 }, // Huge hand
      { y: -foreLen * 0.84, z: 0.02, rx: 0.106, rz: 0.106 }, // Wrist
      { y: -foreLen * 0.45, z: 0.03, rx: 0.140, rz: 0.138 }, // Thick forearm muscle
      { y: -foreLen * 0.12, z: 0.01, rx: 0.122, rz: 0.124 }, // Below elbow
      { y: 0.04,            z: 0.0,  rx: 0.114, rz: 0.116 }, // Inside elbow cap
    ],
    12
  );
  const foreMesh = new THREE.Mesh(foreGeo, skinMat);
  foreMesh.castShadow = true;
  foreMesh.receiveShadow = true;
  elbowPivot.add(foreMesh);

  // Heavy tattered leather wrist bindings
  const cuffGeo = createLoftedMeshGeometry(
    [
      { y: -foreLen * 0.90, z: 0.02, rx: 0.118, rz: 0.118 },
      { y: -foreLen * 0.68, z: 0.03, rx: 0.136, rz: 0.136 },
    ],
    10
  );
  elbowPivot.add(new THREE.Mesh(cuffGeo, wrapMat));

  // Hand mount node (for claws or club attachment)
  const handMount = new THREE.Group();
  handMount.position.set(0, -foreLen - 0.04, 0.04);
  elbowPivot.add(handMount);

  // Oversized knuckle mass & 4 thick curved claws
  const fist = new THREE.Mesh(new THREE.DodecahedronGeometry(0.148, 1), skinMat);
  fist.scale.set(1.08, 0.92, 1.12);
  fist.castShadow = true;
  handMount.add(fist);

  for (let i = -1.5; i <= 1.5; i += 1) {
    const claw = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.14, 5), clawMat);
    claw.rotation.x = Math.PI - 0.35;
    claw.position.set(i * 0.055, -0.12, 0.06);
    handMount.add(claw);
  }

  return { armGroup, handMount, elbowPivot };
}

// Builds a chunky gnarled wooden troll club with leather grip, iron bands, and crude spikes
function buildWoodenClub(woodMat, wrapMat, ironMat) {
  const club = new THREE.Group();

  // Continuous tapered log silhouette (pommel -> slim handle -> heavy bulbous head)
  const logGeo = createLoftedMeshGeometry(
    [
      { y: -0.22, rx: 0.068, rz: 0.068 }, // Pommel knob
      { y: -0.12, rx: 0.052, rz: 0.052 }, // Bottom grip
      { y:  0.14, rx: 0.058, rz: 0.058 }, // Upper grip
      { y:  0.34, rx: 0.088, rz: 0.084 }, // Expanding shaft
      { y:  0.58, rx: 0.155, rz: 0.145 }, // Heavy lower club head
      { y:  0.84, rx: 0.195, rz: 0.180 }, // Thickest impact belly
      { y:  1.06, rx: 0.165, rz: 0.155 }, // Upper club head
      { y:  1.16, rx: 0.095, rz: 0.090 }, // Blunt gnarled crown
    ],
    10
  );
  const logMesh = new THREE.Mesh(logGeo, woodMat);
  logMesh.castShadow = true;
  logMesh.receiveShadow = true;
  club.add(logMesh);

  // Leather grip wrap around handle
  const gripGeo = createLoftedMeshGeometry(
    [
      { y: -0.10, rx: 0.062, rz: 0.062 },
      { y:  0.16, rx: 0.066, rz: 0.066 },
    ],
    10
  );
  club.add(new THREE.Mesh(gripGeo, wrapMat));

  // Two hammered iron reinforcing bands around the club head
  for (const [bandY, bandR] of [[0.62, 0.164], [0.96, 0.184]]) {
    const band = new THREE.Mesh(new THREE.CylinderGeometry(bandR, bandR * 0.96, 0.065, 10), ironMat);
    band.position.y = bandY;
    band.castShadow = true;
    club.add(band);

    // 4 crude iron studs around each band
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + bandY;
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.11, 4), ironMat);
      spike.position.set(Math.sin(a) * (bandR + 0.045), bandY, Math.cos(a) * (bandR + 0.045));
      spike.rotation.set(Math.cos(a) * Math.PI / 2, 0, -Math.sin(a) * Math.PI / 2);
      club.add(spike);
    }
  }

  return club;
}

// Towering ash-blue cave troll (goblin-like silhouette with huge hunched torso & long arms) facing +Z
export function createTrollModel(textures) {
  const root = new THREE.Group();

  const skinMat = new THREE.MeshStandardMaterial({
    map: cloneTiledTexture(textures.mossyRock, 1.6, 1.6),
    roughness: 0.84,
    metalness: 0.06,
    color: new THREE.Color('#7f9ec4'), // Crisp gritty ash-blue cave troll skin
    emissive: new THREE.Color('#182434'),
    emissiveIntensity: 0.28,
    flatShading: true,
  });

  const darkHideMat = new THREE.MeshStandardMaterial({
    map: cloneTiledTexture(textures.woodIron, 1.2, 1.2),
    roughness: 0.95,
    metalness: 0.04,
    color: new THREE.Color('#4a382c'),
    flatShading: true,
  });

  const boneMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#cfc6ab'),
    roughness: 0.62,
    metalness: 0.02,
    flatShading: true,
  });

  const ironMat = new THREE.MeshStandardMaterial({
    map: cloneTiledTexture(textures.rustedBlade, 1, 1),
    roughness: 0.55,
    metalness: 0.58,
    color: new THREE.Color('#7a7268'),
    flatShading: true,
  });

  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xa8e8ff }); // Pale icy glow

  // Large ground contact shadow
  const shadowDisc = new THREE.Mesh(
    new THREE.CircleGeometry(0.92, 22),
    new THREE.MeshBasicMaterial({ color: 0x050404, transparent: true, opacity: 0.5 })
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.02;
  root.add(shadowDisc);

  const body = new THREE.Group();
  root.add(body);

  // --- Short thick pillar legs with heavy 3-toed clawed feet ---
  const leftLegPivot = new THREE.Group();
  leftLegPivot.position.set(-0.26, 0.58, -0.02);
  const rightLegPivot = new THREE.Group();
  rightLegPivot.position.set(0.26, 0.58, -0.02);

  const legGeo = createLoftedMeshGeometry(
    [
      { y: -0.58, z: 0.12, rx: 0.165, rz: 0.24 }, // Wide planted foot
      { y: -0.46, z: 0.06, rx: 0.14,  rz: 0.17 }, // Thick ankle
      { y: -0.30, z: 0.02, rx: 0.155, rz: 0.16 }, // Heavy calf
      { y: -0.18, z: 0.05, rx: 0.165, rz: 0.17 }, // Knee
      { y: -0.06, z: 0.02, rx: 0.19,  rz: 0.19 }, // Thick thigh
      { y: 0.08,  z: 0.0,  rx: 0.17,  rz: 0.17 }, // Hip socket
    ],
    12
  );

  for (const pivot of [leftLegPivot, rightLegPivot]) {
    const legMesh = new THREE.Mesh(legGeo, skinMat);
    legMesh.castShadow = true;
    legMesh.receiveShadow = true;
    pivot.add(legMesh);

    for (let t = -1; t <= 1; t++) {
      const toe = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.13, 5), boneMat);
      toe.rotation.x = Math.PI / 2;
      toe.position.set(t * 0.075, -0.54, 0.31);
      pivot.add(toe);
    }
  }
  body.add(leftLegPivot, rightLegPivot);

  // --- Upper body pivot at waist (y = 0.66) so slams & wide sweeps animate the entire torso/shoulders ---
  const upperBody = new THREE.Group();
  upperBody.position.set(0, 0.66, 0);
  body.add(upperBody);

  const upperBodyInner = new THREE.Group();
  upperBodyInner.position.set(0, -0.66, 0);
  upperBody.add(upperBodyInner);

  // --- Massive hunched barrel torso & heavy back hump ---
  const torsoGeo = createLoftedMeshGeometry(
    [
      { y: 0.48, z: 0.0,  rx: 0.34, rz: 0.26 }, // Pelvis base
      { y: 0.66, z: 0.0,  rx: 0.42, rz: 0.33 }, // Hips
      { y: 0.84, z: 0.02, rx: 0.40, rz: 0.32 }, // Lower belly
      { y: 1.12, z: 0.07, rx: 0.50, rz: 0.39 }, // Broad barrel chest
      { y: 1.38, z: 0.06, rx: 0.54, rz: 0.40 }, // Massive hunched shoulders
      { y: 1.54, z: 0.05, rx: 0.34, rz: 0.28 }, // Thick neck base
      { y: 1.64, z: 0.14, rx: 0.19, rz: 0.18 }, // Forward-jutting neck
    ],
    14
  );
  const torso = new THREE.Mesh(torsoGeo, skinMat);
  torso.castShadow = true;
  torso.receiveShadow = true;
  upperBodyInner.add(torso);

  // Pronounced hunched muscular back hump
  const hump = new THREE.Mesh(new THREE.DodecahedronGeometry(0.38, 1), skinMat);
  hump.scale.set(1.18, 0.88, 0.96);
  hump.position.set(0, 1.42, -0.14);
  hump.castShadow = true;
  upperBodyInner.add(hump);

  // Rugged hide belt, buckle & tattered loincloth (anchored to lower pelvis on body)
  const beltGeo = createLoftedMeshGeometry(
    [
      { y: 0.62, z: 0.0, rx: 0.44, rz: 0.345 },
      { y: 0.78, z: 0.0, rx: 0.43, rz: 0.34 },
    ],
    12
  );
  body.add(new THREE.Mesh(beltGeo, darkHideMat));

  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.05), ironMat);
  buckle.position.set(0, 0.70, 0.35);
  body.add(buckle);

  const loinSkirt = createLoftedMeshGeometry(
    [
      { y: 0.38, z: 0.0, rx: 0.47, rz: 0.365 },
      { y: 0.64, z: 0.0, rx: 0.44, rz: 0.345 },
    ],
    12
  );
  const skirtMesh = new THREE.Mesh(loinSkirt, darkHideMat);
  skirtMesh.castShadow = true;
  body.add(skirtMesh);

  for (const dir of [-1, 1]) {
    const flap = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.38, 5), darkHideMat);
    flap.rotation.x = dir === 1 ? Math.PI + 0.12 : Math.PI - 0.12;
    flap.rotation.y = Math.PI / 4;
    flap.scale.set(1.15, 1, 0.25);
    flap.position.set(0, 0.38, dir * 0.25);
    body.add(flap);
  }

  // --- Small goblin-like head tucked forward into the massive hunched shoulders ---
  const head = new THREE.Group();
  head.position.set(0, 1.56, 0.26);
  head.scale.setScalar(0.85);

  const skullGeo = createLoftedMeshGeometry(
    [
      { y: -0.22, z: 0.08,  rx: 0.22, rz: 0.24 }, // Heavy underbite jaw
      { y: -0.09, z: 0.05,  rx: 0.27, rz: 0.28 }, // Cheekbones
      { y: 0.05,  z: 0.02,  rx: 0.30, rz: 0.30 }, // Thick furrowed brow
      { y: 0.19,  z: -0.01, rx: 0.26, rz: 0.27 }, // Cranium
      { y: 0.29,  z: -0.02, rx: 0.16, rz: 0.18 }, // Upper skull
    ],
    12
  );
  const skull = new THREE.Mesh(skullGeo, skinMat);
  skull.castShadow = true;
  head.add(skull);

  // Heavy protruding brow ridge
  const brow = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.085, 0.14), skinMat);
  brow.position.set(0, 0.075, 0.26);
  brow.rotation.x = 0.22;
  head.add(brow);

  // Broad hooked nose
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.28, 6), skinMat);
  nose.rotation.x = Math.PI / 2 + 0.36;
  nose.position.set(0, -0.03, 0.33);
  head.add(nose);

  // Snarling underbite mouth + two prominent lower tusks
  const mouthMat = new THREE.MeshBasicMaterial({ color: 0x10141a });
  const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.078, 0.06), mouthMat);
  mouth.position.set(0, -0.145, 0.25);
  head.add(mouth);

  for (const side of [-1, 1]) {
    const tusk = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.12, 5), boneMat);
    tusk.rotation.x = -0.25;
    tusk.rotation.z = side * -0.16;
    tusk.position.set(side * 0.10, -0.115, 0.29);
    head.add(tusk);

    // Wide pointed goblin-like troll ears
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.10, 0.38, 5), skinMat);
    ear.scale.set(0.9, 1, 0.38);
    ear.position.set(side * 0.37, 0.07, -0.02);
    ear.rotation.z = side * -1.26;
    ear.rotation.y = side * -0.25;
    ear.castShadow = true;
    head.add(ear);

    // Sunken glowing icy-cyan eyes
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 6), eyeMat);
    eye.scale.set(1.2, 0.72, 0.55);
    eye.rotation.z = side * -0.22;
    eye.position.set(side * 0.12, 0.02, 0.28);
    head.add(eye);
  }
  upperBodyInner.add(head);

  // --- Signature extra-long bent muscular arms with elbows + heavy wooden club ---
  const clubWoodMat = new THREE.MeshStandardMaterial({
    map: cloneTiledTexture(textures.woodIron, 1.2, 2.0),
    roughness: 0.88,
    metalness: 0.05,
    color: new THREE.Color('#8f603a'),
    flatShading: true,
  });

  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(0.55, 1.32, 0.04);
  const leftArmBuilt = buildLongTrollArm(skinMat, darkHideMat, boneMat, 1, 0.56, 0.68);
  leftArmPivot.add(leftArmBuilt.armGroup);
  upperBodyInner.add(leftArmPivot);

  const weaponPivot = new THREE.Group();
  weaponPivot.position.set(-0.55, 1.32, 0.04);
  const rightArmBuilt = buildLongTrollArm(skinMat, darkHideMat, boneMat, -1, 0.56, 0.68);
  // Slight extra forward bend on the weapon arm while keeping the elbow flared sideways
  rightArmBuilt.elbowPivot.rotation.set(-0.36, 0, 0.52);
  const club = buildWoodenClub(clubWoodMat, darkHideMat, ironMat);
  club.position.set(-0.02, -0.02, 0.08);
  club.rotation.set(Math.PI * 0.42, 0, 0.14);
  rightArmBuilt.handMount.add(club);
  weaponPivot.add(rightArmBuilt.armGroup);
  upperBodyInner.add(weaponPivot);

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
    upperBody,
    head,
    shadowDisc,
    leftLegPivot,
    rightLegPivot,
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
