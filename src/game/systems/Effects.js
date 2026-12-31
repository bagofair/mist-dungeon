import * as THREE from 'three';

// Lightweight particle bursts, liquid blood droplets with grass decals, sleek sparks with light flash,
// dash afterimage ghosts, and floating DOM damage numbers.
const BLOOD_COLORS = [0x4a0809, 0x380607, 0x590b0c, 0x2b0405];
const BLOOD_DECAL_COLORS = [0x2e0506, 0x220405, 0x380708];
const SPARK_COLORS = [0xfff6d1, 0xffd27a, 0xffa838, 0xff7b24];
const LEAF_COLORS = [0x3d592e, 0x4b6b37, 0x2e4522, 0x597340, 0x62703d];
const EARTH_COLORS = [0x4a3828, 0x5c4632, 0x3b2c1e, 0x6b5c4b, 0x555248];
const EARTH_DUST_COLORS = [0x6e5f4e, 0x827361, 0x594d40];
const MAX_BLOOD_DECALS = 70;
const ORIANNA_RUNE_CORE = 0xc8f6ee;
const ORIANNA_RUNE_CYAN = 0x4eb8b4;
const ORIANNA_RUNE_GLOW = 0x7fe0d0;
const ORIANNA_GOLD = 0xc8a64c;
const ORIANNA_GOLD_LIGHT = 0xe0c488;
const HEAL_PARTICLE_COLORS = [
  ORIANNA_RUNE_GLOW,
  ORIANNA_RUNE_CYAN,
  ORIANNA_RUNE_CORE,
  ORIANNA_GOLD_LIGHT,
  ORIANNA_GOLD,
];

function createBloodSplatTexture(variant = 0) {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return new THREE.CanvasTexture(canvas);

  const cx = size * 0.5;
  const cy = size * 0.5;

  // Deterministic pseudo-random per variant so splats look organic & varied
  let seed = (variant + 1) * 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // Main organic pool blob
  const blobs = 5 + Math.floor(rand() * 3);
  for (let i = 0; i < blobs; i++) {
    const angle = (i / blobs) * Math.PI * 2 + (rand() - 0.5) * 0.7;
    const dist = i === 0 ? 0 : 8 + rand() * 14;
    const r = i === 0 ? 22 + rand() * 8 : 10 + rand() * 12;
    const bx = cx + Math.cos(angle) * dist;
    const by = cy + Math.sin(angle) * dist;
    const grad = ctx.createRadialGradient(bx, by, r * 0.15, bx, by, r);
    grad.addColorStop(0, 'rgba(255, 255, 255, 0.96)');
    grad.addColorStop(0.68, 'rgba(255, 255, 255, 0.88)');
    grad.addColorStop(1, 'rgba(255, 255, 255, 0.0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(bx, by, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Scattered small satellite droplets
  const drops = 7 + Math.floor(rand() * 5);
  for (let i = 0; i < drops; i++) {
    const angle = rand() * Math.PI * 2;
    const dist = 24 + rand() * 28;
    const r = 2.5 + rand() * 5.2;
    const dx = cx + Math.cos(angle) * dist;
    const dy = cy + Math.sin(angle) * dist;
    const grad = ctx.createRadialGradient(dx, dy, r * 0.1, dx, dy, r);
    grad.addColorStop(0, 'rgba(255, 255, 255, 0.9)');
    grad.addColorStop(0.75, 'rgba(255, 255, 255, 0.72)');
    grad.addColorStop(1, 'rgba(255, 255, 255, 0.0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(dx, dy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function createFlashTexture() {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return new THREE.CanvasTexture(canvas);

  const half = size * 0.5;
  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0, 'rgba(255, 248, 220, 1)');
  grad.addColorStop(0.22, 'rgba(255, 210, 128, 0.85)');
  grad.addColorStop(0.55, 'rgba(255, 145, 52, 0.25)');
  grad.addColorStop(1, 'rgba(255, 120, 30, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function createHealGlowTexture() {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return new THREE.CanvasTexture(canvas);

  const half = size * 0.5;
  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0, 'rgba(200, 246, 238, 0.95)');
  grad.addColorStop(0.28, 'rgba(127, 224, 208, 0.72)');
  grad.addColorStop(0.6, 'rgba(224, 196, 136, 0.28)');
  grad.addColorStop(1, 'rgba(78, 184, 180, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

export class Effects {
  constructor(scene, fxLayer) {
    this.scene = scene;
    this.fxLayer = fxLayer;
    this.immersiveMode = false;
    this.particles = [];
    this.bloodDrops = [];
    this.bloodDecals = [];
    this.sparks = [];
    this.flashes = [];
    this.ghosts = [];
    this.ripples = [];
    this.phantomSlashes = [];
    this.leaves = [];
    this.earthClods = [];
    this.earthDust = [];
    this.magicShield = null;
    this.healRings = [];
    this.healParticles = [];
    this.healGlows = [];

    this.boxGeo = new THREE.BoxGeometry(0.11, 0.11, 0.11);
    this.earthClodGeo = new THREE.DodecahedronGeometry(0.11, 0);
    this.earthDustGeo = new THREE.DodecahedronGeometry(0.22, 0);
    this.bloodDropGeo = new THREE.SphereGeometry(0.048, 6, 5);
    this.bloodDecalGeo = new THREE.PlaneGeometry(1, 1);
    this.bloodDecalGeo.rotateX(-Math.PI / 2);
    this.sparkGeo = new THREE.BoxGeometry(0.022, 0.022, 0.13);
    this.ghostGeo = new THREE.CylinderGeometry(0.28, 0.36, 1.35, 6);
    this.rippleGeo = new THREE.RingGeometry(0.14, 0.19, 28);
    this.rippleGeo.rotateX(-Math.PI / 2);
    this.phantomBladeGeo = new THREE.BoxGeometry(0.11, 0.04, 1.65);
    this.phantomBladeGeo.translate(0, 0, 1.05);
    this.phantomArcGeo = new THREE.RingGeometry(1.15, 2.05, 18, 1, -1.15, 2.3);
    this.phantomArcGeo.rotateX(-Math.PI / 2);
    this.magicShieldGeo = new THREE.SphereGeometry(1.06, 28, 22);
    this.magicShieldRingGeo = new THREE.TorusGeometry(1.11, 0.018, 8, 48);
    this.magicShieldBandGeo = new THREE.TorusGeometry(1.08, 0.012, 8, 48);
    this.healCoreRingGeo = new THREE.RingGeometry(0.42, 0.58, 36);
    this.healCoreRingGeo.rotateX(-Math.PI / 2);
    this.healSparkGeo = new THREE.OctahedronGeometry(0.068, 0);
    this.leafGeo = new THREE.BufferGeometry();
    this.leafGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(
        new Float32Array([
          0, 0, 0.095,
          0.052, 0, 0,
          0, 0, -0.095,
          -0.052, 0, 0,
        ]),
        3
      )
    );
    this.leafGeo.setIndex([0, 1, 2, 0, 2, 3]);
    this.leafGeo.computeVertexNormals();

    this.bloodTextures = [
      createBloodSplatTexture(0),
      createBloodSplatTexture(1),
      createBloodSplatTexture(2),
    ];
    this.flashTexture = createFlashTexture();
    this.healTexture = createHealGlowTexture();

    // Pre-allocate 2 PointLights so spark flashes never trigger runtime shader recompiles.
    this.flashLights = [];
    for (let i = 0; i < 2; i++) {
      const light = new THREE.PointLight(0xffcf7a, 0, 5.2, 2);
      light.position.set(0, -100, 0);
      this.scene.add(light);
      this.flashLights.push({
        light,
        life: 0,
        maxLife: 0.12,
        peakIntensity: 0,
      });
    }
    this._nextFlashLight = 0;
    this._decalLayerSeq = 0;

    this.tempVec = new THREE.Vector3();
    this.lookTarget = new THREE.Vector3();
  }

  spawnBurst(x, y, z, color, count = 8, speed = 4.2, spreadY = 3.2) {
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.95,
      });
      const mesh = new THREE.Mesh(this.boxGeo, mat);
      const scale = 0.65 + Math.random() * 0.95;
      mesh.scale.setScalar(scale);
      mesh.position.set(x, y, z);

      const angle = Math.random() * Math.PI * 2;
      const spd = (0.45 + Math.random() * 0.75) * speed;
      this.scene.add(mesh);
      this.particles.push({
        mesh,
        mat,
        vx: Math.cos(angle) * spd,
        vy: 1.4 + Math.random() * spreadY,
        vz: Math.sin(angle) * spd,
        life: 0,
        maxLife: 0.28 + Math.random() * 0.28,
        rotSpeed: (Math.random() - 0.5) * 14,
      });
    }
  }

  spawnDashGhost(x, z, facing, color = 0xc84440) {
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(this.ghostGeo, mat);
    mesh.position.set(x, 0.72, z);
    mesh.rotation.y = facing;
    this.scene.add(mesh);
    this.ghosts.push({
      mesh,
      mat,
      life: 0,
      maxLife: 0.24,
    });
  }

  spawnPhantomSlash(x, z, facing, direction = 1) {
    const root = new THREE.Group();
    root.position.set(x, 1.02, z);
    root.rotation.y = facing;

    const bladeMat = new THREE.MeshBasicMaterial({
      color: 0xffb357,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
    });
    const blade = new THREE.Mesh(this.phantomBladeGeo, bladeMat);
    const bladePivot = new THREE.Group();
    bladePivot.add(blade);
    root.add(bladePivot);

    const arcMat = new THREE.MeshBasicMaterial({
      color: 0xffd28a,
      transparent: true,
      opacity: 0.62,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const arc = new THREE.Mesh(this.phantomArcGeo, arcMat);
    arc.rotation.y = Math.PI / 2;
    arc.scale.x = direction;
    root.add(arc);

    this.scene.add(root);
    this.phantomSlashes.push({
      root,
      bladePivot,
      bladeMat,
      arcMat,
      direction,
      life: 0,
      maxLife: 0.24,
    });
    this.spawnBurst(x, 1.0, z, 0xffaa44, 6, 4.2, 2.0);
  }

  spawnBlood(x, y, z, options = {}) {
    const count = options.count ?? 12;
    const speed = options.speed ?? 3.6;
    const spreadY = options.spreadY ?? 2.8;
    const hasDir = options.dirX !== undefined && options.dirZ !== undefined;
    const baseAngle = hasDir ? Math.atan2(options.dirZ, options.dirX) : 0;
    const arcSpread = options.arcSpread ?? (hasDir ? 1.6 : Math.PI * 2);
    const stainChance = options.stainChance ?? 0.2;
    const stainScale = options.stainScale ?? 0.8;

    for (let i = 0; i < count; i++) {
      const color = BLOOD_COLORS[Math.floor(Math.random() * BLOOD_COLORS.length)];
      const mat = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.94,
      });
      const mesh = new THREE.Mesh(this.bloodDropGeo, mat);
      const radiusScale = 0.55 + Math.random() * 0.85;
      mesh.position.set(
        x + (Math.random() - 0.5) * 0.14,
        y + (Math.random() - 0.5) * 0.16,
        z + (Math.random() - 0.5) * 0.14
      );

      const angle = hasDir
        ? baseAngle + (Math.random() - 0.5) * arcSpread
        : Math.random() * Math.PI * 2;
      const spd = (0.35 + Math.random() * 0.85) * speed;
      const vx = Math.cos(angle) * spd;
      const vz = Math.sin(angle) * spd;
      const vy = 0.9 + Math.random() * spreadY;

      this.lookTarget.set(mesh.position.x + vx, mesh.position.y + vy, mesh.position.z + vz);
      mesh.lookAt(this.lookTarget);
      mesh.scale.set(radiusScale, radiusScale * 0.85, radiusScale * 1.9);

      this.scene.add(mesh);
      this.bloodDrops.push({
        mesh,
        mat,
        vx,
        vy,
        vz,
        radiusScale,
        leavesStain: Math.random() < stainChance,
        stainScale: stainScale * (0.65 + Math.random() * 0.7),
        life: 0,
        maxLife: 0.95 + Math.random() * 0.5,
      });
    }
  }

  _spawnBloodDecal(x, z, scale = 1.0, dirX = 0, dirZ = 0) {
    // Evict oldest stain if pool is full so draw calls stay bounded
    while (this.bloodDecals.length >= MAX_BLOOD_DECALS) {
      const oldest = this.bloodDecals.shift();
      this.scene.remove(oldest.mesh);
      oldest.mat.dispose();
    }

    const tex = this.bloodTextures[Math.floor(Math.random() * this.bloodTextures.length)];
    const color = BLOOD_DECAL_COLORS[Math.floor(Math.random() * BLOOD_DECAL_COLORS.length)];
    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      color,
      transparent: true,
      opacity: 0.68 + Math.random() * 0.14,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const mesh = new THREE.Mesh(this.bloodDecalGeo, mat);
    this._decalLayerSeq = (this._decalLayerSeq + 1) % 24;
    mesh.position.set(x, 0.017 + this._decalLayerSeq * 0.0004, z);

    const speed = Math.hypot(dirX, dirZ);
    const stretch = Math.min(1.4, 1.0 + speed * 0.05);
    const baseSize = (0.22 + Math.random() * 0.24) * scale;
    mesh.scale.set(baseSize, 1, baseSize * stretch);
    mesh.rotation.y = speed > 0.4 ? Math.atan2(dirX, dirZ) : Math.random() * Math.PI * 2;

    this.scene.add(mesh);
    this.bloodDecals.push({
      mesh,
      mat,
      peakOpacity: mat.opacity,
      life: 0,
      maxLife: 24 + Math.random() * 14,
    });
  }

  _triggerSparkFlash(x, y, z, intensity = 1.9, flareScale = 0.58) {
    const slot = this.flashLights[this._nextFlashLight];
    this._nextFlashLight = (this._nextFlashLight + 1) % this.flashLights.length;
    slot.light.position.set(x, y, z);
    slot.light.intensity = intensity;
    slot.peakIntensity = intensity;
    slot.life = 0;
    slot.maxLife = 0.11;

    const mat = new THREE.SpriteMaterial({
      map: this.flashTexture,
      color: 0xffe6b0,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const sprite = new THREE.Sprite(mat);
    sprite.position.set(x, y, z);
    sprite.scale.setScalar(flareScale);
    this.scene.add(sprite);
    this.flashes.push({
      sprite,
      mat,
      startScale: flareScale,
      life: 0,
      maxLife: 0.095,
    });
  }

  spawnSparks(x, y, z, options = {}) {
    const count = options.count ?? 9;
    const speed = options.speed ?? 5.8;
    const spreadY = options.spreadY ?? 2.9;
    const flashIntensity = options.flashIntensity ?? 1.7;
    const flareScale = options.flareScale ?? 0.52;

    this._triggerSparkFlash(x, y, z, flashIntensity, flareScale);

    for (let i = 0; i < count; i++) {
      const color = SPARK_COLORS[Math.floor(Math.random() * SPARK_COLORS.length)];
      const mat = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 1,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(this.sparkGeo, mat);
      const scale = 0.55 + Math.random() * 0.7;
      mesh.position.set(
        x + (Math.random() - 0.5) * 0.08,
        y + (Math.random() - 0.5) * 0.08,
        z + (Math.random() - 0.5) * 0.08
      );

      const angle = Math.random() * Math.PI * 2;
      const spd = (0.5 + Math.random() * 0.85) * speed;
      const vx = Math.cos(angle) * spd;
      const vz = Math.sin(angle) * spd;
      const vy = 0.7 + Math.random() * spreadY;

      this.lookTarget.set(mesh.position.x + vx, mesh.position.y + vy, mesh.position.z + vz);
      mesh.lookAt(this.lookTarget);
      mesh.scale.set(scale, scale, scale * (0.9 + Math.random() * 0.8));

      this.scene.add(mesh);
      this.sparks.push({
        mesh,
        mat,
        vx,
        vy,
        vz,
        baseScale: scale,
        life: 0,
        maxLife: 0.16 + Math.random() * 0.16,
      });
    }
  }

  spawnClashSparks(x, y, z) {
    // Crisp smaller steel-clink sparks with a slight light flash
    this.spawnSparks(x, y, z, {
      count: 11,
      speed: 6.2,
      spreadY: 3.1,
      flashIntensity: 2.2,
      flareScale: 0.62,
    });
  }

  spawnPuddleRipple(x, z, puddleRadius = 1.0, withSplash = true) {
    const maxScale = Math.min(3.5, Math.max(1.85, puddleRadius * 2.15));
    for (let ring = 0; ring < 2; ring++) {
      const mat = new THREE.MeshBasicMaterial({
        color: ring === 0 ? 0xa6d0e2 : 0x7caac0,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(this.rippleGeo, mat);
      mesh.position.set(x, 0.032, z);
      mesh.scale.setScalar(0.45);
      mesh.visible = ring === 0;
      this.scene.add(mesh);
      this.ripples.push({
        mesh,
        mat,
        life: ring === 0 ? 0 : -0.11,
        maxLife: ring === 0 ? 0.62 : 0.56,
        startScale: 0.45,
        endScale: ring === 0 ? maxScale : maxScale * 0.78,
        peakOpacity: ring === 0 ? 0.62 : 0.45,
      });
    }

    if (withSplash) {
      this.spawnBurst(x, 0.08, z, 0x8db8cc, 4, 1.9, 1.4);
    }
  }

  spawnEarthBurst(x, z, radius = 2.2, intensity = 1.0) {
    // Low-poly jagged earth & rock clods erupting outward from the slam point
    const clodCount = Math.round(16 * intensity);
    const ringSpread = Math.min(1.1, radius * 0.34);
    for (let i = 0; i < clodCount; i++) {
      const color = EARTH_COLORS[Math.floor(Math.random() * EARTH_COLORS.length)];
      const mat = new THREE.MeshStandardMaterial({
        color,
        roughness: 0.96,
        metalness: 0.02,
        flatShading: true,
        transparent: true,
        opacity: 1,
      });
      const mesh = new THREE.Mesh(this.earthClodGeo, mat);
      const sx = (0.65 + Math.random() * 1.1) * Math.min(1.3, 0.8 + intensity * 0.3);
      const sy = sx * (0.65 + Math.random() * 0.55);
      const sz = sx * (0.7 + Math.random() * 0.55);
      mesh.scale.set(sx, sy, sz);

      const angle = (i / clodCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.45;
      const startR = 0.18 + Math.random() * ringSpread;
      mesh.position.set(
        x + Math.cos(angle) * startR,
        0.12 + Math.random() * 0.14,
        z + Math.sin(angle) * startR
      );
      mesh.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);

      const outSpeed = (2.2 + Math.random() * 3.6) * intensity;
      const upSpeed = (3.6 + Math.random() * 4.4) * intensity;
      this.scene.add(mesh);
      this.earthClods.push({
        mesh,
        mat,
        vx: Math.cos(angle) * outSpeed,
        vy: upSpeed,
        vz: Math.sin(angle) * outSpeed,
        rx: (Math.random() - 0.5) * 14,
        ry: (Math.random() - 0.5) * 14,
        rz: (Math.random() - 0.5) * 14,
        bounced: false,
        life: 0,
        maxLife: 0.72 + Math.random() * 0.42,
      });
    }

    // Billowing soil dust puffs around the impact perimeter
    const dustCount = Math.round(10 * intensity);
    for (let i = 0; i < dustCount; i++) {
      const color = EARTH_DUST_COLORS[Math.floor(Math.random() * EARTH_DUST_COLORS.length)];
      const mat = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.58,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(this.earthDustGeo, mat);
      const angle = (i / dustCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.4;
      const startR = 0.25 + Math.random() * Math.min(1.2, radius * 0.42);
      const baseScale = (0.7 + Math.random() * 0.7) * Math.min(1.3, 0.8 + intensity * 0.35);
      mesh.scale.setScalar(baseScale);
      mesh.position.set(
        x + Math.cos(angle) * startR,
        0.18 + Math.random() * 0.16,
        z + Math.sin(angle) * startR
      );
      this.scene.add(mesh);
      this.earthDust.push({
        mesh,
        mat,
        vx: Math.cos(angle) * (1.5 + Math.random() * 2.1) * intensity,
        vy: (0.9 + Math.random() * 1.4) * intensity,
        vz: Math.sin(angle) * (1.5 + Math.random() * 2.1) * intensity,
        baseScale,
        peakOpacity: 0.58,
        life: 0,
        maxLife: 0.52 + Math.random() * 0.32,
      });
    }
  }

  spawnGroundSlam(x, z, radius = 2.6, intensity = 1.0) {
    // Expanding shockwave rings on the forest floor (reuses ripple pool)
    const ringCount = intensity >= 1.1 ? 3 : 2;
    const baseEndScale = (radius / 0.19) * 0.92;
    for (let ring = 0; ring < ringCount; ring++) {
      const mat = new THREE.MeshBasicMaterial({
        color: ring === 0 ? 0xd8cbb8 : ring === 1 ? 0x8f8070 : 0x5c5247,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(this.rippleGeo, mat);
      mesh.position.set(x, 0.036 + ring * 0.004, z);
      mesh.scale.setScalar(0.65);
      mesh.visible = ring === 0;
      this.scene.add(mesh);
      this.ripples.push({
        mesh,
        mat,
        life: -ring * 0.075,
        maxLife: 0.42 + ring * 0.08,
        startScale: 0.65,
        endScale: baseEndScale * (1 - ring * 0.16),
        peakOpacity: (ring === 0 ? 0.78 : 0.56) * Math.min(1.15, intensity),
      });
    }

    // Chunky earth clods, soil dust puffs, and stone grit
    this.spawnEarthBurst(x, z, radius, intensity);
    this.spawnBurst(x, 0.18, z, 0x7a6a58, Math.round(7 * intensity), 3.8 * intensity, 3.0 * intensity);

    if (intensity >= 1.05) {
      this._triggerSparkFlash(x, 0.35, z, 2.4, 1.15);
    }
  }

  spawnTrollWideArc(x, z, facing, radius = 3.2) {
    const innerR = Math.max(1.0, radius * 0.48);
    const outerR = radius;
    const arcGeo = new THREE.RingGeometry(innerR, outerR, 28, 1, -1.85, 3.7);
    arcGeo.rotateX(-Math.PI / 2);

    const mat = new THREE.MeshBasicMaterial({
      color: 0xc9d7e0,
      transparent: true,
      opacity: 0.68,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(arcGeo, mat);
    mesh.position.set(x, 1.05, z);
    // Align ring center (+X in RingGeometry) along (sin(facing), cos(facing))
    mesh.rotation.y = facing - Math.PI / 2;
    this.scene.add(mesh);
    this.ghosts.push({
      mesh,
      mat,
      isClashRing: true,
      isWideArc: true,
      life: 0,
      maxLife: 0.26,
    });

    // Dust kicked up along the sweep
    const fX = Math.sin(facing);
    const fZ = Math.cos(facing);
    this.spawnBurst(x + fX * 1.4, 0.55, z + fZ * 1.4, 0x91887c, 9, 4.6, 2.2);
  }

  spawnFloatingText(camera, containerRect, x, y, z, text, kind = 'enemy') {
    if (this.immersiveMode || !this.fxLayer || !containerRect.width) return;
    this.tempVec.set(x, y, z);
    this.tempVec.project(camera);

    const sx = (this.tempVec.x * 0.5 + 0.5) * containerRect.width;
    const sy = (-this.tempVec.y * 0.5 + 0.5) * containerRect.height;

    const el = document.createElement('div');
    el.className = `dmg-num ${kind}`;
    el.textContent = text;
    el.style.left = `${sx + (Math.random() - 0.5) * 14}px`;
    el.style.top = `${sy}px`;
    this.fxLayer.appendChild(el);

    window.setTimeout(() => {
      el.remove();
    }, 700);
  }

  update(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.scene.remove(p.mesh);
        p.mat.dispose();
        this.particles.splice(i, 1);
        continue;
      }
      const t = p.life / p.maxLife;
      p.vy -= 12.5 * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y = Math.max(0.05, p.mesh.position.y + p.vy * dt);
      p.mesh.position.z += p.vz * dt;
      p.mesh.rotation.x += p.rotSpeed * dt;
      p.mesh.rotation.y += p.rotSpeed * 0.7 * dt;
      p.mat.opacity = 1 - t * t;
      p.mesh.scale.setScalar((1 - t * 0.55) * 0.9);
    }

    // Liquid blood droplets: stretch along velocity and leave organic blood stains on grass
    for (let i = this.bloodDrops.length - 1; i >= 0; i--) {
      const b = this.bloodDrops[i];
      b.life += dt;
      b.vy -= 14.5 * dt;
      b.mesh.position.x += b.vx * dt;
      b.mesh.position.y += b.vy * dt;
      b.mesh.position.z += b.vz * dt;

      if (b.mesh.position.y <= 0.025) {
        if (b.leavesStain) {
          this._spawnBloodDecal(b.mesh.position.x, b.mesh.position.z, b.stainScale, b.vx, b.vz);
        }
        this.scene.remove(b.mesh);
        b.mat.dispose();
        this.bloodDrops.splice(i, 1);
        continue;
      }

      if (b.life >= b.maxLife) {
        this.scene.remove(b.mesh);
        b.mat.dispose();
        this.bloodDrops.splice(i, 1);
        continue;
      }

      const speed = Math.hypot(b.vx, b.vy, b.vz);
      const stretch = Math.min(2.9, Math.max(1.1, 0.95 + speed * 0.24));
      this.lookTarget.set(
        b.mesh.position.x + b.vx,
        b.mesh.position.y + b.vy,
        b.mesh.position.z + b.vz
      );
      b.mesh.lookAt(this.lookTarget);
      b.mesh.scale.set(b.radiusScale * 0.85, b.radiusScale * 0.72, b.radiusScale * stretch);
      const t = b.life / b.maxLife;
      b.mat.opacity = t > 0.75 ? 0.94 * (1 - (t - 0.75) / 0.25) : 0.94;
    }

    // Persistent grass blood decals: hold cleanly, then slowly fade out
    for (let i = this.bloodDecals.length - 1; i >= 0; i--) {
      const d = this.bloodDecals[i];
      d.life += dt;
      if (d.life >= d.maxLife) {
        this.scene.remove(d.mesh);
        d.mat.dispose();
        this.bloodDecals.splice(i, 1);
        continue;
      }
      const t = d.life / d.maxLife;
      if (t > 0.72) {
        d.mat.opacity = d.peakOpacity * (1 - (t - 0.72) / 0.28);
      }
    }

    // Smaller metallic sparks aligned along their travel vector
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      s.life += dt;
      if (s.life >= s.maxLife) {
        this.scene.remove(s.mesh);
        s.mat.dispose();
        this.sparks.splice(i, 1);
        continue;
      }
      const t = s.life / s.maxLife;
      s.vy -= 11.0 * dt;
      const drag = Math.max(0.82, 1 - 1.6 * dt);
      s.vx *= drag;
      s.vz *= drag;
      s.mesh.position.x += s.vx * dt;
      s.mesh.position.y = Math.max(0.03, s.mesh.position.y + s.vy * dt);
      s.mesh.position.z += s.vz * dt;

      const speed = Math.hypot(s.vx, s.vy, s.vz);
      this.lookTarget.set(
        s.mesh.position.x + s.vx,
        s.mesh.position.y + s.vy,
        s.mesh.position.z + s.vz
      );
      s.mesh.lookAt(this.lookTarget);
      const shrink = 1 - t * 0.65;
      const streak = Math.min(2.2, Math.max(0.55, speed * 0.22));
      s.mesh.scale.set(s.baseScale * shrink, s.baseScale * shrink, s.baseScale * streak);
      s.mat.opacity = 1 - t * t;
    }

    // Additive spark core flare sprites
    for (let i = this.flashes.length - 1; i >= 0; i--) {
      const f = this.flashes[i];
      f.life += dt;
      if (f.life >= f.maxLife) {
        this.scene.remove(f.sprite);
        f.mat.dispose();
        this.flashes.splice(i, 1);
        continue;
      }
      const t = f.life / f.maxLife;
      f.sprite.scale.setScalar(f.startScale * (1 + t * 0.65));
      f.mat.opacity = 0.72 * (1 - t) * (1 - t);
    }

    // Pooled PointLights for the slight flash on sparks
    for (let i = 0; i < this.flashLights.length; i++) {
      const slot = this.flashLights[i];
      if (slot.light.intensity <= 0) continue;
      slot.life += dt;
      if (slot.life >= slot.maxLife) {
        slot.light.intensity = 0;
        slot.light.position.set(0, -100, 0);
      } else {
        const t = slot.life / slot.maxLife;
        slot.light.intensity = slot.peakIntensity * (1 - t) * (1 - t);
      }
    }

    for (let i = this.ghosts.length - 1; i >= 0; i--) {
      const g = this.ghosts[i];
      g.life += dt;
      if (g.life >= g.maxLife) {
        this.scene.remove(g.mesh);
        g.mat.dispose();
        if (g.isClashRing) g.mesh.geometry.dispose();
        this.ghosts.splice(i, 1);
        continue;
      }
      const t = g.life / g.maxLife;
      if (g.isWideArc) {
        g.mat.opacity = 0.68 * (1 - t * t);
        const s = 0.92 + t * 0.22;
        g.mesh.scale.set(s, 1, s);
      } else if (g.isClashRing) {
        g.mat.opacity = 0.95 * (1 - t);
        const s = 1 + t * 3.8;
        g.mesh.scale.set(s, s, s);
      } else {
        g.mat.opacity = 0.42 * (1 - t);
        g.mesh.scale.set(1 + t * 0.12, 1 - t * 0.18, 1 + t * 0.12);
      }
    }

    for (let i = this.phantomSlashes.length - 1; i >= 0; i--) {
      const ps = this.phantomSlashes[i];
      ps.life += dt;
      if (ps.life >= ps.maxLife) {
        this.scene.remove(ps.root);
        ps.bladeMat.dispose();
        ps.arcMat.dispose();
        this.phantomSlashes.splice(i, 1);
        continue;
      }
      const t = ps.life / ps.maxLife;
      const eased = 1 - Math.pow(1 - t, 3);
      ps.bladePivot.rotation.y = (-1.45 + 2.9 * eased) * ps.direction;
      ps.bladeMat.opacity = 0.88 * (1 - t);
      ps.arcMat.opacity = 0.62 * (1 - t * t);
    }

    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const r = this.ripples[i];
      r.life += dt;
      if (r.life < 0) continue;
      if (!r.mesh.visible) r.mesh.visible = true;
      if (r.life >= r.maxLife) {
        this.scene.remove(r.mesh);
        r.mat.dispose();
        this.ripples.splice(i, 1);
        continue;
      }
      const t = r.life / r.maxLife;
      const eased = 1 - Math.pow(1 - t, 2);
      const s = r.startScale + (r.endScale - r.startScale) * eased;
      r.mesh.scale.setScalar(s);
      r.mat.opacity = r.peakOpacity * (1 - t) * (1 - t);
    }

    // Fluttering bush leaves that drift, tumble, and settle softly
    for (let i = this.leaves.length - 1; i >= 0; i--) {
      const lf = this.leaves[i];
      lf.life += dt;
      if (lf.life >= lf.maxLife) {
        this.scene.remove(lf.mesh);
        lf.mat.dispose();
        this.leaves.splice(i, 1);
        continue;
      }

      const t = lf.life / lf.maxLife;
      lf.vy -= 3.6 * dt;
      lf.vy = Math.max(-1.15, lf.vy);
      const drag = Math.max(0.84, 1 - 2.4 * dt);
      lf.vx *= drag;
      lf.vz *= drag;

      const flutter = Math.sin(lf.life * lf.flutterFreq + lf.phase) * lf.flutterAmp;
      lf.mesh.position.x += (lf.vx + flutter) * dt;
      lf.mesh.position.y = Math.max(0.04, lf.mesh.position.y + lf.vy * dt);
      lf.mesh.position.z += (lf.vz + Math.cos(lf.life * lf.flutterFreq * 0.8 + lf.phase) * lf.flutterAmp * 0.6) * dt;

      lf.mesh.rotation.x += lf.rx * dt;
      lf.mesh.rotation.y += lf.ry * dt;
      lf.mesh.rotation.z += lf.rz * dt;

      lf.mat.opacity = t > 0.65 ? 0.92 * (1 - (t - 0.65) / 0.35) : 0.92;
    }

    // Chunky tumbling earth clods with a single ground bounce
    for (let i = this.earthClods.length - 1; i >= 0; i--) {
      const c = this.earthClods[i];
      c.life += dt;
      if (c.life >= c.maxLife) {
        this.scene.remove(c.mesh);
        c.mat.dispose();
        this.earthClods.splice(i, 1);
        continue;
      }
      const t = c.life / c.maxLife;
      c.vy -= 18.0 * dt;
      c.mesh.position.x += c.vx * dt;
      c.mesh.position.y += c.vy * dt;
      c.mesh.position.z += c.vz * dt;

      if (c.mesh.position.y <= 0.06) {
        c.mesh.position.y = 0.06;
        if (!c.bounced && c.vy < -1.2) {
          c.bounced = true;
          c.vy = -c.vy * 0.28;
          c.vx *= 0.55;
          c.vz *= 0.55;
        } else {
          c.vy = 0;
          c.vx *= Math.max(0, 1 - 10 * dt);
          c.vz *= Math.max(0, 1 - 10 * dt);
          c.rx *= 0.6;
          c.ry *= 0.6;
          c.rz *= 0.6;
        }
      }

      c.mesh.rotation.x += c.rx * dt;
      c.mesh.rotation.y += c.ry * dt;
      c.mesh.rotation.z += c.rz * dt;
      c.mat.opacity = t > 0.65 ? 1 - (t - 0.65) / 0.35 : 1;
    }

    // Expanding soil dust puffs
    for (let i = this.earthDust.length - 1; i >= 0; i--) {
      const d = this.earthDust[i];
      d.life += dt;
      if (d.life >= d.maxLife) {
        this.scene.remove(d.mesh);
        d.mat.dispose();
        this.earthDust.splice(i, 1);
        continue;
      }
      const t = d.life / d.maxLife;
      const drag = Math.max(0.75, 1 - 3.6 * dt);
      d.vx *= drag;
      d.vz *= drag;
      d.vy *= Math.max(0.8, 1 - 2.2 * dt);
      d.mesh.position.x += d.vx * dt;
      d.mesh.position.y += d.vy * dt;
      d.mesh.position.z += d.vz * dt;
      const s = d.baseScale * (1 + t * 1.45);
      d.mesh.scale.setScalar(s);
      d.mat.opacity = d.peakOpacity * (1 - t) * (1 - t);
    }

    // Active translucent arcane magic shield orb
    if (this.magicShield) {
      const sh = this.magicShield;
      sh.age += dt;
      if (sh.duration > 0 && !sh.fadingOut && sh.age >= sh.duration) {
        sh.fadingOut = true;
      }

      if (sh.target && typeof sh.target === 'object') {
        const tx = typeof sh.target.x === 'number' ? sh.target.x : sh.lastX;
        const ty = typeof sh.target.y === 'number' ? sh.target.y : 0;
        const tz = typeof sh.target.z === 'number' ? sh.target.z : sh.lastZ;
        sh.lastX = tx;
        sh.lastY = ty;
        sh.lastZ = tz;
      }

      if (sh.fadingOut) {
        sh.alpha = Math.max(0, sh.alpha - dt / sh.fadeOutDuration);
      } else {
        sh.alpha = Math.min(1, sh.alpha + dt / sh.fadeInDuration);
      }

      if (sh.hitPulse > 0) {
        sh.hitPulse = Math.max(0, sh.hitPulse - dt * 3.8);
      }

      if (sh.fadingOut && sh.alpha <= 0) {
        this._disposeMagicShieldNow();
      } else {
        const breathe = 0.5 + 0.5 * Math.sin(sh.age * 2.8);
        const bob = Math.sin(sh.age * 2.1) * 0.035;
        const pulseScale = sh.radius * (1 + breathe * 0.025 + sh.hitPulse * 0.09);
        const fadeScale = sh.fadingOut ? 0.94 + (1 - sh.alpha) * 0.14 : 0.88 + sh.alpha * 0.12;
        sh.group.position.set(sh.lastX, sh.lastY + sh.offsetY + bob, sh.lastZ);
        sh.group.scale.setScalar(pulseScale * fadeScale);

        sh.outerMat.uniforms.uTime.value = sh.age;
        sh.outerMat.uniforms.uOpacity.value = sh.alpha * (0.66 + breathe * 0.14 + sh.hitPulse * 0.34);
        sh.outerMat.uniforms.uHitPulse.value = sh.hitPulse;

        sh.goldRing.rotation.z += dt * 0.55;
        sh.goldRing.rotation.x = Math.PI * 0.48 + Math.sin(sh.age * 1.1) * 0.14;
        sh.goldRingMat.opacity = sh.alpha * (0.34 + breathe * 0.12 + sh.hitPulse * 0.42);

        sh.cyanRing.rotation.z -= dt * 0.42;
        sh.cyanRing.rotation.y += dt * 0.28;
        sh.cyanRingMat.opacity = sh.alpha * (0.28 + breathe * 0.1 + sh.hitPulse * 0.38);
      }
    }

    // Expanding emerald-gold healing ground rings
    for (let i = this.healRings.length - 1; i >= 0; i--) {
      const hr = this.healRings[i];
      hr.life += dt;
      if (hr.life < 0) continue;
      if (!hr.mesh.visible) hr.mesh.visible = true;
      if (hr.life >= hr.maxLife) {
        this.scene.remove(hr.mesh);
        hr.mat.dispose();
        this.healRings.splice(i, 1);
        continue;
      }
      if (hr.target && typeof hr.target === 'object') {
        const tx = typeof hr.target.x === 'number' ? hr.target.x : hr.mesh.position.x;
        const tz = typeof hr.target.z === 'number' ? hr.target.z : hr.mesh.position.z;
        hr.mesh.position.x = tx;
        hr.mesh.position.z = tz;
      }
      const t = hr.life / hr.maxLife;
      const eased = 1 - Math.pow(1 - t, 2.4);
      const s = hr.startScale + (hr.endScale - hr.startScale) * eased;
      hr.mesh.scale.setScalar(s);
      const fadeIn = Math.min(1, t / 0.14);
      const fadeOut = 1 - t;
      hr.mat.opacity = hr.peakOpacity * fadeIn * fadeOut * fadeOut;
    }

    // Soft rising emerald-gold heal glow sprites
    for (let i = this.healGlows.length - 1; i >= 0; i--) {
      const hg = this.healGlows[i];
      hg.life += dt;
      if (hg.life >= hg.maxLife) {
        this.scene.remove(hg.sprite);
        hg.mat.dispose();
        this.healGlows.splice(i, 1);
        continue;
      }
      if (hg.target && typeof hg.target === 'object') {
        const tx = typeof hg.target.x === 'number' ? hg.target.x : hg.sprite.position.x;
        const tz = typeof hg.target.z === 'number' ? hg.target.z : hg.sprite.position.z;
        hg.sprite.position.x = tx;
        hg.sprite.position.z = tz;
      }
      const t = hg.life / hg.maxLife;
      hg.sprite.position.y = hg.baseY + t * hg.riseHeight;
      hg.sprite.scale.setScalar(hg.startScale * (0.85 + t * 0.65));
      const fadeIn = Math.min(1, t / 0.16);
      hg.mat.opacity = hg.peakOpacity * fadeIn * (1 - t) * (1 - t);
    }

    // Rising luminous healing sparkles spiraling gently around target
    for (let i = this.healParticles.length - 1; i >= 0; i--) {
      const hp = this.healParticles[i];
      hp.life += dt;
      if (hp.life < 0) continue;
      if (!hp.mesh.visible) hp.mesh.visible = true;
      if (hp.life >= hp.maxLife) {
        this.scene.remove(hp.mesh);
        hp.mat.dispose();
        this.healParticles.splice(i, 1);
        continue;
      }
      if (hp.target && typeof hp.target === 'object') {
        if (typeof hp.target.x === 'number') hp.centerX = hp.target.x;
        if (typeof hp.target.z === 'number') hp.centerZ = hp.target.z;
      }
      const t = hp.life / hp.maxLife;
      hp.angle += hp.orbitSpeed * dt;
      const rad = hp.orbitRadius * (1 - t * 0.18 + Math.sin(t * Math.PI) * 0.08);
      hp.mesh.position.set(
        hp.centerX + Math.cos(hp.angle) * rad,
        hp.baseY + hp.riseSpeed * hp.life,
        hp.centerZ + Math.sin(hp.angle) * rad
      );
      hp.mesh.rotation.y += hp.spinSpeed * dt;
      hp.mesh.rotation.x += hp.spinSpeed * 0.6 * dt;
      const fadeIn = Math.min(1, t / 0.18);
      const fadeOut = 1 - Math.pow(t, 1.8);
      const scalePulse = hp.baseScale * (0.55 + Math.sin(t * Math.PI) * 0.65);
      hp.mesh.scale.setScalar(scalePulse);
      hp.mat.opacity = hp.peakOpacity * fadeIn * fadeOut;
    }
  }

  spawnLeaves(x, y, z, options = {}) {
    const count = options.count ?? 6;
    const speed = options.speed ?? 2.3;
    const spreadY = options.spreadY ?? 1.8;
    const dirX = options.dirX ?? 0;
    const dirZ = options.dirZ ?? 0;

    for (let i = 0; i < count; i++) {
      const color = LEAF_COLORS[Math.floor(Math.random() * LEAF_COLORS.length)];
      const mat = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.92,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(this.leafGeo, mat);
      const scale = 0.85 + Math.random() * 0.85;
      mesh.scale.set(scale, scale, scale * (0.9 + Math.random() * 0.35));
      mesh.position.set(
        x + (Math.random() - 0.5) * 0.65,
        y + Math.random() * 0.35,
        z + (Math.random() - 0.5) * 0.65
      );
      mesh.rotation.set(
        Math.random() * Math.PI,
        Math.random() * Math.PI * 2,
        Math.random() * Math.PI
      );

      const angle = Math.random() * Math.PI * 2;
      const spd = (0.4 + Math.random() * 0.8) * speed;
      this.scene.add(mesh);
      this.leaves.push({
        mesh,
        mat,
        vx: Math.cos(angle) * spd + dirX * 0.32,
        vy: 1.05 + Math.random() * spreadY,
        vz: Math.sin(angle) * spd + dirZ * 0.32,
        rx: (Math.random() - 0.5) * 9,
        ry: (Math.random() - 0.5) * 8,
        rz: (Math.random() - 0.5) * 9,
        flutterFreq: 7 + Math.random() * 6,
        flutterAmp: 0.45 + Math.random() * 0.55,
        phase: Math.random() * Math.PI * 2,
        life: 0,
        maxLife: 0.65 + Math.random() * 0.45,
      });
    }
  }

  _disposeMagicShieldNow() {
    if (!this.magicShield) return;
    const sh = this.magicShield;
    this.scene.remove(sh.group);
    sh.outerMat.dispose();
    sh.goldRingMat.dispose();
    sh.cyanRingMat.dispose();
    this.magicShield = null;
  }

  spawnMagicShield(target, duration = 0, options = {}) {
    if (!target || typeof target !== 'object') return null;

    const tx = typeof target.x === 'number' ? target.x : 0;
    const ty = typeof target.y === 'number' ? target.y : 0;
    const tz = typeof target.z === 'number' ? target.z : 0;
    const offsetY = options.offsetY ?? 0.92;
    const radius = options.radius ?? 1.0;

    if (this.magicShield && this.magicShield.target === target) {
      this.magicShield.duration = duration;
      this.magicShield.age = 0;
      this.magicShield.fadingOut = false;
      this.magicShield.offsetY = offsetY;
      this.magicShield.radius = radius;
      return this.magicShield.handle;
    }

    this._disposeMagicShieldNow();

    const group = new THREE.Group();
    group.position.set(tx, ty + offsetY, tz);

    const outerMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uOpacity: { value: 0 },
        uHitPulse: { value: 0 },
        uCoreColor: { value: new THREE.Color(ORIANNA_RUNE_GLOW) },
        uRimColor: { value: new THREE.Color(ORIANNA_RUNE_CORE) },
        uGoldColor: { value: new THREE.Color(ORIANNA_GOLD_LIGHT) },
      },
      vertexShader: `
        varying vec3 vNormalView;
        varying vec3 vViewPos;
        varying vec3 vLocalPos;
        void main() {
          vLocalPos = position;
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          vViewPos = -mvPosition.xyz;
          vNormalView = normalize(normalMatrix * normal);
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uOpacity;
        uniform float uHitPulse;
        uniform vec3 uCoreColor;
        uniform vec3 uRimColor;
        uniform vec3 uGoldColor;
        varying vec3 vNormalView;
        varying vec3 vViewPos;
        varying vec3 vLocalPos;
        void main() {
          vec3 N = normalize(vNormalView);
          vec3 V = normalize(vViewPos);
          float fresnel = pow(1.0 - max(0.0, abs(dot(N, V))), 2.35);
          float band = 0.5 + 0.5 * sin(vLocalPos.y * 8.0 - uTime * 3.0);
          float subtleFill = 0.085 + 0.03 * band;
          vec3 tint = mix(uCoreColor, uGoldColor, 0.28 * band + 0.42 * uHitPulse);
          vec3 col = mix(tint, uRimColor, fresnel * 0.65);
          float alpha = (subtleFill + fresnel * 0.58 + uHitPulse * 0.24) * uOpacity;
          gl_FragColor = vec4(col, alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.FrontSide,
    });

    const orb = new THREE.Mesh(this.magicShieldGeo, outerMat);
    group.add(orb);

    const goldRingMat = new THREE.MeshBasicMaterial({
      color: ORIANNA_GOLD_LIGHT,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const goldRing = new THREE.Mesh(this.magicShieldRingGeo, goldRingMat);
    goldRing.rotation.x = Math.PI * 0.48;
    group.add(goldRing);

    const cyanRingMat = new THREE.MeshBasicMaterial({
      color: ORIANNA_RUNE_CORE,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const cyanRing = new THREE.Mesh(this.magicShieldBandGeo, cyanRingMat);
    cyanRing.rotation.x = Math.PI * 0.22;
    cyanRing.rotation.z = Math.PI * 0.18;
    group.add(cyanRing);

    group.scale.setScalar(radius * 0.88);
    this.scene.add(group);

    const handle = {
      group,
      stop: (immediate = false) => this.clearMagicShield(immediate),
      hit: (opts) => this.triggerMagicShieldHit(opts),
      break: () => this.breakMagicShield(),
    };

    this.magicShield = {
      target,
      group,
      orb,
      outerMat,
      goldRing,
      goldRingMat,
      cyanRing,
      cyanRingMat,
      lastX: tx,
      lastY: ty,
      lastZ: tz,
      offsetY,
      radius,
      duration,
      age: 0,
      alpha: 0,
      fadeInDuration: 0.26,
      fadeOutDuration: 0.36,
      fadingOut: false,
      hitPulse: 0,
      handle,
    };

    return handle;
  }

  setMagicShield(active, target = null, duration = 0, options = {}) {
    if (active) {
      const resolvedTarget = target || this.magicShield?.target;
      if (!resolvedTarget) return null;
      return this.spawnMagicShield(resolvedTarget, duration, options);
    }
    this.clearMagicShield(false);
    return null;
  }

  clearMagicShield(immediate = false) {
    if (!this.magicShield) return;
    if (immediate) {
      this._disposeMagicShieldNow();
    } else {
      this.magicShield.fadingOut = true;
    }
  }

  triggerMagicShieldHit(options = {}) {
    if (!this.magicShield) return;
    const sh = this.magicShield;
    sh.hitPulse = 1.0;

    const sparkCount = options.count ?? 6;
    const cx = sh.lastX;
    const cy = sh.lastY + sh.offsetY;
    const cz = sh.lastZ;
    for (let i = 0; i < sparkCount; i++) {
      const color = i % 2 === 0 ? ORIANNA_RUNE_CORE : ORIANNA_GOLD_LIGHT;
      const mat = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(this.healSparkGeo, mat);
      const angle = Math.random() * Math.PI * 2;
      const elev = (Math.random() - 0.5) * 0.9;
      mesh.position.set(
        cx + Math.cos(angle) * 0.72 * sh.radius,
        cy + elev * 0.55,
        cz + Math.sin(angle) * 0.72 * sh.radius
      );
      mesh.scale.setScalar(0.65 + Math.random() * 0.55);
      this.scene.add(mesh);
      this.particles.push({
        mesh,
        mat,
        vx: Math.cos(angle) * (2.6 + Math.random() * 2.2),
        vy: 1.4 + Math.random() * 2.4,
        vz: Math.sin(angle) * (2.6 + Math.random() * 2.2),
        life: 0,
        maxLife: 0.28 + Math.random() * 0.2,
        rotSpeed: (Math.random() - 0.5) * 10,
      });
    }
  }

  breakMagicShield(target = null) {
    const cx = this.magicShield ? this.magicShield.lastX : (target?.x ?? 0);
    const cy = this.magicShield
      ? this.magicShield.lastY + this.magicShield.offsetY
      : ((target?.y ?? 0) + 0.92);
    const cz = this.magicShield ? this.magicShield.lastZ : (target?.z ?? 0);
    const rad = this.magicShield ? this.magicShield.radius : 1.0;

    for (let i = 0; i < 14; i++) {
      const color = i % 3 === 0 ? ORIANNA_GOLD_LIGHT : ORIANNA_RUNE_GLOW;
      const mat = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(this.healSparkGeo, mat);
      const angle = (i / 14) * Math.PI * 2 + (Math.random() - 0.5) * 0.35;
      mesh.position.set(
        cx + Math.cos(angle) * 0.6 * rad,
        cy + (Math.random() - 0.5) * 0.8,
        cz + Math.sin(angle) * 0.6 * rad
      );
      mesh.scale.setScalar(0.8 + Math.random() * 0.7);
      this.scene.add(mesh);
      this.particles.push({
        mesh,
        mat,
        vx: Math.cos(angle) * (3.2 + Math.random() * 2.6),
        vy: 1.8 + Math.random() * 3.0,
        vz: Math.sin(angle) * (3.2 + Math.random() * 2.6),
        life: 0,
        maxLife: 0.42 + Math.random() * 0.25,
        rotSpeed: (Math.random() - 0.5) * 12,
      });
    }

    if (this.magicShield) {
      this._disposeMagicShieldNow();
    }
  }

  spawnHealEffect(target, options = {}) {
    let followTarget = null;
    let x = 0;
    let y = 0;
    let z = 0;
    let opts = options;

    if (target && typeof target === 'object') {
      followTarget = target;
      x = typeof target.x === 'number' ? target.x : 0;
      y = typeof target.y === 'number' ? target.y : 0;
      z = typeof target.z === 'number' ? target.z : 0;
    } else if (typeof target === 'number') {
      x = target;
      y = typeof options === 'number' ? options : 0;
      z = typeof arguments[2] === 'number' ? arguments[2] : 0;
      opts = typeof arguments[3] === 'object' && arguments[3] ? arguments[3] : {};
    }

    const duration = opts.duration ?? 1.05;
    const radius = opts.radius ?? 1.05;
    const particleCount = opts.count ?? 16;

    // Two staggered expanding translucent emerald-gold ground rings
    for (let ring = 0; ring < 2; ring++) {
      const mat = new THREE.MeshBasicMaterial({
        color: ring === 0 ? ORIANNA_RUNE_GLOW : ORIANNA_GOLD_LIGHT,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(this.healCoreRingGeo, mat);
      mesh.position.set(x, y + 0.045 + ring * 0.008, z);
      mesh.scale.setScalar(0.55);
      mesh.visible = ring === 0;
      this.scene.add(mesh);
      this.healRings.push({
        target: followTarget,
        mesh,
        mat,
        life: ring === 0 ? 0 : -0.14,
        maxLife: duration * (ring === 0 ? 0.88 : 0.96),
        startScale: ring === 0 ? 0.55 : 0.42,
        endScale: (ring === 0 ? 2.65 : 2.15) * radius,
        peakOpacity: ring === 0 ? 0.72 : 0.56,
      });
    }

    // Soft rising emerald-gold luminous aura sprite
    const glowMat = new THREE.SpriteMaterial({
      map: this.healTexture,
      color: ORIANNA_RUNE_CORE,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const glowSprite = new THREE.Sprite(glowMat);
    glowSprite.position.set(x, y + 0.48, z);
    glowSprite.scale.setScalar(1.45 * radius);
    this.scene.add(glowSprite);
    this.healGlows.push({
      target: followTarget,
      sprite: glowSprite,
      mat: glowMat,
      baseY: y + 0.48,
      riseHeight: 0.95,
      startScale: 1.45 * radius,
      peakOpacity: 0.52,
      life: 0,
      maxLife: duration * 0.9,
    });

    // Soft luminous sparkles spiraling upward around the target
    for (let i = 0; i < particleCount; i++) {
      const color = HEAL_PARTICLE_COLORS[i % HEAL_PARTICLE_COLORS.length];
      const mat = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(this.healSparkGeo, mat);
      const angle = (i / particleCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.45;
      const orbitRadius = (0.42 + Math.random() * 0.54) * radius;
      const baseY = y + 0.14 + Math.random() * 0.28;
      const delay = Math.random() * 0.2;
      mesh.position.set(
        x + Math.cos(angle) * orbitRadius,
        baseY,
        z + Math.sin(angle) * orbitRadius
      );
      mesh.visible = delay === 0;
      this.scene.add(mesh);

      this.healParticles.push({
        target: followTarget,
        centerX: x,
        centerZ: z,
        mesh,
        mat,
        angle,
        orbitRadius,
        orbitSpeed: (Math.random() > 0.5 ? 1 : -1) * (1.2 + Math.random() * 1.1),
        baseY,
        riseSpeed: 1.25 + Math.random() * 0.78,
        spinSpeed: 3.5 + Math.random() * 4.5,
        baseScale: 0.65 + Math.random() * 0.72,
        peakOpacity: 0.88,
        life: -delay,
        maxLife: duration * (0.78 + Math.random() * 0.3),
      });
    }
  }

  clear() {
    this._disposeMagicShieldNow();

    const removePool = (list, meshKey = 'mesh', matKey = 'mat', disposeGeo = false) => {
      for (let i = list.length - 1; i >= 0; i--) {
        const item = list[i];
        if (item[meshKey]) this.scene.remove(item[meshKey]);
        if (item[matKey]) item[matKey].dispose();
        if (disposeGeo && item.isClashRing && item[meshKey]?.geometry) {
          item[meshKey].geometry.dispose();
        }
      }
      list.length = 0;
    };

    removePool(this.particles);
    removePool(this.bloodDrops);
    removePool(this.bloodDecals);
    removePool(this.sparks);
    removePool(this.flashes, 'sprite', 'mat');
    removePool(this.ghosts, 'mesh', 'mat', true);
    removePool(this.ripples);
    removePool(this.leaves);
    removePool(this.earthClods);
    removePool(this.earthDust);
    removePool(this.healRings);
    removePool(this.healParticles);
    removePool(this.healGlows, 'sprite', 'mat');

    for (let i = this.phantomSlashes.length - 1; i >= 0; i--) {
      const ps = this.phantomSlashes[i];
      this.scene.remove(ps.root);
      ps.bladeMat.dispose();
      ps.arcMat.dispose();
    }
    this.phantomSlashes.length = 0;

    for (let i = 0; i < this.flashLights.length; i++) {
      const slot = this.flashLights[i];
      slot.light.intensity = 0;
      slot.light.position.set(0, -100, 0);
      slot.life = 0;
    }
  }

  dispose() {
    this.clear();

    for (let i = 0; i < this.flashLights.length; i++) {
      this.scene.remove(this.flashLights[i].light);
    }
    this.flashLights.length = 0;

    const geos = [
      this.boxGeo,
      this.earthClodGeo,
      this.earthDustGeo,
      this.bloodDropGeo,
      this.bloodDecalGeo,
      this.sparkGeo,
      this.ghostGeo,
      this.rippleGeo,
      this.phantomBladeGeo,
      this.phantomArcGeo,
      this.magicShieldGeo,
      this.magicShieldRingGeo,
      this.magicShieldBandGeo,
      this.healCoreRingGeo,
      this.healSparkGeo,
      this.leafGeo,
    ];
    for (let i = 0; i < geos.length; i++) {
      geos[i]?.dispose();
    }

    for (let i = 0; i < this.bloodTextures.length; i++) {
      this.bloodTextures[i]?.dispose();
    }
    this.bloodTextures.length = 0;
    this.flashTexture?.dispose();
    this.healTexture?.dispose();
  }
}
