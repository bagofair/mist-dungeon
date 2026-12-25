import * as THREE from 'three';
import { GOBLIN } from '../config.js';
import { cloneTiledTexture } from '../textures.js';

// Low-poly hunched crypt goblin facing +Z so mesh.rotation.y = Math.atan2(dx, dz)
export function createGoblinModel(textures) {
  const root = new THREE.Group();

  const skinMat = new THREE.MeshStandardMaterial({
    map: cloneTiledTexture(textures.goblinSkin, 1.4, 1.4),
    roughness: 0.82,
    metalness: 0.05,
    color: new THREE.Color('#b6cc78'),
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

  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xffa62b });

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

  // Short spindly legs
  const leftLegPivot = new THREE.Group();
  leftLegPivot.position.set(-0.15, 0.42, -0.02);
  const rightLegPivot = new THREE.Group();
  rightLegPivot.position.set(0.15, 0.42, -0.02);

  const legGeo = new THREE.BoxGeometry(0.15, 0.36, 0.16);
  const footGeo = new THREE.BoxGeometry(0.17, 0.1, 0.25);

  const leftLeg = new THREE.Mesh(legGeo, skinMat);
  leftLeg.position.y = -0.17;
  leftLeg.castShadow = true;
  const leftFoot = new THREE.Mesh(footGeo, skinMat);
  leftFoot.position.set(0, -0.35, 0.05);
  leftLegPivot.add(leftLeg, leftFoot);

  const rightLeg = new THREE.Mesh(legGeo, skinMat);
  rightLeg.position.y = -0.17;
  rightLeg.castShadow = true;
  const rightFoot = new THREE.Mesh(footGeo, skinMat);
  rightFoot.position.set(0, -0.35, 0.05);
  rightLegPivot.add(rightLeg, rightFoot);

  body.add(leftLegPivot, rightLegPivot);

  // Loincloth & hunched torso
  const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.26, 0.34), ragMat);
  pelvis.position.set(0, 0.44, 0);
  pelvis.castShadow = true;
  body.add(pelvis);

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.38), skinMat);
  torso.position.set(0, 0.72, 0.06);
  torso.rotation.x = 0.28; // Iconic goblin hunch
  torso.castShadow = true;
  torso.receiveShadow = true;
  body.add(torso);

  // Spine hump/rag shoulder wrap
  const wrap = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.2, 0.4), ragMat);
  wrap.position.set(0, 0.88, -0.02);
  wrap.rotation.x = 0.32;
  body.add(wrap);

  // Oversized gnarled head with long nose & big ears
  const head = new THREE.Group();
  head.position.set(0, 1.06, 0.2);

  const skull = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28, 0), skinMat);
  skull.scale.set(1.06, 0.92, 1.12);
  skull.castShadow = true;
  head.add(skull);

  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.28, 5), skinMat);
  nose.rotation.x = Math.PI / 2 + 0.16;
  nose.position.set(0, -0.02, 0.32);
  head.add(nose);

  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.42, 4), skinMat);
    ear.position.set(side * 0.34, 0.08, -0.04);
    ear.rotation.z = side * -1.18;
    ear.rotation.y = side * -0.3;
    head.add(ear);

    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.05, 0.05), eyeMat);
    eye.position.set(side * 0.1, 0.05, 0.25);
    head.add(eye);
  }

  body.add(head);

  // Left claw arm
  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.34, 0.84, 0.1);
  const leftArm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.48, 0.14), skinMat);
  leftArm.position.set(0, -0.18, 0.1);
  leftArm.rotation.x = -0.5;
  leftArmPivot.add(leftArm);
  body.add(leftArmPivot);

  // Right arm holding jagged rusted cleaver
  const weaponPivot = new THREE.Group();
  weaponPivot.position.set(0.32, 0.84, 0.12);

  const rightArm = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.15, 0.42), skinMat);
  rightArm.position.set(0.04, 0, 0.18);
  weaponPivot.add(rightArm);

  const cleaver = new THREE.Group();
  cleaver.position.set(0.05, 0.02, 0.4);
  cleaver.rotation.x = Math.PI / 2 - 0.15;

  const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 0.26, 5), ragMat);
  cleaver.add(hilt);

  const cleaverBlade = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.72, 0.045), cleaverMat);
  cleaverBlade.position.set(0.03, 0.45, 0);
  cleaverBlade.castShadow = true;
  cleaver.add(cleaverBlade);

  const cleaverNotch = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.24, 4), cleaverMat);
  cleaverNotch.scale.set(0.9, 1, 0.35);
  cleaverNotch.position.set(0.03, 0.88, 0);
  cleaver.add(cleaverNotch);

  weaponPivot.add(cleaver);
  body.add(weaponPivot);

  // World-space mini HP bar above goblin head
  const hpBarGroup = new THREE.Group();
  hpBarGroup.position.set(0, 1.78, 0);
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

  const flashableMaterials = [skinMat, ragMat];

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
    flashableMaterials,
    originalColors: flashableMaterials.map((m) => m.color.clone()),
  };
}
