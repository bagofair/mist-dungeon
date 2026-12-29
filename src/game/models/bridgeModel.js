import * as THREE from 'three';
import { cloneTiledTexture } from '../textures.js';
import { createGrassBladeBaseGeometry } from '../world/ForestWorld.js';

/**
 * Recomputes clean world-scaled box-projected UVs on an ExtrudeGeometry/BoxGeometry
 * so stone masonry tiles evenly across faces without stretching.
 */
function applyBoxPlanarUVs(geometry, tileSize = 2.2) {
  geometry.computeVertexNormals();
  const pos = geometry.getAttribute('position');
  const norm = geometry.getAttribute('normal');
  const uv = new Float32Array(pos.count * 2);

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const ax = Math.abs(norm.getX(i));
    const ay = Math.abs(norm.getY(i));
    const az = Math.abs(norm.getZ(i));

    if (az >= ax && az >= ay) {
      uv[i * 2] = x / tileSize;
      uv[i * 2 + 1] = y / tileSize;
    } else if (ax >= ay) {
      uv[i * 2] = z / tileSize;
      uv[i * 2 + 1] = y / tileSize;
    } else {
      uv[i * 2] = x / tileSize;
      uv[i * 2 + 1] = z / tileSize;
    }
  }

  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}

/**
 * Evaluates a point (x, y) along a slightly pointed gothic arch.
 * side: -1 (left half) -> 1 (right half)
 * t: 0 (springing height) -> 1 (arch crown)
 */
function sampleGothicArchPoint(halfWidth, springY, archRise, side, t) {
  const angle = t * (Math.PI / 2);
  const x = side * halfWidth * Math.pow(Math.cos(angle), 0.92);
  const y = springY + archRise * Math.pow(Math.sin(angle), 0.88);
  return { x, y };
}

function configureLowResStoneTexture(baseTex) {
  if (!baseTex) return null;
  const tex = cloneTiledTexture(baseTex, 1, 1);
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.anisotropy = 1;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a seamless 128x128 low-res PS2-style murky dark slate-teal gothic river texture
 * with horizontal current streaks, dark ripples, and subtle pale foam lines.
 * The texture tiles seamlessly on both axes so scrolling uv.offset.x drives sideways flow.
 */
function createRiverWaterTexture() {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  // Deep murky slate-teal base
  ctx.fillStyle = '#14242c';
  ctx.fillRect(0, 0, size, size);

  // Subtle horizontal tonal bands for current lanes
  for (let y = 0; y < size; y += 2) {
    const band =
      Math.sin((y / size) * Math.PI * 6) * 0.5 +
      Math.sin((y / size) * Math.PI * 14 + 1.2) * 0.3;
    const alpha = 0.08 + Math.max(0, band) * 0.1;
    ctx.fillStyle = band > 0 ? `rgba(34, 64, 74, ${alpha})` : `rgba(8, 16, 22, ${alpha})`;
    ctx.fillRect(0, y, size, 2);
  }

  // Deterministic pseudo-random helper for repeatable crisp PS2 grain
  let seed = 4219;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  // Draw wrapped pixel block helper so texture is strictly seamless
  const drawWrappedRect = (x, y, w, h, color) => {
    ctx.fillStyle = color;
    const rx = ((Math.floor(x) % size) + size) % size;
    const ry = ((Math.floor(y) % size) + size) % size;
    ctx.fillRect(rx, ry, w, h);
    if (rx + w > size) ctx.fillRect(rx - size, ry, w, h);
    if (ry + h > size) ctx.fillRect(rx, ry - size, w, h);
    if (rx + w > size && ry + h > size) ctx.fillRect(rx - size, ry - size, w, h);
  };

  // Dark current troughs / ripples
  for (let i = 0; i < 64; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const w = 12 + Math.floor(rand() * 26);
    const h = 1 + Math.floor(rand() * 3);
    const a = 0.18 + rand() * 0.24;
    drawWrappedRect(x, y, w, h, `rgba(7, 13, 18, ${a.toFixed(3)})`);
  }

  // Mid-tone slate-teal current streaks
  for (let i = 0; i < 72; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const w = 10 + Math.floor(rand() * 24);
    const h = 1 + (rand() > 0.72 ? 2 : 1);
    const a = 0.16 + rand() * 0.22;
    drawWrappedRect(x, y, w, h, `rgba(52, 92, 102, ${a.toFixed(3)})`);
  }

  // Crisp subtle moonlight glints & pale foam flecks
  for (let i = 0; i < 42; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const w = 5 + Math.floor(rand() * 14);
    const h = 1;
    const a = 0.16 + rand() * 0.28;
    const color =
      rand() > 0.35
        ? `rgba(130, 168, 174, ${a.toFixed(3)})`
        : `rgba(190, 214, 216, ${(a * 0.85).toFixed(3)})`;
    drawWrappedRect(x, y, w, h, color);
  }

  // Subtle pixel speckles for low-res grit
  for (let i = 0; i < 160; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const bright = rand() > 0.52;
    drawWrappedRect(
      x,
      y,
      2,
      1,
      bright ? 'rgba(92, 130, 138, 0.16)' : 'rgba(6, 12, 16, 0.22)'
    );
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 4.5);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.anisotropy = 1;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a seamless 64x64 translucent foam/ripple overlay texture for the water
 * surface and pier wakes.
 */
function createRiverFoamTexture() {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.clearRect(0, 0, size, size);

  let seed = 8801;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  const drawWrappedRect = (x, y, w, h, color) => {
    ctx.fillStyle = color;
    const rx = ((Math.floor(x) % size) + size) % size;
    const ry = ((Math.floor(y) % size) + size) % size;
    ctx.fillRect(rx, ry, w, h);
    if (rx + w > size) ctx.fillRect(rx - size, ry, w, h);
    if (ry + h > size) ctx.fillRect(rx, ry - size, w, h);
    if (rx + w > size && ry + h > size) ctx.fillRect(rx - size, ry - size, w, h);
  };

  for (let i = 0; i < 38; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const w = 8 + Math.floor(rand() * 18);
    const h = 1 + (rand() > 0.78 ? 1 : 0);
    const a = 0.22 + rand() * 0.34;
    drawWrappedRect(x, y, w, h, `rgba(182, 208, 212, ${a.toFixed(3)})`);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(9, 7);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.anisotropy = 1;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Low-res PS2-style Gothic Stone Bridge with walkable flat deck at y = 0.0,
 * weathered parapets, stone buttress pillars, flickering iron bridge braziers,
 * arched stone underside with cutwater river piers, and an animated flowing river below.
 */
export function createBridgeModel(textures = {}, options = {}) {
  const root = new THREE.Group();
  const group = root;

  const length = options.length ?? 26.0;
  const deckWidth = options.deckWidth ?? 7.0;
  const halfLen = length * 0.5;
  const halfW = deckWidth * 0.5;

  const deckThickness = 0.55;
  const parapetHeight = 0.78;
  const parapetThickness = 0.46;
  const parapetX = halfW + 0.18;

  const archBottomY = -3.8;
  const riverY = -2.25;
  const riverbedY = -3.6;
  const riverWidth = 46.0;
  const riverLength = length + 10.0;

  const baseStone = textures.cityWallStone || textures.mossyRock;
  const deckTex = configureLowResStoneTexture(baseStone);
  const wallTex = configureLowResStoneTexture(baseStone);
  const trimTex = configureLowResStoneTexture(baseStone);
  const riverTex = textures.riverWater
    ? (() => {
        const t = cloneTiledTexture(textures.riverWater, 4.5, 3.2);
        t.wrapS = THREE.RepeatWrapping;
        t.wrapT = THREE.RepeatWrapping;
        t.minFilter = THREE.LinearFilter;
        t.magFilter = THREE.NearestFilter;
        t.generateMipmaps = false;
        t.anisotropy = 1;
        t.needsUpdate = true;
        return t;
      })()
    : createRiverWaterTexture();
  const foamTex = createRiverFoamTexture();

  // Old ruined mossy gothic stone palette
  const deckMat = new THREE.MeshStandardMaterial({
    map: deckTex,
    color: new THREE.Color('#6a7660'), // Weathered mossy cobble deck
    roughness: 0.96,
    metalness: 0.04,
  });

  const wallMat = new THREE.MeshStandardMaterial({
    map: wallTex,
    color: new THREE.Color('#8a927f'), // Aged mossy stone masonry
    roughness: 0.93,
    metalness: 0.05,
  });

  const trimStoneMat = new THREE.MeshStandardMaterial({
    map: trimTex,
    color: new THREE.Color('#747d6a'), // Weathered lichen-tinted coping/voussoirs
    roughness: 0.9,
    metalness: 0.06,
  });

  const darkStoneMat = new THREE.MeshStandardMaterial({
    map: trimTex,
    color: new THREE.Color('#4c5446'), // Deep mossy shadow stone
    roughness: 0.95,
    metalness: 0.05,
  });

  const wetStoneMat = new THREE.MeshStandardMaterial({
    map: trimTex,
    color: new THREE.Color('#394642'),
    roughness: 0.62,
    metalness: 0.14,
  });

  const ironMat = new THREE.MeshStandardMaterial({
    map: textures.rustedBlade ? cloneTiledTexture(textures.rustedBlade, 1, 2) : null,
    color: new THREE.Color('#3b3736'),
    roughness: 0.52,
    metalness: 0.72,
  });

  const flameMat = new THREE.MeshBasicMaterial({
    color: 0xffc66e,
    transparent: true,
    opacity: 0.95,
  });

  const emberMat = new THREE.MeshBasicMaterial({
    color: 0xff7b29,
    transparent: true,
    opacity: 0.78,
  });

  const riverMat = new THREE.MeshStandardMaterial({
    map: riverTex,
    color: new THREE.Color('#b8d4d8'),
    roughness: 0.34,
    metalness: 0.28,
  });

  const foamMat = new THREE.MeshBasicMaterial({
    map: foamTex,
    color: 0xc2d8dc,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
  });

  const wakeMat = new THREE.MeshBasicMaterial({
    map: foamTex,
    color: 0xd9eaec,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });

  const riverbedMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#0c1418'),
    roughness: 0.98,
    metalness: 0.02,
  });

  const geometries = [];
  const materials = [
    deckMat,
    wallMat,
    trimStoneMat,
    darkStoneMat,
    wetStoneMat,
    ironMat,
    flameMat,
    emberMat,
    riverMat,
    foamMat,
    wakeMat,
    riverbedMat,
  ];
  const extraTextures = [];
  if (ironMat.map) extraTextures.push(ironMat.map);

  const trackGeo = (g) => {
    geometries.push(g);
    return g;
  };

  // --- Walkable flat stone bridge deck (y = -0.55 to y = 0.0) ---
  const deckGeo = trackGeo(new THREE.BoxGeometry(deckWidth + 0.56, deckThickness, length));
  applyBoxPlanarUVs(deckGeo, 2.35);
  const deck = new THREE.Mesh(deckGeo, deckMat);
  deck.position.set(0, -deckThickness * 0.5, 0);
  deck.receiveShadow = true;
  deck.castShadow = true;
  root.add(deck);

  // Subtle recessed central flagstone runner strip (just +0.005 above? No, flush visual trim via sides)
  const edgeRunnerW = 0.36;
  const edgeRunnerGeo = trackGeo(new THREE.BoxGeometry(edgeRunnerW, 0.04, length));
  applyBoxPlanarUVs(edgeRunnerGeo, 1.8);
  for (const side of [-1, 1]) {
    const curb = new THREE.Mesh(edgeRunnerGeo, trimStoneMat);
    curb.position.set(side * (halfW - 0.18), 0.02, 0);
    curb.receiveShadow = true;
    curb.castShadow = true;
    root.add(curb);
  }

  // --- Continuous stone cornice molding under deck sides ---
  const corniceGeo = trackGeo(new THREE.BoxGeometry(0.28, 0.24, length + 0.24));
  applyBoxPlanarUVs(corniceGeo, 2.0);
  for (const side of [-1, 1]) {
    const cornice = new THREE.Mesh(corniceGeo, trimStoneMat);
    cornice.position.set(side * (halfW + 0.36), -0.14, 0);
    cornice.castShadow = true;
    cornice.receiveShadow = true;
    root.add(cornice);
  }

  // --- Low weathered stone parapets & coping stone caps ---
  const parapetGeo = trackGeo(new THREE.BoxGeometry(parapetThickness, parapetHeight, length));
  applyBoxPlanarUVs(parapetGeo, 2.0);
  const copingGeo = trackGeo(
    new THREE.BoxGeometry(parapetThickness + 0.14, 0.14, length + 0.14)
  );
  applyBoxPlanarUVs(copingGeo, 1.7);

  for (const side of [-1, 1]) {
    const px = side * parapetX;
    const parapet = new THREE.Mesh(parapetGeo, wallMat);
    parapet.position.set(px, parapetHeight * 0.5, 0);
    parapet.castShadow = true;
    parapet.receiveShadow = true;
    root.add(parapet);

    const coping = new THREE.Mesh(copingGeo, trimStoneMat);
    coping.position.set(px, parapetHeight + 0.05, 0);
    coping.castShadow = true;
    coping.receiveShadow = true;
    root.add(coping);
  }

  // --- Stone buttress pillars & flickering Gothic iron braziers ---
  const pillarCount = 7; // 6 equal parapet intervals -> aligns cleanly with 3 arches
  const pillarInset = 0.42;
  const pillarSpan = length - pillarInset * 2;
  const pillarZs = [];
  for (let i = 0; i < pillarCount; i++) {
    pillarZs.push(-halfLen + pillarInset + (i / (pillarCount - 1)) * pillarSpan);
  }

  const pillarHeight = 1.08;
  const pillarGeo = trackGeo(new THREE.BoxGeometry(0.70, pillarHeight, 0.72));
  applyBoxPlanarUVs(pillarGeo, 1.6);
  const pillarPlinthGeo = trackGeo(new THREE.BoxGeometry(0.80, 0.22, 0.82));
  applyBoxPlanarUVs(pillarPlinthGeo, 1.5);
  const pillarCapGeo = trackGeo(new THREE.BoxGeometry(0.84, 0.14, 0.86));
  applyBoxPlanarUVs(pillarCapGeo, 1.5);
  const pillarBevelCapGeo = trackGeo(new THREE.CylinderGeometry(0.32, 0.50, 0.16, 4));
  pillarBevelCapGeo.rotateY(Math.PI * 0.25);

  const postGeo = trackGeo(new THREE.CylinderGeometry(0.055, 0.075, 0.92, 6));
  const collarGeo = trackGeo(new THREE.BoxGeometry(0.22, 0.08, 0.22));
  const armGeo = trackGeo(new THREE.BoxGeometry(0.07, 0.07, 0.22));
  const brazierBowlGeo = trackGeo(new THREE.CylinderGeometry(0.20, 0.11, 0.20, 10));
  const flameGeo = trackGeo(new THREE.ConeGeometry(0.11, 0.34, 8));
  const emberGeo = trackGeo(new THREE.SphereGeometry(0.095, 8, 6));

  const flames = [];

  for (let i = 0; i < pillarZs.length; i++) {
    const pz = pillarZs[i];
    const isMainPierPillar = i % 2 === 0; // Alternating pillars host lanterns/braziers

    for (const side of [-1, 1]) {
      const px = side * (parapetX + 0.04);

      const pillar = new THREE.Mesh(pillarGeo, isMainPierPillar ? trimStoneMat : wallMat);
      pillar.position.set(px, pillarHeight * 0.5, pz);
      pillar.castShadow = true;
      pillar.receiveShadow = true;
      root.add(pillar);

      const plinth = new THREE.Mesh(pillarPlinthGeo, darkStoneMat);
      plinth.position.set(px, 0.11, pz);
      plinth.castShadow = true;
      plinth.receiveShadow = true;
      root.add(plinth);

      const cap = new THREE.Mesh(pillarCapGeo, darkStoneMat);
      cap.position.set(px, pillarHeight + 0.05, pz);
      cap.castShadow = true;
      cap.receiveShadow = true;
      root.add(cap);

      const bevelCap = new THREE.Mesh(pillarBevelCapGeo, trimStoneMat);
      bevelCap.position.set(px, pillarHeight + 0.20, pz);
      bevelCap.castShadow = true;
      bevelCap.receiveShadow = true;
      root.add(bevelCap);

      // Mount Gothic iron bridge lantern brazier on alternating pillars
      if (isMainPierPillar) {
        const sconce = new THREE.Group();
        sconce.position.set(px, pillarHeight + 0.26, pz);

        const collar = new THREE.Mesh(collarGeo, ironMat);
        collar.position.set(0, 0.04, 0);
        sconce.add(collar);

        const post = new THREE.Mesh(postGeo, ironMat);
        post.position.set(0, 0.48, 0);
        post.castShadow = true;
        sconce.add(post);

        const crossArm = new THREE.Mesh(armGeo, ironMat);
        crossArm.position.set(0, 0.86, 0);
        sconce.add(crossArm);

        const bowl = new THREE.Mesh(brazierBowlGeo, ironMat);
        bowl.position.set(0, 0.98, 0);
        bowl.castShadow = true;
        sconce.add(bowl);

        const ember = new THREE.Mesh(emberGeo, emberMat);
        ember.scale.set(1.2, 0.55, 1.2);
        ember.position.set(0, 1.07, 0);
        sconce.add(ember);

        const flame = new THREE.Mesh(flameGeo, flameMat);
        flame.position.set(0, 1.22, 0);
        sconce.add(flame);

        flames.push({ flame, ember, phase: i * 1.15 + side * 0.9 });
        root.add(sconce);
      }
    }
  }

  // --- Sculpted arched underside & spandrel walls ---
  // 3 gothic arches punched horizontally along X so the river flows straight beneath them.
  const archCount = 3;
  const pierCenters = [pillarZs[0], pillarZs[2], pillarZs[4], pillarZs[6]];
  const baySpan = pierCenters[1] - pierCenters[0];
  const pierWidthZ = 1.65;
  const archHalfW = (baySpan - pierWidthZ) * 0.5;
  const archSpringY = -2.02;
  const archRise = 1.08; // Arch crown at y = -0.94 (cleanly below deck at -0.55)

  const spandrelShape = new THREE.Shape();
  spandrelShape.moveTo(-halfLen, archBottomY);

  for (let b = 0; b < archCount; b++) {
    const centerZ = (pierCenters[b] + pierCenters[b + 1]) * 0.5;
    const archLeft = centerZ - archHalfW;
    const archRight = centerZ + archHalfW;

    spandrelShape.lineTo(archLeft, archBottomY);
    spandrelShape.lineTo(archLeft, archSpringY);

    const segs = 12;
    for (let s = 1; s <= segs; s++) {
      const pt = sampleGothicArchPoint(archHalfW, archSpringY, archRise, -1, s / segs);
      spandrelShape.lineTo(centerZ + pt.x, pt.y);
    }
    for (let s = segs - 1; s >= 0; s--) {
      const pt = sampleGothicArchPoint(archHalfW, archSpringY, archRise, 1, s / segs);
      spandrelShape.lineTo(centerZ + pt.x, pt.y);
    }

    spandrelShape.lineTo(archRight, archBottomY);
  }

  spandrelShape.lineTo(halfLen, archBottomY);
  spandrelShape.lineTo(halfLen, -deckThickness);
  spandrelShape.lineTo(-halfLen, -deckThickness);
  spandrelShape.closePath();

  const spandrelDepth = deckWidth + 0.36;
  const spandrelGeo = trackGeo(
    new THREE.ExtrudeGeometry(spandrelShape, {
      depth: spandrelDepth,
      bevelEnabled: false,
      curveSegments: 12,
    })
  );
  // Center extrusion and rotate so shape X -> world Z, extrude depth -> world X
  spandrelGeo.translate(0, 0, -spandrelDepth * 0.5);
  spandrelGeo.rotateY(Math.PI * 0.5);
  applyBoxPlanarUVs(spandrelGeo, 2.35);

  const spandrel = new THREE.Mesh(spandrelGeo, wallMat);
  spandrel.castShadow = true;
  spandrel.receiveShadow = true;
  root.add(spandrel);

  // Carved arch voussoirs & keystones on both exterior faces (x = ±(spandrelDepth/2 + 0.08))
  const voussoirGeo = trackGeo(new THREE.BoxGeometry(0.24, 0.34, 0.30));
  applyBoxPlanarUVs(voussoirGeo, 1.4);
  const keystoneGeo = trackGeo(new THREE.BoxGeometry(0.30, 0.48, 0.38));
  applyBoxPlanarUVs(keystoneGeo, 1.4);

  for (const faceX of [-1, 1]) {
    const vx = faceX * (spandrelDepth * 0.5 + 0.06);
    for (let b = 0; b < archCount; b++) {
      const centerZ = (pierCenters[b] + pierCenters[b + 1]) * 0.5;
      const archBlockCount = 6;
      for (const side of [-1, 1]) {
        for (let s = 0; s < archBlockCount; s++) {
          const t = (s + 0.45) / archBlockCount;
          const pt = sampleGothicArchPoint(
            archHalfW + 0.14,
            archSpringY,
            archRise + 0.14,
            side,
            t
          );
          const ptNext = sampleGothicArchPoint(
            archHalfW + 0.14,
            archSpringY,
            archRise + 0.14,
            side,
            Math.min(1, t + 0.05)
          );
          const tz = ptNext.x - pt.x;
          const ty = ptNext.y - pt.y;
          // After orienting along Z-Y plane, rotate around X axis
          const rotX = -Math.atan2(ty, tz) + Math.PI * 0.5;

          const block = new THREE.Mesh(voussoirGeo, s % 2 === 0 ? trimStoneMat : darkStoneMat);
          block.position.set(vx, pt.y, centerZ + pt.x);
          block.rotation.x = rotX;
          block.castShadow = true;
          block.receiveShadow = true;
          root.add(block);
        }
      }

      const keystone = new THREE.Mesh(keystoneGeo, trimStoneMat);
      keystone.position.set(vx + faceX * 0.04, archSpringY + archRise + 0.16, centerZ);
      keystone.castShadow = true;
      keystone.receiveShadow = true;
      root.add(keystone);
    }
  }

  // --- Thick cutwater stone piers descending into the riverbed ---
  const pierHeight = 3.45; // -3.8 to -0.35
  const pierCenterY = archBottomY + pierHeight * 0.5;
  const pierCoreGeo = trackGeo(new THREE.BoxGeometry(deckWidth + 1.05, pierHeight, pierWidthZ + 0.24));
  applyBoxPlanarUVs(pierCoreGeo, 2.2);

  // Triangular cutwater prow shape extruded vertically
  const prowGeo = trackGeo(new THREE.CylinderGeometry(0.95, 1.02, pierHeight - 0.18, 4));
  prowGeo.rotateY(Math.PI * 0.25);
  applyBoxPlanarUVs(prowGeo, 1.9);

  const prowCapGeo = trackGeo(new THREE.CylinderGeometry(0.28, 1.08, 0.42, 4));
  prowCapGeo.rotateY(Math.PI * 0.25);

  const waterLineBandGeo = trackGeo(
    new THREE.BoxGeometry(deckWidth + 1.48, 0.72, pierWidthZ + 0.52)
  );
  applyBoxPlanarUVs(waterLineBandGeo, 1.8);

  const wakeGeo = trackGeo(new THREE.PlaneGeometry(deckWidth + 4.4, pierWidthZ + 1.85));
  wakeGeo.rotateX(-Math.PI * 0.5);

  const wakes = [];

  for (let i = 0; i < pierCenters.length; i++) {
    const pz = pierCenters[i];

    const pierCore = new THREE.Mesh(pierCoreGeo, darkStoneMat);
    pierCore.position.set(0, pierCenterY, pz);
    pierCore.castShadow = true;
    pierCore.receiveShadow = true;
    root.add(pierCore);

    // Darker damp masonry band around the waterline
    const wetBand = new THREE.Mesh(waterLineBandGeo, wetStoneMat);
    wetBand.position.set(0, riverY - 0.12, pz);
    wetBand.receiveShadow = true;
    root.add(wetBand);

    // Pointed upstream/downstream cutwater prows on both sides of the bridge
    for (const sideX of [-1, 1]) {
      const px = sideX * (deckWidth * 0.5 + 0.58);
      const prow = new THREE.Mesh(prowGeo, darkStoneMat);
      prow.position.set(px, pierCenterY - 0.08, pz);
      prow.scale.set(1.2, 1.0, 0.92);
      prow.castShadow = true;
      prow.receiveShadow = true;
      root.add(prow);

      const prowCap = new THREE.Mesh(prowCapGeo, trimStoneMat);
      prowCap.position.set(px, archBottomY + pierHeight - 0.08, pz);
      prowCap.scale.set(1.18, 1.0, 0.92);
      prowCap.castShadow = true;
      prowCap.receiveShadow = true;
      root.add(prowCap);
    }

    // Pier wake overlay removed so only the clean generated river texture is shown
  }

  // --- Dark riverbed plane below the water for depth ---
  const riverbedGeo = trackGeo(new THREE.PlaneGeometry(riverWidth, riverLength));
  riverbedGeo.rotateX(-Math.PI * 0.5);
  const riverbed = new THREE.Mesh(riverbedGeo, riverbedMat);
  riverbed.position.set(0, riverbedY, 0);
  riverbed.receiveShadow = true;
  root.add(riverbed);

  // --- Flowing River surface stretching edge-to-edge beneath the bridge ---
  const riverGeo = trackGeo(new THREE.PlaneGeometry(riverWidth, riverLength));
  riverGeo.rotateX(-Math.PI * 0.5);
  const river = new THREE.Mesh(riverGeo, riverMat);
  river.position.set(0, riverY, 0);
  river.receiveShadow = true;
  root.add(river);

  // --- Ruined mossy bridge props: ONLY stake fence, wall rubble, and sparse regular-map grass ---
  const stakeMat = new THREE.MeshStandardMaterial({
    map: textures.woodIron ? cloneTiledTexture(textures.woodIron, 1, 1) : null,
    color: new THREE.Color('#5a4332'),
    roughness: 0.96,
    metalness: 0.02,
  });
  materials.push(stakeMat);

  // Deterministic pseudo-random generator for reproducible bridge dressing
  let propSeed = 6869;
  const propRng = () => {
    propSeed = (propSeed * 1664525 + 1013904223) >>> 0;
    return propSeed / 4294967296;
  };

  // Sparse regular-map grass blades growing along the bridge deck edges (same geometry & shader as ForestWorld)
  const grassBaseGeo = options.grassBaseGeo || trackGeo(createGrassBladeBaseGeometry());
  let standaloneGrassUniforms = null;
  let grassMat = options.grassMat;
  if (!grassMat) {
    standaloneGrassUniforms = {
      uTime: { value: 0 },
      uAmbientScale: { value: 0.85 },
    };
    grassMat = new THREE.ShaderMaterial({
      uniforms: standaloneGrassUniforms,
      side: THREE.DoubleSide,
      vertexShader: /* glsl */ `
        attribute vec3 aOffset;
        attribute float aAngle;
        attribute float aScale;
        attribute float aTint;

        uniform float uTime;

        varying vec2 vUv;
        varying float vTint;

        void main() {
          vUv = uv;
          vTint = aTint;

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

          float swayPower = uv.y * uv.y;
          float wave = sin(uTime * 2.1 + aOffset.x * 0.45 + aOffset.z * 0.35)
                     + 0.45 * cos(uTime * 3.3 + aOffset.x * 0.9 - aOffset.z * 0.6);
          rotated.x += wave * 0.14 * swayPower;
          rotated.z += wave * 0.08 * swayPower;

          gl_Position = projectionMatrix * modelViewMatrix * vec4(rotated + aOffset, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uAmbientScale;

        varying vec2 vUv;
        varying float vTint;

        void main() {
          vec3 rootColor = vec3(0.075, 0.10, 0.055);
          vec3 tipA = vec3(0.13, 0.20, 0.09);
          vec3 tipB = vec3(0.20, 0.28, 0.13);
          vec3 tipColor = mix(tipA, tipB, vTint);
          vec3 col = mix(rootColor, tipColor, smoothstep(0.0, 0.95, vUv.y)) * uAmbientScale;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    materials.push(grassMat);
  }

  // Build sparse grass clumps along both curbs and cracked stone edges
  const clumpCount = 34;
  const bladesPerClump = 7;
  const totalBlades = clumpCount * bladesPerClump;
  const offsets = new Float32Array(totalBlades * 3);
  const angles = new Float32Array(totalBlades);
  const scales = new Float32Array(totalBlades);
  const tints = new Float32Array(totalBlades);

  let bi = 0;
  for (let i = 0; i < clumpCount; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const edgeInset = propRng() < 0.72 ? 0.18 + propRng() * 0.95 : 1.0 + propRng() * 1.45;
    const cx = side * (halfW - edgeInset);
    const cz = (propRng() - 0.5) * (length - 1.2);
    for (let b = 0; b < bladesPerClump; b++) {
      const r = propRng() * 0.34;
      const theta = propRng() * Math.PI * 2;
      offsets[bi * 3] = cx + Math.cos(theta) * r;
      offsets[bi * 3 + 1] = 0.0;
      offsets[bi * 3 + 2] = cz + Math.sin(theta) * r;
      angles[bi] = propRng() * Math.PI * 2;
      scales[bi] = 0.55 + propRng() * 0.65;
      tints[bi] = propRng();
      bi++;
    }
  }

  const instGeo = trackGeo(new THREE.InstancedBufferGeometry());
  instGeo.index = grassBaseGeo.index;
  instGeo.attributes.position = grassBaseGeo.attributes.position;
  instGeo.attributes.uv = grassBaseGeo.attributes.uv;
  instGeo.setAttribute('aOffset', new THREE.InstancedBufferAttribute(offsets, 3));
  instGeo.setAttribute('aAngle', new THREE.InstancedBufferAttribute(angles, 1));
  instGeo.setAttribute('aScale', new THREE.InstancedBufferAttribute(scales, 1));
  instGeo.setAttribute('aTint', new THREE.InstancedBufferAttribute(tints, 1));
  instGeo.instanceCount = totalBlades;

  const grassField = new THREE.Mesh(instGeo, grassMat);
  grassField.castShadow = false;
  grassField.receiveShadow = false;
  grassField.frustumCulled = false;
  root.add(grassField);

  // Weathered wooden stake fence segments near the parapet edges (only prop type 1)
  const stakeGeo = trackGeo(new THREE.CylinderGeometry(0.032, 0.055, 0.92, 5));
  stakeGeo.translate(0, 0.46, 0);
  const stakeTipGeo = trackGeo(new THREE.ConeGeometry(0.04, 0.22, 5));
  stakeTipGeo.translate(0, 1.02, 0);
  const crossBarGeo = trackGeo(new THREE.BoxGeometry(0.06, 0.06, 1.5));

  const stakePlacements = [
    { side: -1, z: -6.8 },
    { side: 1, z: 1.6 },
    { side: -1, z: 8.4 },
  ];
  for (const sp of stakePlacements) {
    const fg = new THREE.Group();
    const fx = sp.side * (halfW - 0.34);
    fg.position.set(fx, 0, sp.z);
    for (let k = 0; k < 5; k++) {
      const sz = (k - 2) * 0.32;
      const stake = new THREE.Group();
      stake.position.set((propRng() - 0.5) * 0.06, 0, sz);
      stake.rotation.set((propRng() - 0.5) * 0.14, propRng() * 0.4, (propRng() - 0.5) * 0.14);
      stake.scale.y = 0.84 + propRng() * 0.28;
      const shaft = new THREE.Mesh(stakeGeo, stakeMat);
      shaft.castShadow = true;
      const tip = new THREE.Mesh(stakeTipGeo, stakeMat);
      tip.castShadow = true;
      stake.add(shaft, tip);
      fg.add(stake);
    }
    const bar = new THREE.Mesh(crossBarGeo, stakeMat);
    bar.position.set(0, 0.42, 0);
    bar.castShadow = true;
    fg.add(bar);
    root.add(fg);
  }

  // Ruined wall rubble stone piles hugging the parapet sides (only prop type 2)
  const rubbleBlockGeo = trackGeo(new THREE.BoxGeometry(0.46, 0.26, 0.36));
  const rubbleChunkGeo = trackGeo(new THREE.DodecahedronGeometry(0.16, 0));
  const rubblePlacements = [
    { side: 1, z: -8.6 },
    { side: -1, z: -0.9 },
    { side: 1, z: 7.2 },
  ];

  // --- Collision obstacles along left & right parapet edges + rubble/stakes ---
  const obstacles = [];
  const obstacleX = halfW + 0.25;
  const obstacleRadius = 0.42;
  const obstacleStep = 0.9;
  for (let z = -halfLen; z <= halfLen + 0.001; z += obstacleStep) {
    const cz = Number(z.toFixed(3));
    obstacles.push({ x: -obstacleX, z: cz, radius: obstacleRadius });
    obstacles.push({ x: obstacleX, z: cz, radius: obstacleRadius });
  }

  for (const rp of rubblePlacements) {
    const rg = new THREE.Group();
    const rx = rp.side * (halfW - 0.52);
    rg.position.set(rx, 0, rp.z);
    const b1 = new THREE.Mesh(rubbleBlockGeo, darkStoneMat);
    b1.position.set(0, 0.13, 0);
    b1.rotation.set(0.06, propRng() * 0.8, 0.08 * rp.side);
    b1.castShadow = true;
    b1.receiveShadow = true;
    rg.add(b1);

    const b2 = new THREE.Mesh(rubbleBlockGeo, trimStoneMat);
    b2.position.set(-rp.side * 0.18, 0.10, 0.24);
    b2.scale.set(0.75, 0.8, 0.8);
    b2.rotation.set(-0.08, propRng() * 1.4, 0.12);
    b2.castShadow = true;
    b2.receiveShadow = true;
    rg.add(b2);

    for (let c = 0; c < 4; c++) {
      const ch = new THREE.Mesh(rubbleChunkGeo, c % 2 === 0 ? trimStoneMat : darkStoneMat);
      ch.position.set((propRng() - 0.5) * 0.58, 0.09, (propRng() - 0.5) * 0.68);
      ch.rotation.set(propRng(), propRng(), propRng());
      ch.scale.setScalar(0.65 + propRng() * 0.65);
      ch.castShadow = true;
      rg.add(ch);
    }
    root.add(rg);
    obstacles.push({ x: rx, z: rp.z, radius: 0.42 });
  }

  function update(time = 0) {
    if (standaloneGrassUniforms) {
      standaloneGrassUniforms.uTime.value = time;
    }
    // Animate sideways river flow beneath the bridge arches
    riverTex.offset.x = (time * 0.14) % 1;
    riverTex.offset.y = Math.sin(time * 0.35) * 0.03;

    foamTex.offset.x = (time * 0.22) % 1;
    foamTex.offset.y = (time * 0.02) % 1;

    for (const w of wakes) {
      const pulse = 1 + Math.sin(time * 2.8 + w.phase) * 0.035;
      w.mesh.scale.set(pulse, 1, 1 + Math.cos(time * 2.4 + w.phase) * 0.04);
    }

    // Flicker bridge lantern brazier flames
    for (const f of flames) {
      const flicker =
        Math.sin(time * 9.5 + f.phase) * 0.1 + Math.sin(time * 16.2 + f.phase * 2) * 0.06;
      f.flame.scale.set(1 + flicker * 0.6, 1 + flicker * 1.4, 1 + flicker * 0.6);
      f.flame.rotation.z = flicker * 0.35;
      f.ember.scale.set(1.2 + flicker * 0.25, 0.55, 1.2 + flicker * 0.25);
    }
  }

  function dispose() {
    for (const g of geometries) g.dispose();
    for (const m of materials) m.dispose();
    for (const t of extraTextures) t.dispose();
    deckTex?.dispose();
    wallTex?.dispose();
    trimTex?.dispose();
    riverTex.dispose();
    foamTex.dispose();
  }

  return {
    root,
    group,
    length,
    deckWidth,
    obstacles,
    update,
    dispose,
  };
}
