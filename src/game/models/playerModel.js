import * as THREE from 'three';
import { PLAYER } from '../config.js';
import { cloneTiledTexture } from '../textures.js';
import { createLoftedMeshGeometry } from './lowPolyMesh.js';

const DOWN_AXIS = new THREE.Vector3(0, -1, 0);

// Unit-length lofted arm along -Y (0 to -1) so scaling Y stretches smoothly from fixed shoulder socket to hand grip
function createDynamicArm(shoulderPos, material, gauntletMat) {
  const socket = new THREE.Group();
  socket.position.copy(shoulderPos);

  const armGeo = createLoftedMeshGeometry(
    [
      { y: -1.03, rx: 0.062, rz: 0.072 }, // Gauntlet fist
      { y: -0.92, rx: 0.052, rz: 0.052 }, // Wrist
      { y: -0.74, rx: 0.066, rz: 0.064 }, // Forearm
      { y: -0.50, rx: 0.062, rz: 0.066 }, // Elbow
      { y: -0.32, rx: 0.070, rz: 0.070 }, // Bicep
      { y: -0.06, rx: 0.084, rz: 0.084 }, // Deltoid
      { y: 0.04,  rx: 0.066, rz: 0.066 }, // Shoulder ball tucked inside pauldron
    ],
    7
  );
  const armMesh = new THREE.Mesh(armGeo, material);
  armMesh.castShadow = true;
  socket.add(armMesh);

  const cuffGeo = createLoftedMeshGeometry(
    [
      { y: -0.94, rx: 0.060, rz: 0.060 },
      { y: -0.74, rx: 0.072, rz: 0.072 },
    ],
    7
  );
  const cuff = new THREE.Mesh(cuffGeo, gauntletMat);
  socket.add(cuff);

  return socket;
}

// Low-poly gothic knight facing +Z so mesh.rotation.y = Math.atan2(dx, dz)
export function createPlayerModel(textures) {
  const root = new THREE.Group();

  const armorMat = new THREE.MeshStandardMaterial({
    map: cloneTiledTexture(textures.heroArmor, 1.5, 1.5),
    roughness: 0.58,
    metalness: 0.52,
    color: new THREE.Color('#dad4cc'),
    flatShading: true,
  });

  const cloakMat = new THREE.MeshStandardMaterial({
    map: cloneTiledTexture(textures.cloakCrimson, 1.2, 1.5),
    roughness: 0.9,
    metalness: 0.04,
    color: new THREE.Color('#e24c46'),
    flatShading: true,
    side: THREE.DoubleSide,
  });

  const bladeMat = new THREE.MeshStandardMaterial({
    map: cloneTiledTexture(textures.rustedBlade, 1, 2.2),
    roughness: 0.34,
    metalness: 0.78,
    color: new THREE.Color('#ece5db'),
    flatShading: true,
  });

  const ironMat = new THREE.MeshStandardMaterial({
    map: cloneTiledTexture(textures.rustedBlade, 1, 1),
    roughness: 0.52,
    metalness: 0.68,
    color: new THREE.Color('#6e655b'),
    flatShading: true,
  });

  const leatherMat = new THREE.MeshStandardMaterial({
    map: cloneTiledTexture(textures.woodIron, 1, 1),
    roughness: 0.9,
    metalness: 0.08,
    color: new THREE.Color('#5e4636'),
    flatShading: true,
  });

  // Ground contact shadow
  const shadowDisc = new THREE.Mesh(
    new THREE.CircleGeometry(PLAYER.radius * 1.15, 16),
    new THREE.MeshBasicMaterial({ color: 0x050404, transparent: true, opacity: 0.48 })
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.02;
  root.add(shadowDisc);

  // Faint auto-attack reach ring
  const rangeRingMat = new THREE.MeshBasicMaterial({
    color: 0xd9b36c,
    transparent: true,
    opacity: 0.08,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const rangeRing = new THREE.Mesh(
    new THREE.RingGeometry(PLAYER.attackRange - 0.05, PLAYER.attackRange, 36),
    rangeRingMat
  );
  rangeRing.rotation.x = -Math.PI / 2;
  rangeRing.position.y = 0.024;
  root.add(rangeRing);

  // Body pivot for walk bob & tilt
  const body = new THREE.Group();
  root.add(body);

  // Continuous articulated humanoid legs (hip socket -> thigh -> knee -> calf -> ankle -> sabaton)
  const leftLegPivot = new THREE.Group();
  leftLegPivot.position.set(-0.14, 0.58, 0);
  const rightLegPivot = new THREE.Group();
  rightLegPivot.position.set(0.14, 0.58, 0);

  const legGeo = createLoftedMeshGeometry(
    [
      { y: -0.58, z: 0.07, rx: 0.068, rz: 0.145 }, // Sabaton sole/toe
      { y: -0.51, z: 0.04, rx: 0.072, rz: 0.115 }, // Boot instep
      { y: -0.45, z: 0.0,  rx: 0.062, rz: 0.068 }, // Ankle
      { y: -0.32, z: -0.01, rx: 0.084, rz: 0.088 }, // Calf muscle
      { y: -0.23, z: 0.02, rx: 0.082, rz: 0.086 }, // Knee
      { y: -0.09, z: 0.0,  rx: 0.106, rz: 0.108 }, // Upper thigh
      { y: 0.04,  z: 0.0,  rx: 0.098, rz: 0.098 }, // Hip ball inside pelvis
    ],
    8
  );

  for (const pivot of [leftLegPivot, rightLegPivot]) {
    const legMesh = new THREE.Mesh(legGeo, armorMat);
    legMesh.castShadow = true;
    legMesh.receiveShadow = true;
    pivot.add(legMesh);

    const kneeGuard = new THREE.Mesh(new THREE.OctahedronGeometry(0.068, 0), ironMat);
    kneeGuard.scale.set(0.95, 1.0, 0.85);
    kneeGuard.position.set(0, -0.23, 0.072);
    pivot.add(kneeGuard);
  }

  body.add(leftLegPivot, rightLegPivot);

  // Continuous sculpted humanoid torso (pelvis -> waist -> ribcage -> broad chest -> shoulders -> neck)
  const torsoGeo = createLoftedMeshGeometry(
    [
      { y: 0.50, z: 0.0,  rx: 0.17, rz: 0.13 }, // Groin/pelvis base
      { y: 0.62, z: 0.0,  rx: 0.23, rz: 0.16 }, // Hips
      { y: 0.74, z: 0.0,  rx: 0.19, rz: 0.14 }, // Narrow waist
      { y: 0.92, z: 0.02, rx: 0.26, rz: 0.19 }, // Ribcage
      { y: 1.10, z: 0.03, rx: 0.31, rz: 0.21 }, // Broad cuirass chest
      { y: 1.22, z: 0.01, rx: 0.29, rz: 0.18 }, // Upper shoulders
      { y: 1.29, z: 0.0,  rx: 0.13, rz: 0.12 }, // Collar / gorget
      { y: 1.38, z: 0.01, rx: 0.10, rz: 0.10 }, // Neck inside helm
    ],
    8
  );
  const torso = new THREE.Mesh(torsoGeo, armorMat);
  torso.castShadow = true;
  torso.receiveShadow = true;
  body.add(torso);

  // Fitted leather belt & iron buckle
  const beltGeo = createLoftedMeshGeometry(
    [
      { y: 0.62, z: 0.0, rx: 0.235, rz: 0.165 },
      { y: 0.70, z: 0.0, rx: 0.208, rz: 0.152 },
    ],
    8
  );
  const belt = new THREE.Mesh(beltGeo, leatherMat);
  body.add(belt);

  const buckle = new THREE.Mesh(new THREE.OctahedronGeometry(0.058, 0), ironMat);
  buckle.scale.set(1.1, 0.85, 0.45);
  buckle.position.set(0, 0.66, 0.165);
  body.add(buckle);

  // Flared hip tassets hugging the thighs
  for (const side of [-1, 1]) {
    const tasset = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.13, 0.22, 4), ironMat);
    tasset.rotation.y = Math.PI / 4;
    tasset.rotation.z = side * 0.22;
    tasset.scale.set(0.95, 1, 0.6);
    tasset.position.set(side * 0.2, 0.54, 0.03);
    body.add(tasset);
  }

  // Tapered crimson surcoat tabard strip down front
  const tabardShape = new THREE.Shape();
  tabardShape.moveTo(-0.11, 0.22);
  tabardShape.lineTo(0.11, 0.22);
  tabardShape.lineTo(0.085, -0.18);
  tabardShape.lineTo(0, -0.28);
  tabardShape.lineTo(-0.085, -0.18);
  tabardShape.closePath();
  const tabardGeo = new THREE.ExtrudeGeometry(tabardShape, {
    depth: 0.022,
    bevelEnabled: false,
  });
  const tabard = new THREE.Mesh(tabardGeo, cloakMat);
  tabard.position.set(0, 0.46, 0.155);
  tabard.rotation.x = -0.05;
  body.add(tabard);

  // Layered gothic pauldrons seated directly on the shoulder sockets
  for (const side of [-1, 1]) {
    const pauldronGroup = new THREE.Group();
    pauldronGroup.position.set(side * 0.29, 1.18, 0.0);
    pauldronGroup.rotation.z = side * -0.28;

    const mainCap = new THREE.Mesh(new THREE.OctahedronGeometry(0.19, 0), armorMat);
    mainCap.scale.set(1.1, 0.78, 0.95);
    mainCap.castShadow = true;

    const ridge = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.2, 4), ironMat);
    ridge.rotation.z = side * -0.35;
    ridge.position.set(side * 0.05, 0.1, 0);

    pauldronGroup.add(mainCap, ridge);
    body.add(pauldronGroup);
  }

  // Continuous sculpted gothic sallet helmet (head at y=1.45)
  const head = new THREE.Group();
  head.position.set(0, 1.45, 0.01);

  const helmGeo = createLoftedMeshGeometry(
    [
      { y: -0.15, z: -0.04, rx: 0.17, rz: 0.23, tiltX: -0.25 }, // Swept sallet neck-guard
      { y: -0.04, z: 0.0,   rx: 0.19, rz: 0.21 },                // Jaw / visor level
      { y: 0.08,  z: 0.01,  rx: 0.19, rz: 0.21 },                // Brow
      { y: 0.20,  z: -0.01, rx: 0.15, rz: 0.17 },                // Crown
      { y: 0.28,  z: -0.02, rx: 0.05, rz: 0.06 },                // Apex
    ],
    8
  );
  const helmMesh = new THREE.Mesh(helmGeo, armorMat);
  helmMesh.castShadow = true;
  head.add(helmMesh);

  // Pointed gothic visor prow (+Z)
  const visorProw = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.18, 4), armorMat);
  visorProw.rotation.x = Math.PI / 2 + 0.1;
  visorProw.rotation.y = Math.PI / 4;
  visorProw.scale.set(1.05, 1, 0.7);
  visorProw.position.set(0, -0.02, 0.18);
  head.add(visorProw);

  // Dark recessed visor V-slit
  const visorMat = new THREE.MeshBasicMaterial({ color: 0x090707 });
  for (const side of [-1, 1]) {
    const slit = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.14, 3), visorMat);
    slit.rotation.z = side * (Math.PI / 2 + 0.16);
    slit.rotation.y = side * -0.45;
    slit.position.set(side * 0.062, 0.03, 0.205);
    head.add(slit);
  }

  // Swept crimson crest/plume
  const crestShape = new THREE.Shape();
  crestShape.moveTo(-0.06, 0.0);
  crestShape.lineTo(0.14, 0.04);
  crestShape.lineTo(0.06, 0.16);
  crestShape.lineTo(-0.2, 0.11);
  crestShape.lineTo(-0.25, 0.01);
  crestShape.closePath();
  const crestGeo = new THREE.ExtrudeGeometry(crestShape, {
    depth: 0.04,
    bevelEnabled: false,
  });
  crestGeo.translate(0, 0, -0.02);
  const crest = new THREE.Mesh(crestGeo, cloakMat);
  crest.rotation.y = -Math.PI / 2;
  crest.position.set(0, 0.22, -0.04);
  head.add(crest);

  body.add(head);

  // Tattered crimson cloak trailing from shoulders toward -Z (seated cleanly outside back cuirass)
  const cloakPivot = new THREE.Group();
  cloakPivot.position.set(0, 1.21, -0.19);

  const cloakVerts = new Float32Array([
    -0.25,  0.02,  0.02,
    -0.11,  0.04, -0.03,
     0.11,  0.04, -0.03,
     0.25,  0.02,  0.02,
    -0.34, -0.46, -0.07,
    -0.14, -0.45, -0.14,
     0.14, -0.45, -0.14,
     0.34, -0.46, -0.07,
    -0.42, -0.96, -0.19,
    -0.22, -0.86, -0.23,
     0.00, -1.04, -0.26,
     0.22, -0.86, -0.23,
     0.42, -0.96, -0.19,
  ]);
  const cloakIndices = [
    0, 4, 5,   0, 5, 1,
    1, 5, 6,   1, 6, 2,
    2, 6, 7,   2, 7, 3,
    4, 8, 9,   4, 9, 5,
    5, 9, 10,  5, 10, 6,
    6, 10, 11, 6, 11, 7,
    7, 11, 12,
  ];
  const cloakGeo = new THREE.BufferGeometry();
  cloakGeo.setAttribute('position', new THREE.BufferAttribute(cloakVerts, 3));
  cloakGeo.setIndex(cloakIndices);
  cloakGeo.computeVertexNormals();
  const cloakUvs = new Float32Array((cloakVerts.length / 3) * 2);
  for (let i = 0; i < cloakVerts.length / 3; i++) {
    cloakUvs[i * 2] = (cloakVerts[i * 3] + 0.45) / 0.9;
    cloakUvs[i * 2 + 1] = 1 + cloakVerts[i * 3 + 1];
  }
  cloakGeo.setAttribute('uv', new THREE.BufferAttribute(cloakUvs, 2));

  const cloakMesh = new THREE.Mesh(cloakGeo, cloakMat);
  cloakMesh.castShadow = true;
  cloakPivot.add(cloakMesh);
  body.add(cloakPivot);

  // Hip-mounted gothic iron lantern on the knight's left belt
  const lanternHook = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.12, 5), ironMat);
  lanternHook.rotation.z = Math.PI / 2;
  lanternHook.position.set(-0.28, 0.65, 0.1);
  body.add(lanternHook);

  const lanternPivot = new THREE.Group();
  lanternPivot.position.set(-0.34, 0.64, 0.13);

  const lanternCap = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.09, 6), ironMat);
  lanternCap.position.y = -0.06;
  lanternCap.castShadow = true;
  lanternPivot.add(lanternCap);

  const lanternBase = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.04, 6), ironMat);
  lanternBase.position.y = -0.25;
  lanternBase.castShadow = true;
  lanternPivot.add(lanternBase);

  const lanternCoreMat = new THREE.MeshStandardMaterial({
    color: 0xffcf7a,
    emissive: new THREE.Color(0xff9d3b),
    emissiveIntensity: 1.6,
    roughness: 0.3,
    metalness: 0.05,
    transparent: true,
    opacity: 0.94,
  });
  const lanternCore = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.15, 6), lanternCoreMat);
  lanternCore.position.y = -0.16;
  lanternPivot.add(lanternCore);

  for (let i = 0; i < 4; i++) {
    const angle = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.16, 4), ironMat);
    strut.position.set(Math.cos(angle) * 0.066, -0.16, Math.sin(angle) * 0.066);
    lanternPivot.add(strut);
  }

  const lanternFlameMat = new THREE.MeshBasicMaterial({
    color: 0xffe6a3,
    transparent: true,
    opacity: 0.95,
  });
  const lanternFlame = new THREE.Mesh(new THREE.OctahedronGeometry(0.036, 0), lanternFlameMat);
  lanternFlame.position.y = -0.16;
  lanternPivot.add(lanternFlame);

  body.add(lanternPivot);

  // Arms anchored directly to the fixed body shoulder sockets (never rotate through the back!)
  const rightArmPivot = createDynamicArm(new THREE.Vector3(0.27, 1.15, 0.02), armorMat, ironMat);
  const leftArmPivot = createDynamicArm(new THREE.Vector3(-0.27, 1.15, 0.02), armorMat, ironMat);
  body.add(rightArmPivot, leftArmPivot);

  // Two-handed greatsword pivot positioned cleanly in front of the chest
  const swordSwingPivot = new THREE.Group();
  swordSwingPivot.position.set(0, 1.08, 0.14);
  body.add(swordSwingPivot);

  // Two-handed gothic greatsword (local +Y = blade tip; rotation.x ≈ 0.22 upright idle, π/2 horizontal cleave)
  const sword = new THREE.Group();
  sword.position.set(0, -0.08, 0.25);
  sword.rotation.set(0.22, 0, -0.1);

  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.045, 0.5, 6), leatherMat);
  grip.position.y = -0.06;
  sword.add(grip);

  const pommel = new THREE.Mesh(new THREE.OctahedronGeometry(0.082, 0), ironMat);
  pommel.scale.set(1, 1.2, 0.75);
  pommel.position.y = -0.34;
  sword.add(pommel);

  const crossCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.072, 0), ironMat);
  crossCore.scale.set(1.2, 0.75, 0.75);
  crossCore.position.y = 0.21;
  sword.add(crossCore);

  for (const side of [-1, 1]) {
    const quillon = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.24, 4), ironMat);
    quillon.rotation.z = side * -(Math.PI / 2 + 0.22);
    quillon.position.set(side * 0.14, 0.235, 0);
    sword.add(quillon);
  }

  const blade = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.095, 1.06, 4), bladeMat);
  blade.rotation.y = Math.PI / 4;
  blade.scale.set(1.05, 1, 0.32);
  blade.position.y = 0.75;
  blade.castShadow = true;
  sword.add(blade);

  const bladeTip = new THREE.Mesh(new THREE.ConeGeometry(0.056, 0.28, 4), bladeMat);
  bladeTip.rotation.y = Math.PI / 4;
  bladeTip.scale.set(1.05, 1, 0.32);
  bladeTip.position.y = 1.42;
  sword.add(bladeTip);

  swordSwingPivot.add(sword);

  // Two-handed grip anchors in sword local space + fast local-space arm sync
  const rightGripLocal = new THREE.Vector3(0, 0.06, 0);
  const leftGripLocal = new THREE.Vector3(0, -0.14, 0);
  const _targetPos = new THREE.Vector3();
  const _armDelta = new THREE.Vector3();

  function aimArm(armPivot, localGrip) {
    _targetPos.copy(localGrip).applyMatrix4(sword.matrix).applyMatrix4(swordSwingPivot.matrix);
    _armDelta.subVectors(_targetPos, armPivot.position);
    const dist = Math.max(0.18, _armDelta.length());
    _armDelta.divideScalar(dist);
    armPivot.quaternion.setFromUnitVectors(DOWN_AXIS, _armDelta);
    armPivot.scale.set(1, dist, 1);
  }

  function syncArms() {
    swordSwingPivot.updateMatrix();
    sword.updateMatrix();
    aimArm(rightArmPivot, rightGripLocal);
    aimArm(leftArmPivot, leftGripLocal);
  }

  syncArms();

  // Directional tapered crescent slash trail (tail -> bright leading edge)
  const slashCanvas = document.createElement('canvas');
  slashCanvas.width = 128;
  slashCanvas.height = 32;
  const sCtx = slashCanvas.getContext('2d');
  const sGrad = sCtx.createLinearGradient(0, 0, 128, 0);
  sGrad.addColorStop(0.0, 'rgba(255, 240, 205, 0.0)');
  sGrad.addColorStop(0.35, 'rgba(255, 232, 185, 0.25)');
  sGrad.addColorStop(0.82, 'rgba(255, 244, 214, 0.95)');
  sGrad.addColorStop(0.95, 'rgba(255, 255, 240, 1.0)');
  sGrad.addColorStop(1.0, 'rgba(255, 255, 240, 0.0)');
  sCtx.fillStyle = sGrad;
  sCtx.fillRect(0, 0, 128, 32);

  // Soft inner edge fade & bright outer blade edge
  sCtx.globalCompositeOperation = 'destination-in';
  const rGrad = sCtx.createLinearGradient(0, 32, 0, 0);
  rGrad.addColorStop(0.0, 'rgba(255,255,255,0.05)');
  rGrad.addColorStop(0.75, 'rgba(255,255,255,0.85)');
  rGrad.addColorStop(0.92, 'rgba(255,255,255,1.0)');
  rGrad.addColorStop(1.0, 'rgba(255,255,255,0.0)');
  sCtx.fillStyle = rGrad;
  sCtx.fillRect(0, 0, 128, 32);

  const slashTex = new THREE.CanvasTexture(slashCanvas);
  slashTex.needsUpdate = true;

  const segs = 24;
  const positions = [];
  const uvs = [];
  const indices = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const angle = -1.18 + t * 2.36; // -1.18 (tail) -> +1.18 (leading edge) around +Z
    const outerR = PLAYER.attackRange * (0.86 + 0.12 * Math.sin(t * Math.PI * 0.65));
    const innerR = Math.max(0.55, outerR - (0.14 + 1.02 * Math.pow(t, 1.35)));
    const sinA = Math.sin(angle);
    const cosA = Math.cos(angle);
    positions.push(sinA * innerR, 0, cosA * innerR);
    positions.push(sinA * outerR, 0, cosA * outerR);
    uvs.push(t, 0, t, 1);
    if (i < segs) {
      const b = i * 2;
      indices.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
    }
  }
  const arcGeo = new THREE.BufferGeometry();
  arcGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  arcGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  arcGeo.setIndex(indices);

  const arcMat = new THREE.MeshBasicMaterial({
    map: slashTex,
    color: 0xf2d399,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const slashPivot = new THREE.Group();
  slashPivot.position.y = 0.96;
  const slashArc = new THREE.Mesh(arcGeo, arcMat);
  slashPivot.add(slashArc);
  root.add(slashPivot);

  const flashableMaterials = [armorMat, cloakMat, bladeMat];

  return {
    root,
    body,
    leftLegPivot,
    rightLegPivot,
    leftArmPivot,
    cloakPivot,
    lanternPivot,
    lanternCoreMat,
    lanternFlame,
    lanternFlameMat,
    swordSwingPivot,
    sword,
    syncArms,
    slashPivot,
    slashArc,
    arcMat,
    rangeRingMat,
    flashableMaterials,
    originalColors: flashableMaterials.map((m) => m.color.clone()),
  };
}
