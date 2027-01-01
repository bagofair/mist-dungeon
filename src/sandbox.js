import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { loadGothicTextures } from './game/textures.js';
import { createPlayerModel } from './game/models/playerModel.js';
import {
  createGoblinModel,
  createArmoredGoblinModel,
  createArcherGoblinModel,
} from './game/models/goblinModel.js';
import { createEliteArmoredGoblinModel } from './game/models/eliteArmoredGoblinModel.js';
import { createTrollModel } from './game/models/trollModel.js';
import { createWoundedManModel } from './game/models/woundedManModel.js';
import { createFilikModel, animateFilik, FILIK_ANIMATIONS } from './game/models/filikModel.js';
import { createDeadSoldierModel } from './game/models/deadSoldierModel.js';
import { createDeadScoutModel } from './game/models/deadScoutModel.js';
import { Effects } from './game/systems/Effects.js';
import { Chest } from './game/world/Chest.js';
import { Bonfire } from './game/world/Bonfire.js';
import { CampBonfire } from './game/world/CampBonfire.js';
import { createCityWallModel } from './game/models/cityWallModel.js';
import { createBridgeModel } from './game/models/bridgeModel.js';
import { createCastleGateModel } from './game/models/castleGateModel.js';
import { createOriannaModel, animateOrianna, ORIANNA_ANIMATIONS } from './game/models/oriannaModel.js';
import {
  createCastleTownFullChunk,
  createCastleTownBlockedChunk,
} from './game/models/castleTownModel.js';
import { createCastleInteriorModel } from './game/models/castleInteriorModel.js';
import { createCityForkModel } from './game/models/cityForkModel.js';
import { createCastleForkModel } from './game/models/castleForkModel.js';
import { createThroneRoomDoorModel } from './game/models/throneRoomDoorModel.js';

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
controls.maxDistance = 45;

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

const effects = new Effects(scene, null);
let lastTrollFxKey = '';

let playerModel = null;
let goblinModel = null;
let redGoblinModel = null;
let armoredGoblinModel = null;
let eliteArmoredGoblinModel = null;
let archerGoblinModel = null;
let trollModel = null;
let bolganModel = null;
let filikModel = null;
let oriannaModel = null;
let deadSoldierAModel = null;
let deadSoldierBModel = null;
let deadScoutAModel = null;
let deadScoutBModel = null;
let chestModel = null;
let bonfireModel = null;
let campBonfireModel = null;
let cityWallModel = null;
let bridgeModel = null;
let castleGateModel = null;
let castleTownFullModel = null;
let castleTownBlockedModel = null;
let castleInteriorModel = null;
let cityForkModel = null;
let castleForkModel = null;
let throneRoomDoorModel = null;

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
    !eliteArmoredGoblinModel ||
    !archerGoblinModel ||
    !trollModel ||
    !bolganModel ||
    !filikModel ||
    !oriannaModel ||
    !deadSoldierAModel ||
    !deadSoldierBModel ||
    !deadScoutAModel ||
    !deadScoutBModel ||
    !chestModel ||
    !bonfireModel ||
    !campBonfireModel ||
    !cityWallModel ||
    !bridgeModel ||
    !castleGateModel ||
    !castleTownFullModel ||
    !castleTownBlockedModel ||
    !castleInteriorModel ||
    !cityForkModel ||
    !castleForkModel ||
    !throneRoomDoorModel
  )
    return;

  playerModel.root.visible = activeModelMode === 'all' || activeModelMode === 'player';
  goblinModel.root.visible = activeModelMode === 'all' || activeModelMode === 'goblin';
  redGoblinModel.root.visible = activeModelMode === 'all' || activeModelMode === 'redGoblin';
  armoredGoblinModel.root.visible = activeModelMode === 'all' || activeModelMode === 'armoredGoblin';
  eliteArmoredGoblinModel.root.visible =
    activeModelMode === 'all' || activeModelMode === 'eliteArmoredGoblin';
  archerGoblinModel.root.visible = activeModelMode === 'all' || activeModelMode === 'archerGoblin';
  trollModel.root.visible = activeModelMode === 'all' || activeModelMode === 'troll';
  bolganModel.root.visible = activeModelMode === 'all' || activeModelMode === 'bolgan';
  filikModel.root.visible = activeModelMode === 'all' || activeModelMode === 'filik';
  oriannaModel.root.visible = activeModelMode === 'all' || activeModelMode === 'orianna';
  deadSoldierAModel.root.visible = activeModelMode === 'all' || activeModelMode === 'deadSoldierA';
  deadSoldierBModel.root.visible = activeModelMode === 'all' || activeModelMode === 'deadSoldierB';
  deadScoutAModel.root.visible = activeModelMode === 'all' || activeModelMode === 'deadScoutA';
  deadScoutBModel.root.visible = activeModelMode === 'all' || activeModelMode === 'deadScoutB';
  chestModel.group.visible = activeModelMode === 'all' || activeModelMode === 'chest';
  bonfireModel.group.visible = activeModelMode === 'all' || activeModelMode === 'bonfire';
  campBonfireModel.group.visible = activeModelMode === 'all' || activeModelMode === 'campFire';
  cityWallModel.root.visible = activeModelMode === 'all' || activeModelMode === 'cityWall';
  // Large set-pieces are shown solo so they do not overlap the character roster or City Wall
  bridgeModel.root.visible = activeModelMode === 'bridge';
  castleGateModel.root.visible = activeModelMode === 'castleGate';
  castleTownFullModel.root.visible = activeModelMode === 'castleTownFull';
  castleTownBlockedModel.root.visible = activeModelMode === 'castleTownBlocked';
  castleInteriorModel.root.visible = activeModelMode === 'castleInterior';
  cityForkModel.root.visible = activeModelMode === 'cityFork';
  castleForkModel.root.visible = activeModelMode === 'castleFork';
  throneRoomDoorModel.root.visible = activeModelMode === 'throneRoomDoor';

  // Hide generic pedestal floor & grid when inspecting chunks that provide their own paved/brick ground
  const hasOwnGround =
    activeModelMode === 'bridge' ||
    activeModelMode === 'castleTownFull' ||
    activeModelMode === 'castleTownBlocked' ||
    activeModelMode === 'castleInterior' ||
    activeModelMode === 'cityFork' ||
    activeModelMode === 'castleFork' ||
    activeModelMode === 'throneRoomDoor';
  floorMesh.visible = !hasOwnGround;
  grid.visible = !hasOwnGround;

  // Hide gameplay overlays (HP bars / range ring) for clean model inspection
  playerModel.rangeRingMat.opacity = 0;
  goblinModel.hpBarGroup.visible = false;
  redGoblinModel.hpBarGroup.visible = false;
  armoredGoblinModel.hpBarGroup.visible = false;
  eliteArmoredGoblinModel.hpBarGroup.visible = false;
  archerGoblinModel.hpBarGroup.visible = false;
  trollModel.hpBarGroup.visible = false;

  if (activeModelMode === 'all') {
    playerModel.root.position.set(-4.3, 0, -0.5);
    filikModel.root.position.set(-3.2, 0, -0.5);
    oriannaModel.root.position.set(-2.65, 0, -2.5);
    goblinModel.root.position.set(-2.1, 0, -0.5);
    redGoblinModel.root.position.set(-1.05, 0, -0.5);
    armoredGoblinModel.root.position.set(0.0, 0, -0.5);
    eliteArmoredGoblinModel.root.position.set(1.15, 0, -0.5);
    archerGoblinModel.root.position.set(2.25, 0, -0.5);
    trollModel.root.position.set(3.45, 0, -0.5);
    bolganModel.root.position.set(4.7, 0, -0.4);
    deadSoldierAModel.root.position.set(-2.8, 0, 1.6);
    deadSoldierBModel.root.position.set(-1.3, 0, 1.6);
    deadScoutAModel.root.position.set(0.25, 0, 1.6);
    deadScoutBModel.root.position.set(1.7, 0, 1.6);
    chestModel.group.position.set(3.0, 0, 1.6);
    chestModel.group.rotation.y = -0.35;
    bonfireModel.group.position.set(-1.4, 0, -2.5);
    campBonfireModel.group.position.set(1.4, 0, -2.5);
    cityWallModel.root.position.set(0, 0, -5.8);
  } else {
    playerModel.root.position.set(0, 0, 0);
    goblinModel.root.position.set(0, 0, 0);
    redGoblinModel.root.position.set(0, 0, 0);
    armoredGoblinModel.root.position.set(0, 0, 0);
    eliteArmoredGoblinModel.root.position.set(0, 0, 0);
    archerGoblinModel.root.position.set(0, 0, 0);
    trollModel.root.position.set(0, 0, 0);
    bolganModel.root.position.set(0, 0, 0);
    filikModel.root.position.set(0, 0, 0);
    oriannaModel.root.position.set(0, 0, 0);
    deadSoldierAModel.root.position.set(0, 0, 0);
    deadSoldierBModel.root.position.set(0, 0, 0);
    deadScoutAModel.root.position.set(0, 0, 0);
    deadScoutBModel.root.position.set(0, 0, 0);
    chestModel.group.position.set(0, 0, 0);
    chestModel.group.rotation.y = 0;
    bonfireModel.group.position.set(0, 0, 0);
    campBonfireModel.group.position.set(0, 0, 0);
    cityWallModel.root.position.set(0, 0, 0);
    bridgeModel.root.position.set(0, 0, 0);
    castleGateModel.root.position.set(0, 0, 0);
    castleTownFullModel.root.position.set(0, 0, 0);
    castleTownBlockedModel.root.position.set(0, 0, 0);
    castleInteriorModel.root.position.set(0, 0, 0);
    cityForkModel.root.position.set(0, 0, 0);
    castleForkModel.root.position.set(0, 0, 0);
    throneRoomDoorModel.root.position.set(0, 0, 0);
  }
}

function setCameraPreset(preset) {
  const isCorpse = activeModelMode.startsWith('dead');
  const isChest = activeModelMode === 'chest';
  const isBlueFire = activeModelMode === 'bonfire';
  const isCampFire = activeModelMode === 'campFire';
  const isCityWall = activeModelMode === 'cityWall';
  const isBridge = activeModelMode === 'bridge';
  const isCastleGate = activeModelMode === 'castleGate';
  const isCastleTownFull = activeModelMode === 'castleTownFull';
  const isCastleTownBlocked = activeModelMode === 'castleTownBlocked';
  const isCastleTown = isCastleTownFull || isCastleTownBlocked;
  const isCastleInterior = activeModelMode === 'castleInterior';
  const isCastleChunk = isCastleTown || isCastleInterior;
  const isCityFork = activeModelMode === 'cityFork';
  const isCastleFork = activeModelMode === 'castleFork';
  const isThroneDoor = activeModelMode === 'throneRoomDoor';
  const isFork = isCityFork || isCastleFork;
  const targetY =
    activeModelMode === 'troll'
      ? 1.05
      : activeModelMode === 'bolgan'
        ? 0.5
        : isChest
          ? 0.34
          : isBlueFire
            ? 1.45
            : isCampFire
              ? 0.72
              : isCityWall
                ? 2.4
                : isBridge
                  ? -0.4
                  : isCastleGate
                    ? 3.6
                    : isCastleTown
                      ? 2.0
                      : isCastleInterior
                        ? 2.4
                        : isCityFork
                          ? 2.6
                          : isCastleFork
                            ? 2.4
                            : isThroneDoor
                              ? 3.0
                              : isCorpse
                                ? 0.25
                                : 0.85;
  controls.target.set(0, targetY, 0);
  const distScale =
    activeModelMode === 'all'
      ? 1.92
      : activeModelMode === 'troll'
        ? 1.15
        : isChest
          ? 0.42
          : isBlueFire
            ? 1.05
            : isCampFire
              ? 0.8
              : isCityWall
                ? 4.8
                : isBridge
                  ? 4.6
                  : isCastleGate
                    ? 6.2
                    : isCastleTown
                      ? 5.0
                      : isCastleInterior
                        ? 3.8
                        : isFork
                          ? 5.4
                          : isThroneDoor
                            ? 4.8
                            : activeModelMode === 'bolgan' || isCorpse
                              ? 0.65
                              : 0.85;

  if (isFork) {
    scene.fog.near = 36;
    scene.fog.far = 95;
  } else if (isBridge || isCastleGate || isCastleChunk || isThroneDoor) {
    scene.fog.near = 28;
    scene.fog.far = 78;
  } else {
    scene.fog.near = 10;
    scene.fog.far = 26;
  }

  if (preset === 'front') {
    if (isBridge) {
      camera.position.set(3.4 * distScale, 0.9 * distScale, 2.2 * distScale);
    } else if (isCastleInterior) {
      camera.position.set(1.6, 2.9, 12.6);
    } else if (isCastleTown) {
      camera.position.set(2.4, 5.8, 17.2);
    } else if (isFork) {
      camera.position.set(11.5, 9.2, 18.5);
    } else {
      camera.position.set(1.8 * distScale, 2.0 * distScale, 3.8 * distScale);
    }
  } else if (preset === 'topdown') {
    if (isFork) {
      camera.position.set(0, 21.0, 14.5);
    } else {
      camera.position.set(0, 5.2 * distScale, 3.4 * distScale);
    }
  } else if (preset === 'side') {
    if (isFork) {
      camera.position.set(22.0, 7.2, 0.5);
    } else {
      camera.position.set(4.2 * distScale, 1.5 * distScale, 0.2);
    }
  } else if (preset === 'back') {
    if (isCastleInterior) {
      camera.position.set(-1.6, 2.9, -12.6);
    } else if (isCastleTown) {
      camera.position.set(-2.4, 5.8, -17.2);
    } else if (isFork) {
      camera.position.set(-10.5, 8.8, -18.5);
    } else {
      camera.position.set(-1.4 * distScale, 1.8 * distScale, -3.8 * distScale);
    }
  }
  controls.update();
}

function updateWireframe() {
  for (const m of [
    playerModel,
    goblinModel,
    redGoblinModel,
    armoredGoblinModel,
    eliteArmoredGoblinModel,
    archerGoblinModel,
    trollModel,
    bolganModel,
    filikModel,
    oriannaModel,
    deadSoldierAModel,
    deadSoldierBModel,
    deadScoutAModel,
    deadScoutBModel,
    chestModel ? { root: chestModel.group } : null,
    bonfireModel ? { root: bonfireModel.group } : null,
    campBonfireModel ? { root: campBonfireModel.group } : null,
    cityWallModel,
    bridgeModel,
    castleGateModel,
    castleTownFullModel,
    castleTownBlockedModel,
    castleInteriorModel,
    cityForkModel,
    castleForkModel,
    throneRoomDoorModel,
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

const ANIM_DEFS = {
  idle: 'Idle',
  walk: 'Walk / Run',
  run: 'Run',
  attack: 'Attack',
  cast: 'Cast Spell',
  dodge: 'Dodge',
  dash: 'Dash',
  recoil: 'Clash Recoil',
  leap: 'Leap Strike',
  dashAttack: 'Dash Attack',
  evade: 'Evade Jump',
  block: 'Shield Block',
  cheer: 'Cheer',
  trollDoubleSlam: 'Double Slam',
  trollJumpSlam: 'Jump Slam',
  trollWideArc: 'Wide Arc',
  chestClosed: 'Closed',
  chestOpen: 'Open',
  fireIgnited: 'Ignited',
  doorClosed: 'Closed',
  doorOpen: 'Open (North)',
  doorAuto: 'Auto Cycle',
  stagger: 'Stagger',
  stunned: 'Stunned',
  death: 'Death',
};

const MODEL_ANIMATIONS = {
  all: [
    'idle',
    'walk',
    'run',
    'attack',
    'cast',
    'dodge',
    'dash',
    'recoil',
    'leap',
    'evade',
    'block',
    'cheer',
    'trollDoubleSlam',
    'trollJumpSlam',
    'trollWideArc',
    'stagger',
    'stunned',
    'death',
  ],
  player: ['idle', 'walk', 'attack', 'dash', 'recoil', 'death'],
  goblin: ['idle', 'walk', 'attack', 'cheer', 'stagger', 'stunned', 'death'],
  redGoblin: ['idle', 'walk', 'attack', 'leap', 'evade', 'cheer', 'stagger', 'stunned', 'death'],
  armoredGoblin: [
    'idle',
    'walk',
    'attack',
    'leap',
    'evade',
    'block',
    'cheer',
    'stagger',
    'stunned',
    'death',
  ],
  eliteArmoredGoblin: [
    'idle',
    'walk',
    'attack',
    'dashAttack',
    'evade',
    'block',
    'stagger',
    'stunned',
    'death',
  ],
  archerGoblin: ['idle', 'walk', 'attack', 'stagger', 'stunned', 'death'],
  troll: [
    'idle',
    'walk',
    'trollDoubleSlam',
    'trollJumpSlam',
    'trollWideArc',
    'stagger',
    'stunned',
    'death',
  ],
  bolgan: ['idle'],
  filik: FILIK_ANIMATIONS,
  orianna: ORIANNA_ANIMATIONS,
  deadSoldierA: ['idle'],
  deadSoldierB: ['idle'],
  deadScoutA: ['idle'],
  deadScoutB: ['idle'],
  chest: ['chestClosed', 'chestOpen'],
  bonfire: ['idle', 'fireIgnited'],
  campFire: ['idle'],
  cityWall: ['idle'],
  bridge: ['idle'],
  castleGate: ['idle'],
  castleTownFull: ['idle'],
  castleTownBlocked: ['idle'],
  castleInterior: ['idle'],
  cityFork: ['idle'],
  castleFork: ['idle'],
  throneRoomDoor: ['doorAuto', 'doorClosed', 'doorOpen'],
};

const TROLL_DEFAULT_RIGHT_ELBOW = { x: -0.36, y: 0, z: 0.52 };
const TROLL_DEFAULT_CLUB = { x: Math.PI * 0.42, y: 0, z: 0.14 };

function resetModelPoses() {
  if (playerModel) {
    playerModel.body.position.set(0, 0, 0);
    playerModel.body.rotation.set(0, 0, 0);
    playerModel.hips?.position.set(0, 0.59, 0);
    playerModel.hips?.rotation.set(0, 0, 0);
    playerModel.spinePivot?.rotation.set(0, 0, 0);
    playerModel.upperBody.position.set(0, 0, 0);
    playerModel.upperBody.rotation.set(0, 0, 0);
    playerModel.neckPivot?.rotation.set(0, 0, 0);
    playerModel.head?.rotation.set(0, 0, 0);
    playerModel.leftPauldron.position.y = 0.855;
    playerModel.rightPauldron.position.y = 0.855;
    playerModel.leftPauldron.rotation.set(0, 0, 0.34);
    playerModel.rightPauldron.rotation.set(0, 0, -0.34);
    playerModel.leftLegPivot.rotation.set(0, 0, 0);
    playerModel.rightLegPivot.rotation.set(0, 0, 0);
    playerModel.leftKneePivot?.rotation.set(0, 0, 0);
    playerModel.rightKneePivot?.rotation.set(0, 0, 0);
    playerModel.leftArmPivot.rotation.set(0, 0, 0);
    playerModel.leftArmPivot.scale.set(1, 1, 1);
    playerModel.rightArmPivot.rotation.set(0, 0, 0);
    playerModel.rightArmPivot.scale.set(1, 1, 1);
    playerModel.leftElbowPivot?.rotation.set(0, 0, 0);
    playerModel.rightElbowPivot?.rotation.set(0, 0, 0);
    playerModel.cloakPivot.rotation.set(0.14, 0, 0);
    playerModel.lanternPivot.rotation.set(0, 0, 0);
    playerModel.swordSwingPivot.rotation.set(0, 0.24, 0);
    playerModel.sword.position.set(0, -0.06, 0.25);
    playerModel.sword.rotation.set(0.24, 0, -0.1);
    playerModel.shadowDisc.position.set(0, 0.02, 0);
    playerModel.shadowDisc.scale.set(1, 1, 1);
    playerModel.arcMat.opacity = 0;
  }

  const goblinSpecs = [
    [goblinModel, 0xffa62b],
    [redGoblinModel, 0xff4524],
    [armoredGoblinModel, 0xff4524],
    [eliteArmoredGoblinModel, 0xffb336],
    [archerGoblinModel, 0xd9ff42],
  ];
  for (const [g, eyeHex] of goblinSpecs) {
    if (!g) continue;
    g.body.position.set(0, 0, 0);
    g.body.rotation.set(0, 0, 0);
    g.pelvis?.position.set(0, g === eliteArmoredGoblinModel ? 0.59 : 0.36, 0);
    g.pelvis?.rotation.set(0, 0, 0);
    g.spine?.rotation.set(0, 0, 0);
    g.head?.rotation.set(0, 0, 0);
    g.leftLegPivot.rotation.set(0, 0, 0);
    g.rightLegPivot.rotation.set(0, 0, 0);
    g.leftKneePivot?.rotation.set(0, 0, 0);
    g.rightKneePivot?.rotation.set(0, 0, 0);
    g.leftArmPivot.rotation.set(0, 0, 0);
    g.weaponPivot.rotation.set(0, 0, 0);
    g.leftElbowPivot?.rotation.set(-0.58, 0, 0);
    g.rightElbowPivot?.rotation.set(-0.95, 0, 0);
    g.shadowDisc.position.set(0, 0.02, 0);
    g.shadowDisc.scale.set(1, 1, 1);
    g.eyeMat.color.setHex(eyeHex);
    g.setArrowNocked?.(false, 0);
  }

  if (trollModel) {
    trollModel.body.position.set(0, 0.02, 0);
    trollModel.body.rotation.set(0, 0, 0);
    trollModel.pelvisPivot?.rotation.set(0, 0, 0);
    trollModel.upperBody.position.set(0, 0.16, 0);
    trollModel.upperBody.rotation.set(0, 0, 0);
    trollModel.chestPivot?.rotation.set(0, 0, 0);
    trollModel.neckPivot?.rotation.set(0, 0, 0);
    trollModel.head.rotation.set(0, 0, 0);
    trollModel.leftLegPivot.rotation.set(0, 0, 0);
    trollModel.rightLegPivot.rotation.set(0, 0, 0);
    trollModel.leftKneePivot?.rotation.set(0, 0, 0);
    trollModel.rightKneePivot?.rotation.set(0, 0, 0);
    trollModel.leftArmPivot.rotation.set(-0.26, 0, 0.16);
    trollModel.weaponPivot.rotation.set(-0.34, 0, -0.14);
    trollModel.leftElbowPivot?.rotation.set(-0.22, 0, -0.52);
    trollModel.rightElbowPivot.rotation.set(
      TROLL_DEFAULT_RIGHT_ELBOW.x,
      TROLL_DEFAULT_RIGHT_ELBOW.y,
      TROLL_DEFAULT_RIGHT_ELBOW.z
    );
    trollModel.club.rotation.set(
      TROLL_DEFAULT_CLUB.x,
      TROLL_DEFAULT_CLUB.y,
      TROLL_DEFAULT_CLUB.z
    );
    trollModel.shadowDisc.position.set(0, 0.02, 0);
    trollModel.shadowDisc.scale.set(1, 1, 1);
    trollModel.eyeMat.color.setHex(0xa8e8ff);
  }
  if (filikModel) {
    animateFilik(filikModel, 'idle', 0);
  }
  if (oriannaModel) {
    animateOrianna(oriannaModel, 'idle', 0);
  }
  lastTrollFxKey = '';
}

function animatePlayer(t) {
  let anim = activeAnim;
  if (!MODEL_ANIMATIONS.player.includes(anim)) {
    anim = 'idle';
  }

  // Restore non-death defaults cleanly before evaluating pose
  playerModel.sword.position.set(0, -0.06, 0.25);
  playerModel.shadowDisc.position.set(0, 0.002, 0);
  playerModel.arcMat.opacity = 0;

  if (anim === 'idle') {
    const breath = Math.sin(t * 2.8);
    playerModel.body.position.y = Math.max(0, breath * 0.012);
    playerModel.body.rotation.x = 0;
    playerModel.hips?.rotation.set(0, 0, Math.sin(t * 1.4) * 0.015);
    playerModel.spinePivot?.rotation.set(breath * 0.022, 0, -Math.sin(t * 1.4) * 0.012);
    playerModel.upperBody.position.y = 0;
    playerModel.upperBody.rotation.set(0, 0, 0);
    playerModel.neckPivot?.rotation.set(-breath * 0.014, 0, 0);
    playerModel.leftPauldron.position.y = 0.855;
    playerModel.rightPauldron.position.y = 0.855;
    playerModel.leftPauldron.rotation.set(0, 0, 0.34);
    playerModel.rightPauldron.rotation.set(0, 0, -0.34);
    playerModel.leftLegPivot.rotation.x = 0;
    playerModel.rightLegPivot.rotation.x = 0;
    playerModel.leftKneePivot?.rotation.set(0.06, 0, 0);
    playerModel.rightKneePivot?.rotation.set(0.06, 0, 0);
    playerModel.cloakPivot.rotation.x = 0.14 + Math.sin(t * 2.5) * 0.05;
    playerModel.lanternPivot.rotation.set(Math.sin(t * 2.2) * 0.03, 0, 0.04);
    playerModel.swordSwingPivot.rotation.set(Math.sin(t * 1.9) * 0.025, 0.24 + Math.sin(t * 2.0) * 0.04, 0);
    playerModel.sword.rotation.set(0.24 + Math.sin(t * 1.9) * 0.02, 0, -0.1);
  } else if (anim === 'walk') {
    const stride = t * 8.8;
    const pPhase = stride - 1.1;
    const bounce = Math.abs(Math.sin(pPhase)) * 0.068;
    const sway = Math.sin(pPhase) * 0.022;
    const s = Math.sin(stride);
    const leftSwing = Math.max(0, s);
    const rightSwing = Math.max(0, -s);
    playerModel.body.position.y = Math.abs(s) * 0.055;
    playerModel.body.rotation.x = 0.14;
    playerModel.hips?.rotation.set(0, -s * 0.12, s * 0.04);
    playerModel.spinePivot?.rotation.set(0.04, s * 0.18, -s * 0.035);
    playerModel.upperBody.position.y = Math.abs(Math.sin(stride - 0.38)) * 0.095;
    playerModel.upperBody.rotation.set(0, 0, 0);
    playerModel.neckPivot?.rotation.set(-0.08, -s * 0.08, 0);
    playerModel.leftPauldron.position.y = 0.855 + bounce;
    playerModel.rightPauldron.position.y = 0.855 + bounce;
    playerModel.leftPauldron.rotation.set(0, 0, 0.34);
    playerModel.rightPauldron.rotation.set(0, 0, -0.34);
    playerModel.leftLegPivot.rotation.x = s * 0.62;
    playerModel.rightLegPivot.rotation.x = -s * 0.62;
    playerModel.leftKneePivot?.rotation.set(0.12 + leftSwing * 0.62, 0, 0);
    playerModel.rightKneePivot?.rotation.set(0.12 + rightSwing * 0.62, 0, 0);
    playerModel.cloakPivot.rotation.x = 0.68 + Math.sin(stride * 2) * 0.08;
    playerModel.lanternPivot.rotation.set(s * 0.18, 0, Math.cos(stride * 0.5) * 0.1);
    playerModel.swordSwingPivot.rotation.set(0.04, 0.22, 0);
    playerModel.sword.rotation.set(0.26, 0, -0.1);
  } else if (anim === 'attack') {
    const cycle = t % 0.85;
    const dir = Math.floor(t / 0.85) % 2 === 0 ? 1 : -1;
    const p = Math.min(1, cycle / 0.34);
    let eased;
    if (p < 0.16) {
      eased = -(p / 0.16) * 0.1;
    } else {
      const u = Math.min(1, (p - 0.16) / 0.68);
      eased = -0.1 + 1.1 * (1 - Math.pow(1 - u, 3));
    }
    const swingNorm = (eased + 0.1) / 1.1;
    const upperTwist = (-0.28 + 0.62 * swingNorm) * dir;
    const arcLift = Math.sin(p * Math.PI) * 0.14;
    playerModel.body.position.y = 0.02;
    playerModel.body.rotation.x = 0.14;
    playerModel.upperBody.position.y = 0;
    playerModel.upperBody.rotation.set(0.06 + Math.sin(p * Math.PI) * 0.18, upperTwist, 0);
    playerModel.leftPauldron.position.y = 0.855;
    playerModel.rightPauldron.position.y = 0.855;
    playerModel.leftPauldron.rotation.set(-upperTwist * 0.65, 0, 0.34 + arcLift * (dir > 0 ? 1 : 0.45));
    playerModel.rightPauldron.rotation.set(upperTwist * 0.65, 0, -0.34 - arcLift * (dir < 0 ? 1 : 0.45));
    playerModel.leftLegPivot.rotation.x = -0.25 * dir;
    playerModel.rightLegPivot.rotation.x = 0.25 * dir;
    playerModel.cloakPivot.rotation.x = 0.32;
    playerModel.swordSwingPivot.rotation.set(
      -0.08 + Math.sin(p * Math.PI) * 0.18,
      (-1.28 + 2.52 * eased) * dir,
      -0.12 * dir * (1 - p * 0.5)
    );
    playerModel.sword.rotation.set(Math.PI / 2, 0, 0);
    const arcAlpha =
      cycle >= 0.34 || p < 0.16
        ? 0
        : p < 0.32
          ? ((p - 0.16) / 0.16) * 0.82
          : Math.max(0, (1 - (p - 0.32) / 0.68) * 0.82);
    playerModel.arcMat.opacity = arcAlpha;
    playerModel.slashPivot.scale.set(dir, 1, 0.94 + Math.max(0, eased) * 0.12);
    playerModel.slashPivot.rotation.z = 0.15 * dir;
    playerModel.slashPivot.rotation.y = (eased - 0.62) * 0.52 * dir;
  } else if (anim === 'dash') {
    const p = (t * 2.2) % 1;
    const pulse = Math.sin(p * Math.PI);
    playerModel.body.position.y = 0.06 + pulse * 0.04;
    playerModel.body.rotation.x = 0.34;
    playerModel.upperBody.position.y = 0;
    playerModel.upperBody.rotation.set(0.08, 0, 0);
    playerModel.leftPauldron.position.y = 0.875;
    playerModel.rightPauldron.position.y = 0.875;
    playerModel.leftPauldron.rotation.set(0, 0, 0.34);
    playerModel.rightPauldron.rotation.set(0, 0, -0.34);
    playerModel.leftLegPivot.rotation.x = -0.65;
    playerModel.rightLegPivot.rotation.x = 0.55;
    playerModel.cloakPivot.rotation.x = 0.85 + pulse * 0.12;
    playerModel.lanternPivot.rotation.set(-0.45, 0, 0.04);
    playerModel.swordSwingPivot.rotation.set(0.08, 0.35, 0);
    playerModel.sword.rotation.set(0.32, 0, -0.1);
  } else if (anim === 'recoil') {
    const p = (t % 0.75) / 0.75;
    const kick = p < 0.35 ? Math.sin((p / 0.35) * Math.PI) : 0;
    playerModel.body.position.y = 0.03 * kick;
    playerModel.body.rotation.x = -0.34 * kick;
    playerModel.upperBody.position.y = 0;
    playerModel.upperBody.rotation.set(0, -0.22 * kick, 0);
    playerModel.leftPauldron.position.y = 0.855;
    playerModel.rightPauldron.position.y = 0.855;
    playerModel.leftLegPivot.rotation.x = 0.15 * kick;
    playerModel.rightLegPivot.rotation.x = -0.15 * kick;
    playerModel.cloakPivot.rotation.x = 0.14;
    playerModel.swordSwingPivot.rotation.set(-0.38 * kick, -0.85 * kick + 0.24 * (1 - kick), 0);
    playerModel.sword.rotation.set(0.45 * kick + 0.24 * (1 - kick), 0, -0.1);
  } else if (anim === 'death') {
    const k = Math.min(1, t / 0.55);
    const ease = 1 - Math.pow(1 - k, 3);
    playerModel.body.rotation.x = -1.57 * ease;
    playerModel.body.position.y = 0.24 * ease;
    playerModel.hips?.rotation.set(0, 0, 0);
    playerModel.spinePivot?.rotation.set(0, 0, 0);
    playerModel.upperBody.position.y = 0;
    playerModel.upperBody.rotation.set(0, 0, 0);
    playerModel.neckPivot?.rotation.set(0, 0.18 * ease, 0);
    playerModel.leftLegPivot.rotation.x = 0.04 * ease;
    playerModel.rightLegPivot.rotation.x = 0.08 * ease;
    playerModel.leftKneePivot?.rotation.set(0.10 * ease, 0, 0);
    playerModel.rightKneePivot?.rotation.set(0.16 * ease, 0, 0);
    playerModel.leftArmPivot.rotation.set(0.62 * ease, 0, (-Math.PI / 2 + 0.35) * ease);
    playerModel.leftArmPivot.scale.set(1, 1, 1);
    playerModel.rightArmPivot.rotation.set(0.62 * ease, 0, (Math.PI / 2 - 0.30) * ease);
    playerModel.rightArmPivot.scale.set(1, 1, 1);
    playerModel.leftElbowPivot?.rotation.set(-0.02 * ease, 0, 0);
    playerModel.rightElbowPivot?.rotation.set(-0.02 * ease, 0, 0);
    playerModel.swordSwingPivot.rotation.set(0, 0.24 * (1 - ease), 0);
    playerModel.sword.position.set(0.86 * ease, -0.06 - 0.02 * ease, 0.25 - 0.61 * ease);
    playerModel.sword.rotation.set(0.24 * (1 - ease), 0, -0.1 - 0.12 * ease);
    playerModel.shadowDisc.position.z = -0.62 * ease;
    return;
  }
  playerModel.syncArms();
}

function animateMeleeGoblin(g, variant, t) {
  const baseEye = variant === 'normal' ? 0xffa62b : 0xff4524;
  let anim = activeAnim;
  const supported =
    variant === 'armored'
      ? MODEL_ANIMATIONS.armoredGoblin
      : variant === 'red'
        ? MODEL_ANIMATIONS.redGoblin
        : MODEL_ANIMATIONS.goblin;
  if (!supported.includes(anim)) {
    anim = 'idle';
  }

  g.body.rotation.z = 0;
  g.shadowDisc.position.z = 0;
  g.leftArmPivot.rotation.z = 0;
  g.weaponPivot.rotation.z = 0;
  g.rightHandPivot.rotation.set(0, 0, 0);
  g.eyeMat.color.setHex(baseEye);

  if (anim === 'idle') {
    const breath = Math.sin(t * 3.1);
    g.body.position.y = breath * 0.022;
    g.body.rotation.x = 0.02;
    g.pelvis.position.y = 0.35 + breath * 0.01;
    g.pelvis.rotation.set(0.06, 0, 0);
    g.spine.rotation.set(0.11 + breath * 0.035, 0, 0);
    g.head.rotation.set(-0.08 - breath * 0.02, 0, 0);
    g.leftLegPivot.rotation.x = -0.10;
    g.rightLegPivot.rotation.x = -0.08;
    g.leftKneePivot.rotation.x = 0.22 - breath * 0.03;
    g.rightKneePivot.rotation.x = 0.18 - breath * 0.03;
    g.leftArmPivot.rotation.set(variant === 'armored' ? -0.26 : -0.12 + breath * 0.04, variant === 'armored' ? 0.22 : 0, 0);
    g.leftElbowPivot.rotation.x = variant === 'armored' ? -0.98 : -0.58 - breath * 0.05;
    g.weaponPivot.rotation.set(-0.10 + Math.sin(t * 2.4) * 0.07, -0.32, 0);
    g.rightElbowPivot.rotation.x = -0.95 - breath * 0.06;
  } else if (anim === 'walk') {
    const stride = t * 15.5;
    const s = Math.sin(stride);
    const c = Math.cos(stride);
    g.body.position.y = Math.abs(s) * 0.095;
    g.body.rotation.x = 0.08;
    g.pelvis.position.y = 0.35 - Math.abs(c) * 0.015;
    g.pelvis.rotation.set(0.08, s * 0.16, c * 0.05);
    g.spine.rotation.set(0.20 + Math.abs(s) * 0.05, -s * 0.22, -c * 0.06);
    g.head.rotation.set(-0.22, s * 0.12, c * 0.03);
    g.leftLegPivot.rotation.x = s * 0.68;
    g.rightLegPivot.rotation.x = -s * 0.68;
    g.leftKneePivot.rotation.x = 0.18 + Math.max(0, -s) * 0.85;
    g.rightKneePivot.rotation.x = 0.18 + Math.max(0, s) * 0.85;
    g.leftArmPivot.rotation.set(variant === 'armored' ? -0.26 : -s * 0.52, variant === 'armored' ? 0.22 : 0, 0);
    g.leftElbowPivot.rotation.x = variant === 'armored' ? -0.98 : -0.68 - Math.max(0, s) * 0.42;
    g.weaponPivot.rotation.set(s * 0.28, -0.25, 0);
    g.rightElbowPivot.rotation.x = -0.95 - Math.max(0, -s) * 0.28;
  } else if (anim === 'attack') {
    const cycle = t % 0.9;
    if (cycle < 0.3) {
      const p = cycle / 0.3;
      const ease = 1 - Math.pow(1 - Math.min(1, p * 1.45), 2);
      const tremble = Math.sin(t * 42) * 0.04 * p;
      g.body.position.y = 0;
      g.body.rotation.x = -0.06 * ease;
      g.body.rotation.z = tremble * 0.4;
      g.pelvis.position.y = 0.36 - 0.025 * ease;
      g.pelvis.rotation.set(0.06 * ease, -0.14 * ease, 0);
      g.spine.rotation.set(-0.28 * ease + tremble * 0.5, -0.44 * ease, -0.1 * ease);
      g.head.rotation.set(0.22 * ease, 0.38 * ease, 0.06 * ease);
      g.leftLegPivot.rotation.x = -0.26 * ease;
      g.rightLegPivot.rotation.x = 0.16 * ease;
      g.leftKneePivot.rotation.x = 0.42 * ease;
      g.rightKneePivot.rotation.x = 0.24 * ease;
      g.leftArmPivot.rotation.set(-0.28 * ease, variant === 'armored' ? 0.22 : 0, 0);
      g.leftElbowPivot.rotation.x = variant === 'armored' ? -0.98 : -0.92;
      g.weaponPivot.rotation.set(-2.05 * ease + tremble, -0.35 * ease, 0);
      g.rightElbowPivot.rotation.x = -0.95 - 0.35 * ease;
      g.eyeMat.color.setHex(p > 0.7 ? 0xffdf7a : 0xff5a24);
    } else if (cycle < 0.56) {
      const p = (cycle - 0.3) / 0.26;
      const chop = 1 - Math.pow(1 - p, 2);
      const whipArc = Math.sin(p * Math.PI);
      g.body.position.y = 0;
      g.body.rotation.x = -0.04 + 0.16 * whipArc;
      g.pelvis.position.y = 0.36 - 0.02 * whipArc;
      g.pelvis.rotation.set(0.08 * whipArc, -0.10 * chop, 0);
      g.spine.rotation.set(-0.28 + 0.62 * chop, -0.44 + 0.22 * chop, 0.10 * whipArc);
      g.head.rotation.set(0.22 - 0.34 * whipArc, 0.18 * chop, 0);
      g.leftLegPivot.rotation.x = -0.34 * chop;
      g.rightLegPivot.rotation.x = 0.24 * chop;
      g.leftKneePivot.rotation.x = 0.48 * chop;
      g.rightKneePivot.rotation.x = 0.2 * chop;
      g.leftArmPivot.rotation.set(0.22 * chop, variant === 'armored' ? 0.22 : 0, 0);
      g.leftElbowPivot.rotation.x = variant === 'armored' ? -0.98 : -0.68;
      g.weaponPivot.rotation.set(-2.05 + chop * 1.53, -0.25 + chop * 0.40, 0);
      g.rightElbowPivot.rotation.x = -1.30 + chop * 1.18;
      g.rightHandPivot.rotation.x = chop * 0.35;
      g.eyeMat.color.setHex(0xff3b24);
    } else {
      const u = (cycle - 0.56) / 0.34;
      g.body.position.y = 0;
      g.body.rotation.x = 0.02 * u;
      g.pelvis.position.y = 0.36;
      g.pelvis.rotation.set(0, -0.10 * (1 - u), 0);
      g.spine.rotation.set(0.34 * (1 - u) + 0.10 * u, -0.22 * (1 - u), 0);
      g.head.rotation.set(-0.12 * (1 - u), 0.18 * (1 - u), 0);
      g.leftLegPivot.rotation.x = -0.34 * (1 - u);
      g.rightLegPivot.rotation.x = 0.24 * (1 - u);
      g.leftKneePivot.rotation.x = 0.48 * (1 - u) + 0.18 * u;
      g.rightKneePivot.rotation.x = 0.20 * (1 - u) + 0.18 * u;
      g.weaponPivot.rotation.set(-0.52 * (1 - u), 0.15 * (1 - u) - 0.32 * u, 0);
      g.rightElbowPivot.rotation.x = -0.12 * (1 - u) - 0.95 * u;
      g.rightHandPivot.rotation.x = 0.35 * (1 - u);
    }
  } else if (anim === 'leap') {
    const cycle = t % 1.05;
    if (cycle < 0.36) {
      const p = cycle / 0.36;
      const ease = 1 - Math.pow(1 - Math.min(1, p * 1.4), 2);
      g.body.position.y = -0.04 * ease;
      g.body.rotation.x = 0.08 * ease;
      g.pelvis.position.y = 0.36 - 0.02 * ease;
      g.spine.rotation.set(0.24 * ease, -0.38 * ease, -0.08 * ease);
      g.head.rotation.set(-0.32 * ease, 0.35 * ease, 0);
      g.leftLegPivot.rotation.x = -0.48 * ease;
      g.rightLegPivot.rotation.x = -0.38 * ease;
      g.leftKneePivot.rotation.x = 0.85 * ease;
      g.rightKneePivot.rotation.x = 0.72 * ease;
      g.weaponPivot.rotation.set(-2.15 * ease, -0.35 * ease, 0);
      g.rightElbowPivot.rotation.x = -0.95 - 0.35 * ease;
      g.rightHandPivot.rotation.x = 0;
      g.eyeMat.color.setHex(0xffdf7a);
    } else if (cycle < 0.68) {
      const p = (cycle - 0.36) / 0.32;
      const chop = 1 - Math.pow(1 - p, 2);
      const arc = Math.sin(p * Math.PI);
      g.body.position.y = arc * 0.72;
      g.body.rotation.x = 0.22 * arc;
      g.pelvis.position.y = 0.36;
      g.spine.rotation.set(0.12 + 0.38 * chop, -0.38 + 0.18 * chop, 0.1 * arc);
      g.head.rotation.set(-0.28 * arc, 0.18 * chop, 0);
      g.leftLegPivot.rotation.x = -0.55 * arc;
      g.rightLegPivot.rotation.x = 0.25 * arc;
      g.leftKneePivot.rotation.x = 0.9 * arc;
      g.rightKneePivot.rotation.x = 0.45 * arc;
      g.weaponPivot.rotation.set(-2.15 + chop * 1.47, -0.25 + chop * 0.45, 0);
      g.rightElbowPivot.rotation.x = -1.30 + chop * 1.18;
      g.rightHandPivot.rotation.x = chop * 0.35;
      g.eyeMat.color.setHex(0xff2a1a);
    } else {
      const u = (cycle - 0.68) / 0.37;
      g.body.position.y = 0;
      g.body.rotation.x = 0.04 * u;
      g.pelvis.position.y = 0.36;
      g.spine.rotation.set(0.50 * (1 - u) + 0.10 * u, -0.20 * (1 - u), 0);
      g.head.rotation.set(0, 0.18 * (1 - u), 0);
      g.leftLegPivot.rotation.x = 0;
      g.rightLegPivot.rotation.x = 0;
      g.leftKneePivot.rotation.x = 0.18 * u;
      g.rightKneePivot.rotation.x = 0.18 * u;
      g.weaponPivot.rotation.set(-0.68 * (1 - u), 0.20 * (1 - u) - 0.32 * u, 0);
      g.rightElbowPivot.rotation.x = -0.12 * (1 - u) - 0.95 * u;
      g.rightHandPivot.rotation.x = 0.35 * (1 - u);
    }
  } else if (anim === 'evade') {
    const cycle = t % 0.7;
    if (cycle < 0.28) {
      const p = cycle / 0.28;
      g.body.position.y = Math.sin(p * Math.PI) * 0.48;
      g.body.rotation.x = -0.18;
      g.leftLegPivot.rotation.x = -0.45;
      g.rightLegPivot.rotation.x = -0.35;
      g.leftKneePivot.rotation.x = 0.85;
      g.rightKneePivot.rotation.x = 0.72;
      g.weaponPivot.rotation.set(-0.4, -0.25, 0);
      g.rightElbowPivot.rotation.x = -1.25;
    } else {
      g.body.position.y = 0;
      g.body.rotation.x = 0.05;
      g.leftLegPivot.rotation.x = 0;
      g.rightLegPivot.rotation.x = 0;
      g.leftKneePivot.rotation.x = 0.18;
      g.rightKneePivot.rotation.x = 0.18;
      g.weaponPivot.rotation.set(0, -0.32, 0);
      g.rightElbowPivot.rotation.x = -0.95;
    }
  } else if (anim === 'block') {
    const pulse = (t % 0.85) < 0.4 ? 1 : 0;
    g.body.position.y = pulse ? -0.02 : Math.sin(t * 3.1) * 0.02;
    g.body.rotation.x = pulse ? -0.12 : 0.04;
    g.leftLegPivot.rotation.x = 0;
    g.rightLegPivot.rotation.x = 0;
    g.leftArmPivot.rotation.set(pulse ? -0.85 : -0.24, pulse ? 0.52 : 0.22, 0);
    g.leftElbowPivot.rotation.x = pulse ? -1.35 : -0.98;
    g.weaponPivot.rotation.set(pulse ? -0.35 : 0, -0.32, 0);
    g.rightElbowPivot.rotation.x = -0.95;
  } else if (anim === 'cheer') {
    const p = (t % 1.35) / 1.14;
    const hop = p < 1 ? Math.abs(Math.sin(p * 3 * Math.PI)) : 0;
    g.body.position.y = hop * 0.38;
    g.body.rotation.x = -0.06 * hop;
    g.leftLegPivot.rotation.x = -0.25 * hop;
    g.rightLegPivot.rotation.x = -0.25 * hop;
    g.leftKneePivot.rotation.x = 0.65 * hop;
    g.rightKneePivot.rotation.x = 0.65 * hop;
    g.leftArmPivot.rotation.set(-1.15 - 0.35 * hop, 0, 0);
    g.leftElbowPivot.rotation.x = -0.85 + 0.35 * hop;
    g.weaponPivot.rotation.set(-1.05 - 0.35 * hop, -0.2, 0);
    g.rightElbowPivot.rotation.x = -0.85 + 0.35 * hop;
    g.eyeMat.color.setHex(0xffc94d);
  } else if (anim === 'stagger') {
    const kick = (t % 0.65) < 0.22 ? 1 : 0;
    g.body.position.y = 0;
    g.body.rotation.x = kick ? -0.18 : 0.04;
    g.spine.rotation.set(kick ? -0.28 : 0.08, 0, 0);
    g.head.rotation.set(kick ? -0.24 : -0.06, 0, 0);
    g.leftLegPivot.rotation.x = kick ? -0.18 : 0;
    g.rightLegPivot.rotation.x = kick ? 0.12 : 0;
    g.leftKneePivot.rotation.x = kick ? 0.38 : 0.18;
    g.rightKneePivot.rotation.x = kick ? 0.28 : 0.18;
    g.weaponPivot.rotation.set(kick ? -0.55 : 0, -0.32, 0);
    g.rightElbowPivot.rotation.x = kick ? -1.25 : -0.95;
  } else if (anim === 'stunned') {
    const sway = Math.sin(t * 4.5);
    const throb = Math.abs(sway) * 0.03;
    g.body.position.y = 0;
    g.body.rotation.x = 0.04;
    g.body.rotation.z = 0;
    g.pelvis.position.y = 0.35;
    g.pelvis.rotation.set(0.08, 0, 0);
    g.spine.rotation.set(0.42 + throb, sway * 0.12, sway * 0.08);
    g.head.rotation.set(0.28 + throb, -sway * 0.18, 0);
    g.leftLegPivot.rotation.x = -0.22;
    g.rightLegPivot.rotation.x = -0.20;
    g.leftKneePivot.rotation.x = 0.42;
    g.rightKneePivot.rotation.x = 0.40;
    g.leftArmPivot.rotation.set(-1.95 - sway * 0.04, 0.05 + sway * 0.03, 0.28);
    g.leftElbowPivot.rotation.x = -1.62 - sway * 0.06;
    g.weaponPivot.rotation.set(0.38, 0.16, 0);
    g.rightElbowPivot.rotation.x = -0.52;
    g.eyeMat.color.setHex(Math.sin(t * 8) > 0 ? 0xf5d66b : 0x5c5338);
  } else if (anim === 'death') {
    const k = Math.min(1, t / 0.45);
    const ease = 1 - Math.pow(1 - k, 3);
    g.body.rotation.x = -1.52 * ease;
    g.body.position.y = 0.2 * ease;
    g.pelvis.position.y = 0.36;
    g.leftLegPivot.rotation.x = -0.08 * ease;
    g.rightLegPivot.rotation.x = -0.04 * ease;
    g.leftKneePivot.rotation.x = 0.18 * ease;
    g.rightKneePivot.rotation.x = 0.12 * ease;
    g.leftArmPivot.rotation.set(0, 0, -0.28 * ease);
    g.leftElbowPivot.rotation.x = -0.32 * ease;
    g.weaponPivot.rotation.set(0, 1.42 * ease, 0);
    g.rightElbowPivot.rotation.x = -0.38 * ease;
    g.shadowDisc.position.z = -0.56 * ease;
    g.eyeMat.color.setHex(0x2b241c);
  }
}

function animateArcherGoblin(g, t) {
  let anim = activeAnim;
  if (!MODEL_ANIMATIONS.archerGoblin.includes(anim)) {
    anim = 'idle';
  }

  g.body.rotation.z = 0;
  g.shadowDisc.position.z = 0;
  g.leftArmPivot.rotation.order = 'XYZ';
  g.leftArmPivot.rotation.z = 0;
  g.weaponPivot.rotation.order = 'XYZ';
  g.weaponPivot.rotation.z = 0;
  g.eyeMat.color.setHex(0xd9ff42);
  g.setArrowNocked(false, 0);

  if (anim === 'idle') {
    g.body.position.y = Math.sin(t * 2.9) * 0.025;
    g.body.rotation.x = 0.04;
    g.leftLegPivot.rotation.x = 0;
    g.rightLegPivot.rotation.x = 0;
    g.weaponPivot.rotation.set(Math.sin(t * 2.2) * 0.04, 0, 0);
    g.leftArmPivot.rotation.set(-0.25 + Math.sin(t * 2.0) * 0.04, 0, 0);
  } else if (anim === 'walk') {
    const stride = t * 12;
    g.body.position.y = Math.abs(Math.sin(stride)) * 0.08;
    g.body.rotation.x = 0.14;
    g.leftLegPivot.rotation.x = Math.sin(stride) * 0.65;
    g.rightLegPivot.rotation.x = -Math.sin(stride) * 0.65;
    g.weaponPivot.rotation.set(Math.sin(stride) * 0.12, 0, 0);
    g.leftArmPivot.rotation.set(-Math.sin(stride) * 0.3, 0, 0);
  } else if (anim === 'attack') {
    const cycle = t % 1.35;
    if (cycle < 1.0) {
      const p = cycle / 1.0;
      g.setArrowNocked(true, p);
      g.body.position.y = -0.02 * p;
      g.body.rotation.x = 0;
      g.pelvis.position.y = 0.35;
      g.spine.rotation.set(-0.08 * p, -0.32 * p, 0);
      g.head.rotation.set(0.06 * p, 0.44 * p, 0);
      g.leftLegPivot.rotation.x = -0.18 * p;
      g.rightLegPivot.rotation.x = 0.14 * p;
      g.leftKneePivot.rotation.x = 0.32 * p;
      g.rightKneePivot.rotation.x = 0.24 * p;
      const bowYaw = -(g.pelvis.rotation.y + g.spine.rotation.y);
      g.weaponPivot.rotation.order = 'YXZ';
      g.weaponPivot.rotation.set(-Math.PI / 2, bowYaw, 0);
      g.rightElbowPivot.rotation.x = -0.04;
      g.leftArmPivot.rotation.order = 'YXZ';
      g.leftArmPivot.rotation.set(-1.46 + 0.08 * p, 0.72 + 0.34 * p, 0);
      g.leftElbowPivot.rotation.x = -0.18 - 0.78 * p;
      g.eyeMat.color.setHex(p > 0.7 ? 0xffe67a : 0xd9ff42);
    } else {
      g.body.position.y = 0;
      g.body.rotation.x = 0.04;
      g.spine.rotation.set(0.08, 0, 0);
      g.head.rotation.set(-0.06, 0, 0);
      g.weaponPivot.rotation.order = 'XYZ';
      g.weaponPivot.rotation.set(0, 0, 0);
      g.rightElbowPivot.rotation.x = -0.95;
      g.leftArmPivot.rotation.order = 'XYZ';
      g.leftArmPivot.rotation.set(-0.25, 0, 0);
      g.leftElbowPivot.rotation.x = -0.58;
    }
  } else if (anim === 'stagger') {
    const kick = (t % 0.65) < 0.22 ? 1 : 0;
    g.body.position.y = 0;
    g.body.rotation.x = kick ? -0.18 : 0.04;
    g.spine.rotation.set(kick ? -0.28 : 0.08, 0, 0);
    g.leftLegPivot.rotation.x = 0;
    g.rightLegPivot.rotation.x = 0;
    g.weaponPivot.rotation.set(kick ? -0.35 : 0, 0, 0);
    g.leftArmPivot.rotation.set(-0.25, 0, 0);
  } else if (anim === 'stunned') {
    const sway = Math.sin(t * 4.5);
    const throb = Math.abs(sway) * 0.03;
    g.body.position.y = 0;
    g.body.rotation.x = 0.04;
    g.body.rotation.z = 0;
    g.pelvis.position.y = 0.35;
    g.pelvis.rotation.set(0.08, 0, 0);
    g.spine.rotation.set(0.42 + throb, sway * 0.12, sway * 0.08);
    g.head.rotation.set(0.28 + throb, -sway * 0.18, 0);
    g.leftLegPivot.rotation.x = -0.22;
    g.rightLegPivot.rotation.x = -0.20;
    g.leftKneePivot.rotation.x = 0.42;
    g.rightKneePivot.rotation.x = 0.40;
    g.leftArmPivot.rotation.set(-1.95 - sway * 0.04, 0.05 + sway * 0.03, 0.28);
    g.leftElbowPivot.rotation.x = -1.62 - sway * 0.06;
    g.weaponPivot.rotation.set(0.38, 0.16, 0);
    g.rightElbowPivot.rotation.x = -0.52;
    g.eyeMat.color.setHex(Math.sin(t * 8) > 0 ? 0xf5d66b : 0x5c5338);
  } else if (anim === 'death') {
    const k = Math.min(1, t / 0.45);
    const ease = 1 - Math.pow(1 - k, 3);
    g.body.rotation.x = -1.52 * ease;
    g.body.position.y = 0.2 * ease;
    g.leftLegPivot.rotation.x = 0;
    g.rightLegPivot.rotation.x = 0;
    g.leftArmPivot.rotation.set(0, 0, -0.28 * ease);
    g.weaponPivot.rotation.set(0, 1.42 * ease, 0);
    g.shadowDisc.position.z = -0.56 * ease;
    g.eyeMat.color.setHex(0x2b241c);
  }
}

function triggerTrollSandboxFx(key, fn) {
  if (!trollModel?.root.visible) return;
  if (lastTrollFxKey === key) return;
  lastTrollFxKey = key;
  fn();
}

function animateTroll(t) {
  let anim = activeAnim;
  if (anim === 'attack') {
    anim = 'trollDoubleSlam';
  } else if (!MODEL_ANIMATIONS.troll.includes(anim)) {
    anim = 'idle';
  }

  trollModel.body.rotation.z = 0;
  trollModel.shadowDisc.position.z = 0;
  trollModel.shadowDisc.scale.set(1, 1, 1);
  trollModel.eyeMat.color.setHex(0xa8e8ff);

  const tx = trollModel.root.position.x;
  const tz = trollModel.root.position.z;

  if (anim === 'idle') {
    const breath = Math.sin(t * 1.9);
    trollModel.body.position.y = 0.02 + breath * 0.02;
    trollModel.body.rotation.x = 0;
    trollModel.upperBody.position.y = 0.16;
    trollModel.upperBody.rotation.set(0.06 + breath * 0.025, 0, Math.sin(t * 0.95) * 0.02);
    trollModel.head.rotation.set(breath * 0.04, Math.sin(t * 1.1) * 0.07, 0);
    trollModel.leftLegPivot.rotation.x = 0;
    trollModel.rightLegPivot.rotation.x = 0;
    trollModel.leftArmPivot.rotation.set(-0.26 + Math.sin(t * 1.8) * 0.05, 0, 0.16);
    trollModel.weaponPivot.rotation.set(-0.34 - Math.sin(t * 1.8) * 0.05, 0, -0.14);
    trollModel.rightElbowPivot.rotation.set(TROLL_DEFAULT_RIGHT_ELBOW.x, 0, TROLL_DEFAULT_RIGHT_ELBOW.z);
    trollModel.club.rotation.set(TROLL_DEFAULT_CLUB.x, 0, TROLL_DEFAULT_CLUB.z);
  } else if (anim === 'walk') {
    // Contralateral gait: right leg forward -> left arm forward
    const stride = t * 4.6;
    const s = Math.sin(stride);
    const bob = Math.abs(s);
    trollModel.body.position.y = 0.04 + bob * 0.07;
    trollModel.body.rotation.x = 0;
    trollModel.upperBody.position.y = 0.16;
    trollModel.upperBody.rotation.set(0.14 + bob * 0.05, s * 0.09, s * 0.08);
    trollModel.head.rotation.set(-0.04, -s * 0.06, 0);
    trollModel.leftLegPivot.rotation.x = s * 0.42;
    trollModel.rightLegPivot.rotation.x = -s * 0.42;
    trollModel.leftArmPivot.rotation.set(-0.28 + s * 0.34, 0, 0.16);
    trollModel.weaponPivot.rotation.set(-0.36 - s * 0.28, 0, -0.14);
    trollModel.rightElbowPivot.rotation.set(TROLL_DEFAULT_RIGHT_ELBOW.x, 0, TROLL_DEFAULT_RIGHT_ELBOW.z);
    trollModel.club.rotation.set(TROLL_DEFAULT_CLUB.x, 0, TROLL_DEFAULT_CLUB.z);
  } else if (anim === 'trollDoubleSlam') {
    // Full 2-slam sequence (weapon arm only raises, zero ground clipping, earth bursts on both slams)
    const cycleLen = 2.2;
    const cycleIndex = Math.floor(t / cycleLen);
    const cycle = t % cycleLen;
    if (cycle < 0.68) {
      const p = cycle / 0.68;
      const ease = 1 - Math.pow(1 - Math.min(1, p * 1.25), 2);
      const tremble = Math.sin(t * 38) * 0.04 * p;
      trollModel.body.position.y = 0.02;
      trollModel.body.rotation.x = 0;
      trollModel.upperBody.position.y = 0.16;
      trollModel.upperBody.rotation.set(-0.32 * ease, -0.18 * ease, 0.06 * ease + tremble * 0.5);
      trollModel.head.rotation.set(-0.22 * ease, 0, 0);
      trollModel.leftLegPivot.rotation.x = -0.1 * ease;
      trollModel.rightLegPivot.rotation.x = 0.06 * ease;
      trollModel.leftArmPivot.rotation.set(-0.26 + 0.44 * ease, 0, 0.16 + 0.12 * ease);
      trollModel.weaponPivot.rotation.set(-0.34 - 2.31 * ease + tremble, 0, -0.14 + 0.06 * ease);
      trollModel.rightElbowPivot.rotation.set(
        TROLL_DEFAULT_RIGHT_ELBOW.x + 0.11 * ease,
        0,
        0.52 - 0.04 * ease
      );
      trollModel.club.rotation.set(TROLL_DEFAULT_CLUB.x + 1.53 * ease, 0, TROLL_DEFAULT_CLUB.z);
      trollModel.eyeMat.color.setHex(p > 0.65 ? 0xfff2a6 : 0x7fd8ff);
    } else if (cycle < 0.92) {
      const p = (cycle - 0.68) / 0.24;
      const slam = 1 - Math.pow(1 - p, 3);
      trollModel.body.position.y = 0.02;
      trollModel.body.rotation.x = 0;
      trollModel.upperBody.position.y = 0.16;
      trollModel.upperBody.rotation.set(-0.32 + 0.64 * slam, -0.18 + 0.4 * slam, 0.06 - 0.12 * slam);
      trollModel.head.rotation.set(-0.22 + 0.42 * slam, 0, 0);
      trollModel.leftLegPivot.rotation.x = -0.1 + 0.14 * slam;
      trollModel.rightLegPivot.rotation.x = 0.06 - 0.18 * slam;
      trollModel.leftArmPivot.rotation.set(0.18 + 0.16 * slam, 0, 0.28 + 0.04 * slam);
      trollModel.weaponPivot.rotation.set(-2.65 + 1.55 * slam, 0, -0.08);
      trollModel.rightElbowPivot.rotation.set(-0.25 + 0.07 * slam, 0, 0.48);
      trollModel.club.rotation.set(2.85 - 0.03 * slam, 0, TROLL_DEFAULT_CLUB.z);
      trollModel.eyeMat.color.setHex(0xffffff);
      if (p >= 0.56) {
        triggerTrollSandboxFx(`ds1_${cycleIndex}`, () => {
          effects.spawnGroundSlam(tx, tz + 1.85, 2.0, 0.9);
        });
      }
    } else if (cycle < 1.36) {
      const p = (cycle - 0.92) / 0.44;
      const raise = 1 - Math.pow(1 - p, 2);
      trollModel.body.position.y = 0.02;
      trollModel.body.rotation.x = 0;
      trollModel.upperBody.position.y = 0.16;
      trollModel.upperBody.rotation.set(0.32 - 0.68 * raise, 0.22 - 0.42 * raise, -0.06 + 0.14 * raise);
      trollModel.head.rotation.set(0.2 - 0.46 * raise, 0, 0);
      trollModel.leftLegPivot.rotation.x = 0.04 - 0.14 * raise;
      trollModel.rightLegPivot.rotation.x = -0.12 + 0.18 * raise;
      trollModel.leftArmPivot.rotation.set(0.34 - 0.16 * raise, 0, 0.32 - 0.04 * raise);
      trollModel.weaponPivot.rotation.set(-1.1 - 1.6 * raise, 0, -0.08);
      trollModel.rightElbowPivot.rotation.set(-0.18 - 0.07 * raise, 0, 0.48);
      trollModel.club.rotation.set(2.82 + 0.04 * raise, 0, TROLL_DEFAULT_CLUB.z);
      trollModel.eyeMat.color.setHex(p > 0.55 ? 0xfff2a6 : 0x7fd8ff);
    } else if (cycle < 1.64) {
      const p = (cycle - 1.36) / 0.28;
      const slam = 1 - Math.pow(1 - p, 3);
      trollModel.body.position.y = 0.02;
      trollModel.body.rotation.x = 0;
      trollModel.upperBody.position.y = 0.16;
      trollModel.upperBody.rotation.set(-0.36 + 0.7 * slam, -0.2 + 0.44 * slam, 0.08 - 0.16 * slam);
      trollModel.head.rotation.set(-0.26 + 0.48 * slam, 0, 0);
      trollModel.leftLegPivot.rotation.x = -0.1 + 0.14 * slam;
      trollModel.rightLegPivot.rotation.x = 0.06 - 0.18 * slam;
      trollModel.leftArmPivot.rotation.set(0.18 + 0.18 * slam, 0, 0.28 + 0.06 * slam);
      trollModel.weaponPivot.rotation.set(-2.7 + 1.6 * slam, 0, -0.08);
      trollModel.rightElbowPivot.rotation.set(-0.25 + 0.07 * slam, 0, 0.48);
      trollModel.club.rotation.set(2.86 - 0.04 * slam, 0, TROLL_DEFAULT_CLUB.z);
      trollModel.eyeMat.color.setHex(0xffffff);
      if (p >= 0.5) {
        triggerTrollSandboxFx(`ds2_${cycleIndex}`, () => {
          effects.spawnGroundSlam(tx, tz + 1.85, 2.2, 1.2);
        });
      }
    } else {
      const u = (cycle - 1.64) / 0.56;
      const rec = 1 - Math.pow(1 - u, 2);
      trollModel.body.position.y = 0.02;
      trollModel.body.rotation.x = 0;
      trollModel.upperBody.position.y = 0.16;
      trollModel.upperBody.rotation.set(0.34 * (1 - rec) + 0.06 * rec, 0.24 * (1 - rec), -0.08 * (1 - rec));
      trollModel.head.rotation.set(0.22 * (1 - rec), 0, 0);
      trollModel.leftLegPivot.rotation.x = 0.04 * (1 - rec);
      trollModel.rightLegPivot.rotation.x = -0.12 * (1 - rec);
      trollModel.leftArmPivot.rotation.set(0.36 * (1 - rec) - 0.26 * rec, 0, 0.34 * (1 - rec) + 0.16 * rec);
      trollModel.weaponPivot.rotation.set(-1.1 * (1 - rec) - 0.34 * rec, 0, -0.08 * (1 - rec) - 0.14 * rec);
      trollModel.rightElbowPivot.rotation.set(
        -0.18 * (1 - rec) + TROLL_DEFAULT_RIGHT_ELBOW.x * rec,
        0,
        0.48 * (1 - rec) + TROLL_DEFAULT_RIGHT_ELBOW.z * rec
      );
      trollModel.club.rotation.set(2.82 * (1 - rec) + TROLL_DEFAULT_CLUB.x * rec, 0, TROLL_DEFAULT_CLUB.z);
    }
  } else if (anim === 'trollJumpSlam') {
    // Windup crouch (0.78) -> slow airborne leap flipping onto back (1.15) -> stunned on back 3.0s -> stand up (0.65)
    const cycleLen = 5.58;
    const cycleIndex = Math.floor(t / cycleLen);
    const cycle = t % cycleLen;
    if (cycle < 0.78) {
      const p = cycle / 0.78;
      const ease = 1 - Math.pow(1 - Math.min(1, p * 1.25), 2);
      trollModel.body.position.set(0, 0.02, 0);
      trollModel.body.rotation.x = 0;
      trollModel.upperBody.position.y = 0.16;
      trollModel.upperBody.rotation.set(0.34 * ease, 0, 0);
      trollModel.head.rotation.set(-0.2 * ease, 0, 0);
      trollModel.leftLegPivot.rotation.x = -0.16 * ease;
      trollModel.rightLegPivot.rotation.x = -0.16 * ease;
      trollModel.leftArmPivot.rotation.set(-0.26 - 0.34 * ease, 0, 0.16 + 0.52 * ease);
      trollModel.weaponPivot.rotation.set(-0.34 - 0.38 * ease, 0, -0.14 - 0.52 * ease);
      trollModel.leftElbowPivot.rotation.set(-0.22, 0, -0.52);
      trollModel.rightElbowPivot.rotation.set(TROLL_DEFAULT_RIGHT_ELBOW.x, 0, TROLL_DEFAULT_RIGHT_ELBOW.z);
      trollModel.club.rotation.set(TROLL_DEFAULT_CLUB.x - 0.24 * ease, 0, TROLL_DEFAULT_CLUB.z);
      trollModel.shadowDisc.position.z = 0;
      trollModel.shadowDisc.scale.set(1, 1, 1);
      trollModel.eyeMat.color.setHex(p > 0.6 ? 0xfff2a6 : 0x7fd8ff);
    } else if (cycle < 1.93) {
      const p = (cycle - 0.78) / 1.15;
      const arc = Math.sin(p * Math.PI);
      const backLandHeight = 0.02 + Math.max(0, (p - 0.55) / 0.45) * 0.44;
      trollModel.body.position.y = backLandHeight + arc * 2.65;
      trollModel.shadowDisc.scale.setScalar(1 - arc * 0.34);
      trollModel.eyeMat.color.setHex(0xffffff);
      if (p < 0.45) {
        const u = p / 0.45;
        const lift = 1 - Math.pow(1 - u, 2);
        trollModel.body.position.z = 0.18 * lift;
        trollModel.body.rotation.x = -0.35 * lift;
        trollModel.upperBody.position.y = 0.16;
        trollModel.upperBody.rotation.set(0.34 * (1 - lift) - 0.16 * lift, 0, 0);
        trollModel.head.rotation.set(-0.2 * (1 - lift) - 0.1 * lift, 0, 0);
        trollModel.leftLegPivot.rotation.x = -0.16 + 0.52 * lift;
        trollModel.rightLegPivot.rotation.x = -0.16 + 0.44 * lift;
        trollModel.leftArmPivot.rotation.set(-0.6 * (1 - lift), 0, 0.68 + 0.68 * lift);
        trollModel.weaponPivot.rotation.set(-0.72 * (1 - lift), 0, -0.66 - 0.68 * lift);
        trollModel.rightElbowPivot.rotation.set(
          TROLL_DEFAULT_RIGHT_ELBOW.x * (1 - lift),
          0,
          TROLL_DEFAULT_RIGHT_ELBOW.z * (1 - lift) + 0.15 * lift
        );
        trollModel.club.rotation.set(TROLL_DEFAULT_CLUB.x, 0, TROLL_DEFAULT_CLUB.z * (1 - lift));
        trollModel.shadowDisc.position.z = 0;
      } else {
        const u = (p - 0.45) / 0.55;
        const flip = u * u * (3 - 2 * u);
        trollModel.body.position.z = 0.18 + 0.67 * flip;
        trollModel.body.rotation.x = -0.35 - 1.17 * flip;
        trollModel.upperBody.position.y = 0.16;
        trollModel.upperBody.rotation.set(-0.16 * (1 - flip), 0, 0);
        trollModel.head.rotation.set(-0.1 * (1 - flip), 0, 0);
        trollModel.leftLegPivot.rotation.x = 0.36 * (1 - flip);
        trollModel.rightLegPivot.rotation.x = 0.28 * (1 - flip);
        trollModel.leftArmPivot.rotation.set(0, 0, 1.36 + 0.08 * flip);
        trollModel.weaponPivot.rotation.set(0, 0, -1.36 - 0.08 * flip);
        trollModel.rightElbowPivot.rotation.set(0, 0, 0.15);
        trollModel.club.rotation.set(TROLL_DEFAULT_CLUB.x, 0, 0);
        trollModel.shadowDisc.position.z = 0;
      }
    } else if (cycle < 4.93) {
      const elapsed = cycle - 1.93;
      const settleBounce = Math.exp(-elapsed * 8.5) * Math.sin(elapsed * 22) * 0.08;
      const dizzy = Math.sin(t * 4.2);
      trollModel.body.position.set(0, 0.46 + Math.max(0, settleBounce), 0.85);
      trollModel.body.rotation.x = -1.52;
      trollModel.upperBody.position.y = 0.16;
      trollModel.upperBody.rotation.set(0, 0, dizzy * 0.03);
      trollModel.head.rotation.set(0.08 * Math.sin(t * 3.1), dizzy * 0.24, 0);
      trollModel.leftLegPivot.rotation.x = 0.06 * Math.sin(t * 2.8);
      trollModel.rightLegPivot.rotation.x = -0.06 * Math.sin(t * 2.8);
      trollModel.leftArmPivot.rotation.set(0, 0, 1.44);
      trollModel.weaponPivot.rotation.set(0, 0, -1.44);
      trollModel.leftElbowPivot.rotation.set(0, 0, -0.15);
      trollModel.rightElbowPivot.rotation.set(0, 0, 0.15);
      trollModel.club.rotation.set(TROLL_DEFAULT_CLUB.x, 0, 0);
      trollModel.shadowDisc.position.z = 0;
      trollModel.shadowDisc.scale.setScalar(1.15 + Math.max(0, settleBounce) * 0.4);
      trollModel.eyeMat.color.setHex(Math.sin(t * 8) > 0 ? 0xf5d66b : 0x5c5338);
      triggerTrollSandboxFx(`js_${cycleIndex}`, () => {
        effects.spawnGroundSlam(tx, tz + 0.4, 2.85, 1.25);
      });
    } else {
      const p = (cycle - 4.93) / 0.65;
      const rise = p * p * (3 - 2 * p);
      trollModel.body.position.set(0, 0.46 * (1 - rise) + 0.02 * rise, 0.85 * (1 - rise));
      trollModel.body.rotation.x = -1.52 * (1 - rise);
      trollModel.upperBody.position.y = 0.16;
      trollModel.upperBody.rotation.set(0.06 * rise, 0, 0);
      trollModel.head.rotation.set(0, 0, 0);
      trollModel.leftLegPivot.rotation.x = 0;
      trollModel.rightLegPivot.rotation.x = 0;
      trollModel.leftArmPivot.rotation.set(-0.26 * rise, 0, 1.44 * (1 - rise) + 0.16 * rise);
      trollModel.weaponPivot.rotation.set(-0.34 * rise, 0, -1.44 * (1 - rise) - 0.14 * rise);
      trollModel.leftElbowPivot.rotation.set(-0.22 * rise, 0, -0.15 * (1 - rise) - 0.52 * rise);
      trollModel.rightElbowPivot.rotation.set(
        TROLL_DEFAULT_RIGHT_ELBOW.x * rise,
        0,
        0.15 * (1 - rise) + TROLL_DEFAULT_RIGHT_ELBOW.z * rise
      );
      trollModel.club.rotation.set(TROLL_DEFAULT_CLUB.x, 0, TROLL_DEFAULT_CLUB.z * rise);
      trollModel.shadowDisc.position.z = 0;
      trollModel.shadowDisc.scale.setScalar(1.15 * (1 - rise) + rise);
      trollModel.eyeMat.color.setHex(0x8be2ff);
    }
  } else if (anim === 'trollWideArc') {
    // Side windup (0.65) -> horizontal outward wide sweep (0.34) -> recover (0.61)
    const cycleLen = 1.6;
    const cycleIndex = Math.floor(t / cycleLen);
    const cycle = t % cycleLen;
    if (cycle < 0.65) {
      const p = cycle / 0.65;
      const ease = 1 - Math.pow(1 - Math.min(1, p * 1.25), 2);
      const tremble = Math.sin(t * 36) * 0.03 * p;
      trollModel.body.position.y = 0.02;
      trollModel.body.rotation.x = 0;
      trollModel.upperBody.position.y = 0.16;
      trollModel.upperBody.rotation.set(0.12 * ease, -0.78 * ease + tremble, -0.06 * ease);
      trollModel.head.rotation.set(0.04 * ease, 0.5 * ease, 0);
      trollModel.leftLegPivot.rotation.x = 0.06 * ease;
      trollModel.rightLegPivot.rotation.x = -0.14 * ease;
      trollModel.leftArmPivot.rotation.set(-0.26 - 0.34 * ease, 0.35 * ease, 0.16 + 0.24 * ease);
      trollModel.weaponPivot.rotation.set(-0.34 * (1 - ease), -0.35 * ease, -0.14 - 1.28 * ease);
      trollModel.rightElbowPivot.rotation.set(
        TROLL_DEFAULT_RIGHT_ELBOW.x + 0.28 * ease,
        0,
        TROLL_DEFAULT_RIGHT_ELBOW.z - 0.38 * ease
      );
      trollModel.club.rotation.set(
        TROLL_DEFAULT_CLUB.x + 1.64 * ease,
        0,
        TROLL_DEFAULT_CLUB.z * (1 - ease)
      );
      trollModel.eyeMat.color.setHex(p > 0.65 ? 0xfff2a6 : 0x7fd8ff);
    } else if (cycle < 0.99) {
      const p = (cycle - 0.65) / 0.34;
      const sweep = 1 - Math.pow(1 - Math.min(1, p * 1.18), 3);
      trollModel.body.position.y = 0.02;
      trollModel.body.rotation.x = 0;
      trollModel.upperBody.position.y = 0.16;
      trollModel.upperBody.rotation.set(0.12 + 0.1 * Math.sin(p * Math.PI), -0.78 + 1.66 * sweep, -0.06 + 0.14 * sweep);
      trollModel.head.rotation.set(0.04, 0.5 - 1.05 * sweep, 0);
      trollModel.leftLegPivot.rotation.x = 0.06 - 0.2 * sweep;
      trollModel.rightLegPivot.rotation.x = -0.14 + 0.2 * sweep;
      trollModel.leftArmPivot.rotation.set(-0.6 + 1.12 * sweep, 0.35 - 0.75 * sweep, 0.4 + 0.04 * sweep);
      trollModel.weaponPivot.rotation.set(0, -0.35 + 2.45 * sweep, -1.42 - 0.04 * Math.sin(p * Math.PI));
      trollModel.rightElbowPivot.rotation.set(-0.08, 0, 0.14);
      trollModel.club.rotation.set(2.96, 0, 0);
      trollModel.eyeMat.color.setHex(0xffffff);
      if (p >= 0.4) {
        triggerTrollSandboxFx(`wa_${cycleIndex}`, () => {
          effects.spawnTrollWideArc(tx, tz, 0, 3.25);
        });
      }
    } else {
      const u = (cycle - 0.99) / 0.61;
      const rec = 1 - Math.pow(1 - u, 2);
      trollModel.body.position.y = 0.02;
      trollModel.body.rotation.x = 0;
      trollModel.upperBody.position.y = 0.16;
      trollModel.upperBody.rotation.set(0.12 * (1 - rec) + 0.06 * rec, 0.88 * (1 - rec), 0.08 * (1 - rec));
      trollModel.head.rotation.set(0.04 * (1 - rec), -0.55 * (1 - rec), 0);
      trollModel.leftLegPivot.rotation.x = -0.14 * (1 - rec);
      trollModel.rightLegPivot.rotation.x = 0.06 * (1 - rec);
      trollModel.leftArmPivot.rotation.set(0.52 * (1 - rec) - 0.26 * rec, -0.4 * (1 - rec), 0.44 * (1 - rec) + 0.16 * rec);
      trollModel.weaponPivot.rotation.set(-0.34 * rec, 2.1 * (1 - rec), -1.42 * (1 - rec) - 0.14 * rec);
      trollModel.rightElbowPivot.rotation.set(
        -0.08 * (1 - rec) + TROLL_DEFAULT_RIGHT_ELBOW.x * rec,
        0,
        0.14 * (1 - rec) + TROLL_DEFAULT_RIGHT_ELBOW.z * rec
      );
      trollModel.club.rotation.set(
        2.96 * (1 - rec) + TROLL_DEFAULT_CLUB.x * rec,
        0,
        TROLL_DEFAULT_CLUB.z * rec
      );
    }
  } else if (anim === 'stagger') {
    const kick = (t % 0.7) < 0.24 ? 1 : 0;
    trollModel.body.position.y = 0.02;
    trollModel.body.rotation.x = 0;
    trollModel.upperBody.position.y = 0.16;
    trollModel.upperBody.rotation.set(kick ? -0.24 : 0.06, 0, 0);
    trollModel.head.rotation.set(kick ? -0.18 : 0, 0, 0);
    trollModel.leftLegPivot.rotation.x = 0;
    trollModel.rightLegPivot.rotation.x = 0;
    trollModel.leftArmPivot.rotation.set(-0.26, 0, 0.16);
    trollModel.weaponPivot.rotation.set(-0.34, 0, -0.14);
    trollModel.rightElbowPivot.rotation.set(TROLL_DEFAULT_RIGHT_ELBOW.x, 0, TROLL_DEFAULT_RIGHT_ELBOW.z);
    trollModel.club.rotation.set(TROLL_DEFAULT_CLUB.x, 0, TROLL_DEFAULT_CLUB.z);
  } else if (anim === 'stunned') {
    trollModel.body.position.y = 0.02;
    trollModel.body.rotation.x = 0;
    trollModel.upperBody.position.y = 0.16;
    trollModel.upperBody.rotation.set(0.42, 0, 0);
    trollModel.head.rotation.set(0.28, 0, 0);
    trollModel.leftLegPivot.rotation.x = 0;
    trollModel.rightLegPivot.rotation.x = 0;
    trollModel.leftArmPivot.rotation.set(-0.22, 0, 0.24);
    trollModel.weaponPivot.rotation.set(-0.34, 0, -0.18);
    trollModel.rightElbowPivot.rotation.set(TROLL_DEFAULT_RIGHT_ELBOW.x, 0, TROLL_DEFAULT_RIGHT_ELBOW.z);
    trollModel.club.rotation.set(TROLL_DEFAULT_CLUB.x, 0, TROLL_DEFAULT_CLUB.z);
    trollModel.eyeMat.color.setHex(Math.sin(t * 8) > 0 ? 0xf5d66b : 0x5c5338);
  } else if (anim === 'death') {
    const k = Math.min(1, t / 0.6);
    const ease = 1 - Math.pow(1 - k, 3);
    trollModel.body.rotation.x = -1.52 * ease;
    trollModel.body.position.y = 0.34 * ease;
    trollModel.upperBody.position.y = 0.16;
    trollModel.upperBody.rotation.set(0, 0, 0);
    trollModel.head.rotation.set(0, 0, 0);
    trollModel.leftLegPivot.rotation.x = 0;
    trollModel.rightLegPivot.rotation.x = 0;
    trollModel.leftArmPivot.rotation.set(0, 0, 0.32 * ease);
    trollModel.weaponPivot.rotation.set(0, 1.15 * ease, 0);
    trollModel.rightElbowPivot.rotation.set(TROLL_DEFAULT_RIGHT_ELBOW.x, 0, TROLL_DEFAULT_RIGHT_ELBOW.z);
    trollModel.club.rotation.set(TROLL_DEFAULT_CLUB.x, 0, TROLL_DEFAULT_CLUB.z);
    trollModel.shadowDisc.position.z = -0.85 * ease;
    trollModel.shadowDisc.scale.setScalar(1 + 0.15 * ease);
    trollModel.eyeMat.color.setHex(0x1f2830);
  }
}

function animateEliteArmoredGoblin(g, t) {
  const anim = MODEL_ANIMATIONS.eliteArmoredGoblin.includes(activeAnim) ? activeAnim : 'idle';
  const resetPauldrons = () => {
    if (!g.pauldrons) return;
    for (const p of g.pauldrons) {
      p.group.position.y = p.baseY;
      p.group.rotation.z = p.baseRotZ;
    }
  };
  if (anim === 'idle') {
    const breath = Math.sin(t * 3.1);
    const peer = Math.sin(t * 1.45);
    const sway = Math.cos(t * 2.1);

    g.body.position.set(0, breath * 0.014, 0);
    g.body.rotation.set(0.02, 0, 0);
    g.pelvis.position.y = 0.59 + breath * 0.008;
    g.pelvis.rotation.set(0.04, sway * 0.03, 0);
    g.spine.rotation.set(0.06 + breath * 0.028, -sway * 0.035, sway * 0.018);
    g.head.rotation.set(-0.06 - breath * 0.018, peer * 0.12, -sway * 0.03);

    g.leftLegPivot.rotation.x = -0.06;
    g.rightLegPivot.rotation.x = -0.05;
    g.leftKneePivot.rotation.x = 0.14 - breath * 0.02;
    g.rightKneePivot.rotation.x = 0.12 - breath * 0.02;

    const armSway = breath * 0.03;
    g.weaponPivot.rotation.order = 'XYZ';
    g.weaponPivot.rotation.set(-0.62 + armSway, -0.36, 0);
    g.rightElbowPivot.rotation.x = -0.88 - armSway * 0.5;
    g.rightHandPivot.rotation.set(0, 0, 0);
    g.leftArmPivot.rotation.order = 'XYZ';
    g.leftArmPivot.rotation.set(-0.56 + armSway, 0.56, 0.08);
    g.leftElbowPivot.rotation.x = -0.92 - armSway * 0.5;
    g.leftHandPivot?.rotation.set(0, 0, 0);
    g.eyeMat.color.setHex(0xffb336);
    if (g.arcMat) g.arcMat.opacity = 0;

    if (g.pauldrons) {
      for (const p of g.pauldrons) {
        p.group.position.y = p.baseY + Math.max(0, breath) * 0.008;
        p.group.rotation.z = p.baseRotZ;
      }
    }
    return;
  }
  if (anim === 'walk') {
    const stride = t * 7.2;
    const s = Math.sin(stride);
    const c = Math.cos(stride);
    const stepImpact = Math.pow(Math.abs(s), 1.6);
    const bodyDrop = (1 - stepImpact) * 0.045;

    g.body.position.set(0, stepImpact * 0.065, 0);
    g.body.rotation.x = 0.14 + bodyDrop * 0.5;
    g.body.rotation.z = c * 0.035;
    g.pelvis.position.y = 0.59 - bodyDrop * 0.7;
    g.pelvis.rotation.set(0.08, s * 0.12, c * 0.06);
    g.spine.rotation.set(0.16 + stepImpact * 0.04, -s * 0.16, -c * 0.075);
    g.head.rotation.set(-0.18, s * 0.1, c * 0.04);

    const leftSwing = Math.max(0, -s);
    const rightSwing = Math.max(0, s);
    g.leftLegPivot.rotation.x = s * 0.54;
    g.rightLegPivot.rotation.x = -s * 0.54;
    g.leftKneePivot.rotation.x = 0.14 + leftSwing * 0.68;
    g.rightKneePivot.rotation.x = 0.14 + rightSwing * 0.68;

    const carryBob = stepImpact * 0.06;
    const carryYaw = -s * 0.05;
    g.weaponPivot.rotation.order = 'XYZ';
    g.weaponPivot.rotation.set(-0.62 + carryBob, -0.36 + carryYaw, 0);
    g.rightElbowPivot.rotation.x = -0.88 - carryBob * 0.5;
    g.rightHandPivot.rotation.set(0, 0, 0);
    g.leftArmPivot.rotation.order = 'XYZ';
    g.leftArmPivot.rotation.set(-0.56 + carryBob, 0.56 + carryYaw, 0.08);
    g.leftElbowPivot.rotation.x = -0.92 - carryBob * 0.5;
    g.leftHandPivot?.rotation.set(0, 0, 0);
    g.eyeMat.color.setHex(0xffb336);
    if (g.arcMat) g.arcMat.opacity = 0;

    if (g.pauldrons) {
      for (const p of g.pauldrons) {
        p.group.position.y = p.baseY + stepImpact * 0.025;
        p.group.rotation.z = p.baseRotZ - p.side * stepImpact * 0.06;
      }
    }
    return;
  }
  if (anim === 'attack') {
    const cycleLen = 1.2;
    const cycleIdx = Math.floor(t / cycleLen);
    const side = cycleIdx % 2 === 0 ? 1 : -1;
    const cycle = t % cycleLen;
    g.weaponPivot.rotation.order = 'YXZ';
    if (cycle < 0.38) {
      const progress = cycle / 0.38;
      const ease = 1 - Math.pow(1 - Math.min(1, progress * 1.45), 2);
      g.body.position.set(0, 0, 0);
      g.body.rotation.x = 0.06 * ease;
      g.pelvis.position.y = 0.59 - 0.025 * ease;
      g.pelvis.rotation.set(0.06 * ease, -0.28 * side * ease, 0);
      g.spine.rotation.set(0.08 * ease, -0.55 * side * ease, -0.06 * side * ease);
      g.head.rotation.set(-0.08 * ease, 0.46 * side * ease, 0.04 * side * ease);
      g.leftLegPivot.rotation.x = -0.24 * ease;
      g.rightLegPivot.rotation.x = 0.2 * ease;
      g.leftKneePivot.rotation.x = 0.38 * ease;
      g.rightKneePivot.rotation.x = 0.26 * ease;
      g.weaponPivot.rotation.set(-1.32 * ease, -0.95 * side * ease, 0.06 * side * ease);
      g.rightElbowPivot.rotation.x = -0.42 * ease;
      g.rightHandPivot.rotation.set(1.48 * ease, 0, 0);
      g.leftArmPivot.rotation.set(-0.55 * ease, 0.25 * side * ease, -0.38 * ease);
      g.leftElbowPivot.rotation.x = -1.05;
      g.eyeMat.color.setHex(progress > 0.7 ? 0xffdf7a : 0xff5a24);
      if (g.arcMat) g.arcMat.opacity = 0;
      if (g.pauldrons) {
        for (const p of g.pauldrons) {
          p.group.position.y = p.baseY + 0.015 * ease;
          p.group.rotation.z = p.baseRotZ - p.side * 0.04 * ease;
        }
      }
    } else if (cycle < 0.72) {
      const progress = (cycle - 0.38) / 0.34;
      const sweepEase = 1 - Math.pow(1 - progress, 2.2);
      const whipArc = Math.sin(progress * Math.PI);
      g.body.position.set(0, 0, 0);
      g.body.rotation.x = 0.06 + 0.14 * whipArc;
      g.pelvis.position.y = 0.59 - 0.025 * whipArc;
      g.pelvis.rotation.set(0.08 * whipArc, (-0.28 + 0.68 * sweepEase) * side, 0);
      g.spine.rotation.set(0.08 + 0.1 * whipArc, (-0.55 + 1.32 * sweepEase) * side, 0.06 * side * whipArc);
      g.head.rotation.set(-0.08 - 0.06 * whipArc, -0.44 * side * sweepEase, 0);
      g.leftLegPivot.rotation.x = -0.24 + 0.42 * sweepEase;
      g.rightLegPivot.rotation.x = 0.2 - 0.42 * sweepEase;
      g.leftKneePivot.rotation.x = 0.38 - 0.14 * sweepEase;
      g.rightKneePivot.rotation.x = 0.26 + 0.24 * sweepEase;
      g.weaponPivot.rotation.set(-1.36 - 0.05 * whipArc, (-0.95 + 2.02 * sweepEase) * side, 0.06 * side * (1 - sweepEase));
      g.rightElbowPivot.rotation.x = -0.42 + 0.22 * sweepEase;
      g.rightHandPivot.rotation.set(1.52, 0, 0);
      g.leftArmPivot.rotation.set(-0.55 + 0.42 * sweepEase, 0.25 * side, -0.38);
      g.leftElbowPivot.rotation.x = -1.05 + 0.32 * sweepEase;
      g.eyeMat.color.setHex(0xff3b24);
      if (g.arcMat && g.slashPivot) {
        const arcAlpha =
          progress < 0.14
            ? 0
            : progress < 0.34
              ? ((progress - 0.14) / 0.2) * 0.85
              : Math.max(0, (1 - (progress - 0.34) / 0.66) * 0.85);
        g.arcMat.opacity = arcAlpha;
        g.slashPivot.scale.set(side, 1, 0.94 + Math.max(0, sweepEase) * 0.12);
      }
      if (g.pauldrons) {
        for (const p of g.pauldrons) {
          p.group.position.y = p.baseY + 0.025 * whipArc;
          p.group.rotation.z = p.baseRotZ - p.side * 0.06 * whipArc;
        }
      }
    } else {
      const k = Math.min(1, (cycle - 0.72) / 0.44);
      const damp = 1 - k;
      g.body.position.set(0, 0, 0);
      g.body.rotation.x = 0.06 * damp;
      g.pelvis.position.y = 0.59;
      g.pelvis.rotation.set(0, 0.4 * side * damp, 0);
      g.spine.rotation.set(0.08 * damp, 0.77 * side * damp, 0);
      g.head.rotation.set(-0.08 * damp, -0.44 * side * damp, 0);
      g.leftLegPivot.rotation.x = 0.18 * damp;
      g.rightLegPivot.rotation.x = -0.22 * damp;
      g.leftKneePivot.rotation.x = 0.24 * damp;
      g.rightKneePivot.rotation.x = 0.5 * damp;
      g.weaponPivot.rotation.set(-1.36 * damp, 1.07 * side * damp, 0);
      g.rightElbowPivot.rotation.x = -0.2 + -0.42 * k;
      g.rightHandPivot.rotation.set(1.52 * damp, 0, 0);
      g.leftArmPivot.rotation.set(-0.13 * damp, 0.25 * side * damp, -0.38 * damp);
      g.leftElbowPivot.rotation.x = -0.73;
      g.eyeMat.color.setHex(0xffb336);
      if (g.arcMat) g.arcMat.opacity = 0;
      resetPauldrons();
    }
    return;
  }
  if (anim === 'dashAttack') {
    const cycleLen = 1.35;
    const side = Math.floor(t / cycleLen) % 2 === 0 ? 1 : -1;
    const cycle = t % cycleLen;
    g.weaponPivot.rotation.order = 'YXZ';
    if (cycle < 0.36) {
      const progress = cycle / 0.36;
      const ease = 1 - Math.pow(1 - Math.min(1, progress * 1.4), 2);
      g.body.position.set(0, -0.05 * ease, -0.25 * ease);
      g.body.rotation.x = 0.22 * ease;
      g.pelvis.position.y = 0.59 - 0.04 * ease;
      g.pelvis.rotation.set(0.14 * ease, -0.35 * side * ease, 0);
      g.spine.rotation.set(0.18 * ease, -0.62 * side * ease, -0.06 * side * ease);
      g.head.rotation.set(-0.22 * ease, 0.52 * side * ease, 0);
      g.leftLegPivot.rotation.x = -0.42 * ease;
      g.rightLegPivot.rotation.x = 0.36 * ease;
      g.leftKneePivot.rotation.x = 0.62 * ease;
      g.rightKneePivot.rotation.x = 0.38 * ease;
      g.weaponPivot.rotation.set(-1.32 * ease, -0.95 * side * ease, 0.06 * side * ease);
      g.rightElbowPivot.rotation.x = -0.42 * ease;
      g.rightHandPivot.rotation.set(1.48 * ease, 0, 0);
      g.leftArmPivot.rotation.set(-0.55 * ease, 0.25 * side * ease, -0.38 * ease);
      g.leftElbowPivot.rotation.x = -1.05 * ease;
      g.eyeMat.color.setHex(0xffdf7a);
      if (g.arcMat) g.arcMat.opacity = 0;
      if (g.pauldrons) {
        for (const p of g.pauldrons) {
          p.group.position.y = p.baseY + 0.015 * ease;
          p.group.rotation.z = p.baseRotZ - p.side * 0.04 * ease;
        }
      }
    } else if (cycle < 0.68) {
      const progress = (cycle - 0.36) / 0.32;
      const sweepEase = 1 - Math.pow(1 - progress, 2.2);
      const leanPulse = Math.sin(progress * Math.PI);
      g.body.position.set(0, 0, -0.25 + 1.05 * sweepEase);
      g.body.rotation.x = 0.26 + 0.08 * leanPulse;
      g.pelvis.position.y = 0.59 - 0.03 * leanPulse;
      g.pelvis.rotation.set(0.12, (-0.35 + 0.85 * sweepEase) * side, 0);
      g.spine.rotation.set(0.2 + 0.06 * leanPulse, (-0.62 + 1.42 * sweepEase) * side, 0.06 * side * leanPulse);
      g.head.rotation.set(-0.2, -0.48 * side * sweepEase, 0);
      g.leftLegPivot.rotation.x = -0.42 + 0.72 * sweepEase;
      g.rightLegPivot.rotation.x = 0.36 - 0.76 * sweepEase;
      g.leftKneePivot.rotation.x = 0.55 - 0.22 * sweepEase;
      g.rightKneePivot.rotation.x = 0.35 + 0.35 * sweepEase;
      g.weaponPivot.rotation.set(-1.36 - 0.06 * leanPulse, (-0.95 + 2.02 * sweepEase) * side, 0.06 * side * (1 - sweepEase));
      g.rightElbowPivot.rotation.x = -0.42 + 0.22 * sweepEase;
      g.rightHandPivot.rotation.set(1.52, 0, 0);
      g.leftArmPivot.rotation.set(-0.55 + 0.42 * sweepEase, 0.25 * side, -0.38);
      g.leftElbowPivot.rotation.x = -1.05 + 0.32 * sweepEase;
      g.eyeMat.color.setHex(0xff2a1a);
      if (g.arcMat && g.slashPivot) {
        const arcAlpha =
          progress < 0.14
            ? 0
            : progress < 0.34
              ? ((progress - 0.14) / 0.2) * 0.85
              : Math.max(0, (1 - (progress - 0.34) / 0.66) * 0.85);
        g.arcMat.opacity = arcAlpha;
        g.slashPivot.scale.set(side, 1, 0.94 + Math.max(0, sweepEase) * 0.12);
      }
      if (g.pauldrons) {
        for (const p of g.pauldrons) {
          p.group.position.y = p.baseY + 0.025 * leanPulse;
          p.group.rotation.z = p.baseRotZ - p.side * 0.06 * leanPulse;
        }
      }
    } else {
      const k = Math.min(1, (cycle - 0.68) / 0.55);
      const damp = 1 - k;
      g.body.position.set(0, 0, 0.8 * damp);
      g.body.rotation.x = 0.26 * damp;
      g.pelvis.position.y = 0.59;
      g.pelvis.rotation.set(0.12 * damp, 0.5 * side * damp, 0);
      g.spine.rotation.set(0.2 * damp, 0.8 * side * damp, 0);
      g.head.rotation.set(-0.2 * damp, -0.48 * side * damp, 0);
      g.leftLegPivot.rotation.x = 0.3 * damp;
      g.rightLegPivot.rotation.x = -0.4 * damp;
      g.leftKneePivot.rotation.x = 0.33 * damp;
      g.rightKneePivot.rotation.x = 0.7 * damp;
      g.weaponPivot.rotation.set(-1.36 * damp, 1.07 * side * damp, 0);
      g.rightElbowPivot.rotation.x = -0.2 + -0.42 * k;
      g.rightHandPivot.rotation.set(1.52 * damp, 0, 0);
      g.leftArmPivot.rotation.set(-0.13 * damp, 0.25 * side * damp, -0.38 * damp);
      g.leftElbowPivot.rotation.x = -0.73;
      g.eyeMat.color.setHex(0xffb336);
      if (g.arcMat) g.arcMat.opacity = 0;
      resetPauldrons();
    }
    return;
  }
  if (g.arcMat) g.arcMat.opacity = 0;
  g.weaponPivot.rotation.order = 'XYZ';
  resetPauldrons();
  animateMeleeGoblin(g, 'armored', t);
  // Keep elite pelvis at player height (0.59) when using shared melee goblin animations
  if (activeAnim !== 'death' && g.pelvis.position.y < 0.5) {
    g.pelvis.position.y += 0.23;
  }
}

function animateModels(t) {
  if (
    !playerModel ||
    !goblinModel ||
    !redGoblinModel ||
    !armoredGoblinModel ||
    !eliteArmoredGoblinModel ||
    !archerGoblinModel ||
    !trollModel ||
    !filikModel
  )
    return;

  animatePlayer(t);
  animateMeleeGoblin(goblinModel, 'normal', t);
  animateMeleeGoblin(redGoblinModel, 'red', t);
  animateMeleeGoblin(armoredGoblinModel, 'armored', t);
  animateEliteArmoredGoblin(eliteArmoredGoblinModel, t);
  animateArcherGoblin(archerGoblinModel, t);
  animateTroll(t);

  const filikAnim = MODEL_ANIMATIONS.filik.includes(activeAnim) ? activeAnim : 'idle';
  animateFilik(filikModel, filikAnim, t);

  if (oriannaModel) {
    const oriannaAnim = MODEL_ANIMATIONS.orianna.includes(activeAnim) ? activeAnim : 'idle';
    animateOrianna(oriannaModel, oriannaAnim, t);
  }

  // Bolgan wounded breathing animation
  bolganModel?.update(t);

  // Chest closed / open preview animation
  if (chestModel) {
    if (activeAnim === 'chestOpen') {
      chestModel.opened = true;
      chestModel.openProgress = Math.min(1, t * 2.2);
      const eased = 1 - Math.pow(1 - chestModel.openProgress, 3);
      chestModel.lidPivot.rotation.x = -1.22 * eased;
      if (chestModel.padlockPivot) {
        chestModel.padlockPivot.rotation.x = 0.26 * eased;
        chestModel.padlockPivot.rotation.z = 0.22 * eased;
      }
      if (chestModel.shackleGroup) {
        chestModel.shackleGroup.position.y = 0.028 * eased;
        chestModel.shackleGroup.rotation.y = 0.35 * eased;
      }
      chestModel.light.intensity = Math.max(0, 2.2 * (1 - eased));
    } else {
      chestModel.opened = false;
      chestModel.openProgress = 0;
      chestModel.lidPivot.rotation.x = 0;
      if (chestModel.padlockPivot) {
        chestModel.padlockPivot.rotation.set(0, 0, 0);
      }
      if (chestModel.shackleGroup) {
        chestModel.shackleGroup.position.y = 0;
        chestModel.shackleGroup.rotation.y = 0;
      }
      chestModel.update(0.016, t);
    }
  }

  if (bonfireModel) {
    const isIgnited = activeModelMode === 'bonfire' && activeAnim === 'fireIgnited';
    bonfireModel.used = isIgnited;
    bonfireModel.targetFireIntensity = isIgnited ? 1.22 : 0.78;
    bonfireModel.update(t);
  }

  if (campBonfireModel) {
    campBonfireModel.update(t);
  }

  if (cityWallModel) {
    cityWallModel.update(t);
  }

  if (bridgeModel) {
    bridgeModel.update(t);
  }

  if (castleGateModel) {
    castleGateModel.update(t);
  }

  if (castleTownFullModel) {
    castleTownFullModel.update(t);
  }

  if (castleTownBlockedModel) {
    castleTownBlockedModel.update(t);
  }

  if (castleInteriorModel) {
    castleInteriorModel.update(t);
  }

  if (cityForkModel) {
    cityForkModel.update(t);
  }

  if (castleForkModel) {
    castleForkModel.update(t);
  }

  if (throneRoomDoorModel) {
    const mode = activeModelMode === 'throneRoomDoor' ? activeAnim : 'doorClosed';
    if (mode === 'doorOpen') {
      throneRoomDoorModel.setDoorOpen(true, false);
    } else if (mode === 'doorAuto') {
      // Smooth auto cycle showing the doors swinging open inward toward north (-Z)
      const cycle = Math.sin(t * 0.75 - Math.PI * 0.5) * 0.5 + 0.5;
      throneRoomDoorModel.setDoorProgress(cycle);
    } else {
      throneRoomDoorModel.setDoorOpen(false, false);
    }
    throneRoomDoorModel.update(t);
  }
}

const animButtonsContainer = document.getElementById('anim-buttons');

function renderAnimationButtons() {
  const animList = MODEL_ANIMATIONS[activeModelMode] || ['idle'];
  if (!animList.includes(activeAnim)) {
    activeAnim = animList[0];
    animTime = 0;
    resetModelPoses();
  }

  animButtonsContainer.innerHTML = '';
  for (const key of animList) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.dataset.anim = key;
    btn.textContent =
      (activeModelMode === 'archerGoblin' || activeModelMode === 'filik') && key === 'attack'
        ? 'Bow Shot'
        : activeModelMode === 'filik' && key === 'walk'
          ? 'Walk'
          : ANIM_DEFS[key] || key;
    if (key === activeAnim) {
      btn.classList.add('active');
    }
    btn.addEventListener('click', () => {
      animButtonsContainer.querySelectorAll('button').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      activeAnim = key;
      animTime = 0;
      resetModelPoses();
    });
    animButtonsContainer.appendChild(btn);
  }
}

// Collapsible panel toggle
const uiPanel = document.getElementById('ui');
const btnCollapse = document.getElementById('btn-collapse');
btnCollapse?.addEventListener('click', () => {
  const collapsed = uiPanel.classList.toggle('collapsed');
  btnCollapse.textContent = collapsed ? 'Show' : 'Hide';
  btnCollapse.title = collapsed ? 'Expand panel' : 'Collapse panel';
  btnCollapse.setAttribute('aria-expanded', String(!collapsed));
});

// UI Bindings
document.querySelectorAll('#model-buttons button').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#model-buttons button').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    activeModelMode = btn.dataset.model;
    applyModelLayout();
    renderAnimationButtons();
    const activeCam = document.querySelector('#cam-buttons button.active')?.dataset.cam || 'front';
    setCameraPreset(activeCam);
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

renderAnimationButtons();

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

  eliteArmoredGoblinModel = createEliteArmoredGoblinModel(textures);

  archerGoblinModel = createArcherGoblinModel(textures);
  trollModel = createTrollModel(textures);
  bolganModel = createWoundedManModel(textures);
  filikModel = createFilikModel(textures);
  oriannaModel = createOriannaModel(textures);
  deadSoldierAModel = createDeadSoldierModel(textures, 0);
  deadSoldierBModel = createDeadSoldierModel(textures, 1);
  deadScoutAModel = createDeadScoutModel(textures, 0);
  deadScoutBModel = createDeadScoutModel(textures, 1);
  chestModel = new Chest(textures, 0, 0, null, 'tree');
  bonfireModel = new Bonfire(textures, 0, 0);
  campBonfireModel = new CampBonfire(textures, 0, 0);
  cityWallModel = createCityWallModel(textures);
  bridgeModel = createBridgeModel(textures);
  castleGateModel = createCastleGateModel(textures);
  castleTownFullModel = createCastleTownFullChunk(textures);
  castleTownBlockedModel = createCastleTownBlockedChunk(textures);
  castleInteriorModel = createCastleInteriorModel(textures);
  cityForkModel = createCityForkModel(textures, { showGround: true, length: 18 });
  castleForkModel = createCastleForkModel(textures, { showGround: true, length: 18 });
  throneRoomDoorModel = createThroneRoomDoorModel(textures, { showGround: true });

  scene.add(
    playerModel.root,
    goblinModel.root,
    redGoblinModel.root,
    armoredGoblinModel.root,
    eliteArmoredGoblinModel.root,
    archerGoblinModel.root,
    trollModel.root,
    bolganModel.root,
    filikModel.root,
    oriannaModel.root,
    deadSoldierAModel.root,
    deadSoldierBModel.root,
    deadScoutAModel.root,
    deadScoutBModel.root,
    chestModel.group,
    bonfireModel.group,
    campBonfireModel.group,
    cityWallModel.root,
    bridgeModel.root,
    castleGateModel.root,
    castleTownFullModel.root,
    castleTownBlockedModel.root,
    castleInteriorModel.root,
    cityForkModel.root,
    castleForkModel.root,
    throneRoomDoorModel.root
  );
  resetModelPoses();
  applyModelLayout();
  setCameraPreset('front');

  let last = performance.now();
  function tick(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    animTime += dt;
    animateModels(animTime);
    effects.update(dt);
    controls.update();
    renderer.render(scene, camera);
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}

init();
