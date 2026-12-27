import * as THREE from 'three';
import { PLAYER } from '../config.js';
import { cloneTiledTexture } from '../textures.js';
import { createLoftedMeshGeometry } from './lowPolyMesh.js';

const DOWN_AXIS = new THREE.Vector3(0, -1, 0);

// Procedural texture for the greathelm's perforated cheek breathing holes
function createFaceplateTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#b4aea6';
  ctx.fillRect(0, 0, 256, 128);

  // Subtle gritty speckle for worn Gothic 1 steel
  for (let i = 0; i < 650; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 128;
    const s = 1 + Math.random() * 2.5;
    ctx.fillStyle = Math.random() < 0.5 ? 'rgba(40,36,34,0.12)' : 'rgba(240,235,225,0.08)';
    ctx.fillRect(x, y, s, s);
  }

  // Dark breathing holes arranged on both cheeks (avoiding center vertical ridge)
  ctx.fillStyle = '#181414';
  const rows = [
    { y: 38, xs: [28, 52, 76, 180, 204, 228], r: 5.5 },
    { y: 62, xs: [20, 44, 68, 92, 164, 188, 212, 236], r: 5.5 },
    { y: 86, xs: [32, 56, 80, 176, 200, 224], r: 5.2 },
    { y: 108, xs: [46, 70, 186, 210], r: 4.5 },
  ];
  for (const row of rows) {
    for (const x of row.xs) {
      ctx.beginPath();
      ctx.arc(x, row.y, row.r, 0, Math.PI * 2);
      ctx.fill();
      // Tiny inner bevel highlight
      ctx.strokeStyle = 'rgba(220,215,205,0.22)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// Unit-length lofted arm along -Y (0 to -1) with elbow guard, vambrace straps, and chunky gauntlet fist
function createDynamicArm(shoulderPos, armorMat, ironMat, leatherMat) {
  const socket = new THREE.Group();
  socket.position.copy(shoulderPos);

  const armGeo = createLoftedMeshGeometry(
    [
      { y: -1.04, rx: 0.088, rz: 0.092 }, // Chunky gauntleted fist
      { y: -0.92, rx: 0.072, rz: 0.072 }, // Wrist
      { y: -0.74, rx: 0.086, rz: 0.084 }, // Forearm vambrace
      { y: -0.50, rx: 0.080, rz: 0.082 }, // Elbow
      { y: -0.32, rx: 0.090, rz: 0.090 }, // Bicep
      { y: -0.06, rx: 0.100, rz: 0.098 }, // Deltoid
      { y: 0.04,  rx: 0.082, rz: 0.082 }, // Shoulder ball inside pauldron
    ],
    10
  );
  const armMesh = new THREE.Mesh(armGeo, armorMat);
  armMesh.castShadow = true;
  socket.add(armMesh);

  // Vambrace cuff & elbow cop
  const cuffGeo = createLoftedMeshGeometry(
    [
      { y: -0.94, rx: 0.080, rz: 0.080 },
      { y: -0.72, rx: 0.094, rz: 0.092 },
    ],
    10
  );
  socket.add(new THREE.Mesh(cuffGeo, ironMat));

  const elbowStrap = new THREE.Mesh(new THREE.TorusGeometry(0.084, 0.015, 6, 10), leatherMat);
  elbowStrap.rotation.x = Math.PI / 2;
  elbowStrap.position.y = -0.50;
  socket.add(elbowStrap);

  // Chunky gloved knuckle ridge
  const fist = new THREE.Mesh(new THREE.DodecahedronGeometry(0.095, 1), leatherMat);
  fist.scale.set(1.05, 0.88, 1.08);
  fist.position.y = -1.0;
  fist.castShadow = true;
  socket.add(fist);

  return socket;
}

// Helper to place small decorative rivets along a circular arc
function addRivetRing(parent, radius, y, count, mat, startAngle = 0, endAngle = Math.PI * 2, rivetR = 0.017) {
  const geo = new THREE.OctahedronGeometry(rivetR, 0);
  const full = Math.abs(endAngle - startAngle) >= Math.PI * 1.99;
  const steps = full ? count : count - 1;
  for (let i = 0; i < count; i++) {
    const t = steps > 0 ? i / steps : 0;
    const a = startAngle + (endAngle - startAngle) * t;
    const r = new THREE.Mesh(geo, mat);
    r.position.set(Math.sin(a) * radius, y, Math.cos(a) * radius);
    parent.add(r);
  }
}

// Chunky chibi-proportioned Gothic 1 low-poly knight facing +Z so mesh.rotation.y = Math.atan2(dx, dz)
export function createPlayerModel(textures) {
  const root = new THREE.Group();

  const armorMat = new THREE.MeshStandardMaterial({
    map: cloneTiledTexture(textures.heroArmor, 1.5, 1.5),
    roughness: 0.48,
    metalness: 0.44,
    color: new THREE.Color('#d6d0c6'),
    emissive: new THREE.Color('#22201d'),
    emissiveIntensity: 0.25,
    flatShading: true,
  });

  const trimSteelMat = new THREE.MeshStandardMaterial({
    map: cloneTiledTexture(textures.rustedBlade, 1.2, 1.2),
    roughness: 0.42,
    metalness: 0.52,
    color: new THREE.Color('#dfd9ce'),
    emissive: new THREE.Color('#262320'),
    emissiveIntensity: 0.22,
    flatShading: true,
  });

  const faceplateMat = new THREE.MeshStandardMaterial({
    map: createFaceplateTexture(),
    roughness: 0.48,
    metalness: 0.42,
    color: new THREE.Color('#d8d2c8'),
    flatShading: true,
  });

  const cloakMat = new THREE.MeshStandardMaterial({
    map: cloneTiledTexture(textures.cloakCrimson, 1.2, 1.5),
    roughness: 0.88,
    metalness: 0.04,
    color: new THREE.Color('#c83b36'),
    flatShading: true,
    side: THREE.DoubleSide,
  });

  const bladeMat = new THREE.MeshStandardMaterial({
    map: cloneTiledTexture(textures.rustedBlade, 1, 2.2),
    roughness: 0.34,
    metalness: 0.72,
    color: new THREE.Color('#ece6dc'),
    flatShading: true,
  });

  const ironMat = new THREE.MeshStandardMaterial({
    map: cloneTiledTexture(textures.rustedBlade, 1, 1),
    roughness: 0.5,
    metalness: 0.58,
    color: new THREE.Color('#8a8278'),
    flatShading: true,
  });

  const leatherMat = new THREE.MeshStandardMaterial({
    map: cloneTiledTexture(textures.woodIron, 1, 1),
    roughness: 0.88,
    metalness: 0.08,
    color: new THREE.Color('#6a4c38'),
    flatShading: true,
  });

  // Ground contact shadow
  const shadowDisc = new THREE.Mesh(
    new THREE.CircleGeometry(PLAYER.radius * 1.22, 20),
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
    new THREE.RingGeometry(PLAYER.attackRange - 0.05, PLAYER.attackRange, 40),
    rangeRingMat
  );
  rangeRing.rotation.x = -Math.PI / 2;
  rangeRing.position.y = 0.024;
  root.add(rangeRing);

  // Body pivot for walk bob & tilt
  const body = new THREE.Group();
  root.add(body);

  // --- Chunky sturdy legs with rounded armored boots & knee poleyns ---
  const leftLegPivot = new THREE.Group();
  leftLegPivot.position.set(-0.165, 0.40, 0);
  const rightLegPivot = new THREE.Group();
  rightLegPivot.position.set(0.165, 0.40, 0);

  const legGeo = createLoftedMeshGeometry(
    [
      { y: -0.40, z: 0.08, rx: 0.115, rz: 0.18 },  // Wide sturdy boot sole
      { y: -0.32, z: 0.06, rx: 0.112, rz: 0.165 }, // Rounded boot vamp
      { y: -0.24, z: 0.0,  rx: 0.095, rz: 0.105 }, // Ankle cuff
      { y: -0.14, z: 0.0,  rx: 0.105, rz: 0.108 }, // Greave
      { y: -0.04, z: 0.0,  rx: 0.112, rz: 0.112 }, // Thigh socket inside skirt
      { y: 0.05,  z: 0.0,  rx: 0.10,  rz: 0.10 },  // Hip ball
    ],
    12
  );

  for (const pivot of [leftLegPivot, rightLegPivot]) {
    const legMesh = new THREE.Mesh(legGeo, armorMat);
    legMesh.castShadow = true;
    legMesh.receiveShadow = true;
    pivot.add(legMesh);

    // Boot rim sole
    const sole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.126, 0.055, 12), leatherMat);
    sole.scale.set(1.0, 1, 1.48);
    sole.position.set(0, -0.375, 0.075);
    pivot.add(sole);

    // Rounded steel toe cap dome
    const toeCap = new THREE.Mesh(new THREE.SphereGeometry(0.115, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), trimSteelMat);
    toeCap.scale.set(1.0, 0.85, 1.25);
    toeCap.position.set(0, -0.35, 0.11);
    pivot.add(toeCap);

    // Faceted knee poleyn
    const kneeGuard = new THREE.Mesh(new THREE.OctahedronGeometry(0.078, 1), trimSteelMat);
    kneeGuard.scale.set(1.05, 0.95, 0.8);
    kneeGuard.position.set(0, -0.13, 0.088);
    pivot.add(kneeGuard);
  }
  body.add(leftLegPivot, rightLegPivot);

  // Upper body pivot (allows torso, head, cloak, arms & sword to twist during swings while legs stay planted)
  const upperBody = new THREE.Group();
  body.add(upperBody);

  // --- Compact chunky torso (surcoat cuirass + riveted gorget + belt + scalloped fauld skirt) ---
  const torsoGeo = createLoftedMeshGeometry(
    [
      { y: 0.34, z: 0.0,  rx: 0.30, rz: 0.25 }, // Flared lower tunic base
      { y: 0.48, z: 0.0,  rx: 0.26, rz: 0.22 }, // Hips under belt
      { y: 0.58, z: 0.0,  rx: 0.27, rz: 0.22 }, // Waist
      { y: 0.76, z: 0.01, rx: 0.31, rz: 0.25 }, // Broad compact chest
      { y: 0.90, z: 0.0,  rx: 0.28, rz: 0.22 }, // Shoulders
      { y: 0.98, z: 0.0,  rx: 0.17, rz: 0.15 }, // Neck collar
    ],
    12
  );
  const torso = new THREE.Mesh(torsoGeo, cloakMat);
  torso.castShadow = true;
  torso.receiveShadow = true;
  upperBody.add(torso);

  // Riveted steel gorget collar around neck/chest top
  const gorgetGeo = createLoftedMeshGeometry(
    [
      { y: 0.80, z: 0.01, rx: 0.285, rz: 0.235 },
      { y: 0.93, z: 0.0,  rx: 0.21,  rz: 0.185 },
      { y: 0.99, z: 0.0,  rx: 0.185, rz: 0.165 },
    ],
    12
  );
  const gorget = new THREE.Mesh(gorgetGeo, trimSteelMat);
  gorget.castShadow = true;
  upperBody.add(gorget);
  addRivetRing(upperBody, 0.272, 0.85, 8, ironMat, -Math.PI * 0.42, Math.PI * 0.42, 0.015);

  // Scalloped steel-trimmed bottom hem/fauld around the crimson tunic skirt
  const hemBandGeo = createLoftedMeshGeometry(
    [
      { y: 0.27, z: 0.0, rx: 0.34, rz: 0.28 },
      { y: 0.36, z: 0.0, rx: 0.31, rz: 0.255 },
    ],
    12
  );
  const hemBand = new THREE.Mesh(hemBandGeo, trimSteelMat);
  hemBand.castShadow = true;
  upperBody.add(hemBand);
  addRivetRing(upperBody, 0.325, 0.315, 12, ironMat, 0, Math.PI * 2, 0.016);

  // Thick leather belt with brass/iron buckle & side pouch
  const beltGeo = createLoftedMeshGeometry(
    [
      { y: 0.50, z: 0.0, rx: 0.29, rz: 0.242 },
      { y: 0.59, z: 0.0, rx: 0.29, rz: 0.242 },
    ],
    12
  );
  const belt = new THREE.Mesh(beltGeo, leatherMat);
  upperBody.add(belt);

  const buckleFrame = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.105, 0.04), trimSteelMat);
  buckleFrame.position.set(0, 0.545, 0.242);
  upperBody.add(buckleFrame);

  const buckleInner = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.052, 0.046), leatherMat);
  buckleInner.position.set(0, 0.545, 0.242);
  upperBody.add(buckleInner);

  // Hanging leather belt straps (front-left & front-right like figurine)
  for (const side of [-1, 1]) {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.20, 0.025), leatherMat);
    strap.position.set(side * 0.125, 0.41, 0.245);
    strap.rotation.z = side * 0.12;
    strap.rotation.x = -0.14;
    upperBody.add(strap);
  }

  // Leather belt pouch on knight's right hip
  const pouch = new THREE.Mesh(new THREE.DodecahedronGeometry(0.078, 1), leatherMat);
  pouch.scale.set(0.85, 1.0, 1.05);
  pouch.position.set(0.30, 0.49, 0.05);
  upperBody.add(pouch);

  // Layered riveted gothic pauldrons on both shoulders
  let leftPauldron = null;
  let rightPauldron = null;
  for (const side of [-1, 1]) {
    const pauldronGroup = new THREE.Group();
    pauldronGroup.position.set(side * 0.305, 0.855, 0.0);
    pauldronGroup.rotation.z = side * -0.34;

    const topPlate = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.6), armorMat);
    topPlate.scale.set(1.08, 0.9, 1.05);
    topPlate.castShadow = true;

    const rimBand = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.022, 6, 10), trimSteelMat);
    rimBand.rotation.x = Math.PI / 2;
    rimBand.position.y = -0.02;

    const rivet = new THREE.Mesh(new THREE.OctahedronGeometry(0.022, 0), ironMat);
    rivet.position.set(side * 0.08, 0.06, 0.13);

    pauldronGroup.add(topPlate, rimBand, rivet);
    upperBody.add(pauldronGroup);
    if (side === -1) leftPauldron = pauldronGroup;
    else rightPauldron = pauldronGroup;
  }

  // --- Chibi-Gothic Greathelm (half-scale, seated snugly on gorget) ---
  const head = new THREE.Group();
  head.position.set(0, 1.10, 0.02);
  head.scale.setScalar(0.5);

  // Rounded steel helmet dome (higher segment count for smooth Gothic 1 curves)
  const domeGeo = createLoftedMeshGeometry(
    [
      { y: -0.27, z: 0.0,   rx: 0.335, rz: 0.335 }, // Lower cheek bottom edge
      { y: -0.14, z: 0.0,   rx: 0.355, rz: 0.35 },  // Lower faceplate
      { y: 0.04,  z: 0.0,   rx: 0.365, rz: 0.355 }, // Visor brow level
      { y: 0.17,  z: -0.01, rx: 0.35,  rz: 0.345 }, // Upper brow
      { y: 0.31,  z: -0.01, rx: 0.295, rz: 0.29 },  // Mid dome
      { y: 0.43,  z: -0.01, rx: 0.19,  rz: 0.19 },  // Upper dome
      { y: 0.49,  z: -0.01, rx: 0.07,  rz: 0.07 },  // Crown apex
    ],
    16
  );
  const helmDome = new THREE.Mesh(domeGeo, armorMat);
  helmDome.castShadow = true;
  helmDome.receiveShadow = true;
  head.add(helmDome);

  // Perforated faceplate arc wrapping front lower half of helmet (breathing holes!)
  const faceplateGeo = new THREE.CylinderGeometry(0.362, 0.346, 0.23, 14, 1, true, -Math.PI * 0.44, Math.PI * 0.88);
  const faceplate = new THREE.Mesh(faceplateGeo, faceplateMat);
  faceplate.position.set(0, -0.115, 0.0);
  head.add(faceplate);

  // Dark recessed horizontal visor eye slit
  const visorMat = new THREE.MeshBasicMaterial({ color: 0x0a0808 });
  const visorBandGeo = new THREE.CylinderGeometry(0.364, 0.364, 0.058, 14, 1, true, -Math.PI * 0.40, Math.PI * 0.80);
  const visorBand = new THREE.Mesh(visorBandGeo, visorMat);
  visorBand.position.set(0, 0.032, 0.0);
  head.add(visorBand);

  // Thick riveted horizontal brow band wrapping entire helmet
  const browBandGeo = new THREE.CylinderGeometry(0.382, 0.380, 0.085, 16);
  const browBand = new THREE.Mesh(browBandGeo, trimSteelMat);
  browBand.position.set(0, 0.105, 0.0);
  browBand.castShadow = true;
  head.add(browBand);
  addRivetRing(head, 0.385, 0.105, 14, ironMat, 0, Math.PI * 2, 0.019);

  // Side circular ear bosses
  for (const side of [-1, 1]) {
    const earBoss = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.095, 0.05, 10), trimSteelMat);
    earBoss.rotation.z = Math.PI / 2;
    earBoss.position.set(side * 0.37, 0.03, -0.02);
    head.add(earBoss);
  }

  // Prominent vertical riveted central ridge bar running over top & down front to spearpoint tip
  const crestArch = new THREE.Mesh(new THREE.TorusGeometry(0.372, 0.042, 6, 18, Math.PI), trimSteelMat);
  crestArch.rotation.y = Math.PI / 2;
  crestArch.position.set(0, 0.13, -0.01);
  crestArch.castShadow = true;
  head.add(crestArch);

  const frontBar = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.42, 0.056), trimSteelMat);
  frontBar.position.set(0, -0.055, 0.378);
  head.add(frontBar);

  const noseTip = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.12, 4), trimSteelMat);
  noseTip.rotation.x = Math.PI;
  noseTip.rotation.y = Math.PI / 4;
  noseTip.scale.set(1.0, 1, 0.65);
  noseTip.position.set(0, -0.275, 0.368);
  head.add(noseTip);

  // Rivets down front vertical ridge bar
  for (const ry of [0.105, -0.04, -0.19]) {
    const r = new THREE.Mesh(new THREE.OctahedronGeometry(0.02, 0), ironMat);
    r.position.set(0, ry, 0.412);
    head.add(r);
  }

  upperBody.add(head);

  // --- Tattered crimson cloak draped cleanly behind torso back ---
  const cloakPivot = new THREE.Group();
  cloakPivot.position.set(0, 0.90, -0.21);

  const cloakVerts = new Float32Array([
    -0.27,  0.02,  0.02,
    -0.12,  0.04, -0.04,
     0.12,  0.04, -0.04,
     0.27,  0.02,  0.02,
    -0.36, -0.34, -0.08,
    -0.15, -0.33, -0.14,
     0.15, -0.33, -0.14,
     0.36, -0.34, -0.08,
    -0.44, -0.72, -0.18,
    -0.22, -0.64, -0.22,
     0.00, -0.78, -0.25,
     0.22, -0.64, -0.22,
     0.44, -0.72, -0.18,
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
  upperBody.add(cloakPivot);

  // --- Hip-mounted gothic iron lantern on knight's left belt ---
  const lanternHook = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.12, 6), ironMat);
  lanternHook.rotation.z = Math.PI / 2;
  lanternHook.position.set(-0.29, 0.54, 0.08);
  upperBody.add(lanternHook);

  const lanternPivot = new THREE.Group();
  lanternPivot.position.set(-0.35, 0.53, 0.11);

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
    emissiveIntensity: 1.7,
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

  upperBody.add(lanternPivot);

  // --- Dynamic connected arms anchored to the fixed shoulder sockets ---
  const rightArmPivot = createDynamicArm(new THREE.Vector3(0.285, 0.82, 0.02), armorMat, trimSteelMat, leatherMat);
  const leftArmPivot = createDynamicArm(new THREE.Vector3(-0.285, 0.82, 0.02), armorMat, trimSteelMat, leatherMat);
  upperBody.add(rightArmPivot, leftArmPivot);

  // --- Two-handed gothic greatsword pivot in front of compact chest ---
  const swordSwingPivot = new THREE.Group();
  swordSwingPivot.position.set(0, 0.72, 0.18);
  upperBody.add(swordSwingPivot);

  const sword = new THREE.Group();
  sword.position.set(0, -0.06, 0.25);
  sword.rotation.set(0.24, 0, -0.1);

  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.046, 0.44, 8), leatherMat);
  grip.position.y = -0.04;
  sword.add(grip);

  const pommel = new THREE.Mesh(new THREE.OctahedronGeometry(0.082, 1), trimSteelMat);
  pommel.scale.set(1, 1.15, 0.75);
  pommel.position.y = -0.29;
  sword.add(pommel);

  const crossCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.075, 0), trimSteelMat);
  crossCore.scale.set(1.2, 0.78, 0.78);
  crossCore.position.y = 0.20;
  sword.add(crossCore);

  for (const side of [-1, 1]) {
    const quillon = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.24, 4), trimSteelMat);
    quillon.rotation.z = side * -(Math.PI / 2 + 0.18);
    quillon.position.set(side * 0.14, 0.22, 0);
    sword.add(quillon);
  }

  // Broad chunky gothic greatsword blade matching stylized proportions
  const blade = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.11, 1.02, 4), bladeMat);
  blade.rotation.y = Math.PI / 4;
  blade.scale.set(1.05, 1, 0.34);
  blade.position.y = 0.73;
  blade.castShadow = true;
  sword.add(blade);

  const bladeTip = new THREE.Mesh(new THREE.ConeGeometry(0.072, 0.28, 4), bladeMat);
  bladeTip.rotation.y = Math.PI / 4;
  bladeTip.scale.set(1.05, 1, 0.34);
  bladeTip.position.y = 1.38;
  sword.add(bladeTip);

  swordSwingPivot.add(sword);

  const rightGripLocal = new THREE.Vector3(0, 0.06, 0);
  const leftGripLocal = new THREE.Vector3(0, -0.11, 0);
  const _targetPos = new THREE.Vector3();
  const _armDelta = new THREE.Vector3();

  function aimArm(armPivot, localGrip) {
    _targetPos.copy(localGrip).applyMatrix4(sword.matrix).applyMatrix4(swordSwingPivot.matrix);
    _armDelta.subVectors(_targetPos, armPivot.position);
    const dist = Math.max(0.22, _armDelta.length());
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

  // Directional tapered crescent slash trail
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
    const angle = -1.18 + t * 2.36;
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
  slashPivot.position.y = 0.78;
  const slashArc = new THREE.Mesh(arcGeo, arcMat);
  slashPivot.add(slashArc);
  root.add(slashPivot);

  const flashableMaterials = [armorMat, trimSteelMat, cloakMat, bladeMat];

  return {
    root,
    shadowDisc,
    body,
    upperBody,
    leftLegPivot,
    rightLegPivot,
    leftPauldron,
    rightPauldron,
    leftArmPivot,
    rightArmPivot,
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
