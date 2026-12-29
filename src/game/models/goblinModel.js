import * as THREE from 'three';
import { GOBLIN } from '../config.js';
import { cloneTiledTexture } from '../textures.js';
import { createLoftedMeshGeometry } from './lowPolyMesh.js';

function addRivetRing(parent, radius, y, count, mat, rivetR = 0.014) {
  const geo = new THREE.SphereGeometry(rivetR, 10, 8);
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    const r = new THREE.Mesh(geo, mat);
    r.position.set(Math.sin(a) * radius, y, Math.cos(a) * radius);
    parent.add(r);
  }
}

function createRoundedBeltBuckleGeometry(width, height, depth) {
  const hw = width * 0.5;
  const hh = height * 0.5;
  const r = Math.min(hw, hh) * 0.35;
  const shape = new THREE.Shape();
  shape.moveTo(-hw + r, -hh);
  shape.lineTo(hw - r, -hh);
  shape.quadraticCurveTo(hw, -hh, hw, -hh + r);
  shape.lineTo(hw, hh - r);
  shape.quadraticCurveTo(hw, hh, hw - r, hh);
  shape.lineTo(-hw + r, hh);
  shape.quadraticCurveTo(-hw, hh, -hw, hh - r);
  shape.lineTo(-hw, -hh + r);
  shape.quadraticCurveTo(-hw, -hh, -hw + r, -hh);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: depth * 0.32,
    bevelSize: r * 0.35,
    bevelSegments: 3,
    curveSegments: 8,
  });
  geo.translate(0, 0, -depth * 0.5);
  return geo;
}

/**
 * Builds an articulated goblin arm:
 *   shoulderPivot -> shoulderCap + upperArm -> elbowPivot -> elbowCap + forearm + wrap -> handPivot -> fist (+ claws)
 */
function buildArticulatedGoblinArm(side, skinMat, wrapMat, clawMat = null) {
  const upperLen = 0.20;
  const foreLen = 0.20;

  const shoulderPivot = new THREE.Group();
  shoulderPivot.position.set(side * 0.26, 0.30, 0.02);

  // Smooth shoulder joint cap to eliminate gaps at any shoulder angle
  const shoulderCap = new THREE.Mesh(new THREE.SphereGeometry(0.080, 16, 12), skinMat);
  shoulderCap.castShadow = true;
  shoulderPivot.add(shoulderCap);

  // Muscular upper arm
  const upperArmGeo = createLoftedMeshGeometry(
    [
      { y: -upperLen - 0.01, rx: 0.064, rz: 0.064 }, // Elbow end
      { y: -upperLen * 0.55, rx: 0.074, rz: 0.076 }, // Bicep bulge
      { y: -upperLen * 0.20, rx: 0.080, rz: 0.080 }, // Deltoid
      { y: 0.03,             rx: 0.072, rz: 0.072 }, // Inside shoulder socket
    ],
    18
  );
  const upperArmMesh = new THREE.Mesh(upperArmGeo, skinMat);
  upperArmMesh.castShadow = true;
  shoulderPivot.add(upperArmMesh);

  // Articulated elbow pivot
  const elbowPivot = new THREE.Group();
  elbowPivot.position.set(0, -upperLen, 0);
  shoulderPivot.add(elbowPivot);

  // Smooth elbow joint cap to eliminate gaps when bending deeply
  const elbowCap = new THREE.Mesh(new THREE.SphereGeometry(0.065, 16, 12), skinMat);
  elbowCap.castShadow = true;
  elbowPivot.add(elbowCap);

  // Muscular forearm
  const forearmGeo = createLoftedMeshGeometry(
    [
      { y: -foreLen,        rx: 0.056, rz: 0.056 }, // Wrist
      { y: -foreLen * 0.62, rx: 0.070, rz: 0.068 }, // Forearm muscle
      { y: -foreLen * 0.22, rx: 0.066, rz: 0.066 }, // Below elbow
      { y: 0.02,            rx: 0.062, rz: 0.062 }, // Overlap into elbow cap
    ],
    18
  );
  const forearmMesh = new THREE.Mesh(forearmGeo, skinMat);
  forearmMesh.castShadow = true;
  elbowPivot.add(forearmMesh);

  // Smooth leather wrist wrap
  const wrapGeo = createLoftedMeshGeometry(
    [
      { y: -foreLen * 0.96, rx: 0.062, rz: 0.062 },
      { y: -foreLen * 0.72, rx: 0.070, rz: 0.070 },
      { y: -foreLen * 0.48, rx: 0.073, rz: 0.072 },
    ],
    18
  );
  const wrapMesh = new THREE.Mesh(wrapGeo, wrapMat);
  wrapMesh.castShadow = true;
  elbowPivot.add(wrapMesh);

  // Hand / wrist pivot
  const handPivot = new THREE.Group();
  handPivot.position.set(0, -foreLen - 0.01, 0);
  elbowPivot.add(handPivot);

  const fist = new THREE.Mesh(new THREE.SphereGeometry(0.070, 16, 12), skinMat);
  fist.scale.set(1.05, 0.92, 1.05);
  fist.castShadow = true;
  handPivot.add(fist);

  if (clawMat) {
    for (let i = -1; i <= 1; i++) {
      const claw = new THREE.Mesh(new THREE.ConeGeometry(0.015, 0.085, 10), clawMat);
      claw.rotation.x = Math.PI;
      claw.position.set(i * 0.028, -0.062, 0.026);
      handPivot.add(claw);
    }
  }

  return { shoulderPivot, elbowPivot, handPivot };
}

/**
 * Builds an articulated goblin leg:
 *   hipPivot -> hipCap + thigh -> kneePivot -> kneeCap + shin + foot + toes (+ armored greaves)
 */
function buildArticulatedGoblinLeg(side, skinMat, toothMat, armorMat, armored) {
  const thighLen = 0.17;
  const shinLen = 0.19;

  const hipPivot = new THREE.Group();
  hipPivot.position.set(side * 0.145, 0.0, -0.01);

  // Smooth hip joint cap
  const hipCap = new THREE.Mesh(new THREE.SphereGeometry(0.094, 16, 12), skinMat);
  hipCap.castShadow = true;
  hipPivot.add(hipCap);

  // Muscular thigh
  const thighGeo = createLoftedMeshGeometry(
    [
      { y: -thighLen - 0.01, z: 0.02, rx: 0.080, rz: 0.082 }, // Knee end
      { y: -thighLen * 0.50, z: 0.02, rx: 0.094, rz: 0.098 }, // Mid thigh
      { y: -thighLen * 0.15, z: 0.01, rx: 0.098, rz: 0.098 }, // Upper thigh
      { y: 0.03,             z: 0.0,  rx: 0.090, rz: 0.090 }, // Inside hip socket
    ],
    18
  );
  const thighMesh = new THREE.Mesh(thighGeo, skinMat);
  thighMesh.castShadow = true;
  hipPivot.add(thighMesh);

  // Articulated knee pivot
  const kneePivot = new THREE.Group();
  kneePivot.position.set(0, -thighLen, 0.02);
  hipPivot.add(kneePivot);

  // Smooth knee joint cap so deep bends stay watertight
  const kneeCap = new THREE.Mesh(new THREE.SphereGeometry(0.082, 16, 12), skinMat);
  kneeCap.castShadow = true;
  kneePivot.add(kneeCap);

  // Calf / shin & wide sturdy foot
  const shinFootGeo = createLoftedMeshGeometry(
    [
      { y: -shinLen,        z: 0.068, rx: 0.092, rz: 0.145 }, // Wide sturdy clawed foot
      { y: -shinLen + 0.055, z: 0.035, rx: 0.070, rz: 0.092 }, // Ankle
      { y: -shinLen * 0.42, z: 0.005, rx: 0.080, rz: 0.084 }, // Calf bulge
      { y: 0.015,           z: 0.0,   rx: 0.078, rz: 0.080 }, // Overlap into knee cap
    ],
    18
  );
  const shinMesh = new THREE.Mesh(shinFootGeo, skinMat);
  shinMesh.castShadow = true;
  kneePivot.add(shinMesh);

  // Three smooth clawed toes
  for (let t = -1; t <= 1; t++) {
    const toe = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.08, 10), toothMat);
    toe.rotation.x = Math.PI / 2;
    toe.position.set(t * 0.042, -shinLen + 0.02, 0.195);
    kneePivot.add(toe);
  }

  // Steel greave shells (visible only on Armored Goblin; mounted on kneePivot so they bend with the shin)
  const greaveGroup = new THREE.Group();
  const bootCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.093, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
    armorMat
  );
  bootCap.scale.set(1.0, 0.85, 1.38);
  bootCap.position.set(0, -shinLen + 0.02, 0.065);
  greaveGroup.add(bootCap);

  const shinPlate = new THREE.Mesh(new THREE.CylinderGeometry(0.086, 0.076, 0.145, 20), armorMat);
  shinPlate.position.set(0, -shinLen * 0.52, 0.006);
  greaveGroup.add(shinPlate);

  const kneePlate = new THREE.Mesh(new THREE.SphereGeometry(0.068, 16, 12), armorMat);
  kneePlate.scale.set(1.02, 0.92, 0.72);
  kneePlate.position.set(0, 0.008, 0.068);
  greaveGroup.add(kneePlate);

  greaveGroup.visible = armored;
  kneePivot.add(greaveGroup);

  return { hipPivot, kneePivot, greaveGroup };
}

// Smooth articulated chibi-proportioned gothic goblin facing +Z so mesh.rotation.y = Math.atan2(dx, dz)
export function createGoblinModel(textures, options = {}) {
  const { armored = false, archer = false } = options;
  const root = new THREE.Group();

  const skinMat = new THREE.MeshStandardMaterial({
    map: cloneTiledTexture(textures.goblinSkin, 1.4, 1.4),
    roughness: 0.78,
    metalness: 0.04,
    color: new THREE.Color(armored ? '#b8362a' : '#8fa858'),
  });

  const ragMat = new THREE.MeshStandardMaterial({
    map: cloneTiledTexture(textures.woodIron, 1, 1),
    roughness: 0.94,
    metalness: 0.04,
    color: new THREE.Color('#664833'),
  });

  const toothMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#cfc4a0'),
    roughness: 0.65,
    metalness: 0.02,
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
    roughness: 0.50,
    metalness: 0.64,
    color: new THREE.Color('#7a6e64'),
  });

  // Lighter brushed steel armor for Armored Goblin readability
  const armorMat = new THREE.MeshStandardMaterial({
    map: cloneTiledTexture(textures.rustedBlade, 1.4, 1.4),
    roughness: 0.40,
    metalness: 0.34,
    color: new THREE.Color('#e8e4dc'),
    emissive: new THREE.Color('#2c2926'),
    emissiveIntensity: 0.32,
  });

  const shieldWoodMat = new THREE.MeshStandardMaterial({
    map: cloneTiledTexture(textures.woodIron, 1.2, 1.2),
    roughness: 0.84,
    metalness: 0.08,
    color: new THREE.Color('#8e6040'),
  });

  const eyeMat = new THREE.MeshBasicMaterial({ color: armored ? 0xff4524 : 0xffb830 });

  // Ground contact shadow
  const shadowDisc = new THREE.Mesh(
    new THREE.CircleGeometry(GOBLIN.radius * 1.22, 24),
    new THREE.MeshBasicMaterial({ color: 0x050404, transparent: true, opacity: 0.45 })
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.02;
  root.add(shadowDisc);

  // Body container preserves root-level pitch/height compatibility (jumps, death fall, sandbox)
  const body = new THREE.Group();
  root.add(body);

  // === Pelvis / Hips hierarchy ===
  const pelvis = new THREE.Group();
  pelvis.position.set(0, 0.36, 0);
  body.add(pelvis);

  // Pelvis / lower-hip base mass
  const pelvisGeo = createLoftedMeshGeometry(
    [
      { y: -0.06, z: 0.0, rx: 0.185, rz: 0.15 },
      { y: 0.05,  z: 0.0, rx: 0.232, rz: 0.182 },
      { y: 0.13,  z: 0.005, rx: 0.215, rz: 0.17 },
    ],
    20
  );
  const pelvisMesh = new THREE.Mesh(pelvisGeo, skinMat);
  pelvisMesh.castShadow = true;
  pelvisMesh.receiveShadow = true;
  pelvis.add(pelvisMesh);

  // Leather belt with smooth rounded steel buckle & tattered loincloth skirt
  const beltGeo = createLoftedMeshGeometry(
    [
      { y: 0.02, z: 0.0, rx: 0.246, rz: 0.196 },
      { y: 0.11, z: 0.0, rx: 0.240, rz: 0.190 },
    ],
    22
  );
  pelvis.add(new THREE.Mesh(beltGeo, ragMat));

  const buckle = new THREE.Mesh(createRoundedBeltBuckleGeometry(0.11, 0.088, 0.032), guardMat);
  buckle.position.set(0, 0.065, 0.195);
  pelvis.add(buckle);

  const loinSkirtGeo = createLoftedMeshGeometry(
    [
      { y: -0.10, z: 0.0, rx: 0.265, rz: 0.210 },
      { y: 0.03,  z: 0.0, rx: 0.246, rz: 0.196 },
    ],
    20
  );
  const skirtMesh = new THREE.Mesh(loinSkirtGeo, ragMat);
  skirtMesh.castShadow = true;
  pelvis.add(skirtMesh);

  for (const dir of [-1, 1]) {
    const flap = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.24, 14), ragMat);
    flap.rotation.x = dir === 1 ? Math.PI + 0.12 : Math.PI - 0.12;
    flap.rotation.y = Math.PI / 4;
    flap.scale.set(1.1, 1, 0.26);
    flap.position.set(0, -0.10, dir * 0.145);
    pelvis.add(flap);
  }

  // --- Articulated legs mounted on pelvis ---
  const leftLeg = buildArticulatedGoblinLeg(-1, skinMat, toothMat, armorMat, armored);
  const rightLeg = buildArticulatedGoblinLeg(1, skinMat, toothMat, armorMat, armored);
  const leftLegPivot = leftLeg.hipPivot;
  const rightLegPivot = rightLeg.hipPivot;
  const leftKneePivot = leftLeg.kneePivot;
  const rightKneePivot = rightLeg.kneePivot;
  const greaveMeshes = [leftLeg.greaveGroup, rightLeg.greaveGroup];
  pelvis.add(leftLegPivot, rightLegPivot);

  // === Spine / Chest hierarchy (child of pelvis) ===
  const spine = new THREE.Group();
  spine.position.set(0, 0.06, 0.0);
  pelvis.add(spine);

  // Compact muscular hunched torso (y relative to spine at world y=0.42)
  const torsoGeo = createLoftedMeshGeometry(
    [
      { y: -0.04, z: 0.0,  rx: 0.205, rz: 0.162 }, // Overlap smoothly inside pelvis
      { y: 0.08,  z: 0.01, rx: 0.214, rz: 0.168 }, // Waist
      { y: 0.22,  z: 0.03, rx: 0.262, rz: 0.202 }, // Compact muscular chest
      { y: 0.34,  z: 0.03, rx: 0.276, rz: 0.202 }, // Broad hunched shoulders
      { y: 0.43,  z: 0.06, rx: 0.142, rz: 0.132 }, // Thick neck
    ],
    22
  );
  const torso = new THREE.Mesh(torsoGeo, skinMat);
  torso.castShadow = true;
  torso.receiveShadow = true;
  spine.add(torso);

  // Smooth diagonal leather shoulder strap wrapping cleanly outside the torso over the left shoulder
  const strapGroup = new THREE.Group();
  const torsoSections = [
    { y: -0.04, z: 0.0,  rx: 0.205, rz: 0.162 },
    { y: 0.08,  z: 0.01, rx: 0.214, rz: 0.168 },
    { y: 0.22,  z: 0.03, rx: 0.262, rz: 0.202 },
    { y: 0.34,  z: 0.03, rx: 0.276, rz: 0.202 },
    { y: 0.43,  z: 0.06, rx: 0.142, rz: 0.132 },
  ];
  function sampleTorsoAt(y) {
    if (y <= torsoSections[0].y) return torsoSections[0];
    const last = torsoSections[torsoSections.length - 1];
    if (y >= last.y) return last;
    for (let i = 0; i < torsoSections.length - 1; i++) {
      const a = torsoSections[i];
      const b = torsoSections[i + 1];
      if (y >= a.y && y <= b.y) {
        const t = (y - a.y) / (b.y - a.y);
        return {
          y,
          z: a.z + (b.z - a.z) * t,
          rx: a.rx + (b.rx - a.rx) * t,
          rz: a.rz + (b.rz - a.rz) * t,
        };
      }
    }
    return last;
  }
  const strapPad = 0.022;
  const strapPoints = [];
  // Front diagonal: right hip (angle = +PI/2) -> across chest (0) -> left shoulder top (-PI/2)
  const frontSamples = 7;
  for (let i = 0; i <= frontSamples; i++) {
    const f = i / frontSamples;
    const y = 0.06 + f * 0.29;
    const theta = (Math.PI * 0.48) - f * (Math.PI * 0.86);
    const sec = sampleTorsoAt(y);
    strapPoints.push(
      new THREE.Vector3(
        Math.sin(theta) * (sec.rx + strapPad),
        y,
        sec.z + Math.cos(theta) * (sec.rz + strapPad)
      )
    );
  }
  // Over the top of the left shoulder
  strapPoints.push(new THREE.Vector3(-0.19, 0.395, 0.03));
  // Back diagonal: left shoulder back -> across back -> right hip
  const backSamples = 7;
  for (let i = 0; i <= backSamples; i++) {
    const f = i / backSamples;
    const y = 0.35 - f * 0.29;
    const theta = -Math.PI * 0.62 - f * (Math.PI * 0.86);
    const sec = sampleTorsoAt(y);
    strapPoints.push(
      new THREE.Vector3(
        Math.sin(theta) * (sec.rx + strapPad),
        y,
        sec.z + Math.cos(theta) * (sec.rz + strapPad)
      )
    );
  }
  const strapCurve = new THREE.CatmullRomCurve3(strapPoints, true, 'catmullrom', 0.45);
  const strapGeo = new THREE.TubeGeometry(strapCurve, 48, 0.022, 10, true);
  const strapMesh = new THREE.Mesh(strapGeo, ragMat);
  strapMesh.castShadow = true;
  strapGroup.add(strapMesh);
  strapGroup.visible = !armored;
  spine.add(strapGroup);

  // === Neck / Head hierarchy (child of spine, half-scale) ===
  const head = new THREE.Group();
  head.position.set(0, 0.51, 0.07);
  head.scale.setScalar(0.5);

  // Neck sleeve to prevent any gap when head tilts/turns
  const neckGeo = createLoftedMeshGeometry(
    [
      { y: -0.32, z: -0.02, rx: 0.22, rz: 0.21 },
      { y: -0.15, z: 0.02,  rx: 0.18, rz: 0.19 },
    ],
    18
  );
  const neckMesh = new THREE.Mesh(neckGeo, skinMat);
  head.add(neckMesh);

  const skullGeo = createLoftedMeshGeometry(
    [
      { y: -0.22, z: 0.06,  rx: 0.19, rz: 0.21 }, // Wide angular jaw
      { y: -0.10, z: 0.04,  rx: 0.27, rz: 0.28 }, // Cheekbones
      { y: 0.04,  z: 0.02,  rx: 0.30, rz: 0.30 }, // Heavy brow ridge
      { y: 0.19,  z: -0.01, rx: 0.28, rz: 0.29 }, // Cranium
      { y: 0.30,  z: -0.02, rx: 0.20, rz: 0.21 }, // Upper skull
      { y: 0.35,  z: -0.02, rx: 0.08, rz: 0.09 }, // Apex
    ],
    22
  );
  const skull = new THREE.Mesh(skullGeo, skinMat);
  skull.castShadow = true;
  skull.receiveShadow = true;
  head.add(skull);

  // Smooth furrowed brow ridge (rounded capsule instead of blocky box)
  const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.042, 0.28, 8, 14), skinMat);
  brow.rotation.z = Math.PI / 2;
  brow.scale.set(0.95, 1.0, 1.15);
  brow.position.set(0, 0.068, 0.268);
  head.add(brow);

  // Smooth hooked pointed goblin nose
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.30, 14), skinMat);
  nose.rotation.x = Math.PI / 2 + 0.38;
  nose.position.set(0, -0.04, 0.34);
  head.add(nose);

  // Smooth toothy grin mouth recess + sharp teeth
  const mouthMat = new THREE.MeshBasicMaterial({ color: 0x1a0f0e });
  const mouth = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.18, 6, 12), mouthMat);
  mouth.rotation.z = Math.PI / 2;
  mouth.position.set(0, -0.145, 0.242);
  head.add(mouth);

  for (let i = -2; i <= 2; i++) {
    const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.045, 10), toothMat);
    tooth.rotation.x = i % 2 === 0 ? Math.PI : 0;
    tooth.position.set(i * 0.042, i % 2 === 0 ? -0.125 : -0.165, 0.270);
    head.add(tooth);
  }

  // Smooth wide bat-like pointed ears & glowing slanted eyes
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.44, 14), skinMat);
    ear.scale.set(0.95, 1, 0.38);
    ear.position.set(side * 0.41, 0.07, -0.02);
    ear.rotation.z = side * -1.24;
    ear.rotation.y = side * -0.28;
    ear.castShadow = true;
    head.add(ear);

    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.052, 16, 12), eyeMat);
    eye.scale.set(1.2, 0.72, 0.55);
    eye.rotation.z = side * -0.26;
    eye.position.set(side * 0.125, 0.02, 0.28);
    head.add(eye);
  }
  spine.add(head);

  // === Articulated arms mounted on spine/chest ===
  const leftArm = buildArticulatedGoblinArm(-1, skinMat, ragMat, toothMat);
  const leftArmPivot = leftArm.shoulderPivot;
  const leftElbowPivot = leftArm.elbowPivot;
  const leftHandPivot = leftArm.handPivot;
  // Natural slight bend at rest
  leftElbowPivot.rotation.x = -0.58;
  spine.add(leftArmPivot);

  const rightArm = buildArticulatedGoblinArm(1, skinMat, ragMat, null);
  const weaponPivot = rightArm.shoulderPivot;
  const rightElbowPivot = rightArm.elbowPivot;
  const rightHandPivot = rightArm.handPivot;
  // Natural combat elbow bend forward at rest
  rightElbowPivot.rotation.x = -0.95;
  spine.add(weaponPivot);

  // Slim straight gothic shortsword (attached to rightHandPivot, upright & edge forward +Z)
  const sword = new THREE.Group();
  sword.rotation.order = 'XYZ';
  sword.rotation.set(1.52, 0, 0);
  sword.position.set(0, -0.01, 0.02);

  // Align hilt/crossguard/blade so the sharp edge faces forward (+Z) without affecting X pitch
  const swordAlign = new THREE.Group();
  swordAlign.rotation.y = Math.PI / 2;
  sword.add(swordAlign);

  const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.038, 0.24, 16), ragMat);
  swordAlign.add(hilt);

  const pommel = new THREE.Mesh(new THREE.SphereGeometry(0.050, 14, 10), guardMat);
  pommel.scale.set(1, 1.15, 0.75);
  pommel.position.y = -0.14;
  swordAlign.add(pommel);

  const crossCore = new THREE.Mesh(new THREE.SphereGeometry(0.048, 12, 10), guardMat);
  crossCore.scale.set(1.15, 0.75, 0.75);
  crossCore.position.y = 0.13;
  swordAlign.add(crossCore);

  for (const side of [-1, 1]) {
    const quillon = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.15, 10), guardMat);
    quillon.rotation.z = side * -(Math.PI / 2 + 0.15);
    quillon.position.set(side * 0.09, 0.142, 0);
    swordAlign.add(quillon);
  }

  const bladeGeo = new THREE.CylinderGeometry(0.036, 0.058, 0.65, 4);
  bladeGeo.rotateY(Math.PI / 4);
  const blade = new THREE.Mesh(bladeGeo, cleaverMat);
  blade.scale.set(1.0, 1, 0.32);
  blade.position.y = 0.465;
  blade.castShadow = true;
  swordAlign.add(blade);

  const bladeTipGeo = new THREE.ConeGeometry(0.036, 0.17, 4);
  bladeTipGeo.rotateY(Math.PI / 4);
  const bladeTip = new THREE.Mesh(bladeTipGeo, cleaverMat);
  bladeTip.scale.set(1.0, 1, 0.32);
  bladeTip.position.y = 0.875;
  swordAlign.add(bladeTip);

  sword.visible = !archer;
  rightHandPivot.add(sword);

  // --- Archer Goblin gear (curved wooden gothic bow, taut string, nocked arrow & back quiver) ---
  const bowGroup = new THREE.Group();
  bowGroup.rotation.order = 'XYZ';
  bowGroup.rotation.set(Math.PI / 2, 0, 0);
  bowGroup.position.set(0.04, 0.0, 0.02);

  const bow = new THREE.Group();
  const bowWoodMat = new THREE.MeshStandardMaterial({
    map: cloneTiledTexture(textures.woodIron, 1, 1.5),
    roughness: 0.86,
    metalness: 0.06,
    color: new THREE.Color('#8f623c'),
  });

  const stringMat = new THREE.MeshBasicMaterial({ color: 0xcfc4a8 });

  // Curved bow stave built with CatmullRomCurve3 + smooth TubeGeometry
  const bowCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.52, -0.22), // Lower limb tip
    new THREE.Vector3(0, -0.34, -0.06), // Lower recurve belly
    new THREE.Vector3(0, -0.14,  0.03), // Lower riser
    new THREE.Vector3(0,  0.0,   0.05), // Grip
    new THREE.Vector3(0,  0.14,  0.03), // Upper riser
    new THREE.Vector3(0,  0.34, -0.06), // Upper recurve belly
    new THREE.Vector3(0,  0.52, -0.22), // Upper limb tip
  ]);
  const bowGeo = new THREE.TubeGeometry(bowCurve, 28, 0.026, 12, false);
  const bowStave = new THREE.Mesh(bowGeo, bowWoodMat);
  bowStave.castShadow = true;
  bow.add(bowStave);

  // Smooth leather grip wrap at center of bow
  const bowGrip = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.16, 16), ragMat);
  bowGrip.position.set(0, 0, 0.05);
  bow.add(bowGrip);

  // Taut bowstring spanning top tip to bottom tip
  const stringGeo = new THREE.CylinderGeometry(0.006, 0.006, 1.04, 8);
  const bowString = new THREE.Mesh(stringGeo, stringMat);
  bowString.position.set(0, 0, -0.22);
  bow.add(bowString);

  // Nocked wooden arrow pointing forward (+Z)
  const arrow = new THREE.Group();
  arrow.position.set(0.01, 0.02, 0.06);

  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.62, 10), bowWoodMat);
  shaft.rotation.x = Math.PI / 2;
  arrow.add(shaft);

  const arrowHead = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.10, 8), cleaverMat);
  arrowHead.rotation.x = Math.PI / 2;
  arrowHead.position.z = 0.34;
  arrow.add(arrowHead);

  const fletchMat = new THREE.MeshBasicMaterial({ color: 0xb8362a, side: THREE.DoubleSide });
  for (let i = 0; i < 3; i++) {
    const f = new THREE.Mesh(new THREE.PlaneGeometry(0.045, 0.10), fletchMat);
    f.rotation.x = Math.PI / 2;
    f.rotation.y = (i / 3) * Math.PI * 2;
    f.position.z = -0.24;
    arrow.add(f);
  }
  bow.add(arrow);

  bowGroup.add(bow);
  bowGroup.visible = archer;
  rightHandPivot.add(bowGroup);

  // Quiver strapped diagonally on the goblin's back (-Z), mounted on spine
  const quiverGroup = new THREE.Group();
  quiverGroup.position.set(-0.08, 0.22, -0.22);
  quiverGroup.rotation.z = -0.45;
  quiverGroup.rotation.x = 0.18;

  const quiverTube = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.056, 0.40, 18), ragMat);
  quiverTube.castShadow = true;
  quiverGroup.add(quiverTube);

  const quiverRim = new THREE.Mesh(new THREE.TorusGeometry(0.074, 0.014, 10, 20), guardMat);
  quiverRim.rotation.x = Math.PI / 2;
  quiverRim.position.y = 0.20;
  quiverGroup.add(quiverRim);

  // 3 arrows peeking out of the quiver
  for (let i = -1; i <= 1; i++) {
    const qShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.22, 8), bowWoodMat);
    qShaft.position.set(i * 0.028, 0.25, i === 0 ? 0.02 : -0.015);
    qShaft.rotation.z = i * 0.08;
    quiverGroup.add(qShaft);

    const qFletch = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.06, 8), fletchMat);
    qFletch.position.set(i * 0.036, 0.35, i === 0 ? 0.02 : -0.015);
    qFletch.rotation.z = Math.PI + i * 0.08;
    quiverGroup.add(qFletch);
  }
  quiverGroup.visible = archer;
  spine.add(quiverGroup);

  // --- Armored Goblin gear (light brushed-steel cuirass, spiked kettle helm, pauldrons & shield) ---
  const chestArmorGroup = new THREE.Group();
  const cuirassGeo = createLoftedMeshGeometry(
    [
      { y: 0.06, z: 0.01, rx: 0.232, rz: 0.186 },
      { y: 0.22, z: 0.03, rx: 0.286, rz: 0.224 },
      { y: 0.35, z: 0.03, rx: 0.296, rz: 0.222 },
    ],
    22
  );
  const cuirass = new THREE.Mesh(cuirassGeo, armorMat);
  cuirass.castShadow = true;
  chestArmorGroup.add(cuirass);

  // Smooth central breastplate ridge
  const chestRidge = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.26, 12), armorMat);
  chestRidge.rotation.x = Math.PI;
  chestRidge.scale.set(1.0, 1, 0.42);
  chestRidge.position.set(0, 0.22, 0.224);
  chestArmorGroup.add(chestRidge);

  for (const side of [-1, 1]) {
    const pauldronGroup = new THREE.Group();
    pauldronGroup.position.set(side * 0.28, 0.32, 0.02);
    pauldronGroup.rotation.z = side * -0.34;

    const pDome = new THREE.Mesh(
      new THREE.SphereGeometry(0.155, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.58),
      armorMat
    );
    pDome.scale.set(1.05, 0.85, 1.0);
    pDome.castShadow = true;

    const pRim = new THREE.Mesh(new THREE.TorusGeometry(0.142, 0.018, 12, 24), guardMat);
    pRim.rotation.x = Math.PI / 2;
    pRim.position.y = -0.02;

    pauldronGroup.add(pDome, pRim);
    chestArmorGroup.add(pauldronGroup);
  }
  chestArmorGroup.visible = armored;
  spine.add(chestArmorGroup);

  // Spiked riveted kettle/pot helmet (hugging the oversized skull, ears sticking out!)
  const helmetGroup = new THREE.Group();
  const helmGeo = createLoftedMeshGeometry(
    [
      { y: 0.04, z: 0.0,   rx: 0.325, rz: 0.32 },
      { y: 0.19, z: -0.01, rx: 0.295, rz: 0.295 },
      { y: 0.32, z: -0.02, rx: 0.21,  rz: 0.21 },
      { y: 0.39, z: -0.02, rx: 0.08,  rz: 0.08 },
    ],
    24
  );
  const helmMesh = new THREE.Mesh(helmGeo, armorMat);
  helmMesh.castShadow = true;
  helmetGroup.add(helmMesh);

  // Riveted helmet brow band
  const hBrow = new THREE.Mesh(new THREE.CylinderGeometry(0.335, 0.335, 0.072, 28), armorMat);
  hBrow.position.set(0, 0.095, 0.0);
  helmetGroup.add(hBrow);
  addRivetRing(helmetGroup, 0.338, 0.095, 12, guardMat, 0.016);

  // Smooth vertical helmet ridge & rounded nasal guard
  const hArch = new THREE.Mesh(new THREE.TorusGeometry(0.325, 0.032, 12, 28, Math.PI), armorMat);
  hArch.rotation.y = Math.PI / 2;
  hArch.position.set(0, 0.09, -0.01);
  helmetGroup.add(hArch);

  const helmSpike = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.18, 16), armorMat);
  helmSpike.position.set(0, 0.48, -0.02);
  helmetGroup.add(helmSpike);

  const nasalGuard = new THREE.Mesh(new THREE.CapsuleGeometry(0.026, 0.12, 6, 12), armorMat);
  nasalGuard.scale.set(1.05, 1.0, 0.65);
  nasalGuard.position.set(0, 0.02, 0.32);
  helmetGroup.add(nasalGuard);

  helmetGroup.visible = armored;
  head.add(helmetGroup);

  // Battered wooden heater shield mounted on left forearm (leftElbowPivot) so it bends cleanly with the arm
  const shieldGroup = new THREE.Group();
  shieldGroup.position.set(-0.085, -0.11, 0.09);
  shieldGroup.rotation.order = 'YXZ';
  shieldGroup.rotation.y = -0.82;
  shieldGroup.rotation.x = 0.25;

  const shieldShape = new THREE.Shape();
  shieldShape.moveTo(0, 0.30);
  shieldShape.lineTo(0.24, 0.22);
  shieldShape.lineTo(0.21, -0.11);
  shieldShape.lineTo(0, -0.34);
  shieldShape.lineTo(-0.21, -0.11);
  shieldShape.lineTo(-0.24, 0.22);
  shieldShape.closePath();

  const shieldGeo = new THREE.ExtrudeGeometry(shieldShape, {
    depth: 0.032,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.014,
    bevelSegments: 3,
  });
  shieldGeo.translate(0, 0, -0.016);
  const shieldBody = new THREE.Mesh(shieldGeo, shieldWoodMat);
  shieldBody.castShadow = true;
  shieldGroup.add(shieldBody);

  const shieldBoss = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.10, 18), armorMat);
  shieldBoss.rotation.x = Math.PI / 2;
  shieldBoss.position.set(0, 0.02, 0.05);
  shieldGroup.add(shieldBoss);

  const shieldBandH = new THREE.Mesh(new THREE.CapsuleGeometry(0.024, 0.38, 6, 12), armorMat);
  shieldBandH.rotation.z = Math.PI / 2;
  shieldBandH.scale.set(1.0, 1.0, 0.72);
  shieldBandH.position.set(0, 0.02, 0.022);
  shieldGroup.add(shieldBandH);

  const shieldBandV = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.50, 6, 12), armorMat);
  shieldBandV.scale.set(1.0, 1.0, 0.72);
  shieldBandV.position.set(0, -0.01, 0.020);
  shieldGroup.add(shieldBandV);

  shieldGroup.visible = armored;
  leftElbowPivot.add(shieldGroup);

  // World-space mini HP bar above goblin head
  const hpBarGroup = new THREE.Group();
  hpBarGroup.position.set(0, armored ? 1.56 : 1.42, 0);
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
    strapGroup.visible = !enabled;
    for (const gm of greaveMeshes) gm.visible = enabled;
    hpBarGroup.position.y = enabled ? 1.56 : 1.42;
  }

  function setArcher(enabled) {
    sword.visible = !enabled;
    bowGroup.visible = enabled;
    quiverGroup.visible = enabled;
    arrow.visible = enabled;
  }

  function setArrowNocked(nocked, pullProgress = 0) {
    arrow.visible = nocked;
    if (nocked) {
      arrow.position.z = 0.06 - 0.22 * Math.max(0, Math.min(1, pullProgress));
    }
  }

  return {
    root,
    shadowDisc,
    body,
    // Articulated spine/limb hierarchy
    pelvis,
    spine,
    head,
    leftLegPivot,
    rightLegPivot,
    leftHipPivot: leftLegPivot,
    rightHipPivot: rightLegPivot,
    leftKneePivot,
    rightKneePivot,
    leftArmPivot,
    weaponPivot,
    leftShoulderPivot: leftArmPivot,
    rightShoulderPivot: weaponPivot,
    leftElbowPivot,
    rightElbowPivot,
    leftHandPivot,
    rightHandPivot,
    // Materials & UI
    eyeMat,
    hpBarGroup,
    hpFill,
    setArmored,
    setArcher,
    setArrowNocked,
    flashableMaterials,
    originalColors: flashableMaterials.map((m) => m.color.clone()),
  };
}

export function createArmoredGoblinModel(textures) {
  return createGoblinModel(textures, { armored: true });
}

export function createArcherGoblinModel(textures) {
  return createGoblinModel(textures, { archer: true });
}
