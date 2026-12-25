import * as THREE from 'three';
import { GOBLIN } from '../config.js';
import { cloneTiledTexture } from '../textures.js';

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
    map: cloneTiledTexture(textures.rustedBlade, 1.2, 1.2),
    roughness: 0.56,
    metalness: 0.7,
    color: new THREE.Color('#b69784'),
    flatShading: true,
  });

  const armorMat = new THREE.MeshStandardMaterial({
    map: cloneTiledTexture(textures.heroArmor, 1.4, 1.4),
    roughness: 0.5,
    metalness: 0.68,
    color: new THREE.Color('#a8a096'),
    flatShading: true,
  });

  const shieldWoodMat = new THREE.MeshStandardMaterial({
    map: cloneTiledTexture(textures.woodIron, 1.2, 1.2),
    roughness: 0.88,
    metalness: 0.1,
    color: new THREE.Color('#6b4630'),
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

  // Short spindly digitigrade-style legs
  const leftLegPivot = new THREE.Group();
  leftLegPivot.position.set(-0.14, 0.42, -0.02);
  const rightLegPivot = new THREE.Group();
  rightLegPivot.position.set(0.14, 0.42, -0.02);

  const thighGeo = new THREE.CylinderGeometry(0.082, 0.056, 0.22, 5);
  const kneeGeo = new THREE.OctahedronGeometry(0.058, 0);
  const shinGeo = new THREE.CylinderGeometry(0.055, 0.04, 0.22, 5);
  const footGeo = new THREE.ConeGeometry(0.068, 0.2, 4);

  for (const pivot of [leftLegPivot, rightLegPivot]) {
    const thigh = new THREE.Mesh(thighGeo, skinMat);
    thigh.position.set(0, -0.09, 0.03);
    thigh.rotation.x = -0.32;
    thigh.castShadow = true;

    const knee = new THREE.Mesh(kneeGeo, skinMat);
    knee.position.set(0, -0.19, 0.06);

    const shin = new THREE.Mesh(shinGeo, skinMat);
    shin.position.set(0, -0.29, 0.02);
    shin.rotation.x = 0.22;
    shin.castShadow = true;

    const foot = new THREE.Mesh(footGeo, skinMat);
    foot.rotation.x = Math.PI / 2;
    foot.rotation.y = Math.PI / 4;
    foot.scale.set(1.05, 1, 0.55);
    foot.position.set(0, -0.38, 0.07);

    pivot.add(thigh, knee, shin, foot);
  }

  body.add(leftLegPivot, rightLegPivot);

  // Loincloth & hunched sinewy torso
  const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.14, 0.2, 6), ragMat);
  pelvis.scale.set(1.15, 1, 0.85);
  pelvis.position.set(0, 0.44, 0);
  pelvis.castShadow = true;
  body.add(pelvis);

  // Tattered front & back loincloth flaps
  for (const dir of [-1, 1]) {
    const flap = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.28, 4), ragMat);
    flap.rotation.x = dir === 1 ? Math.PI + 0.14 : Math.PI - 0.14;
    flap.rotation.y = Math.PI / 4;
    flap.scale.set(1.05, 1, 0.25);
    flap.position.set(0, 0.34, dir * 0.13);
    body.add(flap);
  }

  // Tapered ribcage leaning forward in iconic goblin hunch
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.15, 0.46, 6), skinMat);
  torso.scale.set(1.08, 1, 0.82);
  torso.position.set(0, 0.72, 0.06);
  torso.rotation.x = 0.34;
  torso.castShadow = true;
  torso.receiveShadow = true;
  body.add(torso);

  // Hunched spine hump & ragged shoulder wrap
  const hump = new THREE.Mesh(new THREE.DodecahedronGeometry(0.2, 0), skinMat);
  hump.scale.set(1.05, 0.88, 1.0);
  hump.position.set(0, 0.86, -0.05);
  hump.castShadow = true;
  body.add(hump);

  const wrap = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.22, 0.15, 6), ragMat);
  wrap.scale.set(1.1, 1, 0.92);
  wrap.position.set(0, 0.87, 0.0);
  wrap.rotation.x = 0.36;
  body.add(wrap);

  // Oversized gnarled head with angular jaw, crooked nose, bat ears & slanted eyes
  const head = new THREE.Group();
  head.position.set(0, 1.04, 0.21);

  const skull = new THREE.Mesh(new THREE.DodecahedronGeometry(0.26, 0), skinMat);
  skull.scale.set(1.04, 0.9, 1.12);
  skull.castShadow = true;
  head.add(skull);

  // Angular protruding goblin chin/jaw
  const jaw = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.2, 5), skinMat);
  jaw.rotation.x = Math.PI - 0.52;
  jaw.scale.set(1.05, 1, 0.8);
  jaw.position.set(0, -0.14, 0.14);
  head.add(jaw);

  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.072, 0.28, 5), skinMat);
  nose.rotation.x = Math.PI / 2 + 0.24;
  nose.position.set(0, -0.02, 0.31);
  head.add(nose);

  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.44, 4), skinMat);
    ear.scale.set(0.95, 1, 0.42);
    ear.position.set(side * 0.34, 0.08, -0.04);
    ear.rotation.z = side * -1.16;
    ear.rotation.y = side * -0.32;
    head.add(ear);

    // Slanted menacing triangular goblin eye
    const eye = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.09, 3), eyeMat);
    eye.rotation.z = side * (Math.PI / 2 + 0.35);
    eye.rotation.y = side * -0.25;
    eye.scale.set(1, 1, 0.45);
    eye.position.set(side * 0.105, 0.055, 0.245);
    head.add(eye);
  }

  body.add(head);

  // Left sinewy claw arm
  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.31, 0.84, 0.1);
  const leftArm = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.046, 0.46, 5), skinMat);
  leftArm.position.set(0, -0.18, 0.09);
  leftArm.rotation.x = -0.48;
  leftArm.castShadow = true;
  leftArmPivot.add(leftArm);

  // Three sharp claws on left hand
  for (let i = -1; i <= 1; i++) {
    const claw = new THREE.Mesh(new THREE.ConeGeometry(0.016, 0.1, 4), ragMat);
    claw.rotation.x = Math.PI - 0.48;
    claw.position.set(i * 0.025, -0.42, 0.2);
    leftArmPivot.add(claw);
  }
  body.add(leftArmPivot);

  // Right arm holding jagged rusted cleaver
  const weaponPivot = new THREE.Group();
  weaponPivot.position.set(0.3, 0.84, 0.12);

  const rightArm = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.05, 0.42, 5), skinMat);
  rightArm.rotation.x = Math.PI / 2;
  rightArm.position.set(0.04, 0, 0.18);
  rightArm.castShadow = true;
  weaponPivot.add(rightArm);

  const cleaver = new THREE.Group();
  cleaver.position.set(0.05, 0.02, 0.39);
  cleaver.rotation.x = 0.1;

  const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.044, 0.26, 5), ragMat);
  cleaver.add(hilt);

  // Custom jagged, curved goblin cleaver silhouette
  const cleaverShape = new THREE.Shape();
  cleaverShape.moveTo(-0.04, 0.1);
  cleaverShape.lineTo(0.07, 0.12);
  cleaverShape.lineTo(0.14, 0.44);
  cleaverShape.lineTo(0.21, 0.78);
  cleaverShape.lineTo(0.05, 0.96);
  cleaverShape.lineTo(-0.05, 0.82);
  cleaverShape.lineTo(-0.02, 0.68); // Jagged back notch
  cleaverShape.lineTo(-0.07, 0.56);
  cleaverShape.lineTo(-0.04, 0.1);
  cleaverShape.closePath();

  const cleaverGeo = new THREE.ExtrudeGeometry(cleaverShape, {
    depth: 0.022,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.012,
    bevelSegments: 1,
  });
  cleaverGeo.translate(0, 0, -0.011);
  const cleaverBlade = new THREE.Mesh(cleaverGeo, cleaverMat);
  cleaverBlade.castShadow = true;
  cleaver.add(cleaverBlade);

  weaponPivot.add(cleaver);
  body.add(weaponPivot);

  // --- Armored Red Goblin gear (chest armor, spiked helmet, and shield) ---
  // 1) Chest armor & pauldrons (mounted to body, matching hunched torso angle)
  const chestArmorGroup = new THREE.Group();
  const cuirass = new THREE.Mesh(new THREE.CylinderGeometry(0.255, 0.175, 0.43, 6), armorMat);
  cuirass.scale.set(1.12, 1, 0.88);
  cuirass.position.set(0, 0.72, 0.065);
  cuirass.rotation.x = 0.34;
  cuirass.castShadow = true;
  chestArmorGroup.add(cuirass);

  const chestRidge = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.34, 4), armorMat);
  chestRidge.rotation.x = Math.PI + 0.34;
  chestRidge.scale.set(1.0, 1, 0.45);
  chestRidge.position.set(0, 0.74, 0.23);
  chestArmorGroup.add(chestRidge);

  const armorBelt = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.17, 0.09, 6), armorMat);
  armorBelt.scale.set(1.14, 1, 0.9);
  armorBelt.position.set(0, 0.51, 0.01);
  chestArmorGroup.add(armorBelt);

  for (const side of [-1, 1]) {
    const pauldron = new THREE.Mesh(new THREE.OctahedronGeometry(0.145, 0), armorMat);
    pauldron.scale.set(1.05, 0.75, 0.95);
    pauldron.position.set(side * 0.29, 0.91, 0.08);
    pauldron.rotation.z = side * -0.38;
    pauldron.castShadow = true;
    chestArmorGroup.add(pauldron);
  }
  chestArmorGroup.visible = armored;
  body.add(chestArmorGroup);

  // 2) Spiked goblin pot-helm (mounted to head so bat ears & glowing eyes remain visible)
  const helmetGroup = new THREE.Group();
  const helmDome = new THREE.Mesh(new THREE.CylinderGeometry(0.225, 0.275, 0.22, 7), armorMat);
  helmDome.scale.set(1.06, 1, 1.14);
  helmDome.position.set(0, 0.13, -0.01);
  helmDome.castShadow = true;
  helmetGroup.add(helmDome);

  const helmCap = new THREE.Mesh(new THREE.ConeGeometry(0.23, 0.18, 7), armorMat);
  helmCap.scale.set(1.06, 1, 1.14);
  helmCap.position.set(0, 0.33, -0.01);
  helmetGroup.add(helmCap);

  const helmSpike = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.19, 4), cleaverMat);
  helmSpike.position.set(0, 0.48, -0.01);
  helmetGroup.add(helmSpike);

  const nasalGuard = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.16, 4), armorMat);
  nasalGuard.rotation.x = Math.PI;
  nasalGuard.scale.set(0.95, 1, 0.45);
  nasalGuard.position.set(0, 0.05, 0.26);
  helmetGroup.add(nasalGuard);

  helmetGroup.visible = armored;
  head.add(helmetGroup);

  // 3) Battered gothic goblin shield (mounted to leftArmPivot)
  const shieldGroup = new THREE.Group();
  shieldGroup.position.set(-0.08, -0.22, 0.16);
  shieldGroup.rotation.y = -0.78;
  shieldGroup.rotation.x = -0.25;

  const shieldShape = new THREE.Shape();
  shieldShape.moveTo(0, 0.28);
  shieldShape.lineTo(0.22, 0.2);
  shieldShape.lineTo(0.19, -0.1);
  shieldShape.lineTo(0, -0.32);
  shieldShape.lineTo(-0.19, -0.1);
  shieldShape.lineTo(-0.22, 0.2);
  shieldShape.closePath();

  const shieldGeo = new THREE.ExtrudeGeometry(shieldShape, {
    depth: 0.032,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.012,
    bevelSegments: 1,
  });
  shieldGeo.translate(0, 0, -0.016);
  const shieldBody = new THREE.Mesh(shieldGeo, shieldWoodMat);
  shieldBody.castShadow = true;
  shieldGroup.add(shieldBody);

  // Iron boss & rim bar across shield face
  const shieldBoss = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.09, 6), armorMat);
  shieldBoss.rotation.x = Math.PI / 2;
  shieldBoss.position.set(0, 0.02, 0.045);
  shieldGroup.add(shieldBoss);

  const shieldBand = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.42, 4), armorMat);
  shieldBand.rotation.z = Math.PI / 2;
  shieldBand.scale.set(1, 1, 0.55);
  shieldBand.position.set(0, 0.02, 0.026);
  shieldGroup.add(shieldBand);

  shieldGroup.visible = armored;
  leftArmPivot.add(shieldGroup);

  // World-space mini HP bar above goblin head
  const hpBarGroup = new THREE.Group();
  hpBarGroup.position.set(0, 1.88, 0);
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
  hpFillGeo.translate(0.43, 0, 0); // Anchor left edge for clean scaleX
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
