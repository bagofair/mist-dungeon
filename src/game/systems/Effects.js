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
}
