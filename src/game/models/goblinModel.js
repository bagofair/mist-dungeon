import * as THREE from 'three';
import { GOBLIN } from '../config.js';
import { cloneTiledTexture } from '../textures.js';
import { createLoftedMeshGeometry } from './lowPolyMesh.js';

function addRivetRing(parent, radius, y, count, mat, rivetR = 0.014) {
  const geo = new THREE.OctahedronGeometry(rivetR, 0);
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    const r = new THREE.Mesh(geo, mat);
    r.position.set(Math.sin(a) * radius, y, Math.cos(a) * radius);
    parent.add(r);
  }
}

function buildGoblinArmToTarget(shoulderOffset, handPos, skinMat, wrapMat, clawMat = null) {
  const group = new THREE.Group();
  group.position.copy(shoulderOffset);

  const len = handPos.length();
  const dir = handPos.clone().normalize();
  const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir);
  group.quaternion.copy(quat);

  // Higher-detail chunky muscular goblin arm connected solidly inside shoulder socket
  const armGeo = createLoftedMeshGeometry(
    [
      { y: -len - 0.03, rx: 0.068, rz: 0.072 }, // Chunky clawed hand
      { y: -len * 0.90, rx: 0.056, rz: 0.056 }, // Wrist
      { y: -len * 0.72, rx: 0.068, rz: 0.068 }, // Forearm
      { y: -len * 0.45, rx: 0.064, rz: 0.066 }, // Elbow
      { y: -len * 0.16, rx: 0.082, rz: 0.082 }, // Bicep / deltoid
      { y: 0.04,        rx: 0.072, rz: 0.072 }, // Shoulder socket ball
    ],
    10
  );
  const armMesh = new THREE.Mesh(armGeo, skinMat);
  armMesh.castShadow = true;
  group.add(armMesh);

  // Leather wrist wrap
  const wrapGeo = createLoftedMeshGeometry(
    [
      { y: -len * 0.92, rx: 0.063, rz: 0.063 },
      { y: -len * 0.68, rx: 0.074, rz: 0.074 },
    ],
    10
  );
  group.add(new THREE.Mesh(wrapGeo, wrapMat));

  // Chunky fist knuckle mass
  const fist = new THREE.Mesh(new THREE.DodecahedronGeometry(0.072, 1), skinMat);
  fist.scale.set(1.05, 0.9, 1.05);
  fist.position.y = -len;
  group.add(fist);

  if (clawMat) {
    for (let i = -1; i <= 1; i++) {
      const claw = new THREE.Mesh(new THREE.ConeGeometry(0.015, 0.085, 4), clawMat);
      claw.rotation.x = Math.PI;
      claw.position.set(i * 0.028, -len - 0.065, 0.025);
      group.add(claw);
    }
  }

  return group;
}

// Chunky chibi-proportioned Gothic 1 low-poly goblin facing +Z so mesh.rotation.y = Math.atan2(dx, dz)
export function createGoblinModel(textures, options = {}) {
  const { armored = false, archer = false } = options;
  const root = new THREE.Group();

  const skinMat = new THREE.MeshStandardMaterial({
    map: cloneTiledTexture(textures.goblinSkin, 1.4, 1.4),
    roughness: 0.78,
    metalness: 0.04,
    color: new THREE.Color(armored ? '#b8362a' : '#8fa858'),
    flatShading: true,
  });

  const ragMat = new THREE.MeshStandardMaterial({
    map: cloneTiledTexture(textures.woodIron, 1, 1),
    roughness: 0.94,
    metalness: 0.04,
    color: new THREE.Color('#664833'),
    flatShading: true,
  });

  const toothMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#cfc4a0'),
    roughness: 0.65,
    metalness: 0.02,
    flatShading: true,
  });

  const cleaverMat = new THREE.MeshStandardMaterial({
    map: cloneTiledTexture(textures.rustedBlade, 1.0, 2.0),
    roughness: 0.42,
    metalness: 0.56,
    color: new THREE.Color('#d8cfc4'),
    flatShading: true,
  });

  const guardMat = new THREE.MeshStandardMaterial({
    map: cloneTiledTexture(textures.rustedBlade, 1, 1),
    roughness: 0.52,
    metalness: 0.62,
    color: new THREE.Color('#7a6e64'),
    flatShading: true,
  });

  // Lighter brushed steel armor for Armored Goblin readability
  const armorMat = new THREE.MeshStandardMaterial({
    map: cloneTiledTexture(textures.rustedBlade, 1.4, 1.4),
    roughness: 0.42,
    metalness: 0.30,
    color: new THREE.Color('#e8e4dc'),
    emissive: new THREE.Color('#2c2926'),
    emissiveIntensity: 0.32,
    flatShading: true,
  });

  const shieldWoodMat = new THREE.MeshStandardMaterial({
    map: cloneTiledTexture(textures.woodIron, 1.2, 1.2),
    roughness: 0.84,
    metalness: 0.08,
    color: new THREE.Color('#8e6040'),
    flatShading: true,
  });

  const eyeMat = new THREE.MeshBasicMaterial({ color: armored ? 0xff4524 : 0xffb830 });

  // Ground contact shadow
  const shadowDisc = new THREE.Mesh(
    new THREE.CircleGeometry(GOBLIN.radius * 1.22, 18),
    new THREE.MeshBasicMaterial({ color: 0x050404, transparent: true, opacity: 0.45 })
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.02;
  root.add(shadowDisc);

  const body = new THREE.Group();
  root.add(body);

  // --- Sturdy chibi-gothic goblin legs with chunky clawed feet ---
  const leftLegPivot = new THREE.Group();
  leftLegPivot.position.set(-0.145, 0.36, -0.01);
  const rightLegPivot = new THREE.Group();
  rightLegPivot.position.set(0.145, 0.36, -0.01);

  const legGeo = createLoftedMeshGeometry(
    [
      { y: -0.36, z: 0.085, rx: 0.092, rz: 0.145 }, // Wide sturdy clawed foot
      { y: -0.30, z: 0.05,  rx: 0.072, rz: 0.095 }, // Ankle
      { y: -0.20, z: 0.02,  rx: 0.078, rz: 0.082 }, // Calf/shin
      { y: -0.13, z: 0.045, rx: 0.084, rz: 0.088 }, // Bent knee
      { y: -0.05, z: 0.02,  rx: 0.098, rz: 0.098 }, // Muscular thigh
      { y: 0.04,  z: 0.0,   rx: 0.092, rz: 0.092 }, // Hip socket
    ],
    10
  );

  // Steel greave shells (visible only on Armored Goblin)
  const greaveMeshes = [];
  for (const pivot of [leftLegPivot, rightLegPivot]) {
    const legMesh = new THREE.Mesh(legGeo, skinMat);
    legMesh.castShadow = true;
    pivot.add(legMesh);

    // Three clawed toes
    for (let t = -1; t <= 1; t++) {
      const toe = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.08, 4), toothMat);
      toe.rotation.x = Math.PI / 2;
      toe.position.set(t * 0.042, -0.34, 0.21);
      pivot.add(toe);
    }

    const greaveGroup = new THREE.Group();
    const bootCap = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.55), armorMat);
    bootCap.scale.set(1.0, 0.85, 1.35);
    bootCap.position.set(0, -0.34, 0.08);
    greaveGroup.add(bootCap);

    const shinPlate = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.078, 0.16, 10), armorMat);
    shinPlate.position.set(0, -0.22, 0.02);
    greaveGroup.add(shinPlate);

    const kneePlate = new THREE.Mesh(new THREE.OctahedronGeometry(0.068, 1), armorMat);
    kneePlate.scale.set(1.0, 0.9, 0.75);
    kneePlate.position.set(0, -0.13, 0.095);
    greaveGroup.add(kneePlate);

    greaveGroup.visible = armored;
    pivot.add(greaveGroup);
    greaveMeshes.push(greaveGroup);
  }
  body.add(leftLegPivot, rightLegPivot);

  // --- Compact muscular hunched torso (matching model sheets) ---
  const torsoGeo = createLoftedMeshGeometry(
    [
      { y: 0.30, z: 0.0,  rx: 0.18, rz: 0.145 }, // Pelvis base
      { y: 0.41, z: 0.0,  rx: 0.23, rz: 0.18 },  // Hips
      { y: 0.50, z: 0.01, rx: 0.21, rz: 0.165 }, // Waist
      { y: 0.64, z: 0.03, rx: 0.26, rz: 0.20 },  // Compact muscular chest
      { y: 0.76, z: 0.03, rx: 0.275, rz: 0.20 }, // Broad hunched shoulders
      { y: 0.84, z: 0.06, rx: 0.14, rz: 0.13 },  // Thick neck
    ],
    12
  );
  const torso = new THREE.Mesh(torsoGeo, skinMat);
  torso.castShadow = true;
  torso.receiveShadow = true;
  body.add(torso);

  // Leather belt with steel buckle & tattered loincloth skirt
  const beltGeo = createLoftedMeshGeometry(
    [
      { y: 0.38, z: 0.0, rx: 0.245, rz: 0.195 },
      { y: 0.47, z: 0.0, rx: 0.24,  rz: 0.19 },
    ],
    12
  );
  body.add(new THREE.Mesh(beltGeo, ragMat));

  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.088, 0.038), guardMat);
  buckle.position.set(0, 0.425, 0.195);
  body.add(buckle);

  const loinSkirt = createLoftedMeshGeometry(
    [
      { y: 0.26, z: 0.0, rx: 0.265, rz: 0.21 },
      { y: 0.39, z: 0.0, rx: 0.245, rz: 0.195 },
    ],
    10
  );
  const skirtMesh = new THREE.Mesh(loinSkirt, ragMat);
  skirtMesh.castShadow = true;
  body.add(skirtMesh);

  for (const dir of [-1, 1]) {
    const flap = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.24, 5), ragMat);
    flap.rotation.x = dir === 1 ? Math.PI + 0.12 : Math.PI - 0.12;
    flap.rotation.y = Math.PI / 4;
    flap.scale.set(1.1, 1, 0.26);
    flap.position.set(0, 0.26, dir * 0.145);
    body.add(flap);
  }

  // Diagonal leather shoulder strap (shown on unarmored Goblin & Red Goblin)
  const strapGroup = new THREE.Group();
  const strapMesh = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.46, 0.42), ragMat);
  strapMesh.position.set(0, 0.62, 0.02);
  strapMesh.rotation.z = -0.68;
  strapGroup.add(strapMesh);
  strapGroup.visible = !armored;
  body.add(strapGroup);

  // --- Gnarled goblin head (half-scale, seated snugly on neck) ---
  const head = new THREE.Group();
  head.position.set(0, 0.94, 0.07);
  head.scale.setScalar(0.5);

  const skullGeo = createLoftedMeshGeometry(
    [
      { y: -0.22, z: 0.06,  rx: 0.19, rz: 0.21 }, // Wide angular jaw
      { y: -0.10, z: 0.04,  rx: 0.27, rz: 0.28 }, // Cheekbones
      { y: 0.04,  z: 0.02,  rx: 0.30, rz: 0.30 }, // Heavy brow ridge
      { y: 0.19,  z: -0.01, rx: 0.28, rz: 0.29 }, // Cranium
      { y: 0.30,  z: -0.02, rx: 0.20, rz: 0.21 }, // Upper skull
      { y: 0.35,  z: -0.02, rx: 0.08, rz: 0.09 }, // Apex
    ],
    12
  );
  const skull = new THREE.Mesh(skullGeo, skinMat);
  skull.castShadow = true;
  skull.receiveShadow = true;
  head.add(skull);

  // Prominent furrowed brow ridge
  const brow = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.075, 0.12), skinMat);
  brow.position.set(0, 0.065, 0.265);
  brow.rotation.x = 0.25;
  head.add(brow);

  // Hooked pointed goblin nose
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.30, 6), skinMat);
  nose.rotation.x = Math.PI / 2 + 0.38;
  nose.position.set(0, -0.04, 0.34);
  head.add(nose);

  // Wide toothy grin mouth recess + sharp teeth
  const mouthMat = new THREE.MeshBasicMaterial({ color: 0x1a0f0e });
  const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.072, 0.06), mouthMat);
  mouth.position.set(0, -0.145, 0.24);
  head.add(mouth);

  for (let i = -2; i <= 2; i++) {
    const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.045, 4), toothMat);
    tooth.rotation.x = i % 2 === 0 ? Math.PI : 0;
    tooth.position.set(i * 0.042, i % 2 === 0 ? -0.125 : -0.165, 0.268);
    head.add(tooth);
  }

  // Wide bat-like pointed ears & glowing slanted eyes
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.44, 5), skinMat);
    ear.scale.set(0.95, 1, 0.38);
    ear.position.set(side * 0.41, 0.07, -0.02);
    ear.rotation.z = side * -1.24;
    ear.rotation.y = side * -0.28;
    ear.castShadow = true;
    head.add(ear);

    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.052, 8, 6), eyeMat);
    eye.scale.set(1.2, 0.72, 0.55);
    eye.rotation.z = side * -0.26;
    eye.position.set(side * 0.125, 0.02, 0.28);
    head.add(eye);
  }
  body.add(head);

  // --- Connected muscular arms anchored directly at shoulder sockets ---
  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.26, 0.72, 0.02);
  const leftArmMesh = buildGoblinArmToTarget(
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(-0.04, -0.34, 0.16),
    skinMat,
    ragMat,
    toothMat
  );
  leftArmPivot.add(leftArmMesh);
  body.add(leftArmPivot);

  const weaponPivot = new THREE.Group();
  weaponPivot.position.set(0.26, 0.72, 0.02);

  const rightHandPos = new THREE.Vector3(0.05, -0.12, 0.32);
  const rightArmMesh = buildGoblinArmToTarget(
    new THREE.Vector3(0, 0, 0),
    rightHandPos,
    skinMat,
    ragMat
  );
  weaponPivot.add(rightArmMesh);

  // Slim straight gothic shortsword (sharp edge & quillons aligned forward +Z!)
  const sword = new THREE.Group();
  sword.position.copy(rightHandPos);
  sword.rotation.set(0.12, Math.PI / 2, 0);

  const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.038, 0.24, 8), ragMat);
  sword.add(hilt);

  const pommel = new THREE.Mesh(new THREE.OctahedronGeometry(0.052, 1), guardMat);
  pommel.scale.set(1, 1.15, 0.75);
  pommel.position.y = -0.14;
  sword.add(pommel);

  const crossCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.048, 0), guardMat);
  crossCore.scale.set(1.15, 0.75, 0.75);
  crossCore.position.y = 0.13;
  sword.add(crossCore);

  for (const side of [-1, 1]) {
    const quillon = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.15, 4), guardMat);
    quillon.rotation.z = side * -(Math.PI / 2 + 0.15);
    quillon.position.set(side * 0.09, 0.142, 0);
    sword.add(quillon);
  }

  const blade = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.058, 0.65, 4), cleaverMat);
  blade.rotation.y = Math.PI / 4;
  blade.scale.set(1.0, 1, 0.32);
  blade.position.y = 0.465;
  blade.castShadow = true;
  sword.add(blade);

  const bladeTip = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.17, 4), cleaverMat);
  bladeTip.rotation.y = Math.PI / 4;
  bladeTip.scale.set(1.0, 1, 0.32);
  bladeTip.position.y = 0.875;
  sword.add(bladeTip);

  sword.visible = !archer;
  weaponPivot.add(sword);
  body.add(weaponPivot);

  // --- Archer Goblin gear (curved wooden gothic bow, taut string, nocked arrow & back quiver) ---
  const bowGroup = new THREE.Group();
  bowGroup.position.set(0.0, 0.0, 0.0);

  // Wooden recurve bow held upright in the extended right hand (+Z forward)
  const bowHandPos = new THREE.Vector3(0.02, -0.06, 0.36);
  const bow = new THREE.Group();
  bow.position.copy(bowHandPos);

  const bowWoodMat = new THREE.MeshStandardMaterial({
    map: cloneTiledTexture(textures.woodIron, 1, 1.5),
    roughness: 0.86,
    metalness: 0.06,
    color: new THREE.Color('#8f623c'),
    flatShading: true,
  });

  const stringMat = new THREE.MeshBasicMaterial({ color: 0xcfc4a8 });

  // Curved bow stave built with CatmullRomCurve3 + TubeGeometry
  const bowCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.52, -0.22), // Lower limb tip
    new THREE.Vector3(0, -0.34, -0.06), // Lower recurve belly
    new THREE.Vector3(0, -0.14,  0.03), // Lower riser
    new THREE.Vector3(0,  0.0,   0.05), // Grip
    new THREE.Vector3(0,  0.14,  0.03), // Upper riser
    new THREE.Vector3(0,  0.34, -0.06), // Upper recurve belly
    new THREE.Vector3(0,  0.52, -0.22), // Upper limb tip
  ]);
  const bowGeo = new THREE.TubeGeometry(bowCurve, 14, 0.026, 6, false);
  const bowStave = new THREE.Mesh(bowGeo, bowWoodMat);
  bowStave.castShadow = true;
  bow.add(bowStave);

  // Leather grip wrap at center of bow
  const bowGrip = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.16, 8), ragMat);
  bowGrip.position.set(0, 0, 0.05);
  bow.add(bowGrip);

  // Taut bowstring spanning top tip to bottom tip
  const stringGeo = new THREE.CylinderGeometry(0.006, 0.006, 1.04, 4);
  const bowString = new THREE.Mesh(stringGeo, stringMat);
  bowString.position.set(0, 0, -0.22);
  bow.add(bowString);

  // Nocked wooden arrow pointing forward (+Z)
  const arrow = new THREE.Group();
  arrow.position.set(0.01, 0.02, 0.06);

  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.62, 5), bowWoodMat);
  shaft.rotation.x = Math.PI / 2;
  arrow.add(shaft);

  const arrowHead = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.10, 4), cleaverMat);
  arrowHead.rotation.x = Math.PI / 2;
  arrowHead.position.z = 0.34;
  arrow.add(arrowHead);

  const fletchMat = new THREE.MeshBasicMaterial({ color: 0xb8362a, side: THREE.DoubleSide });
  for (let i = 0; i < 3; i++) {
    const f = new THREE.Mesh(new THREE.PlaneGeometry(0.045, 0.10), fletchMat);
    f.rotation.x = Math.PI / 2;
    f.rotation.y = (i / 3) * Math.PI * 2;
    f.position.z = -0.24;
    arrow.add(f);
  }
  bow.add(arrow);

  bowGroup.add(bow);
  bowGroup.visible = archer;
  weaponPivot.add(bowGroup);

  // Quiver strapped diagonally on the goblin's back (-Z)
  const quiverGroup = new THREE.Group();
  quiverGroup.position.set(-0.08, 0.64, -0.22);
  quiverGroup.rotation.z = -0.45;
  quiverGroup.rotation.x = 0.18;

  const quiverTube = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.056, 0.40, 8), ragMat);
  quiverTube.castShadow = true;
  quiverGroup.add(quiverTube);

  const quiverRim = new THREE.Mesh(new THREE.TorusGeometry(0.074, 0.014, 5, 8), guardMat);
  quiverRim.rotation.x = Math.PI / 2;
  quiverRim.position.y = 0.20;
  quiverGroup.add(quiverRim);

  // 3 arrows peeking out of the quiver
  for (let i = -1; i <= 1; i++) {
    const qShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.22, 4), bowWoodMat);
    qShaft.position.set(i * 0.028, 0.25, (i === 0 ? 0.02 : -0.015));
    qShaft.rotation.z = i * 0.08;
    quiverGroup.add(qShaft);

    const qFletch = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.06, 3), fletchMat);
    qFletch.position.set(i * 0.036, 0.35, (i === 0 ? 0.02 : -0.015));
    qFletch.rotation.z = Math.PI + i * 0.08;
    quiverGroup.add(qFletch);
  }
  quiverGroup.visible = archer;
  body.add(quiverGroup);

  // --- Armored Goblin gear (light brushed-steel cuirass, spiked kettle helm, pauldrons & shield) ---
  const chestArmorGroup = new THREE.Group();
  const cuirassGeo = createLoftedMeshGeometry(
    [
      { y: 0.48, z: 0.01, rx: 0.23, rz: 0.185 },
      { y: 0.64, z: 0.03, rx: 0.285, rz: 0.222 },
      { y: 0.77, z: 0.03, rx: 0.295, rz: 0.22 },
    ],
    12
  );
  const cuirass = new THREE.Mesh(cuirassGeo, armorMat);
  cuirass.castShadow = true;
  chestArmorGroup.add(cuirass);

  // Central breastplate ridge
  const chestRidge = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.26, 4), armorMat);
  chestRidge.rotation.x = Math.PI;
  chestRidge.scale.set(1.0, 1, 0.45);
  chestRidge.position.set(0, 0.64, 0.225);
  chestArmorGroup.add(chestRidge);

  for (const side of [-1, 1]) {
    const pauldronGroup = new THREE.Group();
    pauldronGroup.position.set(side * 0.28, 0.74, 0.02);
    pauldronGroup.rotation.z = side * -0.34;

    const pDome = new THREE.Mesh(new THREE.SphereGeometry(0.155, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.58), armorMat);
    pDome.scale.set(1.05, 0.85, 1.0);
    pDome.castShadow = true;

    const pRim = new THREE.Mesh(new THREE.TorusGeometry(0.142, 0.018, 6, 10), guardMat);
    pRim.rotation.x = Math.PI / 2;
    pRim.position.y = -0.02;

    pauldronGroup.add(pDome, pRim);
    chestArmorGroup.add(pauldronGroup);
  }
  chestArmorGroup.visible = armored;
  body.add(chestArmorGroup);

  // Spiked riveted kettle/pot helmet (hugging the oversized skull, ears sticking out!)
  const helmetGroup = new THREE.Group();
  const helmGeo = createLoftedMeshGeometry(
    [
      { y: 0.04, z: 0.0,  rx: 0.325, rz: 0.32 },
      { y: 0.19, z: -0.01, rx: 0.295, rz: 0.295 },
      { y: 0.32, z: -0.02, rx: 0.21,  rz: 0.21 },
      { y: 0.39, z: -0.02, rx: 0.08,  rz: 0.08 },
    ],
    14
  );
  const helmMesh = new THREE.Mesh(helmGeo, armorMat);
  helmMesh.castShadow = true;
  helmetGroup.add(helmMesh);

  // Riveted helmet brow band
  const hBrow = new THREE.Mesh(new THREE.CylinderGeometry(0.335, 0.335, 0.072, 14), armorMat);
  hBrow.position.set(0, 0.095, 0.0);
  helmetGroup.add(hBrow);
  addRivetRing(helmetGroup, 0.338, 0.095, 12, guardMat, 0.016);

  // Vertical helmet ridge & nasal guard
  const hArch = new THREE.Mesh(new THREE.TorusGeometry(0.325, 0.032, 6, 14, Math.PI), armorMat);
  hArch.rotation.y = Math.PI / 2;
  hArch.position.set(0, 0.09, -0.01);
  helmetGroup.add(hArch);

  const helmSpike = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.18, 6), armorMat);
  helmSpike.position.set(0, 0.48, -0.02);
  helmetGroup.add(helmSpike);

  const nasalGuard = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.18, 0.04), armorMat);
  nasalGuard.position.set(0, 0.02, 0.32);
  helmetGroup.add(nasalGuard);

  helmetGroup.visible = armored;
  head.add(helmetGroup);

  // Battered wooden heater shield reinforced with light steel rim, crossband & spike boss
  const shieldGroup = new THREE.Group();
  shieldGroup.position.set(-0.08, -0.22, 0.14);
  shieldGroup.rotation.y = -0.82;
  shieldGroup.rotation.x = -0.22;

  const shieldShape = new THREE.Shape();
  shieldShape.moveTo(0, 0.30);
  shieldShape.lineTo(0.24, 0.22);
  shieldShape.lineTo(0.21, -0.11);
  shieldShape.lineTo(0, -0.34);
  shieldShape.lineTo(-0.21, -0.11);
  shieldShape.lineTo(-0.24, 0.22);
  shieldShape.closePath();

  const shieldGeo = new THREE.ExtrudeGeometry(shieldShape, {
    depth: 0.032,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.014,
    bevelSegments: 1,
  });
  shieldGeo.translate(0, 0, -0.016);
  const shieldBody = new THREE.Mesh(shieldGeo, shieldWoodMat);
  shieldBody.castShadow = true;
  shieldGroup.add(shieldBody);

  const shieldBoss = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.10, 8), armorMat);
  shieldBoss.rotation.x = Math.PI / 2;
  shieldBoss.position.set(0, 0.02, 0.05);
  shieldGroup.add(shieldBoss);

  const shieldBandH = new THREE.Mesh(new THREE.BoxGeometry(0.43, 0.052, 0.048), armorMat);
  shieldBandH.position.set(0, 0.02, 0.022);
  shieldGroup.add(shieldBandH);

  const shieldBandV = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.56, 0.044), armorMat);
  shieldBandV.position.set(0, -0.01, 0.020);
  shieldGroup.add(shieldBandV);

  shieldGroup.visible = armored;
  leftArmPivot.add(shieldGroup);

  // World-space mini HP bar above goblin head
  const hpBarGroup = new THREE.Group();
  hpBarGroup.position.set(0, armored ? 1.56 : 1.42, 0);
  const hpBg = new THREE.Mesh(
    new THREE.PlaneGeometry(0.92, 0.12),
    new THREE.MeshBasicMaterial({ color: 0x161110, side: THREE.DoubleSide })
  );
  const hpBorder = new THREE.Mesh(
    new THREE.PlaneGeometry(0.98, 0.16),
    new THREE.MeshBasicMaterial({ color: 0x5c4f41, side: THREE.DoubleSide })
  );
  hpBorder.position.z = -0.005;

  const hpFillGeo = new THREE.PlaneGeometry(0.86, 0.075);
  hpFillGeo.translate(0.43, 0, 0);
  const hpFill = new THREE.Mesh(
    hpFillGeo,
    new THREE.MeshBasicMaterial({ color: 0xa63329, side: THREE.DoubleSide })
  );
  hpFill.position.set(-0.43, 0, 0.005);
  hpBarGroup.add(hpBorder, hpBg, hpFill);
  root.add(hpBarGroup);

  const flashableMaterials = [skinMat, ragMat, armorMat, shieldWoodMat];

  function setArmored(enabled) {
    chestArmorGroup.visible = enabled;
    helmetGroup.visible = enabled;
    shieldGroup.visible = enabled;
    strapGroup.visible = !enabled;
    for (const gm of greaveMeshes) gm.visible = enabled;
    hpBarGroup.position.y = enabled ? 1.56 : 1.42;
  }

  function setArcher(enabled) {
    sword.visible = !enabled;
    bowGroup.visible = enabled;
    quiverGroup.visible = enabled;
    arrow.visible = enabled;
  }

  function setArrowNocked(nocked, pullProgress = 0) {
    arrow.visible = nocked;
    if (nocked) {
      arrow.position.z = 0.06 - 0.22 * Math.max(0, Math.min(1, pullProgress));
    }
  }

  return {
    root,
    shadowDisc,
    body,
    leftLegPivot,
    rightLegPivot,
    leftArmPivot,
    weaponPivot,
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

export function createArmoredGoblinModel(textures) {
  return createGoblinModel(textures, { armored: true });
}

export function createArcherGoblinModel(textures) {
  return createGoblinModel(textures, { archer: true });
}
