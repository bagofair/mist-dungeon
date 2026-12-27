import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { loadGothicTextures } from './game/textures.js';
import { createPlayerModel } from './game/models/playerModel.js';
import {
  createGoblinModel,
  createArmoredGoblinModel,
  createArcherGoblinModel,
} from './game/models/goblinModel.js';
import { createTrollModel } from './game/models/trollModel.js';
import { createWoundedManModel } from './game/models/woundedManModel.js';
import { createDeadSoldierModel } from './game/models/deadSoldierModel.js';
import { createDeadScoutModel } from './game/models/deadScoutModel.js';

const container = document.getElementById('canvas-wrap');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.25;
container.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#121015');
scene.fog = new THREE.Fog('#121015', 10, 26);

const camera = new THREE.PerspectiveCamera(44, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(2.4, 2.3, 4.4);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.target.set(0, 0.85, 0);
controls.minDistance = 1.2;
controls.maxDistance = 14;

// Gothic three-point + hemisphere lighting
const hemiLight = new THREE.HemisphereLight('#c4cde0', '#382c24', 1.0);
scene.add(hemiLight);

const ambient = new THREE.AmbientLight('#8a8ea4', 0.65);
scene.add(ambient);

const keyLight = new THREE.DirectionalLight('#ffe4ba', 2.5);
keyLight.position.set(4.5, 7.5, 5.0);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(1024, 1024);
keyLight.shadow.camera.near = 1;
keyLight.shadow.camera.far = 20;
keyLight.shadow.camera.left = -5;
keyLight.shadow.camera.right = 5;
keyLight.shadow.camera.top = 5;
keyLight.shadow.camera.bottom = -5;
scene.add(keyLight);

const fillLight = new THREE.DirectionalLight('#6b84b8', 1.15);
fillLight.position.set(-5.0, 3.5, -3.5);
scene.add(fillLight);

const rimLight = new THREE.PointLight('#ff8f3a', 2.2, 12);
rimLight.position.set(-1.5, 2.6, -2.8);
scene.add(rimLight);

// Stone pedestal & subtle grid
const floorMesh = new THREE.Mesh(
  new THREE.CylinderGeometry(4.8, 5.0, 0.18, 28),
  new THREE.MeshStandardMaterial({
    color: '#252226',
    roughness: 0.92,
    metalness: 0.08,
    flatShading: true,
  })
);
floorMesh.position.y = -0.09;
floorMesh.receiveShadow = true;
scene.add(floorMesh);

const grid = new THREE.GridHelper(14, 28, 0x3b3530, 0x221f22);
grid.position.y = 0.002;
scene.add(grid);

let playerModel = null;
let goblinModel = null;
let redGoblinModel = null;
let armoredGoblinModel = null;
let archerGoblinModel = null;
let trollModel = null;
let bolganModel = null;
let deadSoldierAModel = null;
let deadSoldierBModel = null;
let deadScoutAModel = null;
let deadScoutBModel = null;

let activeModelMode = 'all';
let activeAnim = 'idle';
let autoRotate = false;
let wireframe = false;
let animTime = 0;

function applyModelLayout() {
  if (
    !playerModel ||
    !goblinModel ||
    !redGoblinModel ||
    !armoredGoblinModel ||
    !archerGoblinModel ||
    !trollModel ||
    !bolganModel ||
    !deadSoldierAModel ||
    !deadSoldierBModel ||
    !deadScoutAModel ||
    !deadScoutBModel
  )
    return;

  playerModel.root.visible = activeModelMode === 'all' || activeModelMode === 'player';
  goblinModel.root.visible = activeModelMode === 'all' || activeModelMode === 'goblin';
  redGoblinModel.root.visible = activeModelMode === 'all' || activeModelMode === 'redGoblin';
  armoredGoblinModel.root.visible = activeModelMode === 'all' || activeModelMode === 'armoredGoblin';
  archerGoblinModel.root.visible = activeModelMode === 'all' || activeModelMode === 'archerGoblin';
  trollModel.root.visible = activeModelMode === 'all' || activeModelMode === 'troll';
  bolganModel.root.visible = activeModelMode === 'all' || activeModelMode === 'bolgan';
  deadSoldierAModel.root.visible = activeModelMode === 'all' || activeModelMode === 'deadSoldierA';
  deadSoldierBModel.root.visible = activeModelMode === 'all' || activeModelMode === 'deadSoldierB';
  deadScoutAModel.root.visible = activeModelMode === 'all' || activeModelMode === 'deadScoutA';
  deadScoutBModel.root.visible = activeModelMode === 'all' || activeModelMode === 'deadScoutB';

  // Hide gameplay overlays (HP bars / range ring) for clean model inspection
  playerModel.rangeRingMat.opacity = 0;
  goblinModel.hpBarGroup.visible = false;
  redGoblinModel.hpBarGroup.visible = false;
  armoredGoblinModel.hpBarGroup.visible = false;
  archerGoblinModel.hpBarGroup.visible = false;
  trollModel.hpBarGroup.visible = false;

  if (activeModelMode === 'all') {
    playerModel.root.position.set(-3.4, 0, -0.5);
    goblinModel.root.position.set(-2.3, 0, -0.5);
    redGoblinModel.root.position.set(-1.2, 0, -0.5);
    armoredGoblinModel.root.position.set(-0.05, 0, -0.5);
    archerGoblinModel.root.position.set(1.1, 0, -0.5);
    trollModel.root.position.set(2.45, 0, -0.5);
    bolganModel.root.position.set(3.85, 0, -0.4);
    deadSoldierAModel.root.position.set(-2.2, 0, 1.6);
    deadSoldierBModel.root.position.set(-0.7, 0, 1.6);
    deadScoutAModel.root.position.set(0.85, 0, 1.6);
    deadScoutBModel.root.position.set(2.35, 0, 1.6);
  } else {
    playerModel.root.position.set(0, 0, 0);
    goblinModel.root.position.set(0, 0, 0);
    redGoblinModel.root.position.set(0, 0, 0);
    armoredGoblinModel.root.position.set(0, 0, 0);
    archerGoblinModel.root.position.set(0, 0, 0);
    trollModel.root.position.set(0, 0, 0);
    bolganModel.root.position.set(0, 0, 0);
    deadSoldierAModel.root.position.set(0, 0, 0);
    deadSoldierBModel.root.position.set(0, 0, 0);
    deadScoutAModel.root.position.set(0, 0, 0);
    deadScoutBModel.root.position.set(0, 0, 0);
  }
}

function setCameraPreset(preset) {
  const isCorpse = activeModelMode.startsWith('dead');
  const targetY =
    activeModelMode === 'troll'
      ? 1.05
      : activeModelMode === 'bolgan'
        ? 0.5
        : isCorpse
          ? 0.25
          : 0.85;
  controls.target.set(0, targetY, 0);
  const distScale =
    activeModelMode === 'all'
      ? 1.75
      : activeModelMode === 'troll'
        ? 1.15
        : activeModelMode === 'bolgan' || isCorpse
          ? 0.65
          : 0.85;

  if (preset === 'front') {
    camera.position.set(1.8 * distScale, 2.0 * distScale, 3.8 * distScale);
  } else if (preset === 'topdown') {
    camera.position.set(0, 5.2 * distScale, 3.4 * distScale);
  } else if (preset === 'side') {
    camera.position.set(4.2 * distScale, 1.5 * distScale, 0.2);
  } else if (preset === 'back') {
    camera.position.set(-1.4 * distScale, 1.8 * distScale, -3.8 * distScale);
  }
  controls.update();
}

function updateWireframe() {
  for (const m of [
    playerModel,
    goblinModel,
    redGoblinModel,
    armoredGoblinModel,
    archerGoblinModel,
    trollModel,
    bolganModel,
    deadSoldierAModel,
    deadSoldierBModel,
    deadScoutAModel,
    deadScoutBModel,
  ]) {
    if (!m) continue;
    m.root.traverse((obj) => {
      if (obj.isMesh && obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const mat of mats) {
          if (mat.isMaterial && 'wireframe' in mat) {
            mat.wireframe = wireframe;
          }
        }
      }
    });
  }
}

function animateModels(t) {
  if (
    !playerModel ||
    !goblinModel ||
    !redGoblinModel ||
    !armoredGoblinModel ||
    !archerGoblinModel ||
    !trollModel
  )
    return;

  // Player animation
  if (activeAnim === 'idle') {
    playerModel.body.position.y = Math.sin(t * 2.8) * 0.025;
    playerModel.body.rotation.x = 0;
    playerModel.upperBody.position.y = 0;
    playerModel.upperBody.rotation.set(0, 0, 0);
    playerModel.leftPauldron.position.y = 0.855;
    playerModel.rightPauldron.position.y = 0.855;
    playerModel.leftPauldron.rotation.set(0, 0, 0.34);
    playerModel.rightPauldron.rotation.set(0, 0, -0.34);
    playerModel.leftLegPivot.rotation.x = 0;
    playerModel.rightLegPivot.rotation.x = 0;
    playerModel.cloakPivot.rotation.x = 0.14 + Math.sin(t * 2.5) * 0.05;
    playerModel.swordSwingPivot.rotation.set(Math.sin(t * 1.9) * 0.025, 0.24 + Math.sin(t * 2.0) * 0.04, 0);
    playerModel.sword.rotation.set(0.24 + Math.sin(t * 1.9) * 0.02, 0, -0.1);
  } else if (activeAnim === 'walk') {
    const stride = t * 6.8;
    const pPhase = stride - 1.1;
    const bounce = Math.abs(Math.sin(pPhase)) * 0.068;
    const sway = Math.sin(pPhase) * 0.022;
    playerModel.body.position.y = Math.abs(Math.sin(stride)) * 0.055;
    playerModel.body.rotation.x = 0.12;
    playerModel.upperBody.position.y = Math.abs(Math.sin(stride - 0.38)) * 0.095;
    playerModel.upperBody.rotation.set(0, 0, 0);
    playerModel.leftPauldron.position.y = 0.855 + bounce + sway;
    playerModel.rightPauldron.position.y = 0.855 + bounce - sway;
    playerModel.leftPauldron.rotation.set(0, 0, 0.34);
    playerModel.rightPauldron.rotation.set(0, 0, -0.34);
    playerModel.leftLegPivot.rotation.x = Math.sin(stride) * 0.6;
    playerModel.rightLegPivot.rotation.x = -Math.sin(stride) * 0.6;
    playerModel.cloakPivot.rotation.x = 0.45 + Math.sin(stride * 2) * 0.08;
    playerModel.swordSwingPivot.rotation.set(0.04, 0.22, 0);
    playerModel.sword.rotation.set(0.26, 0, -0.1);
  } else if (activeAnim === 'attack') {
    const p = (t * 1.6) % 1;
    const s = Math.sin(p * Math.PI);
    const upperTwist = -0.28 + s * 0.62;
    const yaw = -1.24 + s * 2.48;
    playerModel.body.position.y = 0.02;
    playerModel.body.rotation.x = 0.16;
    playerModel.upperBody.position.y = 0;
    playerModel.upperBody.rotation.set(0.06 + s * 0.18, upperTwist, 0);
    playerModel.leftPauldron.position.y = 0.855;
    playerModel.rightPauldron.position.y = 0.855;
    playerModel.leftPauldron.rotation.set(-upperTwist * 0.65, 0, 0.34 + s * 0.14);
    playerModel.rightPauldron.rotation.set(upperTwist * 0.65, 0, -0.34 - s * 0.06);
    playerModel.leftLegPivot.rotation.x = -0.25;
    playerModel.rightLegPivot.rotation.x = 0.25;
    playerModel.swordSwingPivot.rotation.set(-0.08, yaw, -0.1);
    playerModel.sword.rotation.set(Math.PI / 2, 0, 0);
  }
  playerModel.syncArms();

  // Goblin melee variants animations
  for (const g of [goblinModel, redGoblinModel, armoredGoblinModel]) {
    if (activeAnim === 'idle') {
      g.body.position.y = Math.sin(t * 3.1) * 0.03;
      g.body.rotation.x = 0.05;
      g.leftLegPivot.rotation.x = 0;
      g.rightLegPivot.rotation.x = 0;
      g.leftArmPivot.rotation.x = Math.sin(t * 2.2) * 0.06;
      g.weaponPivot.rotation.x = Math.sin(t * 2.4) * 0.08;
      g.weaponPivot.rotation.y = -0.35;
    } else if (activeAnim === 'walk') {
      const stride = t * 12;
      g.body.position.y = Math.abs(Math.sin(stride)) * 0.09;
      g.body.rotation.x = 0.16;
      g.leftLegPivot.rotation.x = Math.sin(stride) * 0.7;
      g.rightLegPivot.rotation.x = -Math.sin(stride) * 0.7;
      g.leftArmPivot.rotation.x = -Math.sin(stride) * 0.45;
      g.weaponPivot.rotation.x = Math.sin(stride) * 0.22;
      g.weaponPivot.rotation.y = -0.25;
    } else if (activeAnim === 'attack') {
      const p = (t * 1.8) % 1;
      const chop = p < 0.35 ? -1.1 * (p / 0.35) : -1.1 + 2.75 * ((p - 0.35) / 0.65);
      g.body.position.y = 0;
      g.body.rotation.x = p < 0.35 ? -0.2 : 0.25;
      g.leftLegPivot.rotation.x = -0.2;
      g.rightLegPivot.rotation.x = 0.2;
      g.leftArmPivot.rotation.x = -0.35;
      g.weaponPivot.rotation.x = chop;
      g.weaponPivot.rotation.y = -0.25;
    }
  }

  // Archer Goblin animation
  if (activeAnim === 'idle') {
    archerGoblinModel.body.position.y = Math.sin(t * 2.9) * 0.025;
    archerGoblinModel.body.rotation.x = 0.04;
    archerGoblinModel.leftLegPivot.rotation.x = 0;
    archerGoblinModel.rightLegPivot.rotation.x = 0;
    archerGoblinModel.weaponPivot.rotation.set(Math.sin(t * 2.2) * 0.04, 0, 0);
    archerGoblinModel.leftArmPivot.rotation.set(-0.25 + Math.sin(t * 2.0) * 0.04, 0, 0);
  } else if (activeAnim === 'walk') {
    const stride = t * 12;
    archerGoblinModel.body.position.y = Math.abs(Math.sin(stride)) * 0.08;
    archerGoblinModel.body.rotation.x = 0.14;
    archerGoblinModel.leftLegPivot.rotation.x = Math.sin(stride) * 0.65;
    archerGoblinModel.rightLegPivot.rotation.x = -Math.sin(stride) * 0.65;
    archerGoblinModel.weaponPivot.rotation.set(Math.sin(stride) * 0.12, 0, 0);
    archerGoblinModel.leftArmPivot.rotation.set(-Math.sin(stride) * 0.3, 0, 0);
  } else if (activeAnim === 'attack') {
    const p = (t * 1.4) % 1;
    const draw = p < 0.7 ? p / 0.7 : 1 - (p - 0.7) / 0.3;
    archerGoblinModel.body.position.y = 0;
    archerGoblinModel.body.rotation.x = -0.05 * draw;
    archerGoblinModel.weaponPivot.rotation.set(-0.12 * draw, 0, 0);
    archerGoblinModel.leftArmPivot.rotation.set(-0.6 - 0.35 * draw, 0.25 * draw, 0);
  }

  // Ash-Blue Troll animation (heavy lumbering gait & overhead slam with upper-body motion)
  if (activeAnim === 'idle') {
    trollModel.body.position.y = Math.sin(t * 1.9) * 0.04;
    trollModel.body.rotation.x = 0;
    trollModel.upperBody.rotation.set(0.08 + Math.sin(t * 1.9) * 0.025, 0, 0);
    trollModel.leftLegPivot.rotation.x = 0;
    trollModel.rightLegPivot.rotation.x = 0;
    trollModel.leftArmPivot.rotation.set(-0.14 + Math.sin(t * 1.8) * 0.05, 0, 0.08);
    trollModel.weaponPivot.rotation.set(-0.16 - Math.sin(t * 1.8) * 0.05, 0, -0.08);
    trollModel.rightElbowPivot.rotation.set(-0.36, 0, 0.52);
    trollModel.club.rotation.set(Math.PI * 0.42, 0, 0.14);
  } else if (activeAnim === 'walk') {
    const stride = t * 4.6;
    trollModel.body.position.y = Math.abs(Math.sin(stride)) * 0.09;
    trollModel.body.rotation.x = 0.06;
    trollModel.upperBody.rotation.set(
      0.14 + Math.abs(Math.sin(stride)) * 0.05,
      Math.sin(stride) * 0.08,
      Math.sin(stride) * 0.09
    );
    trollModel.leftLegPivot.rotation.x = Math.sin(stride) * 0.44;
    trollModel.rightLegPivot.rotation.x = -Math.sin(stride) * 0.44;
    trollModel.leftArmPivot.rotation.set(-0.18 - Math.sin(stride) * 0.34, 0, 0.08);
    trollModel.weaponPivot.rotation.set(-0.2 + Math.sin(stride) * 0.28, 0, -0.08);
    trollModel.rightElbowPivot.rotation.set(-0.36, 0, 0.52);
    trollModel.club.rotation.set(Math.PI * 0.42, 0, 0.14);
  } else if (activeAnim === 'attack') {
    const p = (t * 0.85) % 1;
    const isWindup = p < 0.55;
    const u = isWindup ? p / 0.55 : (p - 0.55) / 0.45;
    const ease = 1 - Math.pow(1 - u, 2);
    trollModel.body.position.y = isWindup ? 0 : -0.06 * ease;
    trollModel.body.rotation.x = 0;
    trollModel.upperBody.rotation.set(
      isWindup ? -0.38 * ease : -0.38 + 0.96 * ease,
      isWindup ? -0.18 * ease : -0.18 + 0.36 * ease,
      0
    );
    trollModel.leftLegPivot.rotation.x = 0;
    trollModel.rightLegPivot.rotation.x = 0;
    trollModel.leftArmPivot.rotation.set(isWindup ? -1.65 * ease : -1.65 + 1.25 * ease, 0, 0.08);
    trollModel.weaponPivot.rotation.set(isWindup ? -2.55 * ease : -2.55 + 1.85 * ease, 0, -0.08);
    trollModel.rightElbowPivot.rotation.set(isWindup ? -0.36 + 0.65 * ease : 0.29 - 0.48 * ease, 0, 0.52);
    trollModel.club.rotation.set(
      isWindup ? Math.PI * 0.42 - 0.85 * ease : 0.47 + 1.42 * ease,
      0,
      0.14
    );
  }

  // Bolgan wounded breathing animation
  bolganModel?.update(t);
}

// UI Bindings
document.querySelectorAll('#model-buttons button').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#model-buttons button').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    activeModelMode = btn.dataset.model;
    applyModelLayout();
  });
});

document.querySelectorAll('#anim-buttons button').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#anim-buttons button').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    activeAnim = btn.dataset.anim;
  });
});

document.querySelectorAll('#cam-buttons button').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#cam-buttons button').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    setCameraPreset(btn.dataset.cam);
  });
});

const btnRotate = document.getElementById('btn-rotate');
btnRotate.addEventListener('click', () => {
  autoRotate = !autoRotate;
  controls.autoRotate = autoRotate;
  controls.autoRotateSpeed = 2.0;
  btnRotate.textContent = `Auto-Rotate: ${autoRotate ? 'On' : 'Off'}`;
  btnRotate.classList.toggle('active', autoRotate);
});

const btnWire = document.getElementById('btn-wireframe');
btnWire.addEventListener('click', () => {
  wireframe = !wireframe;
  btnWire.textContent = `Wireframe: ${wireframe ? 'On' : 'Off'}`;
  btnWire.classList.toggle('active', wireframe);
  updateWireframe();
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

async function init() {
  const textures = await loadGothicTextures(renderer);
  playerModel = createPlayerModel(textures);
  goblinModel = createGoblinModel(textures);
  redGoblinModel = createGoblinModel(textures);
  redGoblinModel.root.scale.setScalar(1.06);
  redGoblinModel.flashableMaterials[0].color.setHex(0xb8362a);
  redGoblinModel.eyeMat.color.setHex(0xff4524);

  armoredGoblinModel = createArmoredGoblinModel(textures);
  armoredGoblinModel.root.scale.setScalar(1.12);

  archerGoblinModel = createArcherGoblinModel(textures);
  trollModel = createTrollModel(textures);
  bolganModel = createWoundedManModel(textures);
  deadSoldierAModel = createDeadSoldierModel(textures, 0);
  deadSoldierBModel = createDeadSoldierModel(textures, 1);
  deadScoutAModel = createDeadScoutModel(textures, 0);
  deadScoutBModel = createDeadScoutModel(textures, 1);

  scene.add(
    playerModel.root,
    goblinModel.root,
    redGoblinModel.root,
    armoredGoblinModel.root,
    archerGoblinModel.root,
    trollModel.root,
    bolganModel.root,
    deadSoldierAModel.root,
    deadSoldierBModel.root,
    deadScoutAModel.root,
    deadScoutBModel.root
  );
  applyModelLayout();
  setCameraPreset('front');

  let last = performance.now();
  function tick(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    animTime += dt;
    animateModels(animTime);
    controls.update();
    renderer.render(scene, camera);
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}

init();
