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

  // Legs (animated in Player.js)
  const leftLegPivot = new THREE.Group();
  leftLegPivot.position.set(-0.17, 0.56, 0);
  const rightLegPivot = new THREE.Group();
  rightLegPivot.position.set(0.17, 0.56, 0);

  const legGeo = new THREE.BoxGeometry(0.22, 0.52, 0.24);
  const bootGeo = new THREE.BoxGeometry(0.24, 0.16, 0.34);

  const leftLeg = new THREE.Mesh(legGeo, armorMat);
  leftLeg.position.y = -0.24;
  leftLeg.castShadow = true;
  const leftBoot = new THREE.Mesh(bootGeo, leatherMat);
  leftBoot.position.set(0, -0.48, 0.05);
  leftLegPivot.add(leftLeg, leftBoot);

  const rightLeg = new THREE.Mesh(legGeo, armorMat);
  rightLeg.position.y = -0.24;
  rightLeg.castShadow = true;
  const rightBoot = new THREE.Mesh(bootGeo, leatherMat);
  rightBoot.position.set(0, -0.48, 0.05);
  rightLegPivot.add(rightLeg, rightBoot);

  body.add(leftLegPivot, rightLegPivot);

  // Torso (broad Gothic cuirass)
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.68, 0.42), armorMat);
  torso.position.y = 0.92;
  torso.castShadow = true;
  torso.receiveShadow = true;
  body.add(torso);

  // Crimson surcoat tabard strip down front & waist belt
  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.12, 0.46), leatherMat);
  belt.position.y = 0.66;
  body.add(belt);

  const tabard = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.52, 0.04), cloakMat);
  tabard.position.set(0, 0.5, 0.22);
  body.add(tabard);

  // Broad gothic pauldrons (great top-down silhouette)
  for (const side of [-1, 1]) {
    const pauldron = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), armorMat);
    pauldron.scale.set(1.1, 0.85, 1.0);
    pauldron.position.set(side * 0.42, 1.18, 0);
    pauldron.rotation.z = side * -0.35;
    pauldron.castShadow = true;
    body.add(pauldron);
  }

  // Helmet (angled gothic sallet/greathelm facing +Z)
  const head = new THREE.Group();
  head.position.set(0, 1.48, 0.02);

  const helm = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.25, 0.36, 7), armorMat);
  helm.castShadow = true;
  head.add(helm);

  const helmCap = new THREE.Mesh(new THREE.ConeGeometry(0.23, 0.22, 7), armorMat);
  helmCap.position.y = 0.27;
  head.add(helmCap);

  // Visor slit facing +Z
  const visor = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.07, 0.08),
    new THREE.MeshBasicMaterial({ color: 0x0a0808 })
  );
  visor.position.set(0, 0.03, 0.2);
  head.add(visor);

  // Faint crimson plume/crest for instant readability from top-down view
  const crest = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.16, 0.42), cloakMat);
  crest.position.set(0, 0.3, -0.06);
  crest.rotation.x = -0.22;
  head.add(crest);

  body.add(head);

  // Tattered crimson cloak trailing toward -Z
  const cloakPivot = new THREE.Group();
  cloakPivot.position.set(0, 1.22, -0.2);
  const cloakMain = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.92, 0.06), cloakMat);
  cloakMain.position.set(0, -0.44, -0.08);
  cloakMain.rotation.x = 0.18;
  cloakMain.castShadow = true;
  cloakPivot.add(cloakMain);

  const cloakHem = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.24, 0.05), cloakMat);
  cloakHem.position.set(0, -0.84, -0.18);
  cloakHem.rotation.x = 0.34;
  cloakPivot.add(cloakHem);
  body.add(cloakPivot);

  // Hip-mounted gothic iron lantern on the knight's left belt
  const lanternHook = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.05, 0.08), ironMat);
  lanternHook.position.set(-0.36, 0.66, 0.14);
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

  // Four thin iron cage struts around the lantern glass
  for (let i = 0; i < 4; i++) {
    const angle = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.16, 0.016), ironMat);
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

  // Right arm reaching forward to upper hilt
  const rightArm = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.56), armorMat);
  rightArm.position.set(0.24, 0.03, 0.25);
  rightArm.rotation.y = -0.34;
  rightArm.castShadow = true;
  swordSwingPivot.add(rightArm);

  // Left arm reaching diagonally across chest to lower two-handed grip (no shield!)
  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.22, -0.02, 0.22);
  const leftArm = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.58), armorMat);
  leftArm.rotation.y = 0.44;
  leftArm.castShadow = true;
  leftArmPivot.add(leftArm);
  swordSwingPivot.add(leftArmPivot);

  // Two-handed greatsword gripped straight in front of both gauntlets (+Z local inside pivot)
  const sword = new THREE.Group();
  sword.position.set(0.02, 0.01, 0.52);
  sword.rotation.x = Math.PI / 2; // Blade extends outward along +Z of pivot

  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.05, 0.52, 6), leatherMat);
  grip.position.y = -0.06;
  sword.add(grip);

  const pommel = new THREE.Mesh(new THREE.OctahedronGeometry(0.082, 0), ironMat);
  pommel.position.y = -0.34;
  sword.add(pommel);

  const crossguard = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.068, 0.09), ironMat);
  crossguard.position.y = 0.22;
  sword.add(crossguard);

  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.145, 1.06, 0.044), bladeMat);
  blade.position.y = 0.77;
  blade.castShadow = true;
  sword.add(blade);

  const bladeTip = new THREE.Mesh(new THREE.ConeGeometry(0.105, 0.28, 4), bladeMat);
  bladeTip.rotation.y = Math.PI / 4;
  bladeTip.scale.set(1, 1, 0.4);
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
