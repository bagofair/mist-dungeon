import * as THREE from 'three';
import { PLAYER, WEATHER, WORLD } from '../config.js';
import { createLoftedMeshGeometry } from '../models/lowPolyMesh.js';

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createMistTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 62);
  grad.addColorStop(0, 'rgba(182, 200, 212, 0.55)');
  grad.addColorStop(0.5, 'rgba(145, 165, 178, 0.22)');
  grad.addColorStop(1, 'rgba(110, 128, 140, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

// Simple 1-triangle grass blade
export function createGrassBladeBaseGeometry() {
  const baseW = 0.1;
  const height = 0.44;
  const hw = baseW * 0.5;

  const positions = new Float32Array([
    -hw, 0, 0,
     hw, 0, 0,
      0, height, 0.12,
  ]);
  const uvs = new Float32Array([
    0, 0,
    1, 0,
    0.5, 1,
  ]);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex([0, 1, 2]);
  return geo;
}

// Guaranteed clear winding corridor through the forest so procedural trees never block progress
function corridorCenterX(z) {
  return Math.sin(z * 0.16) * 1.75;
}

export class ForestWorld {
  constructor(textures, seed = 1337) {
    this.textures = textures;
    this.seed = seed >>> 0;
    this.group = new THREE.Group();
    this.chunks = new Map();
    this.bridgeRanges = [];
    this._obstaclesCache = [];
    this._obstaclesDirty = true;
    this._puddlesCache = [];
    this._puddlesDirty = true;
    this._bushesCache = [];
    this._bushesDirty = true;
    this.fogBaseColor = new THREE.Color(PLAYER.lanternFogBaseColor);
    this.fogDarkColor = new THREE.Color(PLAYER.lanternFogDarkColor);
    this.fogColor = this.fogBaseColor.clone();
    this.fogDensity = PLAYER.lanternFogBaseDensity;
    this.mistBaseColor = new THREE.Color(0xffffff);
    this.mistDarkColor = new THREE.Color(0x3b4857);

    this.grassUniforms = {
      uTime: { value: 0 },
      uPlayerPos: { value: new THREE.Vector3(0, 0, 0) },
      uLanternStrength: { value: 1.0 },
      uLanternRadius: { value: 9.0 },
      uAmbientScale: { value: 0.62 },
      uFogColor: { value: this.fogBaseColor.clone() },
      uFogDensity: { value: PLAYER.lanternFogBaseDensity },
      uExtraLights: {
        value: Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, 1, 0)),
      },
      uExtraLightColors: {
        value: Array.from({ length: 6 }, () => new THREE.Color(0xffb454)),
      },
    };

    this.raining = false;
    this.rainIntensity = 0;
    this.onRavenFly = null;

    this._initSharedAssets();
    this._initLighting();
    this._initMist();
    this._initRain();
  }

  _initSharedAssets() {
    this.floorMat = new THREE.MeshStandardMaterial({
      map: this.textures.grassGround,
      roughness: 0.95,
      metalness: 0.02,
      color: 0x8ea07e,
    });

    this.grassBaseGeo = createGrassBladeBaseGeometry();
    this.grassMat = new THREE.ShaderMaterial({
      uniforms: this.grassUniforms,
      side: THREE.DoubleSide,
      vertexShader: /* glsl */ `
        attribute vec3 aOffset;
        attribute float aAngle;
        attribute float aScale;
        attribute float aTint;

        uniform float uTime;

        varying vec2 vUv;
        varying float vTint;
        varying vec3 vWorldPos;

        void main() {
          vUv = uv;
          vTint = aTint;

          // Rotate blade around Y axis
          float c = cos(aAngle);
          float s = sin(aAngle);
          vec3 pos = position;
          pos.x *= (0.85 + aScale * 0.3);
          pos.y *= aScale;
          pos.z *= aScale;

          vec3 rotated = vec3(
            pos.x * c - pos.z * s,
            pos.y,
            pos.x * s + pos.z * c
          );

          // Rolling wind wave (roots stay pinned at uv.y = 0)
          float swayPower = uv.y * uv.y;
          float wave = sin(uTime * 2.1 + aOffset.x * 0.45 + aOffset.z * 0.35)
                     + 0.45 * cos(uTime * 3.3 + aOffset.x * 0.9 - aOffset.z * 0.6);
          rotated.x += wave * 0.14 * swayPower;
          rotated.z += wave * 0.08 * swayPower;

          vec4 worldPosition = modelMatrix * vec4(rotated + aOffset, 1.0);
          vWorldPos = worldPosition.xyz;
          gl_Position = projectionMatrix * viewMatrix * worldPosition;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uPlayerPos;
        uniform float uLanternStrength;
        uniform float uLanternRadius;
        uniform float uAmbientScale;
        uniform vec3 uFogColor;
        uniform float uFogDensity;
        uniform vec4 uExtraLights[6];
        uniform vec3 uExtraLightColors[6];

        varying vec2 vUv;
        varying float vTint;
        varying vec3 vWorldPos;

        void main() {
          // Soft root-to-tip gradient blending seamlessly into the forest floor
          vec3 rootColor = vec3(0.075, 0.10, 0.055);
          vec3 tipA = vec3(0.13, 0.20, 0.09);
          vec3 tipB = vec3(0.20, 0.28, 0.13);
          vec3 tipColor = mix(tipA, tipB, vTint);

          vec3 col = mix(rootColor, tipColor, smoothstep(0.0, 0.95, vUv.y)) * uAmbientScale;
          float bladeMask = 0.4 + 0.6 * vUv.y;

          // Shrinking warm radial lantern light around the knight
          float distToPlayer = length(vWorldPos.xz - uPlayerPos.xz);
          float lanternFalloff = 1.0 / max(1.0, uLanternRadius * uLanternRadius * 0.28);
          float lantern = exp(-distToPlayer * distToPlayer * lanternFalloff);
          col += vec3(0.22, 0.16, 0.08) * lantern * uLanternStrength * bladeMask;

          // Infinite radial lights from lamp posts, enemy campfires, and pedestal bonfires
          for (int i = 0; i < 6; i++) {
            vec4 lt = uExtraLights[i];
            if (lt.w > 0.001) {
              float d = length(vWorldPos.xz - lt.xy);
              float k = 1.0 / max(1.0, lt.z * lt.z * 0.24);
              float glow = exp(-d * d * k) * lt.w;
              col += uExtraLightColors[i] * glow * 0.22 * bladeMask;
            }
          }

          // Exponential squared fog matching scene.fog
          float distToCam = length(cameraPosition - vWorldPos);
          float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * distToCam * distToCam);
          col = mix(col, uFogColor, clamp(fogFactor, 0.0, 1.0));

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });

    this.trunkMat = new THREE.MeshStandardMaterial({
      map: this.textures.treeBark,
      roughness: 0.94,
      metalness: 0.04,
      flatShading: true,
    });

    this.deadBarkMat = new THREE.MeshStandardMaterial({
      map: this.textures.deadBark,
      bumpMap: this.textures.deadBark,
      bumpScale: 0.06,
      roughness: 0.95,
      metalness: 0.02,
      flatShading: true,
    });

    this.foliageMat = new THREE.MeshStandardMaterial({
      map: this.textures.pineFoliage,
      roughness: 0.9,
      metalness: 0.03,
      flatShading: true,
    });

    this.rockMat = new THREE.MeshStandardMaterial({
      map: this.textures.mossyRock,
      roughness: 0.9,
      metalness: 0.08,
      flatShading: true,
    });

    this.puddleMat = new THREE.MeshStandardMaterial({
      color: 0x162229,
      roughness: 0.14,
      metalness: 0.58,
      transparent: true,
      opacity: 0.84,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });

    this.rubbleMat = new THREE.MeshStandardMaterial({
      map: this.textures.mossyRock,
      color: 0x7a807d,
      roughness: 0.94,
      metalness: 0.06,
      flatShading: true,
    });

    this.stakeMat = new THREE.MeshStandardMaterial({
      map: this.textures.treeBark,
      color: 0x6c5138,
      roughness: 0.92,
      metalness: 0.04,
      flatShading: true,
    });

    this.bushMat = new THREE.MeshStandardMaterial({
      map: this.textures.bushFoliage,
      color: 0xe8eedc,
      bumpMap: this.textures.bushFoliage,
      bumpScale: 0.06,
      roughness: 0.96,
      metalness: 0.0,
      flatShading: true,
    });

    this.bushTipMat = new THREE.MeshStandardMaterial({
      map: this.textures.bushFoliage,
      color: 0xffffff,
      bumpMap: this.textures.bushFoliage,
      bumpScale: 0.05,
      roughness: 0.95,
      metalness: 0.0,
      flatShading: true,
    });

    this.flowerStemMat = new THREE.MeshStandardMaterial({
      color: 0x22381c,
      roughness: 0.94,
      metalness: 0.02,
      flatShading: true,
    });

    this.flowerPetalMats = [
      new THREE.MeshStandardMaterial({ color: 0x5c6862, roughness: 0.92, flatShading: true }),
      new THREE.MeshStandardMaterial({ color: 0x4d3f5e, roughness: 0.92, flatShading: true }),
      new THREE.MeshStandardMaterial({ color: 0x6e5b38, roughness: 0.92, flatShading: true }),
      new THREE.MeshStandardMaterial({ color: 0x3d516b, roughness: 0.92, flatShading: true }),
    ];

    this.mushroomStemMat = new THREE.MeshStandardMaterial({
      color: 0x7c7465,
      roughness: 0.92,
      metalness: 0.02,
    });

    this.mushroomCapMats = [
      new THREE.MeshStandardMaterial({ color: 0x6b2f2a, roughness: 0.88, metalness: 0.03 }),
      new THREE.MeshStandardMaterial({ color: 0x5e4532, roughness: 0.9, metalness: 0.02 }),
      new THREE.MeshStandardMaterial({ color: 0x6e624d, roughness: 0.9, metalness: 0.02 }),
    ];

    this.ravenBodyMat = new THREE.MeshStandardMaterial({
      color: 0x1d232d,
      roughness: 0.36,
      metalness: 0.34,
      flatShading: true,
    });

    this.ravenFeatherMat = new THREE.MeshStandardMaterial({
      color: 0x2a3342,
      roughness: 0.42,
      metalness: 0.28,
      flatShading: true,
    });

    this.ravenBeakMat = new THREE.MeshStandardMaterial({
      color: 0x5c646f,
      roughness: 0.46,
      metalness: 0.22,
      flatShading: true,
    });

    this.ravenEyeMat = new THREE.MeshBasicMaterial({
      color: 0x9fb0c4,
    });

    // Shared tree geometries (origin at y=0)
    this.trunkGeo = new THREE.CylinderGeometry(0.17, 0.27, 1.85, 6);
    this.trunkGeo.translate(0, 0.92, 0);

    // Shared low-poly gnarled dead tree geometries (weathered trail variant, no foliage)
    this.deadTrunkGeo = createLoftedMeshGeometry(
      [
        { y: -0.06, x: 0.0,   z: 0.0,   rx: 0.36, rz: 0.34 }, // Flared root collar
        { y: 0.42,  x: 0.03,  z: 0.01,  rx: 0.24, rz: 0.22 }, // Lower trunk
        { y: 1.05,  x: -0.05, z: 0.04,  rx: 0.21, rz: 0.19 }, // Mid bend
        { y: 1.75,  x: 0.04,  z: -0.03, rx: 0.17, rz: 0.16 }, // Upper lean
        { y: 2.55,  x: -0.06, z: 0.02,  rx: 0.12, rz: 0.11 }, // Forked crown
        { y: 3.25,  x: -0.02, z: -0.04, rx: 0.07, rz: 0.065 }, // Tapered snag
        { y: 3.72,  x: 0.02,  z: -0.02, rx: 0.028, rz: 0.024 }, // Broken jagged tip
      ],
      6,
      { uvScaleX: 1, uvScaleY: 2.8 }
    );
    this.deadBranchGeo = new THREE.CylinderGeometry(0.028, 0.092, 1.38, 5);
    this.deadBranchGeo.translate(0, 0.69, 0);
    this.deadTwigGeo = new THREE.CylinderGeometry(0.012, 0.036, 0.78, 4);
    this.deadTwigGeo.translate(0, 0.39, 0);
    this.deadRootGeo = new THREE.CylinderGeometry(0.035, 0.11, 0.68, 5);
    this.deadRootGeo.translate(0, 0.34, 0);

    this.cone1Geo = new THREE.ConeGeometry(1.18, 1.9, 7);
    this.cone1Geo.translate(0, 2.15, 0);

    this.cone2Geo = new THREE.ConeGeometry(0.94, 1.65, 7);
    this.cone2Geo.translate(0, 3.15, 0);

    this.cone3Geo = new THREE.ConeGeometry(0.66, 1.35, 7);
    this.cone3Geo.translate(0, 4.02, 0);

    this.rockGeo = new THREE.DodecahedronGeometry(0.55, 0);

    // Shared variety prop geometries
    this.rubbleBlockGeo = new THREE.BoxGeometry(0.62, 0.34, 0.42);
    this.rubblePillarGeo = new THREE.CylinderGeometry(0.22, 0.28, 0.95, 6);
    this.rubbleChunkGeo = new THREE.DodecahedronGeometry(0.2, 0);
    this.stakeGeo = new THREE.CylinderGeometry(0.032, 0.055, 1.12, 5);
    this.stakeGeo.translate(0, 0.56, 0);
    this.stakeTipGeo = new THREE.ConeGeometry(0.04, 0.26, 5);
    this.stakeTipGeo.translate(0, 1.24, 0);
    this.crossBarGeo = new THREE.BoxGeometry(1.0, 0.075, 0.075);
    this.bushLobeGeo = new THREE.IcosahedronGeometry(0.36, 1);
    const bushPos = this.bushLobeGeo.attributes.position;
    for (let i = 0; i < bushPos.count; i++) {
      const vx = bushPos.getX(i);
      const vy = bushPos.getY(i);
      const vz = bushPos.getZ(i);
      // Deterministic hash so shared vertices move identically without tearing
      const h = Math.sin(vx * 127.1 + vy * 311.7 + vz * 74.7) * 43758.5453;
      const jitter = 0.72 + (h - Math.floor(h)) * 0.56;
      bushPos.setXYZ(i, vx * jitter, vy * (0.8 + (h - Math.floor(h)) * 0.42), vz * jitter);
    }
    this.bushLobeGeo.computeVertexNormals();
    this.bushTuftGeo = new THREE.ConeGeometry(0.14, 0.34, 4);
    this.bushTuftGeo.translate(0, 0.14, 0);
    this.stemGeo = new THREE.CylinderGeometry(0.012, 0.018, 0.28, 4);
    this.stemGeo.translate(0, 0.14, 0);
    this.petalGeo = new THREE.DodecahedronGeometry(0.068, 0);
    this.mushroomStemGeo = new THREE.CylinderGeometry(0.025, 0.038, 0.18, 6);
    this.mushroomStemGeo.translate(0, 0.09, 0);
    this.mushroomCapGeo = new THREE.SphereGeometry(0.1, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.55);

    // Shared detailed low-poly raven geometries (body lofted along local Y, then tilted to face +Z)
    this.ravenBodyGeo = createLoftedMeshGeometry(
      [
        { y: -0.22, z: -0.02, rx: 0.028, rz: 0.024 }, // Tail base / rump
        { y: -0.14, z: -0.01, rx: 0.075, rz: 0.068 }, // Lower torso
        { y: -0.02, z: 0.012, rx: 0.112, rz: 0.102 }, // Broad chest / belly
        { y: 0.09,  z: 0.018, rx: 0.106, rz: 0.096 }, // Rounded breast / shoulders
        { y: 0.18,  z: 0.008, rx: 0.072, rz: 0.066 }, // Shaggy neck ruff base
        { y: 0.23,  z: 0.0,   rx: 0.052, rz: 0.052 }, // Neck socket
      ],
      8
    );
    this.ravenBodyGeo.rotateX(Math.PI * 0.36);

    // Subtle throat / hackle tuft under the chin
    this.ravenRuffGeo = new THREE.ConeGeometry(0.058, 0.11, 5);
    this.ravenRuffGeo.rotateX(Math.PI * 0.85);

    // Sculpted head (slightly elongated crown)
    this.ravenHeadGeo = createLoftedMeshGeometry(
      [
        { y: -0.055, z: -0.01, rx: 0.055, rz: 0.058 },
        { y: 0.0,    z: 0.006, rx: 0.072, rz: 0.082 },
        { y: 0.05,   z: 0.004, rx: 0.058, rz: 0.068 },
        { y: 0.078,  z: -0.01, rx: 0.032, rz: 0.036 },
      ],
      8
    );

    // Slightly hooked upper mandible + slender lower beak
    this.ravenUpperBeakGeo = new THREE.ConeGeometry(0.024, 0.135, 5);
    this.ravenUpperBeakGeo.rotateX(Math.PI * 0.52);
    this.ravenLowerBeakGeo = new THREE.ConeGeometry(0.017, 0.11, 4);
    this.ravenLowerBeakGeo.rotateX(Math.PI * 0.46);
    this.ravenEyeGeo = new THREE.SphereGeometry(0.012, 6, 5);

    // Tapered feather blade reused for fanned wedge tail and wing tip primaries
    this.ravenTailFeatherGeo = new THREE.BoxGeometry(0.046, 0.014, 0.21);
    this.ravenTailFeatherGeo.translate(0, 0, -0.095);

    // Inner wing (shoulder/coverts) + outer primary wing feathers per side
    this.ravenInnerWingLGeo = new THREE.BoxGeometry(0.18, 0.028, 0.145);
    this.ravenInnerWingLGeo.translate(0.09, 0, -0.02);
    this.ravenOuterWingLGeo = new THREE.BoxGeometry(0.17, 0.018, 0.11);
    this.ravenOuterWingLGeo.translate(0.085, 0, -0.018);

    this.ravenInnerWingRGeo = new THREE.BoxGeometry(0.18, 0.028, 0.145);
    this.ravenInnerWingRGeo.translate(-0.09, 0, -0.02);
    this.ravenOuterWingRGeo = new THREE.BoxGeometry(0.17, 0.018, 0.11);
    this.ravenOuterWingRGeo.translate(-0.085, 0, -0.018);

    this.ravenPrimaryTipGeo = new THREE.BoxGeometry(0.075, 0.012, 0.026);

    // Articulated leg (feathered thigh, slender tarsus, and splayed toes)
    this.ravenThighGeo = new THREE.ConeGeometry(0.028, 0.075, 5);
    this.ravenThighGeo.rotateX(Math.PI);
    this.ravenLegGeo = new THREE.CylinderGeometry(0.009, 0.011, 0.125, 4);
    this.ravenToeGeo = new THREE.BoxGeometry(0.011, 0.01, 0.055);
  }

  _initLighting() {
    this.hemi = new THREE.HemisphereLight(0x9fb5cc, 0x2c2922, 1.35);
    this.group.add(this.hemi);

    this.moonLight = new THREE.DirectionalLight(0xb2c8e3, 1.75);
    this.moonLight.position.set(7, 16, 6);
    this.moonLight.castShadow = true;
    this.moonLight.shadow.mapSize.set(1024, 1024);
    this.moonLight.shadow.camera.near = 2;
    this.moonLight.shadow.camera.far = 42;
    const d = 14;
    this.moonLight.shadow.camera.left = -d;
    this.moonLight.shadow.camera.right = d;
    this.moonLight.shadow.camera.top = d;
    this.moonLight.shadow.camera.bottom = -d;
    this.moonLight.shadow.bias = -0.0005;
    this.group.add(this.moonLight);
    this.group.add(this.moonLight.target);

    // Warm lantern light following the knight
    this.lanternLight = new THREE.PointLight(0xffcb94, 7.8, 10.5, 1.5);
    this.lanternLight.position.set(0, 2.2, 0);
    this.group.add(this.lanternLight);
  }

  _initMist() {
    const mistTex = createMistTexture();
    const mistGeo = new THREE.PlaneGeometry(13.5, 7.2);
    this.mistMat = new THREE.MeshBasicMaterial({
      map: mistTex,
      transparent: true,
      opacity: 0.27,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.lowMistMat = new THREE.MeshBasicMaterial({
      map: mistTex,
      transparent: true,
      opacity: 0.21,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    this.mistPlanes = [];
    for (let i = 0; i < 22; i++) {
      const isLow = i % 2 === 0;
      const mesh = new THREE.Mesh(mistGeo, isLow ? this.lowMistMat : this.mistMat);
      mesh.rotation.x = -Math.PI * 0.5;
      const scale = isLow ? 0.85 + (i % 3) * 0.18 : 1.05 + (i % 4) * 0.14;
      mesh.scale.set(scale, scale * 0.9, 1);
      const baseX = ((i % 4) - 1.5) * 3.4 + (Math.random() - 0.5) * 1.4;
      const offsetZ = -22 + i * 1.85;
      mesh.position.set(baseX, isLow ? 0.22 + (i % 3) * 0.12 : 0.65 + (i % 4) * 0.18, offsetZ);
      this.group.add(mesh);
      this.mistPlanes.push({
        mesh,
        baseX,
        offsetZ,
        speedX: (i % 2 === 0 ? 1 : -1) * (0.35 + (i % 4) * 0.1),
        phase: i * 0.9,
      });
    }
  }

  _initRain() {
    const createLayer = (count, isNear) => {
      const positions = new Float32Array(count * 6);
      const colors = new Float32Array(count * 6);
      const drops = [];
      for (let i = 0; i < count; i++) {
        drops.push({
          rx: (Math.random() - 0.5) * (isNear ? 22 : 28),
          y: Math.random() * 14,
          rz: (Math.random() - 0.5) * (isNear ? 24 : 30),
          speed: isNear ? 24 + Math.random() * 8 : 16 + Math.random() * 6,
          len: isNear ? 1.15 + Math.random() * 0.65 : 0.72 + Math.random() * 0.42,
        });
        const ci = i * 6;
        // Soft fading tail (top vertex) -> crisp cool droplet tip (bottom vertex)
        colors[ci] = isNear ? 0.16 : 0.1;
        colors[ci + 1] = isNear ? 0.2 : 0.13;
        colors[ci + 2] = isNear ? 0.25 : 0.17;
        colors[ci + 3] = isNear ? 0.78 : 0.52;
        colors[ci + 4] = isNear ? 0.88 : 0.62;
        colors[ci + 5] = isNear ? 0.98 : 0.74;
      }

      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      const mat = new THREE.LineBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const mesh = new THREE.LineSegments(geo, mat);
      mesh.frustumCulled = false;
      mesh.visible = false;
      this.group.add(mesh);
      return { mesh, mat, positions, drops, isNear, maxOpacity: isNear ? 0.36 : 0.2 };
    };

    const nearCount = Math.round(WEATHER.rainDropCount * 0.6);
    const farCount = Math.round(WEATHER.rainDropCount * 0.85);
    this._rainLayers = [createLayer(farCount, false), createLayer(nearCount, true)];
  }

  setRaining(active) {
    this.raining = Boolean(active);
  }

  reset(seed = Math.floor(Math.random() * 0xffffffff)) {
    this.seed = seed >>> 0;
    this.bridgeRanges = [];
    for (const chunk of this.chunks.values()) {
      this._disposeChunk(chunk);
    }
    this.chunks.clear();
    this._obstaclesDirty = true;
    this._puddlesDirty = true;
    this.update(0, 0, { x: 0, z: -1.4 }, { x: 0, z: 0 }, 1);
  }

  // Returns the northernmost (most negative Z) edge of all currently rendered forest chunks
  getFrontierZ() {
    const C = WORLD.chunkLength;
    let minZ = Infinity;
    for (const idx of this.chunks.keys()) {
      const cMin = WORLD.chunkOriginZ - idx * C - C;
      if (cMin < minZ) minZ = cMin;
    }
    return minZ === Infinity ? WORLD.chunkOriginZ : minZ;
  }

  // Suppress forest floor, grass, props, and side tree walls for future chunks in a bridge Z range
  addBridgeRange(zMin, zMax) {
    const minZ = Math.min(zMin, zMax);
    const maxZ = Math.max(zMin, zMax);
    this.bridgeRanges.push({ zMin: minZ, zMax: maxZ });
  }

  _chunkIndexForZ(z) {
    return Math.floor((WORLD.chunkOriginZ - z) / WORLD.chunkLength);
  }

  _createFloorGeometry(zMin, zMax, width) {
    const geo = new THREE.PlaneGeometry(width, zMax - zMin, 4, 4);
    geo.rotateX(-Math.PI / 2);
    const zCenter = (zMin + zMax) * 0.5;
    geo.translate(0, 0, zCenter);

    const pos = geo.attributes.position;
    const uv = geo.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      uv.setXY(i, x / 3.8, z / 3.8);
    }
    uv.needsUpdate = true;
    return geo;
  }

  _buildWallRubble(rng, x, z, chunkGroup) {
    const group = new THREE.Group();
    group.position.set(x, 0, z);
    group.rotation.y = rng() * Math.PI * 2;

    // Broken stone pillar stump
    const pillar = new THREE.Mesh(this.rubblePillarGeo, this.rubbleMat);
    const pillarH = 0.75 + rng() * 0.55;
    pillar.scale.set(1, pillarH, 1);
    pillar.position.set(-0.32, 0.45 * pillarH, 0.04);
    pillar.rotation.z = (rng() - 0.5) * 0.14;
    pillar.castShadow = true;
    pillar.receiveShadow = true;
    group.add(pillar);

    // Crumbling low ashlar wall blocks
    const blockCount = 3 + Math.floor(rng() * 2);
    for (let i = 0; i < blockCount; i++) {
      const block = new THREE.Mesh(this.rubbleBlockGeo, this.rubbleMat);
      const bx = -0.1 + i * 0.36 + (rng() - 0.5) * 0.14;
      const by = i < 2 ? 0.17 : 0.44;
      const bz = (rng() - 0.5) * 0.16;
      block.position.set(bx, by, bz);
      block.scale.set(0.85 + rng() * 0.35, 0.8 + rng() * 0.4, 0.85 + rng() * 0.3);
      block.rotation.set((rng() - 0.5) * 0.16, (rng() - 0.5) * 0.35, (rng() - 0.5) * 0.2);
      block.castShadow = true;
      block.receiveShadow = true;
      group.add(block);
    }

    // Scattered fallen rubble chunks
    const chunkCount = 4 + Math.floor(rng() * 4);
    for (let i = 0; i < chunkCount; i++) {
      const chunk = new THREE.Mesh(this.rubbleChunkGeo, this.rubbleMat);
      const angle = rng() * Math.PI * 2;
      const dist = 0.35 + rng() * 0.65;
      const s = 0.65 + rng() * 0.75;
      chunk.scale.set(s * 1.15, s * 0.7, s);
      chunk.position.set(Math.cos(angle) * dist, s * 0.08, Math.sin(angle) * dist);
      chunk.rotation.set(rng() * 0.8, rng() * Math.PI * 2, rng() * 0.8);
      chunk.castShadow = true;
      chunk.receiveShadow = true;
      group.add(chunk);
    }

    chunkGroup.add(group);
    return group;
  }

  _buildSpikeFence(rng, x, z, angle, length, chunkGroup) {
    const group = new THREE.Group();
    group.position.set(x, 0, z);
    group.rotation.y = angle;

    const stakeCount = Math.max(5, Math.round(length / 0.32));
    for (let i = 0; i < stakeCount; i++) {
      const u = stakeCount > 1 ? i / (stakeCount - 1) - 0.5 : 0;
      const sx = u * length;
      const scaleH = 0.84 + rng() * 0.32;
      const leanX = 0.14 + rng() * 0.18;
      const leanZ = (rng() - 0.5) * 0.1;

      const stakePivot = new THREE.Group();
      stakePivot.position.set(sx, 0, (rng() - 0.5) * 0.06);
      stakePivot.rotation.set(leanX, rng() * 0.4, leanZ);
      stakePivot.scale.set(1, scaleH, 1);

      const shaft = new THREE.Mesh(this.stakeGeo, this.stakeMat);
      shaft.castShadow = true;
      shaft.receiveShadow = true;
      stakePivot.add(shaft);

      const tip = new THREE.Mesh(this.stakeTipGeo, this.stakeMat);
      tip.castShadow = true;
      stakePivot.add(tip);

      group.add(stakePivot);
    }

    // Horizontal binding crossbars
    for (const barY of [0.34, 0.72]) {
      const bar = new THREE.Mesh(this.crossBarGeo, this.stakeMat);
      bar.scale.set(length + 0.18, 1, 1);
      bar.position.set(0, barY, -0.02 + barY * 0.16);
      bar.rotation.z = (rng() - 0.5) * 0.04;
      bar.castShadow = true;
      bar.receiveShadow = true;
      group.add(bar);
    }

    chunkGroup.add(group);
    return group;
  }

  _buildDeadTree(rng, x, z, scale, rotY, chunkGroup) {
    const group = new THREE.Group();
    group.position.set(x, 0, z);
    group.rotation.y = rotY;
    group.scale.setScalar(scale);

    // Gnarled main trunk
    const trunk = new THREE.Mesh(this.deadTrunkGeo, this.deadBarkMat);
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    group.add(trunk);

    // 3-4 exposed knobby roots gripping the ground
    const rootCount = 3 + Math.floor(rng() * 2);
    for (let i = 0; i < rootCount; i++) {
      const a = (i / rootCount) * Math.PI * 2 + rng() * 0.45;
      const root = new THREE.Mesh(this.deadRootGeo, this.deadBarkMat);
      root.position.set(Math.cos(a) * 0.14, 0.22, Math.sin(a) * 0.14);
      root.rotation.order = 'YXZ';
      root.rotation.y = -a + Math.PI / 2;
      root.rotation.x = 1.92 + rng() * 0.25;
      root.scale.set(0.85 + rng() * 0.3, 0.8 + rng() * 0.45, 0.85 + rng() * 0.3);
      root.castShadow = true;
      root.receiveShadow = true;
      group.add(root);
    }

    // 4-5 bare crooked primary branches radiating at staggered heights
    const branchCount = 4 + Math.floor(rng() * 2);
    for (let i = 0; i < branchCount; i++) {
      const t = i / Math.max(1, branchCount - 1);
      const y = 1.35 + t * 1.55 + (rng() - 0.5) * 0.22;
      const a = (i / branchCount) * Math.PI * 2 + rng() * 0.7;
      const tilt = 0.62 + (1 - t) * 0.36 + rng() * 0.24;
      const bScale = 0.78 + (1 - t) * 0.42 + rng() * 0.2;

      const branchPivot = new THREE.Group();
      branchPivot.position.set(0, y, 0);
      branchPivot.rotation.order = 'YXZ';
      branchPivot.rotation.y = a;
      branchPivot.rotation.z = tilt;

      const branch = new THREE.Mesh(this.deadBranchGeo, this.deadBarkMat);
      branch.scale.set(0.88 + rng() * 0.25, bScale, 0.88 + rng() * 0.25);
      branch.castShadow = true;
      branch.receiveShadow = true;
      branchPivot.add(branch);

      // Secondary fork / twig off each limb for a spooky skeletal silhouette
      const twigCount = rng() < 0.75 ? 2 : 1;
      for (let j = 0; j < twigCount; j++) {
        const twig = new THREE.Mesh(this.deadTwigGeo, this.deadBarkMat);
        const along = (0.48 + j * 0.28 + rng() * 0.14) * bScale;
        twig.position.set(0, along * 1.12, 0);
        twig.rotation.set(
          (rng() - 0.5) * 0.8,
          rng() * Math.PI * 2,
          (j % 2 === 0 ? 1 : -1) * (0.48 + rng() * 0.42)
        );
        twig.scale.setScalar(0.7 + rng() * 0.48);
        twig.castShadow = true;
        twig.receiveShadow = true;
        branchPivot.add(twig);
      }

      group.add(branchPivot);
    }

    chunkGroup.add(group);
    return group;
  }

  _buildBush(rng, x, z, chunkGroup) {
    const group = new THREE.Group();
    group.position.set(x, 0, z);
    const scale = 1.25 + rng() * 0.45;
    group.scale.setScalar(scale);

    const lobeCount = 4 + Math.floor(rng() * 3);
    for (let i = 0; i < lobeCount; i++) {
      const lobe = new THREE.Mesh(
        this.bushLobeGeo,
        i % 3 === 1 ? this.bushTipMat : this.bushMat
      );
      const angle = (i / lobeCount) * Math.PI * 2 + rng() * 0.5;
      const dist = i === 0 ? 0 : 0.23 + rng() * 0.17;
      const ls = i === 0 ? 1.08 : 0.76 + rng() * 0.34;
      lobe.scale.set(ls * (0.9 + rng() * 0.24), ls * (0.78 + rng() * 0.28), ls * (0.9 + rng() * 0.22));
      lobe.position.set(Math.cos(angle) * dist, ls * 0.26, Math.sin(angle) * dist);
      lobe.rotation.set(rng() * 0.8, rng() * Math.PI * 2, rng() * 0.8);
      lobe.castShadow = true;
      lobe.receiveShadow = true;
      group.add(lobe);
    }

    // Protruding foliage tufts for a fizzy, jagged silhouette distinct from flat puddles
    const tuftCount = 6 + Math.floor(rng() * 4);
    for (let i = 0; i < tuftCount; i++) {
      const isCrown = i < 2;
      const tuft = new THREE.Mesh(
        this.bushTuftGeo,
        i % 2 === 0 || isCrown ? this.bushTipMat : this.bushMat
      );
      const angle = (i / Math.max(1, tuftCount - 2)) * Math.PI * 2 + rng() * 0.65;
      const dist = isCrown ? rng() * 0.16 : 0.26 + rng() * 0.24;
      const ty = isCrown ? 0.34 + rng() * 0.14 : 0.12 + rng() * 0.22;
      const ts = isCrown ? 0.85 + rng() * 0.35 : 0.7 + rng() * 0.45;
      tuft.scale.set(ts * (0.85 + rng() * 0.35), ts * (0.9 + rng() * 0.4), ts * (0.85 + rng() * 0.35));
      tuft.position.set(Math.cos(angle) * dist, ty, Math.sin(angle) * dist);
      const tilt = isCrown ? 0.15 + rng() * 0.35 : 0.55 + rng() * 0.55;
      tuft.rotation.set(Math.sin(angle) * tilt, -angle, -Math.cos(angle) * tilt);
      tuft.castShadow = true;
      tuft.receiveShadow = true;
      group.add(tuft);
    }

    chunkGroup.add(group);
    return {
      x,
      z,
      radius: 0.56 * scale,
      baseScale: scale,
      group,
      rustle: 0,
      phase: rng() * Math.PI * 2,
    };
  }

  _buildFlowerTuft(rng, x, z, chunkGroup) {
    const group = new THREE.Group();
    group.position.set(x, 0, z);
    const petalMat = this.flowerPetalMats[Math.floor(rng() * this.flowerPetalMats.length)];
    const flowerCount = 3 + Math.floor(rng() * 4);

    for (let i = 0; i < flowerCount; i++) {
      const angle = (i / flowerCount) * Math.PI * 2 + rng() * 0.8;
      const dist = 0.06 + rng() * 0.24;
      const fx = Math.cos(angle) * dist;
      const fz = Math.sin(angle) * dist;
      const h = 0.78 + rng() * 0.5;

      const stem = new THREE.Mesh(this.stemGeo, this.flowerStemMat);
      stem.position.set(fx, 0, fz);
      stem.scale.set(1, h, 1);
      stem.rotation.set((rng() - 0.5) * 0.26, rng() * Math.PI, (rng() - 0.5) * 0.26);
      group.add(stem);

      const petal = new THREE.Mesh(this.petalGeo, petalMat);
      petal.position.set(fx, 0.28 * h, fz);
      petal.scale.setScalar(0.8 + rng() * 0.48);
      petal.rotation.y = rng() * Math.PI * 2;
      group.add(petal);
    }

    chunkGroup.add(group);
    return group;
  }

  _buildMushroomCluster(rng, x, z, chunkGroup) {
    const group = new THREE.Group();
    group.position.set(x, 0, z);
    const capMat = this.mushroomCapMats[Math.floor(rng() * this.mushroomCapMats.length)];
    const count = 3 + Math.floor(rng() * 3);

    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + rng() * 0.7;
      const dist = i === 0 ? 0 : 0.1 + rng() * 0.18;
      const mx = Math.cos(angle) * dist;
      const mz = Math.sin(angle) * dist;
      const s = i === 0 ? 1.1 + rng() * 0.3 : 0.65 + rng() * 0.45;

      const mush = new THREE.Group();
      mush.position.set(mx, 0, mz);
      mush.rotation.set(
        Math.sin(angle) * (0.08 + rng() * 0.14),
        rng() * Math.PI * 2,
        -Math.cos(angle) * (0.08 + rng() * 0.14)
      );

      const stem = new THREE.Mesh(this.mushroomStemGeo, this.mushroomStemMat);
      stem.scale.set(s * 0.9, s, s * 0.9);
      stem.castShadow = true;
      mush.add(stem);

      const cap = new THREE.Mesh(this.mushroomCapGeo, capMat);
      cap.position.y = 0.165 * s;
      cap.scale.set(s * (1.0 + rng() * 0.25), s * (0.72 + rng() * 0.22), s * (1.0 + rng() * 0.25));
      cap.castShadow = true;
      cap.receiveShadow = true;
      mush.add(cap);

      group.add(mush);
    }

    chunkGroup.add(group);
    return group;
  }

  _buildRaven(rng, x, z, chunkGroup, perch = null) {
    const root = new THREE.Group();
    const scale = 0.78 + rng() * 0.2;
    const isTreeTop = Boolean(perch && perch.y > 0.5);
    // Foot bottom sits at local y = -0.195; ground sits slightly above grass base
    const baseY = isTreeTop ? perch.y + 0.195 * scale : 0.21 * scale;
    root.position.set(x, baseY, z);
    root.scale.setScalar(scale);
    const baseYaw = rng() * Math.PI * 2;
    root.rotation.y = baseYaw;

    // Sculpted plump chest/back torso + throat ruff
    const body = new THREE.Mesh(this.ravenBodyGeo, this.ravenBodyMat);
    body.castShadow = true;
    root.add(body);

    const ruff = new THREE.Mesh(this.ravenRuffGeo, this.ravenFeatherMat);
    ruff.position.set(0, 0.08, 0.13);
    root.add(ruff);

    // 3-feather fanned wedge tail characteristic of ravens
    const tailGroup = new THREE.Group();
    tailGroup.position.set(0, -0.06, -0.17);
    tailGroup.rotation.x = 0.24;
    for (const [offsetX, yaw, lenScale] of [
      [-0.03, 0.24, 0.88],
      [0, 0, 1.08],
      [0.03, -0.24, 0.88],
    ]) {
      const feather = new THREE.Mesh(
        this.ravenTailFeatherGeo,
        yaw === 0 ? this.ravenBodyMat : this.ravenFeatherMat
      );
      feather.position.x = offsetX;
      feather.rotation.y = yaw;
      feather.scale.set(1, 1, lenScale);
      feather.castShadow = true;
      tailGroup.add(feather);
    }
    root.add(tailGroup);

    // Feathered thighs, slender tarsi & splayed talons
    for (const side of [-1, 1]) {
      const thigh = new THREE.Mesh(this.ravenThighGeo, this.ravenFeatherMat);
      thigh.position.set(side * 0.048, -0.075, -0.005);
      root.add(thigh);

      const leg = new THREE.Mesh(this.ravenLegGeo, this.ravenBeakMat);
      leg.position.set(side * 0.046, -0.135, 0.004);
      leg.rotation.x = -0.12;
      root.add(leg);

      for (const toeAngle of [-0.36, 0, 0.36]) {
        const toe = new THREE.Mesh(this.ravenToeGeo, this.ravenBeakMat);
        toe.position.set(
          side * 0.046 + Math.sin(toeAngle) * 0.018,
          -0.192,
          0.02 + Math.cos(toeAngle) * 0.018
        );
        toe.rotation.y = toeAngle;
        root.add(toe);
      }
      const hallux = new THREE.Mesh(this.ravenToeGeo, this.ravenBeakMat);
      hallux.position.set(side * 0.046, -0.192, -0.018);
      hallux.scale.set(1, 1, 0.7);
      root.add(hallux);
    }

    // Articulated head with sculpted crown, eyes, and two-part slightly hooked beak
    const headPivot = new THREE.Group();
    headPivot.position.set(0, 0.135, 0.155);
    const head = new THREE.Mesh(this.ravenHeadGeo, this.ravenBodyMat);
    head.castShadow = true;
    headPivot.add(head);

    const upperBeak = new THREE.Mesh(this.ravenUpperBeakGeo, this.ravenBeakMat);
    upperBeak.position.set(0, 0.004, 0.105);
    headPivot.add(upperBeak);

    const lowerBeak = new THREE.Mesh(this.ravenLowerBeakGeo, this.ravenBeakMat);
    lowerBeak.position.set(0, -0.014, 0.095);
    headPivot.add(lowerBeak);

    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(this.ravenEyeGeo, this.ravenEyeMat);
      eye.position.set(side * 0.048, 0.024, 0.046);
      headPivot.add(eye);
    }
    root.add(headPivot);

    // Layered articulated wings (inner coverts + outer primaries + splayed tip feathers)
    const buildWing = (side) => {
      const isLeft = side > 0;
      const shoulderPivot = new THREE.Group();
      shoulderPivot.position.set(side * 0.072, 0.055, 0.025);
      shoulderPivot.rotation.order = 'YZX';
      shoulderPivot.rotation.set(1.22, side * 1.42, -side * 0.16);

      const inner = new THREE.Mesh(
        isLeft ? this.ravenInnerWingLGeo : this.ravenInnerWingRGeo,
        this.ravenBodyMat
      );
      inner.castShadow = true;
      shoulderPivot.add(inner);

      const outerPivot = new THREE.Group();
      outerPivot.position.set(side * 0.165, 0.002, -0.015);
      outerPivot.rotation.z = -side * 0.18;

      const outer = new THREE.Mesh(
        isLeft ? this.ravenOuterWingLGeo : this.ravenOuterWingRGeo,
        this.ravenFeatherMat
      );
      outer.castShadow = true;
      outerPivot.add(outer);

      // 3 splayed primary flight-feather tips for a sharp raven silhouette in flight
      for (let f = 0; f < 3; f++) {
        const tip = new THREE.Mesh(this.ravenPrimaryTipGeo, this.ravenBodyMat);
        tip.position.set(side * (0.165 + f * 0.012), 0, -0.055 + f * 0.036);
        tip.rotation.y = side * (-0.28 + f * 0.24);
        outerPivot.add(tip);
      }

      shoulderPivot.add(outerPivot);
      root.add(shoulderPivot);
      return { shoulderPivot, outerPivot };
    };

    const leftWing = buildWing(1);
    const rightWing = buildWing(-1);

    chunkGroup.add(root);

    return {
      root,
      headPivot,
      leftWingPivot: leftWing.shoulderPivot,
      rightWingPivot: rightWing.shoulderPivot,
      leftOuterWingPivot: leftWing.outerPivot,
      rightOuterWingPivot: rightWing.outerPivot,
      x,
      y: baseY,
      baseY,
      z,
      baseYaw,
      isTreeTop,
      treeIdx: isTreeTop ? perch.treeIdx : -1,
      phase: rng() * Math.PI * 2,
      state: 'perched', // 'perched' | 'flying' | 'gone'
      flightTime: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      triggerDist: isTreeTop ? 5.2 + rng() * 1.4 : 4.2 + rng() * 1.1,
    };
  }

  _buildChunk(idx) {
    const C = WORLD.chunkLength;
    const zMax = WORLD.chunkOriginZ - idx * C;
    const zMin = zMax - C;
    const rng = mulberry32(this.seed ^ Math.imul(idx + 17, 0x9e3779b1));

    const chunkGroup = new THREE.Group();
    const disposables = [];
    const obstacles = [];

    // Bridge levels (68 & 69) replace the forest floor and side tree walls with the bridge + river
    if (this.bridgeRanges.some((r) => zMin < r.zMax && zMax > r.zMin)) {
      return {
        idx,
        group: chunkGroup,
        disposables,
        obstacles,
        puddles: [],
        decorProps: [],
        bushes: [],
        ravens: [],
        treeTransforms: [],
        treeMeshes: [],
        rockMesh: null,
      };
    }

    // Ground plane (dark mossy forest floor)
    const totalWidth = WORLD.halfWidth * 2 + WORLD.borderDepth * 2 + 6;
    const floorGeo = this._createFloorGeometry(zMin, zMax, totalWidth);
    const floorMesh = new THREE.Mesh(floorGeo, this.floorMat);
    floorMesh.receiveShadow = true;
    chunkGroup.add(floorMesh);
    disposables.push(floorGeo);

    // Collect tree transforms: dense boundary wall + deeper forest trees on left & right
    const treeTransforms = [];
    const frontBoundaryCount = 12;
    const deepForestCount = 16;
    for (let side = -1; side <= 1; side += 2) {
      // Continuous front row right along the walkable stage edge
      for (let i = 0; i < frontBoundaryCount; i++) {
        const depthOffset = 0.35 + rng() * 0.85;
        const x = side * (WORLD.halfWidth + depthOffset);
        const z = zMin + ((i + 0.15 + rng() * 0.7) / frontBoundaryCount) * C;
        const scale = 0.92 + rng() * 0.44;
        const rotY = rng() * Math.PI * 2;
        const tint = 0.7 + rng() * 0.3;
        treeTransforms.push({ x, z, scale, rotY, tint, isTrail: false });
      }
      // Deeper forest canopy behind the boundary line
      for (let i = 0; i < deepForestCount; i++) {
        const depthOffset = 1.2 + rng() * (WORLD.borderDepth - 0.9);
        const x = side * (WORLD.halfWidth + depthOffset);
        const z = zMin + ((i + rng() * 0.85) / deepForestCount) * C;
        const scale = 0.9 + rng() * 0.52;
        const rotY = rng() * Math.PI * 2;
        const tint = 0.68 + rng() * 0.32;
        treeTransforms.push({ x, z, scale, rotY, tint, isTrail: false });
      }
    }

    // Procedural trees, stones & puddles inside the walkable trail (keep spawn chunk idx <= 0 clear of obstacles)
    const placedLocal = [];
    const puddles = [];
    const clearZones = [];
    const decorProps = [];
    const bushes = [];
    const ravens = [];
    const canPlaceObstacle = (x, z, r) => {
      // Never block the winding corridor
      if (Math.abs(x - corridorCenterX(z)) < 1.45 + r) return false;
      // Keep generous gap between obstacles so player & goblins never get wedged
      return !placedLocal.some((p) => Math.hypot(p.x - x, p.z - z) < p.r + r + 1.85);
    };

    if (idx >= 1) {
      // More trees inside the trail (2-3 attempts per chunk), guaranteed non-blocking
      const trailTreeTarget = 2 + (rng() < 0.55 ? 1 : 0);
      for (let attempt = 0; attempt < trailTreeTarget * 4 && placedLocal.length < trailTreeTarget; attempt++) {
        const x = (rng() - 0.5) * 2 * (WORLD.halfWidth - 1.35);
        const z = zMin + 1.4 + rng() * (C - 2.8);
        const scale = 0.78 + rng() * 0.32;
        const colR = 0.42 * scale;
        if (canPlaceObstacle(x, z, colR)) {
          placedLocal.push({ x, z, r: colR });
          const rotY = rng() * Math.PI * 2;
          const isDead = rng() < 0.22;
          if (isDead) {
            const deadGroup = this._buildDeadTree(rng, x, z, scale, rotY, chunkGroup);
            obstacles.push({
              x,
              z,
              radius: colR,
              kind: 'deadTree',
              group: deadGroup,
            });
          } else {
            const treeIdx = treeTransforms.length;
            treeTransforms.push({
              x,
              z,
              scale,
              rotY,
              tint: 0.76 + rng() * 0.25,
              isTrail: true,
            });
            obstacles.push({
              x,
              z,
              radius: colR,
              kind: 'tree',
              instanceIdx: treeIdx,
            });
          }
        }
      }

      // 1-2 mossy stones
      const rockCount = 1 + (rng() < 0.65 ? 1 : 0);
      for (let i = 0; i < rockCount * 3 && obstacles.filter((o) => o.kind === 'rock').length < rockCount; i++) {
        const x = (rng() - 0.5) * 2 * (WORLD.halfWidth - 1.0);
        const z = zMin + 1.2 + rng() * (C - 2.4);
        const scale = 0.72 + rng() * 0.58;
        const colR = scale * 0.47;
        if (canPlaceObstacle(x, z, colR)) {
          placedLocal.push({ x, z, r: colR });
          obstacles.push({
            x,
            z,
            radius: colR,
            kind: 'rock',
            instanceIdx: -1,
            scale,
            rotY: rng() * Math.PI * 2,
            rotX: rng() * 0.4,
          });
        }
      }

      // Wall rubble (~38% chance per chunk, solid obstacle)
      if (rng() < 0.38) {
        for (let attempt = 0; attempt < 6; attempt++) {
          const x = (rng() - 0.5) * 2 * (WORLD.halfWidth - 1.5);
          const z = zMin + 1.8 + rng() * (C - 3.6);
          const colR = 0.92;
          if (canPlaceObstacle(x, z, colR)) {
            placedLocal.push({ x, z, r: colR });
            const rubbleGroup = this._buildWallRubble(rng, x, z, chunkGroup);
            obstacles.push({
              x,
              z,
              radius: colR,
              kind: 'rubble',
              instanceIdx: -1,
              group: rubbleGroup,
            });
            clearZones.push({ x, z, r: 0.9 });
            break;
          }
        }
      }

      // Spike fence (~38% chance per chunk, solid barricade obstacles)
      if (rng() < 0.38) {
        for (let attempt = 0; attempt < 6; attempt++) {
          const x = (rng() - 0.5) * 2 * (WORLD.halfWidth - 1.8);
          const z = zMin + 1.8 + rng() * (C - 3.6);
          const length = 1.65 + rng() * 0.7;
          const angle = (rng() - 0.5) * 0.9;
          const halfLen = length * 0.5;
          const colR = 0.44;
          const nx = Math.cos(angle);
          const nz = -Math.sin(angle);
          const end1 = { x: x - nx * (halfLen - 0.2), z: z - nz * (halfLen - 0.2) };
          const end2 = { x: x + nx * (halfLen - 0.2), z: z + nz * (halfLen - 0.2) };
          if (
            canPlaceObstacle(x, z, colR) &&
            canPlaceObstacle(end1.x, end1.z, colR) &&
            canPlaceObstacle(end2.x, end2.z, colR)
          ) {
            const fenceGroup = this._buildSpikeFence(rng, x, z, angle, length, chunkGroup);
            for (const pt of [end1, { x, z }, end2]) {
              placedLocal.push({ x: pt.x, z: pt.z, r: colR });
              obstacles.push({
                x: pt.x,
                z: pt.z,
                radius: colR,
                kind: 'fence',
                instanceIdx: -1,
                group: fenceGroup,
              });
            }
            break;
          }
        }
      }

      // 0-2 irregular puddles (no collider)
      const puddleCount = Math.floor(rng() * 3);
      for (let i = 0; i < puddleCount; i++) {
        const x = (rng() - 0.5) * 2 * (WORLD.halfWidth - 1.6);
        const z = zMin + 1.4 + rng() * (C - 2.8);
        const r = 0.75 + rng() * 0.7;
        puddles.push({ x, z, r });
        const puddleGeo = new THREE.CircleGeometry(1, 9);
        const pPos = puddleGeo.attributes.position;
        for (let v = 1; v < pPos.count; v++) {
          const wobble = 0.72 + rng() * 0.52;
          pPos.setX(v, pPos.getX(v) * r * wobble);
          pPos.setY(v, pPos.getY(v) * r * (0.7 + rng() * 0.45));
        }
        puddleGeo.rotateX(-Math.PI / 2);
        const puddle = new THREE.Mesh(puddleGeo, this.puddleMat);
        puddle.position.set(x, 0.025, z);
        puddle.rotation.y = rng() * Math.PI * 2;
        puddle.receiveShadow = true;
        chunkGroup.add(puddle);
        disposables.push(puddleGeo);
      }

      // Multiple bushes per chunk (2-4, non-blocking decorative foliage)
      const bushCount = 2 + Math.floor(rng() * 3);
      for (let i = 0; i < bushCount; i++) {
        const sideBias = rng() < 0.7 ? (rng() < 0.5 ? -1 : 1) : 0;
        const x =
          sideBias !== 0
            ? sideBias * (2.6 + rng() * (WORLD.halfWidth - 2.3))
            : (rng() - 0.5) * 2 * (WORLD.halfWidth - 1.0);
        const z = zMin + 0.8 + rng() * (C - 1.6);
        const inPuddle = puddles.some((p) => Math.hypot(p.x - x, p.z - z) < p.r + 0.4);
        if (inPuddle) continue;
        const bush = this._buildBush(rng, x, z, chunkGroup);
        bushes.push(bush);
        decorProps.push(bush);
      }

      // Multiple flower tufts per chunk (2-5, non-blocking wildflower clumps)
      const flowerTuftCount = 2 + Math.floor(rng() * 4);
      for (let i = 0; i < flowerTuftCount; i++) {
        const x = (rng() - 0.5) * 2 * (WORLD.halfWidth - 0.75);
        const z = zMin + 0.7 + rng() * (C - 1.4);
        const inPuddle = puddles.some((p) => Math.hypot(p.x - x, p.z - z) < p.r + 0.35);
        if (inPuddle) continue;
        const tuftGroup = this._buildFlowerTuft(rng, x, z, chunkGroup);
        decorProps.push({ x, z, radius: 0.35, group: tuftGroup });
      }

      // Ravens (rare atmospheric detail: 30% chance per chunk, 1 raven or occasional pair; ~45% perch on treetops)
      if (rng() < 0.3) {
        const ravenCount = rng() < 0.25 ? 2 : 1;
        const usedTreeIdxs = new Set();
        for (let i = 0; i < ravenCount; i++) {
          const perchOnTree = rng() < 0.45;
          if (perchOnTree) {
            // Prefer trail trees & front-row boundary trees close to the camera view
            const candidates = [];
            for (let ti = 0; ti < treeTransforms.length; ti++) {
              if (usedTreeIdxs.has(ti)) continue;
              const tr = treeTransforms[ti];
              if (tr.isTrail || Math.abs(tr.x) <= WORLD.halfWidth + 1.25) {
                candidates.push({ ti, tr });
              }
            }
            if (candidates.length > 0) {
              const pick = candidates[Math.floor(rng() * candidates.length)];
              usedTreeIdxs.add(pick.ti);
              // Exact apex of cone3Geo (translated to 4.02, height 1.35 => tip at 4.695)
              const treeTopY = 4.695 * pick.tr.scale;
              ravens.push(
                this._buildRaven(rng, pick.tr.x, pick.tr.z, chunkGroup, {
                  y: treeTopY,
                  treeIdx: pick.ti,
                })
              );
              continue;
            }
          }

          const x = (rng() - 0.5) * 2 * (WORLD.halfWidth - 1.2);
          const z = zMin + 1.0 + rng() * (C - 2.0);
          const inPuddle = puddles.some((p) => Math.hypot(p.x - x, p.z - z) < p.r + 0.3);
          if (inPuddle) continue;
          ravens.push(this._buildRaven(rng, x, z, chunkGroup));
          clearZones.push({ x, z, r: 0.45 });
        }
      }
    } else {
      // Subtle edge bushes on spawn chunk for atmosphere without obstructing spawn
      for (let i = 0; i < 2; i++) {
        const side = i === 0 ? -1 : 1;
        const x = side * (WORLD.halfWidth - 0.75 - rng() * 0.6);
        const z = zMin + 2.0 + rng() * (C - 4.0);
        const bush = this._buildBush(rng, x, z, chunkGroup);
        bushes.push(bush);
        decorProps.push(bush);
      }
    }

    // Dense field of ~4,200 individual curved grass blades using InstancedBufferGeometry (1 draw call per chunk)
    const maxBlades = 4200;
    const offsets = [];
    const angles = [];
    const scales = [];
    const tints = [];
    const spanX = (WORLD.halfWidth + 1.1) * 2;

    for (let i = 0; i < maxBlades; i++) {
      const gx = -(WORLD.halfWidth + 1.1) + rng() * spanX;
      const gz = zMin + rng() * C;
      const inPuddle = puddles.some((p) => Math.hypot(p.x - gx, p.z - gz) < p.r * 1.02);
      if (inPuddle) continue;
      const inClear = clearZones.some((c) => Math.hypot(c.x - gx, c.z - gz) < c.r);
      if (inClear) continue;

      offsets.push(gx, -0.01, gz);
      angles.push(rng() * Math.PI * 2);
      scales.push(0.72 + rng() * 0.62);
      tints.push(rng());
    }

    const dummy = new THREE.Object3D();
    const color = new THREE.Color();

    if (angles.length > 0) {
      const instGeo = new THREE.InstancedBufferGeometry();
      instGeo.index = this.grassBaseGeo.index;
      instGeo.attributes.position = this.grassBaseGeo.attributes.position;
      instGeo.attributes.uv = this.grassBaseGeo.attributes.uv;
      instGeo.instanceCount = angles.length;

      instGeo.setAttribute('aOffset', new THREE.InstancedBufferAttribute(new Float32Array(offsets), 3));
      instGeo.setAttribute('aAngle', new THREE.InstancedBufferAttribute(new Float32Array(angles), 1));
      instGeo.setAttribute('aScale', new THREE.InstancedBufferAttribute(new Float32Array(scales), 1));
      instGeo.setAttribute('aTint', new THREE.InstancedBufferAttribute(new Float32Array(tints), 1));

      // Explicit bounding sphere so frustum culling works accurately per chunk
      instGeo.boundingSphere = new THREE.Sphere(
        new THREE.Vector3(0, 0.3, (zMin + zMax) * 0.5),
        Math.hypot(WORLD.halfWidth + 2, C * 0.5 + 1)
      );

      const grassField = new THREE.Mesh(instGeo, this.grassMat);
      grassField.castShadow = false;
      grassField.receiveShadow = false;
      chunkGroup.add(grassField);
      disposables.push(instGeo);
    }

    // Build instanced trees
    const treeCount = treeTransforms.length;
    const trunkInst = new THREE.InstancedMesh(this.trunkGeo, this.trunkMat, treeCount);
    const cone1Inst = new THREE.InstancedMesh(this.cone1Geo, this.foliageMat, treeCount);
    const cone2Inst = new THREE.InstancedMesh(this.cone2Geo, this.foliageMat, treeCount);
    const cone3Inst = new THREE.InstancedMesh(this.cone3Geo, this.foliageMat, treeCount);

    for (const inst of [trunkInst, cone1Inst, cone2Inst, cone3Inst]) {
      inst.castShadow = true;
      inst.receiveShadow = true;
      chunkGroup.add(inst);
    }

    treeTransforms.forEach((t, i) => {
      dummy.position.set(t.x, 0, t.z);
      dummy.rotation.set(0, t.rotY, 0);
      dummy.scale.setScalar(t.scale);
      dummy.updateMatrix();
      trunkInst.setMatrixAt(i, dummy.matrix);
      cone1Inst.setMatrixAt(i, dummy.matrix);
      cone2Inst.setMatrixAt(i, dummy.matrix);
      cone3Inst.setMatrixAt(i, dummy.matrix);

      color.setRGB(t.tint * 0.9, t.tint, t.tint * 0.92);
      cone1Inst.setColorAt(i, color);
      cone2Inst.setColorAt(i, color);
      cone3Inst.setColorAt(i, color);
    });
    trunkInst.instanceMatrix.needsUpdate = true;
    cone1Inst.instanceMatrix.needsUpdate = true;
    cone2Inst.instanceMatrix.needsUpdate = true;
    cone3Inst.instanceMatrix.needsUpdate = true;
    if (cone1Inst.instanceColor) cone1Inst.instanceColor.needsUpdate = true;
    if (cone2Inst.instanceColor) cone2Inst.instanceColor.needsUpdate = true;
    if (cone3Inst.instanceColor) cone3Inst.instanceColor.needsUpdate = true;

    // Build instanced stones
    const rockObs = obstacles.filter((o) => o.kind === 'rock');
    let rockInst = null;
    if (rockObs.length > 0) {
      rockInst = new THREE.InstancedMesh(this.rockGeo, this.rockMat, rockObs.length);
      rockInst.castShadow = true;
      rockInst.receiveShadow = true;
      rockObs.forEach((ro, i) => {
        ro.instanceIdx = i;
        dummy.position.set(ro.x, ro.scale * 0.25, ro.z);
        dummy.rotation.set(ro.rotX, ro.rotY, 0);
        dummy.scale.set(ro.scale * 1.05, ro.scale * 0.78, ro.scale);
        dummy.updateMatrix();
        rockInst.setMatrixAt(i, dummy.matrix);
      });
      rockInst.instanceMatrix.needsUpdate = true;
      chunkGroup.add(rockInst);
    }

    this.group.add(chunkGroup);
    return {
      idx,
      group: chunkGroup,
      disposables,
      obstacles,
      puddles,
      decorProps,
      bushes,
      ravens,
      treeTransforms,
      treeMeshes: [trunkInst, cone1Inst, cone2Inst, cone3Inst],
      rockMesh: rockInst,
    };
  }

  _disposeChunk(chunk) {
    this.group.remove(chunk.group);
    for (const item of chunk.disposables) {
      item.dispose();
    }
    for (const inst of chunk.treeMeshes) {
      inst.dispose();
    }
    if (chunk.rockMesh) {
      chunk.rockMesh.dispose();
    }
  }

  clearArea(x, z, radius) {
    const zeroMat = new THREE.Matrix4().makeScale(0, 0, 0);
    let changed = false;

    for (const chunk of this.chunks.values()) {
      const removedGroups = new Set();
      for (let i = chunk.obstacles.length - 1; i >= 0; i--) {
        const obs = chunk.obstacles[i];
        if (Math.hypot(obs.x - x, obs.z - z) <= radius + obs.radius) {
          if (obs.kind === 'tree' && obs.instanceIdx >= 0) {
            for (const inst of chunk.treeMeshes) {
              inst.setMatrixAt(obs.instanceIdx, zeroMat);
              inst.instanceMatrix.needsUpdate = true;
            }
          } else if (obs.kind === 'rock' && chunk.rockMesh && obs.instanceIdx >= 0) {
            chunk.rockMesh.setMatrixAt(obs.instanceIdx, zeroMat);
            chunk.rockMesh.instanceMatrix.needsUpdate = true;
          } else if (obs.group) {
            obs.group.visible = false;
            removedGroups.add(obs.group);
          }
          chunk.obstacles.splice(i, 1);
          changed = true;
        }
      }

      if (removedGroups.size > 0) {
        for (let i = chunk.obstacles.length - 1; i >= 0; i--) {
          if (chunk.obstacles[i].group && removedGroups.has(chunk.obstacles[i].group)) {
            chunk.obstacles.splice(i, 1);
            changed = true;
          }
        }
      }

      if (chunk.decorProps) {
        for (const prop of chunk.decorProps) {
          if (Math.hypot(prop.x - x, prop.z - z) <= radius + prop.radius) {
            if (prop.group.visible) {
              prop.group.visible = false;
              this._bushesDirty = true;
            }
          }
        }
      }
    }

    if (changed) {
      this._obstaclesDirty = true;
    }
  }

  carveSideWall(zStart, zEnd, newHalfWidth) {
    const minZ = Math.min(zStart, zEnd);
    const maxZ = Math.max(zStart, zEnd);
    const zeroMat = new THREE.Matrix4().makeScale(0, 0, 0);
    let changed = false;

    for (const chunk of this.chunks.values()) {
      const transforms = chunk.treeTransforms;
      if (!transforms) continue;
      let touchedMesh = false;
      for (let i = 0; i < transforms.length; i++) {
        const t = transforms[i];
        if (t.z < minZ || t.z > maxZ) continue;
        if (Math.abs(t.x) < newHalfWidth + 0.45) {
          for (const inst of chunk.treeMeshes) {
            inst.setMatrixAt(i, zeroMat);
          }
          touchedMesh = true;
        }
      }
      if (touchedMesh) {
        for (const inst of chunk.treeMeshes) {
          inst.instanceMatrix.needsUpdate = true;
        }
      }
      for (let i = chunk.obstacles.length - 1; i >= 0; i--) {
        const obs = chunk.obstacles[i];
        if (obs.z >= minZ && obs.z <= maxZ && Math.abs(obs.x) < newHalfWidth + 0.45) {
          if (obs.group) obs.group.visible = false;
          chunk.obstacles.splice(i, 1);
          changed = true;
        }
      }
    }

    if (changed) {
      this._obstaclesDirty = true;
    }
  }

  buildTreeWall(centerX, zStart, zEnd, extraHalfWidth = 0, taperLength = 3.0, taperNorth = true) {
    const minZ = Math.min(zStart, zEnd);
    const maxZ = Math.max(zStart, zEnd);
    const length = Math.max(1, maxZ - minZ);
    const group = new THREE.Group();
    const obstacles = [];
    const trees = [];

    const rng = mulberry32((this.seed ^ Math.imul(Math.round(minZ * 10), 0x85ebca6b)) >>> 0);
    const rocks = [];

    // Organic woodland grove separating left & right paths.
    // When taperNorth is false, ramp in at the south entrance and stay wide off the top of the screen.
    const groveCount = Math.max(18, Math.round(length * 2.1));
    for (let i = 0; i < groveCount; i++) {
      const u = i === 0 ? 0.02 : i === groveCount - 1 ? 0.96 : 0.02 + rng() * 0.94;
      const z = minZ + u * length;
      const envelope = taperNorth
        ? Math.sin(u * Math.PI)
        : Math.min(1, Math.max(0, (1 - u) * 3.8)); // 0 at south tip (u=1) -> 1 going north
      const maxSpread = 0.25 + envelope * 1.15;
      const x = centerX + (rng() * 2 - 1) * maxSpread;

      // Avoid piling trunks directly on top of each other
      if (obstacles.some((o) => o.kind === 'tree' && Math.hypot(o.x - x, o.z - z) < 0.72)) {
        continue;
      }

      const scale = 0.72 + rng() * 0.56 + envelope * 0.12;
      const rotY = rng() * Math.PI * 2;
      const tint = 0.64 + rng() * 0.34;
      trees.push({ x, z, scale, rotY, tint });
      obstacles.push({ x, z, radius: 0.42 * scale, kind: 'tree' });
    }

    // Add a couple of anchor pines near the south entrance tip so the fork splits clearly
    for (const tipOffset of [0.15, 0.95]) {
      const z = maxZ - tipOffset;
      const x = centerX + (rng() - 0.5) * 0.35;
      const scale = 0.84 + rng() * 0.22;
      trees.push({ x, z, scale, rotY: rng() * Math.PI * 2, tint: 0.7 + rng() * 0.24 });
      obstacles.push({ x, z, radius: 0.42 * scale, kind: 'tree' });
    }

    // Tuck low mossy rocks along the grove edges so it blends naturally into the forest floor
    const rockTarget = Math.max(5, Math.round(length * 0.4));
    for (let i = 0; i < rockTarget; i++) {
      const u = 0.04 + (i / rockTarget) * 0.88 + (rng() - 0.5) * 0.06;
      const z = minZ + u * length;
      const envelope = taperNorth
        ? Math.sin(u * Math.PI)
        : Math.min(1, Math.max(0, (1 - u) * 3.8));
      const side = i % 2 === 0 ? -1 : 1;
      const x = centerX + side * (0.35 + envelope * 0.85 + rng() * 0.35);
      const scale = 0.55 + rng() * 0.45;
      rocks.push({ x, z, scale, rotX: (rng() - 0.5) * 0.35, rotY: rng() * Math.PI * 2 });
      obstacles.push({ x, z, radius: 0.38 * scale, kind: 'rock' });
    }

    // If widening the fork area, carve the inner side boundary trees and place shifted outer borders
    const wideMinZ = minZ - (extraHalfWidth > 0 && taperNorth ? taperLength : 0);
    const wideMaxZ = maxZ + (extraHalfWidth > 0 ? taperLength : 0);
    if (extraHalfWidth > 0) {
      const wideHalfW = WORLD.halfWidth + extraHalfWidth;
      this.carveSideWall(wideMinZ, wideMaxZ, wideHalfW);

      const outerLen = wideMaxZ - wideMinZ;
      const outerRows = Math.max(10, Math.ceil(outerLen / 1.1));
      for (let i = 0; i <= outerRows; i++) {
        const z = wideMinZ + (i / outerRows) * outerLen;
        let edgeOffset = extraHalfWidth;
        if (taperNorth && z < minZ) {
          edgeOffset *= Math.max(0, 1 - (minZ - z) / taperLength);
        } else if (z > maxZ) {
          edgeOffset *= Math.max(0, 1 - (z - maxZ) / taperLength);
        }
        const edgeX = WORLD.halfWidth + edgeOffset;
        for (const side of [-1, 1]) {
          const x = side * (edgeX + 0.45 + rng() * 0.55);
          const scale = 0.92 + rng() * 0.38;
          trees.push({ x, z: z + (rng() - 0.5) * 0.25, scale, rotY: rng() * Math.PI * 2, tint: 0.68 + rng() * 0.3 });
        }
      }
    }

    const count = trees.length;
    const trunkInst = new THREE.InstancedMesh(this.trunkGeo, this.trunkMat, count);
    const cone1Inst = new THREE.InstancedMesh(this.cone1Geo, this.foliageMat, count);
    const cone2Inst = new THREE.InstancedMesh(this.cone2Geo, this.foliageMat, count);
    const cone3Inst = new THREE.InstancedMesh(this.cone3Geo, this.foliageMat, count);

    const dummy = new THREE.Object3D();
    const color = new THREE.Color();

    trees.forEach((t, i) => {
      dummy.position.set(t.x, 0, t.z);
      dummy.rotation.set(0, t.rotY, 0);
      dummy.scale.setScalar(t.scale);
      dummy.updateMatrix();
      trunkInst.setMatrixAt(i, dummy.matrix);
      cone1Inst.setMatrixAt(i, dummy.matrix);
      cone2Inst.setMatrixAt(i, dummy.matrix);
      cone3Inst.setMatrixAt(i, dummy.matrix);

      color.setRGB(t.tint * 0.88, t.tint, t.tint * 0.9);
      cone1Inst.setColorAt(i, color);
      cone2Inst.setColorAt(i, color);
      cone3Inst.setColorAt(i, color);
    });

    for (const inst of [trunkInst, cone1Inst, cone2Inst, cone3Inst]) {
      inst.instanceMatrix.needsUpdate = true;
      if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
      inst.castShadow = true;
      inst.receiveShadow = true;
      group.add(inst);
    }

    let rockInst = null;
    if (rocks.length > 0) {
      rockInst = new THREE.InstancedMesh(this.rockGeo, this.rockMat, rocks.length);
      rockInst.castShadow = true;
      rockInst.receiveShadow = true;
      rocks.forEach((ro, i) => {
        dummy.position.set(ro.x, ro.scale * 0.24, ro.z);
        dummy.rotation.set(ro.rotX, ro.rotY, 0);
        dummy.scale.set(ro.scale * 1.1, ro.scale * 0.72, ro.scale);
        dummy.updateMatrix();
        rockInst.setMatrixAt(i, dummy.matrix);
      });
      rockInst.instanceMatrix.needsUpdate = true;
      group.add(rockInst);
    }

    return {
      group,
      obstacles,
      zStart: maxZ,
      zEnd: minZ,
      wideMinZ,
      wideMaxZ,
      extraHalfWidth,
      taperLength,
      dispose() {
        trunkInst.dispose();
        cone1Inst.dispose();
        cone2Inst.dispose();
        cone3Inst.dispose();
        rockInst?.dispose();
      },
    };
  }

  getObstacles() {
    if (this._obstaclesDirty) {
      this._obstaclesCache = [];
      for (const chunk of this.chunks.values()) {
        for (const obs of chunk.obstacles) {
          this._obstaclesCache.push(obs);
        }
      }
      this._obstaclesDirty = false;
    }
    return this._obstaclesCache;
  }

  getPuddles() {
    if (this._puddlesDirty) {
      this._puddlesCache = [];
      for (const chunk of this.chunks.values()) {
        for (const p of chunk.puddles) {
          this._puddlesCache.push(p);
        }
      }
      this._puddlesDirty = false;
    }
    return this._puddlesCache;
  }

  getBushes() {
    if (this._bushesDirty) {
      this._bushesCache = [];
      for (const chunk of this.chunks.values()) {
        if (!chunk.bushes) continue;
        for (const b of chunk.bushes) {
          if (b.group.visible) {
            this._bushesCache.push(b);
          }
        }
      }
      this._bushesDirty = false;
    }
    return this._bushesCache;
  }

  setExtraLights(lights) {
    const posArr = this.grassUniforms.uExtraLights.value;
    const colArr = this.grassUniforms.uExtraLightColors.value;
    for (let i = 0; i < posArr.length; i++) {
      const l = lights && lights[i];
      if (l) {
        posArr[i].set(l.x, l.z, l.radius, l.strength);
        colArr[i].setHex(l.color);
      } else {
        posArr[i].set(0, 0, 1, 0);
      }
    }
  }

  update(dt, time, focus, playerPos, lanternFraction = 1, maxGenerateZ = null) {
    const focusZ = focus ? focus.z : 0;
    const focusX = focus ? focus.x : 0;

    // Stream vertical chunks ahead (-Z) and dispose far behind (+Z)
    const startIdx = Math.max(-1, this._chunkIndexForZ(focusZ + WORLD.generateBehind));
    const rawEndZ = focusZ - WORLD.generateAhead;
    const clampedEndZ = maxGenerateZ !== null ? Math.max(rawEndZ, maxGenerateZ) : rawEndZ;
    const endIdx = this._chunkIndexForZ(clampedEndZ);

    for (let idx = startIdx; idx <= endIdx; idx++) {
      if (!this.chunks.has(idx)) {
        this.chunks.set(idx, this._buildChunk(idx));
        this._obstaclesDirty = true;
        this._puddlesDirty = true;
        this._bushesDirty = true;
      }
    }

    for (const [idx, chunk] of this.chunks.entries()) {
      if (idx < startIdx) {
        this._disposeChunk(chunk);
        this.chunks.delete(idx);
        this._obstaclesDirty = true;
        this._puddlesDirty = true;
        this._bushesDirty = true;
      }
    }

    // Keep moon shadow frustum centered on the active camera target
    this.moonLight.position.set(focusX + 7, 16, focusZ + 6);
    this.moonLight.target.position.set(focusX, 0, focusZ);
    this.moonLight.target.updateMatrixWorld();

    this.grassUniforms.uTime.value = time;

    const frac = Math.max(0, Math.min(1, lanternFraction));
    const vis = Math.pow(frac, 0.72);
    const lowSputter = frac > 0 && frac < 0.25 ? 0.14 * Math.sin(time * 27) : 0;
    const flicker = frac > 0 ? 1 + 0.055 * Math.sin(time * 9.5) + lowSputter : 0;
    const strength = Math.max(0, Math.pow(frac, 0.7) * flicker);
    const lanternRadius = frac > 0 ? 2.6 + 8.4 * Math.pow(frac, 0.65) : 0.01;

    // Smoothly fade rain in/out
    const targetRain = this.raining ? 1 : 0;
    this.rainIntensity += (targetRain - this.rainIntensity) * Math.min(1, dt * 1.4);

    // Readable dark-by-default atmosphere (never pitch black when lantern goes out)
    this.fogColor.copy(this.fogDarkColor).lerp(this.fogBaseColor, 0.35 + 0.65 * vis);
    this.fogDensity =
      PLAYER.lanternFogDarkDensity +
      (PLAYER.lanternFogBaseDensity - PLAYER.lanternFogDarkDensity) * vis +
      0.004 * this.rainIntensity;
    this.grassUniforms.uFogColor.value.copy(this.fogColor);
    this.grassUniforms.uFogDensity.value = this.fogDensity;
    this.grassUniforms.uAmbientScale.value = 0.62;
    this.grassUniforms.uLanternStrength.value = strength;
    this.grassUniforms.uLanternRadius.value = lanternRadius;

    this.hemi.intensity = 0.78 + 0.18 * vis;
    this.moonLight.intensity = 0.92 + 0.25 * vis;
    this.mistMat.color.copy(this.mistDarkColor).lerp(this.mistBaseColor, 0.55 + 0.25 * vis);
    this.lowMistMat.color.copy(this.mistDarkColor).lerp(this.mistBaseColor, 0.55 + 0.25 * vis);

    if (this._rainLayers) {
      const showRain = this.rainIntensity > 0.01;
      for (const layer of this._rainLayers) {
        layer.mesh.visible = showRain;
        if (!showRain) continue;
        layer.mat.opacity = layer.maxOpacity * this.rainIntensity;
        const pos = layer.positions;
        const drops = layer.drops;
        const spreadX = layer.isNear ? 22 : 28;
        const spreadZ = layer.isNear ? 24 : 30;
        for (let i = 0; i < drops.length; i++) {
          const d = drops[i];
          d.y -= d.speed * dt;
          d.rx -= 3.2 * dt;
          d.rz += 0.9 * dt;
          if (d.y < 0) {
            d.y = 13 + Math.random() * 2.5;
            d.rx = (Math.random() - 0.5) * spreadX + 2.0;
            d.rz = (Math.random() - 0.5) * spreadZ;
          }
          const x = focusX + d.rx;
          const z = focusZ + d.rz;
          const idx = i * 6;
          // Tail (top) -> tip (bottom) aligned with wind velocity
          pos[idx] = x + 0.14 * d.len;
          pos[idx + 1] = d.y + d.len;
          pos[idx + 2] = z - 0.04 * d.len;
          pos[idx + 3] = x;
          pos[idx + 4] = d.y;
          pos[idx + 5] = z;
        }
        layer.mesh.geometry.attributes.position.needsUpdate = true;
      }
    }

    if (playerPos) {
      this.grassUniforms.uPlayerPos.value.set(playerPos.x, 0, playerPos.z);
      this.lanternLight.position.set(playerPos.x, 2.2, playerPos.z);
      this.lanternLight.intensity = frac > 0 ? 11.2 * strength : 0;
      this.lanternLight.distance = frac > 0 ? 3.5 + 10.5 * Math.pow(frac, 0.7) : 0.01;
    }

    // Drift mist layers & wrap around focusZ
    for (const m of this.mistPlanes) {
      m.mesh.position.x = m.baseX + Math.sin(time * 0.25 + m.phase) * 2.2 + m.speedX * 0.4;
      let relZ = m.mesh.position.z - focusZ;
      if (relZ > 16) {
        m.mesh.position.z -= 38;
      } else if (relZ < -22) {
        m.mesh.position.z += 38;
      }
    }

    // Update ravens: idle head bob while perched, startle & fly away when player approaches
    for (const chunk of this.chunks.values()) {
      if (chunk.bushes && chunk.bushes.length > 0) {
        for (const b of chunk.bushes) {
          if (b.rustle > 0.001) {
            b.rustle = Math.max(0, b.rustle - dt * 2.6);
            const shake = Math.sin(time * 28 + b.phase) * 0.1 * b.rustle;
            b.group.rotation.z = shake;
            b.group.rotation.x = Math.cos(time * 24 + b.phase) * 0.07 * b.rustle;
          } else if (b.group.rotation.z !== 0 || b.group.rotation.x !== 0) {
            b.group.rotation.z = 0;
            b.group.rotation.x = 0;
          }
        }
      }

      if (!chunk.ravens || chunk.ravens.length === 0) continue;
      for (const r of chunk.ravens) {
        if (r.state === 'gone') continue;

        if (r.state === 'perched') {
          const peck = r.isTreeTop ? 0 : Math.max(0, Math.sin(time * 2.3 + r.phase));
          r.headPivot.rotation.x = r.isTreeTop
            ? Math.sin(time * 0.9 + r.phase) * 0.12
            : peck * 0.42;
          r.headPivot.rotation.y = Math.sin(time * 1.1 + r.phase * 1.7) * (r.isTreeTop ? 0.52 : 0.35);
          r.root.position.y = r.isTreeTop
            ? r.baseY
            : r.baseY + Math.max(0, Math.sin(time * 4.5 + r.phase)) * 0.016;

          if (playerPos) {
            const dist = Math.hypot(playerPos.x - r.x, playerPos.z - r.z);
            if (dist <= r.triggerDist) {
              r.state = 'flying';
              r.flightTime = 0;
              // Fly away from player, angled slightly north/sideways into the mist canopy
              const awayX = r.x - playerPos.x;
              const awayZ = r.z - playerPos.z;
              const len = Math.hypot(awayX, awayZ) || 1;
              const sideSpread = ((r.phase % 2) - 1) * 0.55;
              const dirX = awayX / len + sideSpread;
              const dirZ = awayZ / len - 0.55;
              const dirLen = Math.hypot(dirX, dirZ) || 1;
              const speed = 5.6 + (r.phase % 1.4);
              r.vx = (dirX / dirLen) * speed;
              r.vz = (dirZ / dirLen) * speed;
              r.vy = (r.isTreeTop ? 2.4 : 3.2) + (r.phase % 1.2);
              r.root.rotation.y = Math.atan2(r.vx, r.vz);
              r.root.rotation.x = -0.24;
              this.onRavenFly?.(r);
            }
          }
        } else if (r.state === 'flying') {
          r.flightTime += dt;
          r.x += r.vx * dt;
          r.y += r.vy * dt;
          r.z += r.vz * dt;
          r.vy += 1.4 * dt;
          r.root.position.set(r.x, r.y, r.z);

          const openT = Math.min(1, r.flightTime / 0.16);
          const fold = 1 - openT;
          const flap = Math.sin(time * 24 + r.phase);
          const outerFlap = Math.sin(time * 24 + r.phase - 0.65);
          r.leftWingPivot.rotation.set(1.22 * fold, 1.42 * fold, -0.16 * fold + (0.14 + flap * 0.62) * openT);
          r.rightWingPivot.rotation.set(1.22 * fold, -1.42 * fold, 0.16 * fold + (-0.14 - flap * 0.62) * openT);
          if (r.leftOuterWingPivot) {
            r.leftOuterWingPivot.rotation.z = -0.18 * fold + outerFlap * 0.42 * openT;
          }
          if (r.rightOuterWingPivot) {
            r.rightOuterWingPivot.rotation.z = 0.18 * fold - outerFlap * 0.42 * openT;
          }
          r.headPivot.rotation.x = 0;
          r.headPivot.rotation.y = 0;

          if (r.y > 15 || r.flightTime > 3.6) {
            r.state = 'gone';
            r.root.visible = false;
          }
        }
      }
    }
  }
}
