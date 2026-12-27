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

function buildArticulatedLimb({ upperLen, foreLen, upperRot, elbowRot, upperMat, lowerMat, endGeo, endMat }) {
  const joint = new THREE.Group();

  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.056, 8, 6), upperMat);
  ball.castShadow = true;
  joint.add(ball);

  const upperPivot = new THREE.Group();
  upperPivot.rotation.set(upperRot[0], upperRot[1], upperRot[2]);
  joint.add(upperPivot);

  const upperMesh = new THREE.Mesh(
    createLoftedMeshGeometry(
      [
        { y: -upperLen, rx: 0.048, rz: 0.05 },
        { y: -upperLen * 0.5, rx: 0.062, rz: 0.064 },
        { y: 0.02, rx: 0.058, rz: 0.06 },
      ],
      9
    ),
    upperMat
  );
  upperMesh.castShadow = true;
  upperPivot.add(upperMesh);

  const midPivot = new THREE.Group();
  midPivot.position.set(0, -upperLen, 0);
  midPivot.rotation.set(elbowRot[0], elbowRot[1], elbowRot[2]);
  upperPivot.add(midPivot);

  const midCap = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), lowerMat);
  midCap.castShadow = true;
  midPivot.add(midCap);

  const lowerMesh = new THREE.Mesh(
    createLoftedMeshGeometry(
      [
        { y: -foreLen, rx: 0.04, rz: 0.042 },
        { y: -foreLen * 0.55, rx: 0.052, rz: 0.054 },
        { y: 0.02, rx: 0.048, rz: 0.048 },
      ],
      9
    ),
    lowerMat
  );
  lowerMesh.castShadow = true;
  midPivot.add(lowerMesh);

  if (endGeo && endMat) {
    const end = new THREE.Mesh(endGeo, endMat);
    end.position.set(0, -foreLen - 0.018, 0.016);
    end.castShadow = true;
    midPivot.add(end);
  }

  return joint;
}

function buildHoodedHead(skinMat, hoodMat, hoodTrimMat) {
  const head = new THREE.Group();

  // Shadowed inner face
  const face = new THREE.Mesh(
    createLoftedMeshGeometry(
      [
        { y: -0.09, rx: 0.075, rz: 0.082 },
        { y: 0.0, rx: 0.1, rz: 0.108 },
        { y: 0.08, rx: 0.102, rz: 0.11 },
      ],
      9
    ),
    skinMat
  );
  face.scale.set(0.95, 1.0, 0.92);
  face.position.set(0, 0, 0.018);
  head.add(face);

  // Deep pointed leather ranger hood covering brow, cheeks, and back of head
  const cowlShell = new THREE.Mesh(
    createLoftedMeshGeometry(
      [
        { y: -0.1, z: -0.01, rx: 0.135, rz: 0.14 },
        { y: 0.02, z: -0.015, rx: 0.145, rz: 0.155 },
        { y: 0.12, z: -0.03, rx: 0.122, rz: 0.15 },
        { y: 0.18, z: -0.085, rx: 0.055, rz: 0.09 },
      ],
      10
    ),
    hoodMat
  );
  cowlShell.castShadow = true;
  head.add(cowlShell);

  // Pointed rear tail of the hood
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.24, 6), hoodMat);
  tail.rotation.x = -Math.PI * 0.62;
  tail.position.set(0, 0.08, -0.145);
  tail.castShadow = true;
  head.add(tail);

  // Dark inner opening rim around the face
  const hoodRim = new THREE.Mesh(new THREE.TorusGeometry(0.116, 0.02, 6, 10), hoodTrimMat);
  hoodRim.position.set(0, 0.015, 0.082);
  hoodRim.rotation.x = 0.2;
  head.add(hoodRim);

  return head;
}

function buildScoutTorso(leatherMat, darkLeatherMat, cloakMat, buckleMat) {
  const torso = new THREE.Group();

  // Slimmer leather brigandine / jerkin
  const jerkin = new THREE.Mesh(
    createLoftedMeshGeometry(
      [
        { y: 0.0, rx: 0.155, rz: 0.12 },
        { y: 0.16, rx: 0.175, rz: 0.138 },
        { y: 0.34, rx: 0.215, rz: 0.156 },
        { y: 0.46, rx: 0.195, rz: 0.138 },
        { y: 0.53, rx: 0.115, rz: 0.105 },
      ],
      10
    ),
    leatherMat
  );
  jerkin.castShadow = true;
  jerkin.receiveShadow = true;
  torso.add(jerkin);

  // Crossed leather baldric strap across chest
  const strap = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.5, 0.34), darkLeatherMat);
  strap.position.set(0, 0.27, 0);
  strap.rotation.z = 0.44;
  torso.add(strap);

  // Hood mantle / cowl collar over shoulders
  const mantle = new THREE.Mesh(
    createLoftedMeshGeometry(
      [
        { y: 0.38, rx: 0.25, rz: 0.18 },
        { y: 0.49, rx: 0.185, rz: 0.145 },
        { y: 0.54, rx: 0.135, rz: 0.125 },
      ],
      10
    ),
    cloakMat
  );
  mantle.castShadow = true;
  torso.add(mantle);

  // Leather utility belt with brass buckle & side pouch
  const belt = new THREE.Mesh(
    createLoftedMeshGeometry(
      [
        { y: 0.04, rx: 0.17, rz: 0.132 },
        { y: 0.1, rx: 0.178, rz: 0.138 },
      ],
      10
    ),
    darkLeatherMat
  );
  torso.add(belt);

  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.052, 0.024), buckleMat);
  buckle.position.set(0, 0.072, 0.138);
  torso.add(buckle);

  const satchel = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.12, 0.065), darkLeatherMat);
  satchel.position.set(-0.185, 0.05, 0.04);
  satchel.rotation.z = 0.18;
  torso.add(satchel);

  // Short scout cloak draped down back
  const cloakVerts = new Float32Array([
    -0.21, 0.46, -0.13,
     0.0,  0.47, -0.15,
     0.21, 0.46, -0.13,
    -0.26, 0.12, -0.16,
     0.0,  0.08, -0.18,
     0.26, 0.12, -0.16,
    -0.27, -0.18, -0.18,
     0.0,  -0.22, -0.2,
     0.27, -0.18, -0.18,
  ]);
  const cloakGeo = new THREE.BufferGeometry();
  cloakGeo.setAttribute('position', new THREE.BufferAttribute(cloakVerts, 3));
  cloakGeo.setIndex([
    0, 3, 4, 0, 4, 1,
    1, 4, 5, 1, 5, 2,
    3, 6, 7, 3, 7, 4,
    4, 7, 8, 4, 8, 5,
  ]);
  cloakGeo.computeVertexNormals();
  const cloak = new THREE.Mesh(cloakGeo, cloakMat);
  cloak.castShadow = true;
  torso.add(cloak);

  // Quiver strapped diagonally on back
  const quiver = new THREE.Group();
  quiver.position.set(0.06, 0.3, -0.16);
  quiver.rotation.z = -0.5;
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.036, 0.36, 6), darkLeatherMat);
  tube.castShadow = true;
  quiver.add(tube);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.046, 0.01, 5, 6), buckleMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.17;
  quiver.add(rim);
  torso.add(quiver);

  return torso;
}

function buildDagger(steelMat, leatherMat) {
  const g = new THREE.Group();
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.018, 0.14, 6), leatherMat);
  g.add(grip);

  const guard = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.022, 0.026), steelMat);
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
 * Low-poly fallen royal scout model in weathered leather armor with a pointed hood.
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
    roughness: 0.88,
    metalness: 0.08,
    flatShading: true,
  });

  const darkLeatherMat = new THREE.MeshStandardMaterial({
    map: cloneTiledTexture(textures.woodIron, 1.2, 1.2),
    color: new THREE.Color('#3b2a1e'),
    roughness: 0.92,
    metalness: 0.06,
    flatShading: true,
  });

  const hoodCloakMat = new THREE.MeshStandardMaterial({
    map: cloneTiledTexture(textures.treeBark, 1.1, 1.1),
    color: new THREE.Color('#3b4a3b'),
    roughness: 0.94,
    metalness: 0.03,
    flatShading: true,
    side: THREE.DoubleSide,
  });

  const hoodTrimMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#222620'),
    roughness: 0.95,
    metalness: 0.02,
    flatShading: true,
  });

  const buckleMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#9c7b45'),
    roughness: 0.52,
    metalness: 0.62,
    flatShading: true,
  });

  const steelMat = new THREE.MeshStandardMaterial({
    map: cloneTiledTexture(textures.rustedBlade, 1.1, 1.1),
    color: new THREE.Color('#8e8982'),
    roughness: 0.56,
    metalness: 0.54,
    flatShading: true,
  });

  const skinMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#8e7564'),
    roughness: 0.9,
    metalness: 0.02,
    flatShading: true,
  });

  const bloodMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#4f1111'),
    roughness: 0.48,
    metalness: 0.08,
    flatShading: true,
    transparent: true,
    opacity: 0.86,
  });

  const shadowMat = new THREE.MeshBasicMaterial({
    color: 0x050404,
    transparent: true,
    opacity: 0.44,
    depthWrite: false,
  });

  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.68, 16), shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.scale.set(variant === 0 ? 1.15 : 0.95, variant === 0 ? 1.2 : 1.08, 1.0);
  shadow.position.set(0, 0.012, 0.06);
  root.add(shadow);

  const bloodPool = new THREE.Mesh(new THREE.CircleGeometry(0.32, 11), bloodMat);
  bloodPool.rotation.x = -Math.PI / 2;
  bloodPool.scale.set(1.2, 0.88, 1.0);
  bloodPool.position.set(variant === 0 ? -0.14 : 0.16, 0.018, variant === 0 ? 0.08 : 0.12);
  root.add(bloodPool);

  const handGeo = new THREE.DodecahedronGeometry(0.044, 0);
  const bootGeo = new THREE.BoxGeometry(0.086, 0.12, 0.175);

  const bodyRig = new THREE.Group();
  root.add(bodyRig);

  const torso = buildScoutTorso(leatherMat, darkLeatherMat, hoodCloakMat, buckleMat);
  bodyRig.add(torso);

  const head = buildHoodedHead(skinMat, hoodCloakMat, hoodTrimMat);
  head.position.set(0, 0.59, 0.015);
  torso.add(head);

  if (variant === 0) {
    // --- Pose 0: Collapsed curled on side ---
    bodyRig.position.set(-0.04, 0.15, 0.16);
    bodyRig.rotation.set(-Math.PI / 2 + 0.12, 0.92, -0.22);
    head.rotation.set(0.28, -0.35, -0.24);

    // Lower arm bent underneath chest
    const leftArm = buildArticulatedLimb({
      upperLen: 0.23,
      foreLen: 0.22,
      upperRot: [0.35, 0.0, -0.58],
      elbowRot: [-0.85, 0.0, 0.42],
      upperMat: leatherMat,
      lowerMat: darkLeatherMat,
      endGeo: handGeo,
      endMat: skinMat,
    });
    leftArm.position.set(-0.2, 0.42, 0.02);
    torso.add(leftArm);

    // Upper arm reaching slightly toward the ground in front
    const rightArm = buildArticulatedLimb({
      upperLen: 0.23,
      foreLen: 0.22,
      upperRot: [-0.25, 0.0, 0.72],
      elbowRot: [0.65, 0.0, -0.45],
      upperMat: leatherMat,
      lowerMat: darkLeatherMat,
      endGeo: handGeo,
      endMat: skinMat,
    });
    rightArm.position.set(0.2, 0.42, 0.02);
    torso.add(rightArm);

    // Knees drawn slightly forward in a fetal/collapsed slump
    const leftLeg = buildArticulatedLimb({
      upperLen: 0.28,
      foreLen: 0.27,
      upperRot: [0.42, 0.0, -0.18],
      elbowRot: [-0.92, 0.0, 0.12],
      upperMat: darkLeatherMat,
      lowerMat: leatherMat,
      endGeo: bootGeo,
      endMat: darkLeatherMat,
    });
    leftLeg.position.set(-0.105, 0.0, 0.0);
    torso.add(leftLeg);

    const rightLeg = buildArticulatedLimb({
      upperLen: 0.28,
      foreLen: 0.27,
      upperRot: [0.22, 0.0, 0.14],
      elbowRot: [-0.55, 0.0, 0.06],
      upperMat: darkLeatherMat,
      lowerMat: leatherMat,
      endGeo: bootGeo,
      endMat: darkLeatherMat,
    });
    rightLeg.position.set(0.105, 0.0, 0.0);
    torso.add(rightLeg);

    // Dropped dagger near front hand
    const dagger = buildDagger(steelMat, darkLeatherMat);
    dagger.position.set(0.36, 0.032, -0.16);
    dagger.rotation.set(Math.PI / 2, 0.04, 1.05);
    root.add(dagger);
  } else {
    // --- Pose 1: Seated slump, head bowed heavily under hood ---
    const pelvis = new THREE.Mesh(
      createLoftedMeshGeometry(
        [
          { y: 0.0, rx: 0.17, rz: 0.145 },
          { y: 0.12, rx: 0.185, rz: 0.15 },
        ],
        10
      ),
      darkLeatherMat
    );
    pelvis.position.set(0, 0.015, -0.06);
    pelvis.castShadow = true;
    root.add(pelvis);

    bodyRig.position.set(0, 0.12, -0.06);
    bodyRig.rotation.set(0.56, 0.08, -0.08);
    head.rotation.set(0.58, -0.14, 0.18);

    // Arms hanging limp beside slumped knees
    const leftArm = buildArticulatedLimb({
      upperLen: 0.22,
      foreLen: 0.21,
      upperRot: [-0.42, 0.0, -0.34],
      elbowRot: [-0.36, 0.0, 0.22],
      upperMat: leatherMat,
      lowerMat: darkLeatherMat,
      endGeo: handGeo,
      endMat: skinMat,
    });
    leftArm.position.set(-0.2, 0.42, 0.02);
    torso.add(leftArm);

    const rightArm = buildArticulatedLimb({
      upperLen: 0.22,
      foreLen: 0.21,
      upperRot: [-0.48, 0.0, 0.42],
      elbowRot: [-0.48, 0.0, -0.3],
      upperMat: leatherMat,
      lowerMat: darkLeatherMat,
      endGeo: handGeo,
      endMat: skinMat,
    });
    rightArm.position.set(0.2, 0.42, 0.02);
    torso.add(rightArm);

    // Seated legs resting unevenly forward
    const thighGeo = createLoftedMeshGeometry(
      [
        { y: -0.17, rx: 0.062, rz: 0.064 },
        { y: 0.17, rx: 0.082, rz: 0.084 },
      ],
      9
    );
    const shinGeo = createLoftedMeshGeometry(
      [
        { y: -0.17, rx: 0.048, rz: 0.05 },
        { y: 0.17, rx: 0.062, rz: 0.064 },
      ],
      9
    );

    const lThigh = new THREE.Mesh(thighGeo, darkLeatherMat);
    lThigh.position.set(-0.14, 0.14, 0.12);
    lThigh.rotation.set(Math.PI * 0.36, 0.0, 0.18);
    lThigh.castShadow = true;
    root.add(lThigh);

    const lShin = new THREE.Mesh(shinGeo, leatherMat);
    lShin.position.set(-0.19, 0.1, 0.32);
    lShin.rotation.set(-0.16, 0.0, 0.1);
    lShin.castShadow = true;
    root.add(lShin);

    const lBoot = new THREE.Mesh(bootGeo, darkLeatherMat);
    lBoot.position.set(-0.2, 0.06, 0.39);
    root.add(lBoot);

    const rThigh = new THREE.Mesh(thighGeo, darkLeatherMat);
    rThigh.position.set(0.14, 0.095, 0.14);
    rThigh.rotation.set(Math.PI * 0.46, 0.0, -0.16);
    rThigh.castShadow = true;
    root.add(rThigh);

    const rShin = new THREE.Mesh(shinGeo, leatherMat);
    rShin.position.set(0.19, 0.075, 0.44);
    rShin.rotation.set(Math.PI * 0.44, 0.0, -0.12);
    rShin.castShadow = true;
    root.add(rShin);

    const rBoot = new THREE.Mesh(bootGeo, darkLeatherMat);
    rBoot.position.set(0.24, 0.06, 0.6);
    rBoot.rotation.y = -0.22;
    root.add(rBoot);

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
