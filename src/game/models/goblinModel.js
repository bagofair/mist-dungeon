import * as THREE from 'three';
import { GOBLIN } from '../config.js';
import { cloneTiledTexture } from '../textures.js';
import { createLoftedMeshGeometry } from './lowPolyMesh.js';

function buildGoblinArmToTarget(shoulderOffset, handPos, material, clawMat = null) {
  const group = new THREE.Group();
  group.position.copy(shoulderOffset);

  const len = handPos.length();
  const dir = handPos.clone().normalize();
  const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir);
  group.quaternion.copy(quat);

  const armGeo = createLoftedMeshGeometry(
    [
      { y: 0.025, rx: 0.056, rz: 0.056 },        // Shoulder ball inside torso
      { y: -0.04, rx: 0.064, rz: 0.064 },        // Upper arm
      { y: -len * 0.45, rx: 0.048, rz: 0.05 },   // Elbow
      { y: -len * 0.78, rx: 0.046, rz: 0.046 },  // Forearm
      { y: -len * 0.93, rx: 0.036, rz: 0.036 },  // Wrist
      { y: -len - 0.02, rx: 0.046, rz: 0.052 },  // Clawed hand
    ],
    6
  );
  const armMesh = new THREE.Mesh(armGeo, material);
  armMesh.castShadow = true;
  group.add(armMesh);

  if (clawMat) {
    for (let i = -1; i <= 1; i++) {
      const claw = new THREE.Mesh(new THREE.ConeGeometry(0.013, 0.085, 4), clawMat);
      claw.rotation.x = Math.PI;
      claw.position.set(i * 0.022, -len - 0.05, 0.015);
      group.add(claw);
    }
  }

  return group;
}

// Low-poly hunched crypt goblin facing +Z so mesh.rotation.y = Math.atan2(dx, dz)
export function createGoblinModel(textures, options = {}) {
  const { armored = false } = options;
  const root = new THREE.Group();

  const skinMat = new THREE.MeshStandardMaterial({
    map: cloneTiledTexture(textures.goblinSkin, 1.4, 1.4),
    roughness: 0.82,
    metalness: 0.05,
    color: new THREE.Color(armored ? '#b8362a' : '#b6cc78'),
    flatShading: true,
  });

  const ragMat = new THREE.MeshStandardMaterial({
    map: cloneTiledTexture(textures.woodIron, 1, 1),
    roughness: 0.96,
    metalness: 0.04,
    color: new THREE.Color('#5a4332'),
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
    roughness: 0.55,
    metalness: 0.65,
    color: new THREE.Color('#6a5e54'),
    flatShading: true,
  });

  const armorMat = new THREE.MeshStandardMaterial({
    map: cloneTiledTexture(textures.rustedBlade, 1.4, 1.4),
    roughness: 0.45,
    metalness: 0.28,
    color: new THREE.Color('#e8e4dc'),
    emissive: new THREE.Color('#2c2926'),
    emissiveIntensity: 0.35,
    flatShading: true,
  });

  const shieldWoodMat = new THREE.MeshStandardMaterial({
    map: cloneTiledTexture(textures.woodIron, 1.2, 1.2),
    roughness: 0.84,
    metalness: 0.1,
    color: new THREE.Color('#8a5e42'),
    flatShading: true,
  });

  const eyeMat = new THREE.MeshBasicMaterial({ color: armored ? 0xff4524 : 0xffa62b });

  // Ground contact shadow
  const shadowDisc = new THREE.Mesh(
    new THREE.CircleGeometry(GOBLIN.radius * 1.18, 14),
    new THREE.MeshBasicMaterial({ color: 0x050404, transparent: true, opacity: 0.45 })
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.02;
  root.add(shadowDisc);

  const body = new THREE.Group();
  root.add(body);

  // Continuous articulated digitigrade goblin legs (hip socket -> thigh -> knee -> shin -> clawed foot)
  const leftLegPivot = new THREE.Group();
  leftLegPivot.position.set(-0.125, 0.42, -0.01);
  const rightLegPivot = new THREE.Group();
  rightLegPivot.position.set(0.125, 0.42, -0.01);

  const legGeo = createLoftedMeshGeometry(
    [
      { y: -0.42, z: 0.085, rx: 0.056, rz: 0.115 }, // Clawed foot base
      { y: -0.37, z: 0.04,  rx: 0.046, rz: 0.068 }, // Ankle
      { y: -0.26, z: 0.015, rx: 0.052, rz: 0.056 }, // Lean shin
      { y: -0.18, z: 0.055, rx: 0.058, rz: 0.062 }, // Forward-bent knee
      { y: -0.08, z: 0.03,  rx: 0.076, rz: 0.078 }, // Thigh
      { y: 0.035, z: 0.0,   rx: 0.074, rz: 0.074 }, // Hip socket inside pelvis
    ],
    6
  );

  for (const pivot of [leftLegPivot, rightLegPivot]) {
    const legMesh = new THREE.Mesh(legGeo, skinMat);
    legMesh.castShadow = true;
    pivot.add(legMesh);
  }

  body.add(leftLegPivot, rightLegPivot);

  // Continuous hunched goblin torso (pelvis -> gaunt waist -> ribcage -> hunched shoulders -> neck)
  const torsoGeo = createLoftedMeshGeometry(
    [
      { y: 0.36, z: -0.01, rx: 0.13, rz: 0.10 },  // Pelvis base
      { y: 0.46, z: 0.0,   rx: 0.17, rz: 0.13 },  // Hips
      { y: 0.57, z: 0.02,  rx: 0.145, rz: 0.115 }, // Gaunt waist
      { y: 0.72, z: 0.05,  rx: 0.21, rz: 0.165 }, // Ribcage leaning forward
      { y: 0.87, z: 0.06,  rx: 0.24, rz: 0.18 },  // Hunched broad shoulders
      { y: 0.94, z: 0.12,  rx: 0.10, rz: 0.10 },  // Forward-jutting neck base
      { y: 1.02, z: 0.17,  rx: 0.085, rz: 0.085 }, // Neck inside skull
    ],
    7
  );
  const torso = new THREE.Mesh(torsoGeo, skinMat);
  torso.castShadow = true;
  torso.receiveShadow = true;
  body.add(torso);

  // Fitted loincloth & tattered flaps
  const loinclothGeo = createLoftedMeshGeometry(
    [
      { y: 0.39, z: 0.0, rx: 0.165, rz: 0.125 },
      { y: 0.49, z: 0.0, rx: 0.18, rz: 0.138 },
    ],
    7
  );
  const loincloth = new THREE.Mesh(loinclothGeo, ragMat);
  loincloth.castShadow = true;
  body.add(loincloth);

  for (const dir of [-1, 1]) {
    const flap = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.24, 4), ragMat);
    flap.rotation.x = dir === 1 ? Math.PI + 0.12 : Math.PI - 0.12;
    flap.rotation.y = Math.PI / 4;
    flap.scale.set(1.05, 1, 0.24);
    flap.position.set(0, 0.32, dir * 0.12);
    body.add(flap);
  }

  // Ragged shoulder wrap
  const wrapGeo = createLoftedMeshGeometry(
    [
      { y: 0.78, z: 0.05, rx: 0.23, rz: 0.175 },
      { y: 0.90, z: 0.05, rx: 0.255, rz: 0.195 },
    ],
    7
  );
  const wrap = new THREE.Mesh(wrapGeo, ragMat);
  body.add(wrap);

  // Sculpted gnarled goblin head
  const head = new THREE.Group();
  head.position.set(0, 1.04, 0.20);

  const skullGeo = createLoftedMeshGeometry(
    [
      { y: -0.15, z: 0.05,  rx: 0.11, rz: 0.14 }, // Chin / jaw
      { y: -0.05, z: 0.02,  rx: 0.19, rz: 0.21 }, // Cheekbones
      { y: 0.06,  z: 0.01,  rx: 0.22, rz: 0.23 }, // Brow ridge
      { y: 0.18,  z: -0.02, rx: 0.18, rz: 0.20 }, // Cranium
      { y: 0.24,  z: -0.03, rx: 0.07, rz: 0.08 }, // Crown apex
    ],
    7
  );
  const skull = new THREE.Mesh(skullGeo, skinMat);
  skull.castShadow = true;
  head.add(skull);

  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.26, 5), skinMat);
  nose.rotation.x = Math.PI / 2 + 0.22;
  nose.position.set(0, -0.02, 0.28);
  head.add(nose);

  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.082, 0.42, 4), skinMat);
    ear.scale.set(0.95, 1, 0.4);
    ear.position.set(side * 0.31, 0.07, -0.04);
    ear.rotation.z = side * -1.16;
    ear.rotation.y = side * -0.32;
    head.add(ear);

    const eye = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.085, 3), eyeMat);
    eye.rotation.z = side * (Math.PI / 2 + 0.35);
    eye.rotation.y = side * -0.25;
    eye.scale.set(1, 1, 0.45);
    eye.position.set(side * 0.095, 0.045, 0.215);
    head.add(eye);
  }

  body.add(head);

  // Left sinewy claw arm (attached directly at left shoulder socket!)
  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.23, 0.85, 0.06);
  const leftArmMesh = buildGoblinArmToTarget(
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(-0.04, -0.38, 0.19),
    skinMat,
    ragMat
  );
  leftArmPivot.add(leftArmMesh);
  body.add(leftArmPivot);

  // Right arm & jagged rusted cleaver (attached directly at right shoulder socket!)
  const weaponPivot = new THREE.Group();
  weaponPivot.position.set(0.23, 0.85, 0.06);

  const rightHandPos = new THREE.Vector3(0.05, -0.08, 0.36);
  const rightArmMesh = buildGoblinArmToTarget(
    new THREE.Vector3(0, 0, 0),
    rightHandPos,
    skinMat
  );
  weaponPivot.add(rightArmMesh);

  const sword = new THREE.Group();
  sword.position.copy(rightHandPos);
  sword.rotation.set(0.12, Math.PI / 2, 0); // Sharp edge & quillons aligned forward (+Z) for overhead chop

  const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.034, 0.24, 6), ragMat);
  sword.add(hilt);

  const pommel = new THREE.Mesh(new THREE.OctahedronGeometry(0.048, 0), guardMat);
  pommel.scale.set(1, 1.15, 0.75);
  pommel.position.y = -0.14;
  sword.add(pommel);

  // Slim gothic crossguard
  const crossCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.045, 0), guardMat);
  crossCore.scale.set(1.15, 0.75, 0.75);
  crossCore.position.y = 0.13;
  sword.add(crossCore);

  for (const side of [-1, 1]) {
    const quillon = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.14, 4), guardMat);
    quillon.rotation.z = side * -(Math.PI / 2 + 0.15);
    quillon.position.set(side * 0.085, 0.142, 0);
    sword.add(quillon);
  }

  // Straight, slim diamond-section blade (same total height ~0.96 as before)
  const blade = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.056, 0.65, 4), cleaverMat);
  blade.rotation.y = Math.PI / 4;
  blade.scale.set(1.0, 1, 0.32);
  blade.position.y = 0.465;
  blade.castShadow = true;
  sword.add(blade);

  const bladeTip = new THREE.Mesh(new THREE.ConeGeometry(0.034, 0.17, 4), cleaverMat);
  bladeTip.rotation.y = Math.PI / 4;
  bladeTip.scale.set(1.0, 1, 0.32);
  bladeTip.position.y = 0.875;
  sword.add(bladeTip);

  weaponPivot.add(sword);
  body.add(weaponPivot);

  // --- Armored Goblin gear (fitted chest armor, spiked helmet, and shield) ---
  const chestArmorGroup = new THREE.Group();
  const cuirassGeo = createLoftedMeshGeometry(
    [
      { y: 0.54, z: 0.02, rx: 0.165, rz: 0.132 },
      { y: 0.72, z: 0.05, rx: 0.23, rz: 0.182 },
      { y: 0.88, z: 0.06, rx: 0.255, rz: 0.195 },
    ],
    7
  );
  const cuirass = new THREE.Mesh(cuirassGeo, armorMat);
  cuirass.castShadow = true;
  chestArmorGroup.add(cuirass);

  for (const side of [-1, 1]) {
    const pauldron = new THREE.Mesh(new THREE.OctahedronGeometry(0.135, 0), armorMat);
    pauldron.scale.set(1.05, 0.75, 0.95);
    pauldron.position.set(side * 0.25, 0.88, 0.06);
    pauldron.rotation.z = side * -0.36;
    pauldron.castShadow = true;
    chestArmorGroup.add(pauldron);
  }
  chestArmorGroup.visible = armored;
  body.add(chestArmorGroup);

  // Spiked goblin pot-helm (hugging the sculpted skull)
  const helmetGroup = new THREE.Group();
  const helmGeo = createLoftedMeshGeometry(
    [
      { y: 0.05, z: 0.0,  rx: 0.235, rz: 0.245 },
      { y: 0.18, z: -0.02, rx: 0.195, rz: 0.215 },
      { y: 0.29, z: -0.03, rx: 0.075, rz: 0.085 },
    ],
    7
  );
  const helmMesh = new THREE.Mesh(helmGeo, armorMat);
  helmMesh.castShadow = true;
  helmetGroup.add(helmMesh);

  const helmSpike = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.18, 4), armorMat);
  helmSpike.position.set(0, 0.37, -0.03);
  helmetGroup.add(helmSpike);

  const nasalGuard = new THREE.Mesh(new THREE.ConeGeometry(0.038, 0.14, 4), armorMat);
  nasalGuard.rotation.x = Math.PI;
  nasalGuard.scale.set(0.95, 1, 0.45);
  nasalGuard.position.set(0, 0.04, 0.235);
  helmetGroup.add(nasalGuard);

  helmetGroup.visible = armored;
  head.add(helmetGroup);

  // Battered gothic goblin shield (mounted to left forearm on leftArmPivot)
  const shieldGroup = new THREE.Group();
  shieldGroup.position.set(-0.08, -0.24, 0.13);
  shieldGroup.rotation.y = -0.82;
  shieldGroup.rotation.x = -0.22;

  const shieldShape = new THREE.Shape();
  shieldShape.moveTo(0, 0.27);
  shieldShape.lineTo(0.21, 0.19);
  shieldShape.lineTo(0.18, -0.1);
  shieldShape.lineTo(0, -0.31);
  shieldShape.lineTo(-0.18, -0.1);
  shieldShape.lineTo(-0.21, 0.19);
  shieldShape.closePath();

  const shieldGeo = new THREE.ExtrudeGeometry(shieldShape, {
    depth: 0.03,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.012,
    bevelSegments: 1,
  });
  shieldGeo.translate(0, 0, -0.015);
  const shieldBody = new THREE.Mesh(shieldGeo, shieldWoodMat);
  shieldBody.castShadow = true;
  shieldGroup.add(shieldBody);

  const shieldBoss = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.09, 6), armorMat);
  shieldBoss.rotation.x = Math.PI / 2;
  shieldBoss.position.set(0, 0.02, 0.045);
  shieldGroup.add(shieldBoss);

  const shieldBand = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.4, 4), armorMat);
  shieldBand.rotation.z = Math.PI / 2;
  shieldBand.scale.set(1, 1, 0.55);
  shieldBand.position.set(0, 0.02, 0.026);
  shieldGroup.add(shieldBand);

  shieldGroup.visible = armored;
  leftArmPivot.add(shieldGroup);

  // World-space mini HP bar above goblin head
  const hpBarGroup = new THREE.Group();
  hpBarGroup.position.set(0, armored ? 1.94 : 1.78, 0);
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
    hpBarGroup.position.y = enabled ? 1.94 : 1.78;
  }

  return {
    root,
    body,
    leftLegPivot,
    rightLegPivot,
    leftArmPivot,
    weaponPivot,
    eyeMat,
    hpBarGroup,
    hpFill,
    setArmored,
    flashableMaterials,
    originalColors: flashableMaterials.map((m) => m.color.clone()),
  };
}

export function createArmoredGoblinModel(textures) {
  return createGoblinModel(textures, { armored: true });
}
