import * as THREE from 'three';
import { cloneTiledTexture } from '../textures.js';
import { createLoftedMeshGeometry } from './lowPolyMesh.js';

// Low-poly wounded mercenary (Bolgan) sitting on the ground, leaning back against the bonfire base.
export function createWoundedManModel(textures) {
  const root = new THREE.Group();

  const armorMat = new THREE.MeshStandardMaterial({
    map: cloneTiledTexture(textures.heroArmor, 1.3, 1.3),
    roughness: 0.68,
    metalness: 0.42,
    color: new THREE.Color('#9f988e'),
    flatShading: true,
  });

  const tunicMat = new THREE.MeshStandardMaterial({
    map: cloneTiledTexture(textures.woodIron, 1.2, 1.2),
    roughness: 0.9,
    metalness: 0.06,
    color: new THREE.Color('#5a4638'),
    flatShading: true,
  });

  const skinMat = new THREE.MeshStandardMaterial({
    roughness: 0.85,
    metalness: 0.02,
    color: new THREE.Color('#c89d7c'),
    flatShading: true,
  });

  const hairMat = new THREE.MeshStandardMaterial({
    roughness: 0.92,
    metalness: 0.02,
    color: new THREE.Color('#3a2b22'),
    flatShading: true,
  });

  const bandageMat = new THREE.MeshStandardMaterial({
    roughness: 0.92,
    metalness: 0.02,
    color: new THREE.Color('#cbbba2'),
    flatShading: true,
  });

  const bloodMat = new THREE.MeshStandardMaterial({
    roughness: 0.72,
    metalness: 0.05,
    color: new THREE.Color('#7a1b1b'),
    flatShading: true,
  });

  // Ground shadow beneath sitting figure
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.46, 14),
    new THREE.MeshBasicMaterial({ color: 0x050404, transparent: true, opacity: 0.45 })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set(0, 0.02, 0.12);
  root.add(shadow);

  // Pelvis / seated base
  const pelvis = new THREE.Mesh(
    createLoftedMeshGeometry(
      [
        { y: 0.0, rx: 0.18, rz: 0.15 },
        { y: 0.16, rx: 0.21, rz: 0.16 },
      ],
      8
    ),
    tunicMat
  );
  pelvis.position.set(0, 0.02, 0);
  pelvis.castShadow = true;
  pelvis.receiveShadow = true;
  root.add(pelvis);

  // Bent legs resting forward on the ground
  const thighGeo = new THREE.CylinderGeometry(0.085, 0.075, 0.42, 7);
  const shinGeo = new THREE.CylinderGeometry(0.07, 0.058, 0.4, 7);
  const bootGeo = new THREE.BoxGeometry(0.11, 0.09, 0.19);

  // Left leg: knee bent up slightly
  const leftThigh = new THREE.Mesh(thighGeo, tunicMat);
  leftThigh.position.set(-0.14, 0.18, 0.2);
  leftThigh.rotation.x = Math.PI * 0.36;
  leftThigh.rotation.z = 0.1;
  leftThigh.castShadow = true;
  root.add(leftThigh);

  const leftShin = new THREE.Mesh(shinGeo, armorMat);
  leftShin.position.set(-0.16, 0.16, 0.42);
  leftShin.rotation.x = -Math.PI * 0.14;
  leftShin.castShadow = true;
  root.add(leftShin);

  const leftBoot = new THREE.Mesh(bootGeo, tunicMat);
  leftBoot.position.set(-0.16, 0.045, 0.5);
  leftBoot.castShadow = true;
  root.add(leftBoot);

  // Right leg: stretched more flat on the ground
  const rightThigh = new THREE.Mesh(thighGeo, tunicMat);
  rightThigh.position.set(0.14, 0.11, 0.22);
  rightThigh.rotation.x = Math.PI * 0.46;
  rightThigh.rotation.z = -0.14;
  rightThigh.castShadow = true;
  root.add(rightThigh);

  const rightShin = new THREE.Mesh(shinGeo, armorMat);
  rightShin.position.set(0.2, 0.08, 0.56);
  rightShin.rotation.x = Math.PI * 0.44;
  rightShin.rotation.z = -0.12;
  rightShin.castShadow = true;
  root.add(rightShin);

  const rightBoot = new THREE.Mesh(bootGeo, tunicMat);
  rightBoot.position.set(0.24, 0.05, 0.76);
  rightBoot.rotation.y = -0.15;
  rightBoot.castShadow = true;
  root.add(rightBoot);

  // Torso group (leans back against the bonfire pedestal; animates with slow wounded breathing)
  const torsoPivot = new THREE.Group();
  torsoPivot.position.set(0, 0.16, 0.0);
  torsoPivot.rotation.x = -0.32; // Leaning back against the fire base
  root.add(torsoPivot);

  const torso = new THREE.Mesh(
    createLoftedMeshGeometry(
      [
        { y: 0.0, rx: 0.18, rz: 0.13 },
        { y: 0.18, rx: 0.21, rz: 0.15 },
        { y: 0.4, rx: 0.25, rz: 0.17 },
        { y: 0.54, rx: 0.23, rz: 0.15 },
        { y: 0.62, rx: 0.11, rz: 0.10 },
      ],
      8
    ),
    armorMat
  );
  torso.castShadow = true;
  torso.receiveShadow = true;
  torsoPivot.add(torso);

  // Bandage wrap & wound stain across chest/ribs
  const bandage = new THREE.Mesh(
    createLoftedMeshGeometry(
      [
        { y: 0.16, rx: 0.222, rz: 0.162 },
        { y: 0.34, rx: 0.248, rz: 0.175 },
      ],
      8
    ),
    bandageMat
  );
  bandage.rotation.z = 0.12;
  torsoPivot.add(bandage);

  const woundSpot = new THREE.Mesh(new THREE.DodecahedronGeometry(0.075, 0), bloodMat);
  woundSpot.scale.set(1.1, 0.9, 0.45);
  woundSpot.position.set(0.07, 0.27, 0.155);
  torsoPivot.add(woundSpot);

  // Pauldrons
  const pauldronGeo = new THREE.OctahedronGeometry(0.11, 0);
  const leftPauldron = new THREE.Mesh(pauldronGeo, armorMat);
  leftPauldron.scale.set(1.0, 0.8, 1.1);
  leftPauldron.position.set(-0.25, 0.5, 0.0);
  leftPauldron.castShadow = true;
  torsoPivot.add(leftPauldron);

  const rightPauldron = new THREE.Mesh(pauldronGeo, armorMat);
  rightPauldron.scale.set(1.0, 0.8, 1.1);
  rightPauldron.position.set(0.25, 0.5, 0.0);
  rightPauldron.castShadow = true;
  torsoPivot.add(rightPauldron);

  // Head tilted weakly
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.67, 0.03);
  headGroup.rotation.set(0.28, 0.08, -0.1);
  torsoPivot.add(headGroup);

  const head = new THREE.Mesh(new THREE.DodecahedronGeometry(0.145, 0), skinMat);
  head.scale.set(0.92, 1.06, 0.96);
  head.castShadow = true;
  headGroup.add(head);

  const hair = new THREE.Mesh(new THREE.DodecahedronGeometry(0.15, 0), hairMat);
  hair.scale.set(0.98, 0.72, 1.02);
  hair.position.set(0, 0.055, -0.02);
  headGroup.add(hair);

  // Left arm resting weakly on ground/side
  const armGeo = new THREE.CylinderGeometry(0.058, 0.048, 0.44, 6);
  const leftArm = new THREE.Mesh(armGeo, tunicMat);
  leftArm.position.set(-0.28, 0.28, 0.08);
  leftArm.rotation.z = -0.24;
  leftArm.rotation.x = -0.22;
  leftArm.castShadow = true;
  torsoPivot.add(leftArm);

  // Right arm clutching wounded chest
  const rightUpperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.052, 0.28, 6), tunicMat);
  rightUpperArm.position.set(0.25, 0.36, 0.06);
  rightUpperArm.rotation.z = 0.35;
  rightUpperArm.rotation.x = -0.45;
  rightUpperArm.castShadow = true;
  torsoPivot.add(rightUpperArm);

  const rightForearm = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.044, 0.26, 6), armorMat);
  rightForearm.position.set(0.11, 0.28, 0.19);
  rightForearm.rotation.z = 1.18;
  rightForearm.rotation.y = 0.45;
  rightForearm.castShadow = true;
  torsoPivot.add(rightForearm);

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
