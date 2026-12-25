import * as THREE from 'three';
import { PLAYER } from '../config.js';
import { cloneTiledTexture } from '../textures.js';

// Low-poly gothic knight facing +Z so mesh.rotation.y = Math.atan2(dx, dz)
export function createPlayerModel(textures) {
  const root = new THREE.Group();

  const armorMat = new THREE.MeshStandardMaterial({
    map: cloneTiledTexture(textures.heroArmor, 1.5, 1.5),
    roughness: 0.62,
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
    roughness: 0.58,
    metalness: 0.72,
    color: new THREE.Color('#5a5147'),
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

  // Faint auto-attack reach ring (brightens softly when an enemy is within sword range)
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

  // Legs (articulated low-poly thigh -> knee poleyn -> tapered greave -> pointed sabaton)
  const leftLegPivot = new THREE.Group();
  leftLegPivot.position.set(-0.16, 0.56, 0);
  const rightLegPivot = new THREE.Group();
  rightLegPivot.position.set(0.16, 0.56, 0);

  const thighGeo = new THREE.CylinderGeometry(0.115, 0.088, 0.26, 6);
  const kneeGeo = new THREE.OctahedronGeometry(0.092, 0);
  const greaveGeo = new THREE.CylinderGeometry(0.088, 0.066, 0.25, 6);
  const bootHeelGeo = new THREE.CylinderGeometry(0.072, 0.084, 0.11, 6);
  const bootToeGeo = new THREE.ConeGeometry(0.078, 0.22, 5);

  for (const pivot of [leftLegPivot, rightLegPivot]) {
    const thigh = new THREE.Mesh(thighGeo, armorMat);
    thigh.position.y = -0.12;
    thigh.scale.set(0.95, 1, 1.05);
    thigh.castShadow = true;

    const knee = new THREE.Mesh(kneeGeo, ironMat);
    knee.position.set(0, -0.25, 0.035);
    knee.scale.set(0.95, 1.0, 1.15);

    const greave = new THREE.Mesh(greaveGeo, armorMat);
    greave.position.y = -0.37;
    greave.castShadow = true;

    const bootHeel = new THREE.Mesh(bootHeelGeo, leatherMat);
    bootHeel.position.set(0, -0.5, -0.01);

    const bootToe = new THREE.Mesh(bootToeGeo, leatherMat);
    bootToe.rotation.x = Math.PI / 2;
    bootToe.scale.set(0.95, 1, 0.65);
    bootToe.position.set(0, -0.51, 0.11);

    pivot.add(thigh, knee, greave, bootHeel, bootToe);
  }

  body.add(leftLegPivot, rightLegPivot);

  // Torso (tapered faceted gothic cuirass: broad chest tapering to narrow waist)
  const chestGeo = new THREE.CylinderGeometry(0.32, 0.21, 0.44, 6);
  const chest = new THREE.Mesh(chestGeo, armorMat);
  chest.scale.set(1.06, 1, 0.72);
  chest.position.y = 1.02;
  chest.castShadow = true;
  chest.receiveShadow = true;
  body.add(chest);

  // Pronounced gothic breastplate ridge along sternum (+Z)
  const breastRidge = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.42, 4), armorMat);
  breastRidge.rotation.x = Math.PI;
  breastRidge.scale.set(1.1, 1, 0.52);
  breastRidge.position.set(0, 1.01, 0.15);
  body.add(breastRidge);

  // Narrow armored waist / plackart
  const waist = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.24, 0.2, 6), armorMat);
  waist.scale.set(1.04, 1, 0.74);
  waist.position.y = 0.72;
  waist.castShadow = true;
  body.add(waist);

  // Faceted leather belt with iron buckle
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.235, 0.245, 0.09, 6), leatherMat);
  belt.scale.set(1.06, 1, 0.76);
  belt.position.y = 0.65;
  body.add(belt);

  const buckle = new THREE.Mesh(new THREE.OctahedronGeometry(0.065, 0), ironMat);
  buckle.scale.set(1.1, 0.9, 0.45);
  buckle.position.set(0, 0.65, 0.19);
  body.add(buckle);

  // Flared hip tassets (left & right)
  for (const side of [-1, 1]) {
    const tasset = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 0.24, 4), ironMat);
    tasset.rotation.y = Math.PI / 4;
    tasset.rotation.z = side * 0.24;
    tasset.scale.set(0.95, 1, 0.65);
    tasset.position.set(side * 0.22, 0.55, 0.04);
    body.add(tasset);
  }

  // Tapered crimson surcoat tabard strip down front (pointed gothic banner shape)
  const tabardShape = new THREE.Shape();
  tabardShape.moveTo(-0.12, 0.24);
  tabardShape.lineTo(0.12, 0.24);
  tabardShape.lineTo(0.09, -0.18);
  tabardShape.lineTo(0, -0.28);
  tabardShape.lineTo(-0.09, -0.18);
  tabardShape.closePath();
  const tabardGeo = new THREE.ExtrudeGeometry(tabardShape, {
    depth: 0.025,
    bevelEnabled: false,
  });
  const tabard = new THREE.Mesh(tabardGeo, cloakMat);
  tabard.position.set(0, 0.48, 0.175);
  tabard.rotation.x = -0.06;
  body.add(tabard);

  // Layered gothic pauldrons (great top-down silhouette with sharp ridges)
  for (const side of [-1, 1]) {
    const pauldronGroup = new THREE.Group();
    pauldronGroup.position.set(side * 0.36, 1.18, 0);
    pauldronGroup.rotation.z = side * -0.32;

    const mainCap = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), armorMat);
    mainCap.scale.set(1.12, 0.82, 0.96);
    mainCap.castShadow = true;

    const ridge = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.24, 4), ironMat);
    ridge.rotation.z = side * -0.4;
    ridge.position.set(side * 0.06, 0.12, 0);

    pauldronGroup.add(mainCap, ridge);
    body.add(pauldronGroup);
  }

  // Helmet (angled gothic sallet with swept neck-guard & pointed visor facing +Z)
  const head = new THREE.Group();
  head.position.set(0, 1.46, 0.02);

  // Gorget / neck collar
  const gorget = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.19, 0.14, 6), ironMat);
  gorget.position.y = -0.16;
  head.add(gorget);

  // Faceted sallet skull
  const helm = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.22, 0.28, 7), armorMat);
  helm.scale.set(0.94, 1, 1.08);
  helm.castShadow = true;
  head.add(helm);

  const helmCrown = new THREE.Mesh(new THREE.ConeGeometry(0.195, 0.2, 7), armorMat);
  helmCrown.scale.set(0.94, 1, 1.08);
  helmCrown.position.y = 0.23;
  head.add(helmCrown);

  // Swept-back sallet tail (neck guard toward -Z)
  const neckGuard = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.26, 4), armorMat);
  neckGuard.rotation.x = -Math.PI / 2 - 0.38;
  neckGuard.rotation.y = Math.PI / 4;
  neckGuard.scale.set(1.15, 1, 0.45);
  neckGuard.position.set(0, -0.06, -0.18);
  head.add(neckGuard);

  // Pointed gothic visor prow (+Z)
  const visorProw = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.22, 4), armorMat);
  visorProw.rotation.x = Math.PI / 2 + 0.12;
  visorProw.rotation.y = Math.PI / 4;
  visorProw.scale.set(1.05, 1, 0.72);
  visorProw.position.set(0, -0.02, 0.18);
  head.add(visorProw);

  // Dark recessed visor slit (angled V-slit)
  const visorMat = new THREE.MeshBasicMaterial({ color: 0x090707 });
  for (const side of [-1, 1]) {
    const slit = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.16, 3), visorMat);
    slit.rotation.z = side * (Math.PI / 2 + 0.16);
    slit.rotation.y = side * -0.45;
    slit.position.set(side * 0.068, 0.035, 0.225);
    head.add(slit);
  }

  // Swept crimson crest/plume for instant readability from top-down view
  const crestShape = new THREE.Shape();
  crestShape.moveTo(-0.08, 0.0);
  crestShape.lineTo(0.16, 0.04);
  crestShape.lineTo(0.08, 0.17);
  crestShape.lineTo(-0.22, 0.12);
  crestShape.lineTo(-0.28, 0.02);
  crestShape.closePath();
  const crestGeo = new THREE.ExtrudeGeometry(crestShape, {
    depth: 0.045,
    bevelEnabled: false,
  });
  crestGeo.translate(0, 0, -0.0225);
  const crest = new THREE.Mesh(crestGeo, cloakMat);
  crest.rotation.y = -Math.PI / 2;
  crest.position.set(0, 0.24, -0.04);
  head.add(crest);

  body.add(head);

  // Tattered crimson cloak trailing toward -Z (sculpted curved & jagged low-poly cape)
  const cloakPivot = new THREE.Group();
  cloakPivot.position.set(0, 1.22, -0.18);

  const cloakVerts = new Float32Array([
    // Top shoulder row (narrow, curved around back)
    -0.28,  0.02,  0.04,
    -0.12,  0.04, -0.02,
     0.12,  0.04, -0.02,
     0.28,  0.02,  0.04,
    // Mid-back row (flaring outward)
    -0.34, -0.46, -0.06,
    -0.14, -0.45, -0.13,
     0.14, -0.45, -0.13,
     0.34, -0.46, -0.06,
    // Tattered jagged hem row
    -0.42, -0.96, -0.18,
    -0.22, -0.86, -0.22,
     0.00, -1.04, -0.25,
     0.22, -0.86, -0.22,
     0.42, -0.96, -0.18,
  ]);
  const cloakIndices = [
    // Upper to mid
    0, 4, 5,   0, 5, 1,
    1, 5, 6,   1, 6, 2,
    2, 6, 7,   2, 7, 3,
    // Mid to jagged hem (5 hem points from 4 mid verts)
    4, 8, 9,   4, 9, 5,
    5, 9, 10,  5, 10, 6,
    6, 10, 11, 6, 11, 7,
    7, 11, 12,
  ];
  const cloakGeo = new THREE.BufferGeometry();
  cloakGeo.setAttribute('position', new THREE.BufferAttribute(cloakVerts, 3));
  cloakGeo.setIndex(cloakIndices);
  cloakGeo.computeVertexNormals();
  // Generate simple planar UVs so texture maps cleanly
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
  const lanternHook = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.12, 5), ironMat);
  lanternHook.rotation.z = Math.PI / 2;
  lanternHook.position.set(-0.34, 0.65, 0.12);
  body.add(lanternHook);

  const lanternPivot = new THREE.Group();
  lanternPivot.position.set(-0.4, 0.64, 0.15);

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

  // Four thin faceted iron cage struts around the lantern glass
  for (let i = 0; i < 4; i++) {
    const angle = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.16, 4), ironMat);
    strut.position.set(Math.cos(angle) * 0.066, -0.16, Math.sin(angle) * 0.066);
    lanternPivot.add(strut);
  }

  // Small inner flame tip for close-up readability
  const lanternFlameMat = new THREE.MeshBasicMaterial({
    color: 0xffe6a3,
    transparent: true,
    opacity: 0.95,
  });
  const lanternFlame = new THREE.Mesh(new THREE.OctahedronGeometry(0.036, 0), lanternFlameMat);
  lanternFlame.position.y = -0.16;
  lanternPivot.add(lanternFlame);

  body.add(lanternPivot);

  // Both arms & Gothic Greatsword mounted to central shoulder-height pivot
  // so both hands visibly grip the hilt together and swing across sideways!
  const swordSwingPivot = new THREE.Group();
  swordSwingPivot.position.set(0, 1.02, 0.14);
  body.add(swordSwingPivot);

  // Right arm (tapered upper arm + elbow + vambrace reaching forward to upper hilt)
  const rightArmGroup = new THREE.Group();
  rightArmGroup.position.set(0.24, 0.03, 0.25);
  rightArmGroup.rotation.y = -0.34;
  const rightArmMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.072, 0.54, 6), armorMat);
  rightArmMesh.rotation.x = Math.PI / 2;
  rightArmMesh.castShadow = true;
  const rightGauntlet = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.075, 0.16, 6), ironMat);
  rightGauntlet.rotation.x = Math.PI / 2;
  rightGauntlet.position.z = 0.22;
  rightArmGroup.add(rightArmMesh, rightGauntlet);
  swordSwingPivot.add(rightArmGroup);

  // Left arm reaching diagonally across chest to lower two-handed grip
  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.22, -0.02, 0.22);
  const leftArmMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.072, 0.56, 6), armorMat);
  leftArmMesh.rotation.x = Math.PI / 2;
  leftArmMesh.rotation.z = -0.44;
  leftArmMesh.castShadow = true;
  const leftGauntlet = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.075, 0.16, 6), ironMat);
  leftGauntlet.rotation.x = Math.PI / 2;
  leftGauntlet.rotation.z = -0.44;
  leftGauntlet.position.set(0.1, 0, 0.21);
  leftArmPivot.add(leftArmMesh, leftGauntlet);
  swordSwingPivot.add(leftArmPivot);

  // Two-handed gothic greatsword gripped straight in front of both gauntlets (+Z local inside pivot)
  const sword = new THREE.Group();
  sword.position.set(0.02, 0.01, 0.52);
  sword.rotation.x = Math.PI / 2; // Blade extends outward along +Z of pivot

  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.048, 0.52, 6), leatherMat);
  grip.position.y = -0.06;
  sword.add(grip);

  const pommel = new THREE.Mesh(new THREE.OctahedronGeometry(0.085, 0), ironMat);
  pommel.scale.set(1, 1.2, 0.75);
  pommel.position.y = -0.35;
  sword.add(pommel);

  // Swept gothic crossguard with angled quillons
  const crossCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.075, 0), ironMat);
  crossCore.scale.set(1.2, 0.75, 0.75);
  crossCore.position.y = 0.22;
  sword.add(crossCore);

  for (const side of [-1, 1]) {
    const quillon = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.25, 4), ironMat);
    quillon.rotation.z = side * -(Math.PI / 2 + 0.22);
    quillon.position.set(side * 0.14, 0.245, 0);
    sword.add(quillon);
  }

  // Tapered diamond-cross-section steel blade (4-sided prism with sharp central ridge)
  const blade = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.098, 1.06, 4), bladeMat);
  blade.rotation.y = Math.PI / 4;
  blade.scale.set(1.05, 1, 0.32);
  blade.position.y = 0.76;
  blade.castShadow = true;
  sword.add(blade);

  const bladeTip = new THREE.Mesh(new THREE.ConeGeometry(0.058, 0.28, 4), bladeMat);
  bladeTip.rotation.y = Math.PI / 4;
  bladeTip.scale.set(1.05, 1, 0.32);
  bladeTip.position.y = 1.43;
  sword.add(bladeTip);

  swordSwingPivot.add(sword);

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
    slashPivot,
    slashArc,
    arcMat,
    rangeRingMat,
    flashableMaterials,
    originalColors: flashableMaterials.map((m) => m.color.clone()),
  };
}
