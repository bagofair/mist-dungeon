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

  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.064, 8, 6), upperMat);
  ball.castShadow = true;
  joint.add(ball);

  const upperPivot = new THREE.Group();
  upperPivot.rotation.set(upperRot[0], upperRot[1], upperRot[2]);
  joint.add(upperPivot);

  const upperMesh = new THREE.Mesh(
    createLoftedMeshGeometry(
      [
        { y: -upperLen, rx: 0.056, rz: 0.056 },
        { y: -upperLen * 0.5, rx: 0.072, rz: 0.072 },
        { y: 0.02, rx: 0.068, rz: 0.068 },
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

  const midCap = new THREE.Mesh(new THREE.SphereGeometry(0.058, 8, 6), lowerMat);
  midCap.castShadow = true;
  midPivot.add(midCap);

  const lowerMesh = new THREE.Mesh(
    createLoftedMeshGeometry(
      [
        { y: -foreLen, rx: 0.044, rz: 0.046 },
        { y: -foreLen * 0.55, rx: 0.06, rz: 0.062 },
        { y: 0.02, rx: 0.054, rz: 0.054 },
      ],
      9
    ),
    lowerMat
  );
  lowerMesh.castShadow = true;
  midPivot.add(lowerMesh);

  if (endGeo && endMat) {
    const end = new THREE.Mesh(endGeo, endMat);
    end.position.set(0, -foreLen - 0.02, 0.02);
    end.castShadow = true;
    midPivot.add(end);
  }

  return joint;
}

function buildSoldierSword(steelMat, leatherMat) {
  const g = new THREE.Group();
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.024, 0.22, 6), leatherMat);
  g.add(grip);

  const pommel = new THREE.Mesh(new THREE.OctahedronGeometry(0.036, 1), steelMat);
  pommel.position.y = -0.125;
  g.add(pommel);

  const guard = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.034, 0.04), steelMat);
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
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.12, 0.04, 6), woodMat);
  body.scale.set(1.0, 1.0, 1.45);
  body.castShadow = true;
  g.add(body);

  const crest = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.045, 0.34), cloakMat);
  crest.position.set(0, 0.004, 0);
  g.add(crest);

  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.018, 5, 6), steelMat);
  rim.rotation.x = Math.PI / 2;
  rim.scale.set(1.0, 1.4, 1.0);
  rim.position.y = 0.01;
  g.add(rim);

  const boss = new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 5), steelMat);
  boss.scale.set(1, 0.55, 1);
  boss.position.y = 0.025;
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
      10
    ),
    skinMat
  );
  cranium.castShadow = true;
  head.add(cranium);

  // Iron kettle/sallet helmet with wide brim
  const helmDome = new THREE.Mesh(
    new THREE.SphereGeometry(0.132, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.58),
    steelMat
  );
  helmDome.position.set(0, 0.035, -0.005);
  helmDome.castShadow = true;
  head.add(helmDome);

  const helmBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.195, 0.045, 10), trimMat);
  helmBrim.position.set(0, 0.028, -0.008);
  helmBrim.castShadow = true;
  head.add(helmBrim);

  const nasal = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.085, 0.028), trimMat);
  nasal.position.set(0, -0.015, 0.122);
  head.add(nasal);

  return head;
}

function buildSoldierTorso(armorMat, trimMat, leatherMat, cloakMat) {
  const torso = new THREE.Group();

  const cuirass = new THREE.Mesh(
    createLoftedMeshGeometry(
      [
        { y: 0.0, rx: 0.18, rz: 0.135 },
        { y: 0.16, rx: 0.21, rz: 0.158 },
        { y: 0.34, rx: 0.255, rz: 0.185 },
        { y: 0.48, rx: 0.23, rz: 0.16 },
        { y: 0.55, rx: 0.125, rz: 0.115 },
      ],
      10
    ),
    armorMat
  );
  cuirass.castShadow = true;
  cuirass.receiveShadow = true;
  torso.add(cuirass);

  const ridge = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.24, 4), trimMat);
  ridge.rotation.x = Math.PI;
  ridge.scale.set(1.0, 1.0, 0.4);
  ridge.position.set(0, 0.34, 0.17);
  torso.add(ridge);

  const belt = new THREE.Mesh(
    createLoftedMeshGeometry(
      [
        { y: 0.04, rx: 0.198, rz: 0.148 },
        { y: 0.11, rx: 0.205, rz: 0.154 },
      ],
      10
    ),
    leatherMat
  );
  torso.add(belt);

  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.068, 0.028), trimMat);
  buckle.position.set(0, 0.075, 0.155);
  torso.add(buckle);

  // Tattered crimson royal surcoat/cloak behind back
  const cloakVerts = new Float32Array([
    -0.22, 0.49, -0.14,
     0.0,  0.50, -0.16,
     0.22, 0.49, -0.14,
    -0.28, 0.12, -0.17,
     0.0,  0.08, -0.20,
     0.28, 0.12, -0.17,
    -0.31, -0.24, -0.19,
     0.0,  -0.28, -0.21,
     0.31, -0.24, -0.19,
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

  // Shoulder pauldrons
  for (const side of [-1, 1]) {
    const pDome = new THREE.Mesh(
      new THREE.SphereGeometry(0.118, 9, 5, 0, Math.PI * 2, 0, Math.PI * 0.6),
      armorMat
    );
    pDome.scale.set(1.06, 0.88, 1.05);
    pDome.position.set(side * 0.245, 0.45, 0.0);
    pDome.rotation.z = side * -0.35;
    pDome.castShadow = true;
    torso.add(pDome);
  }

  return torso;
}

/**
 * Low-poly fallen royal soldier model in weathered steel plate & kettle helm.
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
    roughness: 0.68,
    metalness: 0.42,
    flatShading: true,
  });

  const trimSteelMat = new THREE.MeshStandardMaterial({
    map: cloneTiledTexture(textures.rustedBlade, 1.1, 1.1),
    color: new THREE.Color('#8e857a'),
    roughness: 0.62,
    metalness: 0.48,
    flatShading: true,
  });

  const leatherMat = new THREE.MeshStandardMaterial({
    map: cloneTiledTexture(textures.woodIron, 1.2, 1.2),
    color: new THREE.Color('#4d392b'),
    roughness: 0.92,
    metalness: 0.06,
    flatShading: true,
  });

  const cloakMat = new THREE.MeshStandardMaterial({
    map: cloneTiledTexture(textures.cloakCrimson, 1.2, 1.2),
    color: new THREE.Color('#662624'),
    roughness: 0.94,
    metalness: 0.03,
    flatShading: true,
    side: THREE.DoubleSide,
  });

  const skinMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#a88c78'),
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
    opacity: 0.88,
  });

  const shadowMat = new THREE.MeshBasicMaterial({
    color: 0x050404,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
  });

  // Ground contact shadow & dark dried blood pool
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.46, 16), shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.scale.set(0.85, 1.05, 1.0);
  shadow.position.set(0, 0.012, 0.04);
  root.add(shadow);

  const bloodPool = new THREE.Mesh(new THREE.CircleGeometry(0.38, 12), bloodMat);
  bloodPool.rotation.x = -Math.PI / 2;
  bloodPool.scale.set(1.22, 0.92, 1.0);
  bloodPool.position.set(variant === 0 ? 0.14 : -0.1, 0.018, variant === 0 ? -0.06 : 0.16);
  root.add(bloodPool);

  const bodyRig = new THREE.Group();
  root.add(bodyRig);

  const torso = buildSoldierTorso(armorMat, trimSteelMat, leatherMat, cloakMat);
  bodyRig.add(torso);

  const head = buildSoldierHead(skinMat, armorMat, trimSteelMat);
  head.position.set(0, 0.62, 0.02);
  torso.add(head);

  const handGeo = new THREE.DodecahedronGeometry(0.048, 0);
  const bootGeo = new THREE.BoxGeometry(0.095, 0.13, 0.19);

  if (variant === 0) {
    // --- Pose 0: Collapsed on back (sprawled upward) ---
    bodyRig.position.set(0, 0.165, 0.2);
    bodyRig.rotation.set(-Math.PI / 2 + 0.05, 0.08, 0.1);
    head.rotation.set(0.18, 0.42, -0.2);

    // Left arm flung wide
    const leftArm = buildArticulatedLimb({
      upperLen: 0.25,
      foreLen: 0.24,
      upperRot: [0.08, 0.0, -1.05],
      elbowRot: [-0.28, 0.0, -0.32],
      upperMat: leatherMat,
      lowerMat: armorMat,
      endGeo: handGeo,
      endMat: skinMat,
    });
    leftArm.position.set(-0.23, 0.44, 0.02);
    torso.add(leftArm);

    // Right arm limp across ribs
    const rightArm = buildArticulatedLimb({
      upperLen: 0.25,
      foreLen: 0.23,
      upperRot: [0.18, 0.0, 0.38],
      elbowRot: [0.42, 0.0, -0.78],
      upperMat: leatherMat,
      lowerMat: armorMat,
      endGeo: handGeo,
      endMat: skinMat,
    });
    rightArm.position.set(0.23, 0.44, 0.02);
    torso.add(rightArm);

    // Left leg straight out, right leg slightly bent sideways
    const leftLeg = buildArticulatedLimb({
      upperLen: 0.3,
      foreLen: 0.29,
      upperRot: [-0.04, 0.0, -0.18],
      elbowRot: [0.12, 0.0, 0.08],
      upperMat: leatherMat,
      lowerMat: armorMat,
      endGeo: bootGeo,
      endMat: leatherMat,
    });
    leftLeg.position.set(-0.12, 0.0, 0.0);
    torso.add(leftLeg);

    const rightLeg = buildArticulatedLimb({
      upperLen: 0.3,
      foreLen: 0.29,
      upperRot: [0.22, -0.25, 0.26],
      elbowRot: [-0.36, 0.0, 0.14],
      upperMat: leatherMat,
      lowerMat: armorMat,
      endGeo: bootGeo,
      endMat: leatherMat,
    });
    rightLeg.position.set(0.12, 0.0, 0.0);
    torso.add(rightLeg);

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
    bodyRig.position.set(0, 0.155, -0.16);
    bodyRig.rotation.set(Math.PI / 2 - 0.06, -0.1, -0.16);
    head.rotation.set(-0.12, -0.58, 0.18);

    // Left arm tucked slightly beneath shoulder
    const leftArm = buildArticulatedLimb({
      upperLen: 0.24,
      foreLen: 0.23,
      upperRot: [-0.12, 0.0, -0.55],
      elbowRot: [-0.18, 0.0, 0.75],
      upperMat: leatherMat,
      lowerMat: armorMat,
      endGeo: handGeo,
      endMat: skinMat,
    });
    leftArm.position.set(-0.23, 0.44, 0.02);
    torso.add(leftArm);

    // Right arm stretched forward as if reaching for weapon
    const rightArm = buildArticulatedLimb({
      upperLen: 0.25,
      foreLen: 0.24,
      upperRot: [-0.1, 0.0, 2.35],
      elbowRot: [0.06, 0.0, -0.3],
      upperMat: leatherMat,
      lowerMat: armorMat,
      endGeo: handGeo,
      endMat: skinMat,
    });
    rightArm.position.set(0.23, 0.44, 0.02);
    torso.add(rightArm);

    // Legs trailing behind unevenly
    const leftLeg = buildArticulatedLimb({
      upperLen: 0.3,
      foreLen: 0.29,
      upperRot: [0.06, 0.0, -0.14],
      elbowRot: [-0.1, 0.0, 0.08],
      upperMat: leatherMat,
      lowerMat: armorMat,
      endGeo: bootGeo,
      endMat: leatherMat,
    });
    leftLeg.position.set(-0.12, 0.0, 0.0);
    torso.add(leftLeg);

    const rightLeg = buildArticulatedLimb({
      upperLen: 0.3,
      foreLen: 0.29,
      upperRot: [0.08, 0.0, 0.32],
      elbowRot: [-0.24, 0.0, -0.2],
      upperMat: leatherMat,
      lowerMat: armorMat,
      endGeo: bootGeo,
      endMat: leatherMat,
    });
    rightLeg.position.set(0.12, 0.0, 0.0);
    torso.add(rightLeg);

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
