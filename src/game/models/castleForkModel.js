import * as THREE from 'three';
import { cloneTiledTexture } from '../textures.js';

const DEFAULT_LENGTH = 28.5; // FORK.dividerLength (10.5) + 18.0 northern extension
const DEFAULT_WALL_THICKNESS = 2.4; // Core wall x in [-1.2, +1.2]; buttresses extend to ±1.55m
const DEFAULT_WALL_HEIGHT = 4.8; // Cohesive with CASTLE_INTERIOR_WALL_HEIGHT (5.8)

/**
 * Recomputes clean world-scaled box-projected UVs so stone masonry and brick
 * paving tile evenly across faces without stretching.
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
 * Evaluates a point (u, y) along a slightly pointed gothic arch.
 * side: -1 (left half) -> 1 (right half)
 * t: 0 (springing height) -> 1 (arch crown)
 */
function sampleGothicArchPoint(halfWidth, springY, archRise, side, t) {
  const angle = t * (Math.PI / 2);
  const u = side * halfWidth * Math.pow(Math.cos(angle), 0.92);
  const y = springY + archRise * Math.pow(Math.sin(angle), 0.88);
  return { u, y };
}

function configureLowResTexture(baseTex, repeatX = 1, repeatY = 1) {
  if (!baseTex) return null;
  const tex = cloneTiledTexture(baseTex, repeatX, repeatY);
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.anisotropy = 1;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Seamless 256x256 low-res PS2-style weathered castle interior brick paving
 * texture used when `options.showGround` is true and no `textures.castleBrick`
 * is provided (e.g. sandbox previews).
 */
function createCastleBrickTexture() {
  if (typeof document === 'undefined') return null;

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#191616';
  ctx.fillRect(0, 0, size, size);

  let seed = 9187;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  const rows = 16;
  const cols = 8;
  const rowH = size / rows;
  const colW = size / cols;
  const mortar = 2;

  const palette = [
    [72, 62, 58],
    [64, 57, 55],
    [79, 66, 59],
    [56, 51, 51],
    [68, 60, 56],
    [61, 61, 66],
    [84, 65, 56],
    [52, 48, 49],
  ];

  const drawWrappedBrick = (x, y, w, h, rgb) => {
    const [r, g, b] = rgb;
    const drawAt = (ox, oy) => {
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.fillRect(ox, oy, w, h);

      const hl = 14;
      ctx.fillStyle = `rgb(${Math.min(255, r + hl)},${Math.min(255, g + hl)},${Math.min(255, b + hl)})`;
      ctx.fillRect(ox, oy, w, 1);
      ctx.fillRect(ox, oy, 1, h - 1);

      const sh = 16;
      ctx.fillStyle = `rgb(${Math.max(0, r - sh)},${Math.max(0, g - sh)},${Math.max(0, b - sh)})`;
      ctx.fillRect(ox, oy + h - 1, w, 1);
      ctx.fillRect(ox + w - 1, oy + 1, 1, h - 1);

      for (let s = 0; s < 6; s++) {
        const sx = ox + 1 + Math.floor(rand() * Math.max(1, w - 2));
        const sy = oy + 1 + Math.floor(rand() * Math.max(1, h - 2));
        const delta = rand() > 0.45 ? 10 : -14;
        ctx.fillStyle = `rgb(${Math.max(0, Math.min(255, r + delta))},${Math.max(
          0,
          Math.min(255, g + delta)
        )},${Math.max(0, Math.min(255, b + delta))})`;
        ctx.fillRect(sx, sy, rand() > 0.6 ? 2 : 1, 1);
      }

      if (rand() < 0.22) {
        const cx = ox + 3 + Math.floor(rand() * Math.max(1, w - 6));
        ctx.fillStyle = 'rgba(18, 15, 15, 0.65)';
        ctx.fillRect(cx, oy + 1, 1, Math.max(3, Math.floor(h * 0.55)));
        if (rand() > 0.5) {
          ctx.fillRect(cx + 1, oy + Math.floor(h * 0.45), 2, 1);
        }
      }
    };

    drawAt(x, y);
    if (x < 0) drawAt(x + size, y);
    if (x + w > size) drawAt(x - size, y);
  };

  for (let r = 0; r < rows; r++) {
    const offsetX = r % 2 === 1 ? colW * 0.5 : 0;
    const by = Math.floor(r * rowH) + Math.floor(mortar * 0.5);
    const bh = Math.floor(rowH) - mortar;

    for (let c = -1; c <= cols; c++) {
      const bx = Math.floor(c * colW + offsetX) + Math.floor(mortar * 0.5);
      const bw = Math.floor(colW) - mortar;
      if (bx + bw <= 0 || bx >= size) continue;

      const base = palette[Math.floor(rand() * palette.length)];
      const jitter = Math.floor((rand() - 0.5) * 14);
      const rgb = [
        Math.max(24, Math.min(130, base[0] + jitter)),
        Math.max(22, Math.min(125, base[1] + jitter)),
        Math.max(22, Math.min(125, base[2] + jitter)),
      ];
      drawWrappedBrick(bx, by, bw, bh, rgb);
    }
  }

  for (let i = 0; i < 160; i++) {
    const x = Math.floor(rand() * size);
    const y = Math.floor(rand() * size);
    const w = 1 + Math.floor(rand() * 3);
    const h = 4 + Math.floor(rand() * 14);
    const isDark = rand() > 0.35;
    ctx.fillStyle = isDark ? 'rgba(14, 12, 14, 0.14)' : 'rgba(110, 98, 88, 0.08)';
    ctx.fillRect(x, y, w, h);
    if (y + h > size) ctx.fillRect(x, y - size, w, h);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.anisotropy = 1;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Low-poly tattered crimson banner hanging from an iron crossbar,
 * pivoted at y = 0 (the top rod) so rotation.x creates a natural draft sway.
 */
function buildTatteredBannerGeometry(width, height) {
  const shape = new THREE.Shape();
  const hw = width * 0.5;
  shape.moveTo(-hw, 0);
  shape.lineTo(hw, 0);
  shape.lineTo(hw, -height * 0.85);
  shape.lineTo(hw * 0.66, -height * 0.96);
  shape.lineTo(hw * 0.4, -height * 0.77);
  shape.lineTo(hw * 0.14, -height * 1.0);
  shape.lineTo(-hw * 0.02, -height * 0.83);
  shape.lineTo(-hw * 0.25, -height * 0.97);
  shape.lineTo(-hw * 0.54, -height * 0.76);
  shape.lineTo(-hw * 0.78, -height * 0.93);
  shape.lineTo(-hw, -height * 0.81);
  shape.closePath();

  const geo = new THREE.ShapeGeometry(shape, 1);
  const pos = geo.getAttribute('position');
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i);
    const py = pos.getY(i);
    uv[i * 2] = (px + hw) / width;
    uv[i * 2 + 1] = 1 + py / height;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a gothic stone blind-arch surround frame extruded along X with a
 * recessed pointed arch bay centered at local (0, 0).
 */
function buildBlindArchFrameGeometry(baySpan, wallHeight, depth, archHalfW, springY, archRise) {
  const shape = new THREE.Shape();
  const hb = baySpan * 0.5;

  shape.moveTo(-hb, 0);
  shape.lineTo(-archHalfW, 0);
  shape.lineTo(-archHalfW, springY);

  const archSegs = 10;
  for (let i = 1; i <= archSegs; i++) {
    const pt = sampleGothicArchPoint(archHalfW, springY, archRise, -1, i / archSegs);
    shape.lineTo(pt.u, pt.y);
  }
  for (let i = archSegs - 1; i >= 0; i--) {
    const pt = sampleGothicArchPoint(archHalfW, springY, archRise, 1, i / archSegs);
    shape.lineTo(pt.u, pt.y);
  }

  shape.lineTo(archHalfW, 0);
  shape.lineTo(hb, 0);
  shape.lineTo(hb, wallHeight);
  shape.lineTo(-hb, wallHeight);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: false,
    curveSegments: 10,
  });
  // Center extrusion and rotate so shape X -> world Z, extrude depth -> world X
  geo.translate(0, 0, -depth * 0.5);
  geo.rotateY(Math.PI * 0.5);
  applyBoxPlanarUVs(geo, 2.3);
  return geo;
}

/**
 * Builds a chamfered octagonal-like gothic stone cylinder/pier profile for the
 * rounded bullnose end pier facing the approaching player (+Z).
 */
function buildBullnoseGeometry(radius, height, bevelSize = 0.05) {
  const shape = new THREE.Shape();
  const segs = 10;
  // Full rounded semicircle facing +Z (after rotating/extruding along Y)
  for (let i = 0; i <= segs; i++) {
    const angle = Math.PI * (i / segs); // 0 (+X) -> PI (-X) through +Y
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  // Small flat back overlap so it joins cleanly into the core wall
  shape.lineTo(-radius, -0.35);
  shape.lineTo(radius, -0.35);
  shape.closePath();

  const useBevel = bevelSize > 0.001;
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.05, height - (useBevel ? bevelSize * 2 : 0)),
    bevelEnabled: useBevel,
    bevelThickness: useBevel ? bevelSize : 0,
    bevelSize: useBevel ? bevelSize : 0,
    bevelSegments: useBevel ? 1 : 0,
    curveSegments: 10,
  });
  // Map shape X -> world X, shape Y -> world +Z, extrude depth -> world +Y
  geo.rotateX(Math.PI * 0.5);
  // After rotateX(+PI/2), extrude depth goes along -Y and shape Y goes along +Z.
  // Shift up so base rests at y = 0.
  geo.translate(0, height - (useBevel ? bevelSize : 0), 0);
  applyBoxPlanarUVs(geo, 2.2);
  return geo;
}

/**
 * Builds a chamfered coping stone block (trapezoidal cross-section) for top battlements.
 */
function buildChamferedCopingGeometry(widthX, heightY, lengthZ, chamfer = 0.06) {
  const hw = widthX * 0.5;
  const shape = new THREE.Shape();
  shape.moveTo(-hw, 0);
  shape.lineTo(hw, 0);
  shape.lineTo(hw, heightY * 0.52);
  shape.lineTo(Math.max(0.02, hw - chamfer), heightY);
  shape.lineTo(-Math.max(0.02, hw - chamfer), heightY);
  shape.lineTo(-hw, heightY * 0.52);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: lengthZ,
    bevelEnabled: false,
  });
  geo.translate(0, 0, -lengthZ * 0.5);
  applyBoxPlanarUVs(geo, 1.4);
  return geo;
}

/**
 * Builds a clean, solid gothic stone castle wall divider for the Inside Castle
 * (`castle_interior`) forked road. Separates the left and right brick lanes
 * centered at `x = ±4.5` while keeping both lanes wide and unobstructed.
 *
 * Centered at `(0, 0, 0)` with base at `y = 0.0`.
 * The approaching player travels north (`-Z`), facing the rounded south
 * bullnose pier at `z = +length * 0.5`.
 */
export function createCastleForkModel(textures = {}, options = {}) {
  const root = new THREE.Group();
  const group = root;

  const length = Math.max(8.0, options.length ?? DEFAULT_LENGTH);
  const halfLen = length * 0.5;
  const wallThickness = options.wallThickness ?? DEFAULT_WALL_THICKNESS;
  const halfThick = wallThickness * 0.5;
  const wallHeight = options.wallHeight ?? DEFAULT_WALL_HEIGHT;
  const showGround = options.showGround ?? false;
  const showTorches = options.showTorches ?? true;
  const showBanners = options.showBanners ?? true;

  // --- Geometry layout along Z ---
  // Reserve rounded south bullnose pier (+Z) and chamfered north end pier (-Z)
  const bullnoseRadius = halfThick + 0.08; // ~1.28m radius -> 2.56m wide prow
  const northCapDepth = 1.45;
  const straightStartZ = -halfLen + northCapDepth; // North end of bay section
  const straightEndZ = halfLen - bullnoseRadius; // South end of bay section (where bullnose starts)
  const straightLen = Math.max(4.0, straightEndZ - straightStartZ);
  const straightCenterZ = (straightStartZ + straightEndZ) * 0.5;

  // Rhythmic gothic bays along the straight masonry section (~4.1m per bay)
  const targetBaySpan = 4.1;
  const bayCount = Math.max(1, Math.round(straightLen / targetBaySpan));
  const baySpan = straightLen / bayCount;
  const pierDepth = 0.96;
  const archSpan = Math.max(1.4, baySpan - pierDepth);
  const archHalfW = Math.min(1.02, archSpan * 0.36);
  const archSpringY = Math.min(2.25, wallHeight * 0.47);
  const archRise = Math.min(1.32, wallHeight * 0.28);
  const nicheRecessDepth = 0.30;

  // --- Textures & Materials (matching castleInteriorModel.js & castleGateModel.js) ---
  const stoneTex = configureLowResTexture(textures.cityWallStone || textures.mossyRock, 1, 1);
  const trimTex = configureLowResTexture(textures.cityWallStone || textures.mossyRock, 1, 1);
  const ironTex = textures.rustedBlade ? configureLowResTexture(textures.rustedBlade, 1, 2) : null;
  const bannerTex = textures.cloakCrimson ? configureLowResTexture(textures.cloakCrimson, 1, 1) : null;
  const brickTex = showGround
    ? textures.castleBrick
      ? configureLowResTexture(textures.castleBrick, 1, 1)
      : createCastleBrickTexture()
    : null;

  const wallMat = new THREE.MeshStandardMaterial({
    map: stoneTex,
    color: new THREE.Color('#b6b2aa'),
    roughness: 0.91,
    metalness: 0.06,
  });

  const weatheredWallMat = new THREE.MeshStandardMaterial({
    map: stoneTex,
    color: new THREE.Color('#96928b'),
    roughness: 0.94,
    metalness: 0.05,
  });

  const trimStoneMat = new THREE.MeshStandardMaterial({
    map: trimTex,
    color: new THREE.Color('#9e9a92'),
    roughness: 0.85,
    metalness: 0.08,
  });

  const darkStoneMat = new THREE.MeshStandardMaterial({
    map: trimTex,
    color: new THREE.Color('#64605b'),
    roughness: 0.93,
    metalness: 0.06,
  });

  const recessMat = new THREE.MeshStandardMaterial({
    map: stoneTex,
    color: new THREE.Color('#343234'),
    roughness: 0.96,
    metalness: 0.04,
  });

  const ironMat = new THREE.MeshStandardMaterial({
    map: ironTex,
    color: new THREE.Color('#363233'),
    roughness: 0.5,
    metalness: 0.74,
  });

  const bannerMat = new THREE.MeshStandardMaterial({
    map: bannerTex,
    color: bannerTex ? new THREE.Color('#92262d') : new THREE.Color('#741a20'),
    roughness: 0.88,
    metalness: 0.04,
    side: THREE.DoubleSide,
  });

  const flameMat = new THREE.MeshBasicMaterial({
    color: 0xffc66e,
    transparent: true,
    opacity: 0.95,
  });

  const emberMat = new THREE.MeshBasicMaterial({
    color: 0xff7b29,
    transparent: true,
    opacity: 0.8,
  });

  const geometries = [];
  const materials = [
    wallMat,
    weatheredWallMat,
    trimStoneMat,
    darkStoneMat,
    recessMat,
    ironMat,
    bannerMat,
    flameMat,
    emberMat,
  ];
  const trackGeo = (g) => {
    geometries.push(g);
    return g;
  };

  let groundMat = null;
  let inlayMat = null;
  if (showGround) {
    groundMat = new THREE.MeshStandardMaterial({
      map: brickTex,
      color: new THREE.Color('#c8bdb4'),
      roughness: 0.92,
      metalness: 0.05,
    });
    inlayMat = new THREE.MeshStandardMaterial({
      map: trimTex,
      color: new THREE.Color('#5a5652'),
      roughness: 0.9,
      metalness: 0.06,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    materials.push(groundMat, inlayMat);

    // Optional brick floor base for sandbox preview (top strictly at y = 0.0)
    const groundW = options.groundWidth ?? 16.8; // matches widened halfWidth = 8.4m
    const groundL = options.groundLength ?? length + 10.0;
    const floorThickness = 0.36;
    const floorGeo = trackGeo(new THREE.BoxGeometry(groundW, floorThickness, groundL));
    applyBoxPlanarUVs(floorGeo, 3.0);
    const floorMesh = new THREE.Mesh(floorGeo, groundMat);
    floorMesh.position.set(0, -floorThickness * 0.5, 0);
    floorMesh.receiveShadow = true;
    root.add(floorMesh);

    // Subtle dark ashlar lane guides flanking left (x = -4.5) and right (x = +4.5) paths
    const laneRunnerGeo = trackGeo(new THREE.PlaneGeometry(0.28, groundL));
    laneRunnerGeo.rotateX(-Math.PI * 0.5);
    applyBoxPlanarUVs(laneRunnerGeo, 2.2);
    for (const rx of [-7.55, -1.9, 1.9, 7.55]) {
      const runner = new THREE.Mesh(laneRunnerGeo, inlayMat);
      runner.position.set(rx, 0.005, 0);
      runner.receiveShadow = true;
      root.add(runner);
    }
  }

  // --- 1. Core Solid Masonry Wall Body (with subtle beveled ashlar courses) ---
  const coreWidth = Math.max(1.2, wallThickness - nicheRecessDepth * 2);
  const coreGeo = trackGeo(new THREE.BoxGeometry(coreWidth, wallHeight, straightLen + 0.16));
  applyBoxPlanarUVs(coreGeo, 2.4);
  const coreMesh = new THREE.Mesh(coreGeo, wallMat);
  coreMesh.position.set(0, wallHeight * 0.5, straightCenterZ);
  coreMesh.castShadow = true;
  coreMesh.receiveShadow = true;
  root.add(coreMesh);

  // Subtle horizontal ashlar bevel bands wrapping the straight wall
  const courseHeights = [1.28, 2.15, 3.68];
  const courseGeo = trackGeo(new THREE.BoxGeometry(wallThickness + 0.06, 0.14, straightLen + 0.1));
  applyBoxPlanarUVs(courseGeo, 2.0);
  for (const cy of courseHeights) {
    if (cy > wallHeight - 0.8) continue;
    const course = new THREE.Mesh(courseGeo, cy === 2.15 ? darkStoneMat : trimStoneMat);
    course.position.set(0, cy, straightCenterZ);
    course.castShadow = true;
    course.receiveShadow = true;
    root.add(course);
  }

  // Continuous stepped base plinth / curb along straight section
  const lowerPlinthH = 0.44;
  const upperPlinthH = 0.24;
  const lowerPlinthGeo = trackGeo(
    new THREE.BoxGeometry(wallThickness + 0.46, lowerPlinthH, straightLen + 0.28)
  );
  applyBoxPlanarUVs(lowerPlinthGeo, 2.0);
  const lowerPlinth = new THREE.Mesh(lowerPlinthGeo, darkStoneMat);
  lowerPlinth.position.set(0, lowerPlinthH * 0.5, straightCenterZ);
  lowerPlinth.castShadow = true;
  lowerPlinth.receiveShadow = true;
  root.add(lowerPlinth);

  const upperPlinthGeo = trackGeo(
    new THREE.BoxGeometry(wallThickness + 0.26, upperPlinthH, straightLen + 0.18)
  );
  applyBoxPlanarUVs(upperPlinthGeo, 1.9);
  const upperPlinth = new THREE.Mesh(upperPlinthGeo, trimStoneMat);
  upperPlinth.position.set(0, lowerPlinthH + upperPlinthH * 0.5, straightCenterZ);
  upperPlinth.castShadow = true;
  upperPlinth.receiveShadow = true;
  root.add(upperPlinth);

  // Overhanging upper cornice ledge & top wall-walk slab
  const corniceH = 0.26;
  const corniceGeo = trackGeo(
    new THREE.BoxGeometry(wallThickness + 0.36, corniceH, straightLen + 0.24)
  );
  applyBoxPlanarUVs(corniceGeo, 2.1);
  const cornice = new THREE.Mesh(corniceGeo, trimStoneMat);
  cornice.position.set(0, wallHeight - corniceH * 0.2, straightCenterZ);
  cornice.castShadow = true;
  cornice.receiveShadow = true;
  root.add(cornice);

  const walkSlabGeo = trackGeo(
    new THREE.BoxGeometry(wallThickness - 0.18, 0.14, straightLen + 0.2)
  );
  applyBoxPlanarUVs(walkSlabGeo, 2.2);
  const walkSlab = new THREE.Mesh(walkSlabGeo, darkStoneMat);
  walkSlab.position.set(0, wallHeight + 0.1, straightCenterZ);
  walkSlab.receiveShadow = true;
  root.add(walkSlab);

  // --- 2. Recessed Gothic Blind-Arch Bays (Both Left & Right Sides) ---
  const archFrameGeo = trackGeo(
    buildBlindArchFrameGeometry(
      baySpan,
      wallHeight,
      nicheRecessDepth,
      archHalfW,
      archSpringY,
      archRise
    )
  );
  const recessPanelGeo = trackGeo(
    new THREE.BoxGeometry(0.08, archSpringY + archRise + 0.22, archHalfW * 2.08)
  );
  applyBoxPlanarUVs(recessPanelGeo, 2.0);
  const voussoirGeo = trackGeo(new THREE.BoxGeometry(0.18, 0.26, 0.24));
  applyBoxPlanarUVs(voussoirGeo, 1.4);
  const keystoneGeo = trackGeo(new THREE.BoxGeometry(0.24, 0.40, 0.30));
  applyBoxPlanarUVs(keystoneGeo, 1.4);
  const jambBlockGeo = trackGeo(new THREE.BoxGeometry(0.18, 0.34, 0.24));
  applyBoxPlanarUVs(jambBlockGeo, 1.4);

  // Banner components
  const sideBannerGeo = trackGeo(buildTatteredBannerGeometry(0.84, 1.85));
  const southBannerGeo = trackGeo(buildTatteredBannerGeometry(1.06, 2.15));
  const sideRodGeo = trackGeo(new THREE.CylinderGeometry(0.028, 0.028, 1.08, 8));
  const southRodGeo = trackGeo(new THREE.CylinderGeometry(0.032, 0.032, 1.32, 8));
  const finialGeo = trackGeo(new THREE.SphereGeometry(0.052, 7, 5));
  const rodBracketGeo = trackGeo(new THREE.BoxGeometry(0.18, 0.055, 0.055));

  const banners = [];
  const flames = [];
  const torchPositions = [];

  for (const side of [-1, 1]) {
    const faceX = side * halfThick;
    const frameCenterX = side * (halfThick - nicheRecessDepth * 0.5);

    for (let b = 0; b < bayCount; b++) {
      const bayCenterZ = straightStartZ + baySpan * (b + 0.5);

      const archFrame = new THREE.Mesh(archFrameGeo, b % 2 === 0 ? wallMat : weatheredWallMat);
      archFrame.position.set(frameCenterX, 0, bayCenterZ);
      archFrame.castShadow = true;
      archFrame.receiveShadow = true;
      root.add(archFrame);

      const recessPanel = new THREE.Mesh(recessPanelGeo, recessMat);
      recessPanel.position.set(
        side * (halfThick - nicheRecessDepth + 0.02),
        (archSpringY + archRise + 0.22) * 0.5,
        bayCenterZ
      );
      recessPanel.receiveShadow = true;
      root.add(recessPanel);

      // Carved jamb blocks along left & right sides of the arch niche
      for (const jSide of [-1, 1]) {
        for (let j = 0; j < 4; j++) {
          const jy = 0.88 + j * 0.36;
          if (jy > archSpringY - 0.1) break;
          const proj = j % 2 === 0 ? 0.035 : -0.015;
          const jamb = new THREE.Mesh(jambBlockGeo, j % 2 === 0 ? trimStoneMat : darkStoneMat);
          jamb.position.set(faceX + side * proj, jy, bayCenterZ + jSide * (archHalfW + 0.08));
          jamb.castShadow = true;
          jamb.receiveShadow = true;
          root.add(jamb);
        }
      }

      // Radial arch voussoirs & keystone
      const archBlockCount = 5;
      for (const aSide of [-1, 1]) {
        for (let v = 0; v < archBlockCount; v++) {
          const t = (v + 0.45) / archBlockCount;
          const pt = sampleGothicArchPoint(archHalfW + 0.1, archSpringY, archRise + 0.1, aSide, t);
          const ptNext = sampleGothicArchPoint(
            archHalfW + 0.1,
            archSpringY,
            archRise + 0.1,
            aSide,
            Math.min(1, t + 0.06)
          );
          const tz = ptNext.u - pt.u;
          const ty = ptNext.y - pt.y;
          const rotX = -Math.atan2(ty, tz) + Math.PI * 0.5;

          const block = new THREE.Mesh(voussoirGeo, v % 2 === 0 ? trimStoneMat : darkStoneMat);
          block.position.set(faceX + side * 0.02, pt.y, bayCenterZ + pt.u);
          block.rotation.x = rotX;
          block.castShadow = true;
          block.receiveShadow = true;
          root.add(block);
        }
      }

      const keystone = new THREE.Mesh(keystoneGeo, trimStoneMat);
      keystone.position.set(faceX + side * 0.06, archSpringY + archRise + 0.16, bayCenterZ);
      keystone.castShadow = true;
      keystone.receiveShadow = true;
      root.add(keystone);

      // Subtle hanging crimson banner inside alternating blind arches
      if (showBanners && (b + (side > 0 ? 1 : 0)) % 3 === 1) {
        const anchor = new THREE.Group();
        anchor.position.set(faceX - side * 0.04, archSpringY + 0.52, bayCenterZ);
        anchor.rotation.y = side > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;

        const rod = new THREE.Mesh(sideRodGeo, ironMat);
        rod.rotation.z = Math.PI * 0.5;
        anchor.add(rod);

        for (const fx of [-0.57, 0.57]) {
          const finial = new THREE.Mesh(finialGeo, ironMat);
          finial.position.set(fx, 0, 0);
          anchor.add(finial);
        }
        for (const bx of [-0.3, 0.3]) {
          const brk = new THREE.Mesh(rodBracketGeo, ironMat);
          brk.rotation.y = Math.PI * 0.5;
          brk.position.set(bx, 0, -0.09);
          anchor.add(brk);
        }

        const clothPivot = new THREE.Group();
        clothPivot.position.set(0, -0.02, 0.01);
        const cloth = new THREE.Mesh(sideBannerGeo, bannerMat);
        cloth.castShadow = true;
        clothPivot.add(cloth);
        anchor.add(clothPivot);

        banners.push({ pivot: clothPivot, phase: b * 1.25 + side * 0.8 });
        root.add(anchor);
      }
    }
  }

  // --- 3. Engaged Vertical Buttress Piers Along Both Sides ---
  // Width extends to ±1.55m max (core halfThick 1.2 + buttress projection 0.35 = 1.55m)
  const buttressProj = 0.35;
  const pierFullWidth = wallThickness + buttressProj * 2; // 3.10m across (x in [-1.55, +1.55])
  const pierHeight = wallHeight + 0.34;
  const pierGeo = trackGeo(new THREE.BoxGeometry(pierFullWidth, pierHeight, pierDepth));
  applyBoxPlanarUVs(pierGeo, 2.2);

  const pierBaseGeo = trackGeo(
    new THREE.BoxGeometry(pierFullWidth + 0.14, 0.54, pierDepth + 0.22)
  );
  applyBoxPlanarUVs(pierBaseGeo, 2.0);
  const pierMidBandGeo = trackGeo(
    new THREE.BoxGeometry(pierFullWidth + 0.12, 0.20, pierDepth + 0.16)
  );
  applyBoxPlanarUVs(pierMidBandGeo, 1.9);
  const pierCapGeo = trackGeo(
    buildChamferedCopingGeometry(pierFullWidth + 0.16, 0.28, pierDepth + 0.2, 0.1)
  );

  // Subtle vertical pilaster rib on each buttress outer face
  const pilasterGeo = trackGeo(new THREE.BoxGeometry(0.14, wallHeight - 0.55, 0.36));
  applyBoxPlanarUVs(pilasterGeo, 1.6);

  // Shared iron sconce / brazier geometries
  const bracketGeo = trackGeo(new THREE.BoxGeometry(0.10, 0.10, 0.42));
  const strutGeo = trackGeo(new THREE.BoxGeometry(0.07, 0.07, 0.36));
  const bowlGeo = trackGeo(new THREE.CylinderGeometry(0.20, 0.10, 0.22, 10));
  const flameGeo = trackGeo(new THREE.ConeGeometry(0.12, 0.38, 8));
  const emberGeo = trackGeo(new THREE.SphereGeometry(0.095, 8, 6));

  function addWallSconce(px, py, pz, dirX, dirZ, phase) {
    const sconce = new THREE.Group();
    sconce.position.set(px, py, pz);
    sconce.rotation.y = Math.atan2(dirX, dirZ);

    const bracket = new THREE.Mesh(bracketGeo, ironMat);
    bracket.position.set(0, -0.06, 0.18);
    sconce.add(bracket);

    const strut = new THREE.Mesh(strutGeo, ironMat);
    strut.position.set(0, -0.22, 0.15);
    strut.rotation.x = -0.72;
    sconce.add(strut);

    const bowl = new THREE.Mesh(bowlGeo, ironMat);
    bowl.position.set(0, 0.08, 0.34);
    bowl.castShadow = true;
    sconce.add(bowl);

    const ember = new THREE.Mesh(emberGeo, emberMat);
    ember.scale.set(1.2, 0.55, 1.2);
    ember.position.set(0, 0.19, 0.34);
    sconce.add(ember);

    const flame = new THREE.Mesh(flameGeo, flameMat);
    flame.position.set(0, 0.36, 0.34);
    sconce.add(flame);

    flames.push({ flame, ember, phase });
    torchPositions.push({
      x: px + dirX * 0.34,
      y: py + 0.36,
      z: pz + dirZ * 0.34,
    });
    root.add(sconce);
  }

  const pierZList = [];
  for (let i = 0; i <= bayCount; i++) {
    const pz = straightStartZ + i * baySpan;
    pierZList.push(pz);

    const pier = new THREE.Mesh(pierGeo, wallMat);
    pier.position.set(0, pierHeight * 0.5, pz);
    pier.castShadow = true;
    pier.receiveShadow = true;
    root.add(pier);

    const base = new THREE.Mesh(pierBaseGeo, darkStoneMat);
    base.position.set(0, 0.27, pz);
    base.castShadow = true;
    base.receiveShadow = true;
    root.add(base);

    const midBand = new THREE.Mesh(pierMidBandGeo, darkStoneMat);
    midBand.position.set(0, archSpringY + 0.06, pz);
    midBand.castShadow = true;
    midBand.receiveShadow = true;
    root.add(midBand);

    const cap = new THREE.Mesh(pierCapGeo, trimStoneMat);
    cap.position.set(0, pierHeight - 0.04, pz);
    cap.castShadow = true;
    cap.receiveShadow = true;
    root.add(cap);

    for (const side of [-1, 1]) {
      const pil = new THREE.Mesh(pilasterGeo, trimStoneMat);
      pil.position.set(side * (pierFullWidth * 0.5 - 0.02), 0.58 + (wallHeight - 0.55) * 0.5, pz);
      pil.castShadow = true;
      pil.receiveShadow = true;
      root.add(pil);

      // High iron wall sconces on select interior buttresses for moody gothic rim light
      if (showTorches && i > 0 && i < bayCount && i % 2 === 1) {
        addWallSconce(side * (pierFullWidth * 0.5 + 0.02), 2.72, pz, side, 0, i * 1.9 + side);
      }
    }
  }

  // --- 4. Cornice Corbels & Crenellated Battlements (Chamfered Coping Stones) ---
  const corbelGeo = trackGeo(new THREE.BoxGeometry(0.24, 0.34, 0.22));
  const merlonGeo = trackGeo(new THREE.BoxGeometry(0.34, 0.60, 0.78));
  applyBoxPlanarUVs(merlonGeo, 1.4);
  const merlonCapGeo = trackGeo(buildChamferedCopingGeometry(0.44, 0.14, 0.88, 0.06));

  const isNearPier = (z, margin) => pierZList.some((pz) => Math.abs(z - pz) < margin);

  for (const side of [-1, 1]) {
    // Corbels beneath cornice ledge
    for (let z = straightStartZ + 0.55; z <= straightEndZ - 0.55; z += 0.92) {
      if (isNearPier(z, 0.65)) continue;
      const corbel = new THREE.Mesh(corbelGeo, darkStoneMat);
      corbel.position.set(side * (halfThick + 0.07), wallHeight - 0.32, z);
      corbel.castShadow = true;
      corbel.receiveShadow = true;
      root.add(corbel);
    }

    // Crenellated parapet merlons with chamfered coping caps along both sides
    const merlonX = side * (halfThick - 0.08);
    for (let z = straightStartZ + 0.65; z <= straightEndZ - 0.65; z += 1.25) {
      if (isNearPier(z, 0.78)) continue;
      const merlon = new THREE.Mesh(merlonGeo, trimStoneMat);
      merlon.position.set(merlonX, wallHeight + 0.38, z);
      merlon.castShadow = true;
      merlon.receiveShadow = true;
      root.add(merlon);

      const mCap = new THREE.Mesh(merlonCapGeo, darkStoneMat);
      mCap.position.set(merlonX, wallHeight + 0.67, z);
      mCap.castShadow = true;
      mCap.receiveShadow = true;
      root.add(mCap);
    }
  }

  // --- 5. Rounded/Chamfered South Bullnose Pier (+Z, Facing Approaching Player) ---
  const bullnoseZ = straightEndZ;
  const bullnoseHeight = wallHeight + 0.42;

  const bullnoseShaftGeo = trackGeo(buildBullnoseGeometry(bullnoseRadius, bullnoseHeight, 0.05));
  const bullnoseShaft = new THREE.Mesh(bullnoseShaftGeo, wallMat);
  bullnoseShaft.position.set(0, 0, bullnoseZ);
  bullnoseShaft.castShadow = true;
  bullnoseShaft.receiveShadow = true;
  root.add(bullnoseShaft);

  // Two-tier stepped stone base plinth wrapping the bullnose pier
  const bullnoseLowerBaseGeo = trackGeo(buildBullnoseGeometry(bullnoseRadius + 0.24, 0.48, 0.04));
  const bullnoseLowerBase = new THREE.Mesh(bullnoseLowerBaseGeo, darkStoneMat);
  bullnoseLowerBase.position.set(0, 0, bullnoseZ);
  bullnoseLowerBase.castShadow = true;
  bullnoseLowerBase.receiveShadow = true;
  root.add(bullnoseLowerBase);

  const bullnoseUpperBaseGeo = trackGeo(buildBullnoseGeometry(bullnoseRadius + 0.13, 0.26, 0.03));
  const bullnoseUpperBase = new THREE.Mesh(bullnoseUpperBaseGeo, trimStoneMat);
  bullnoseUpperBase.position.set(0, 0.46, bullnoseZ);
  bullnoseUpperBase.castShadow = true;
  bullnoseUpperBase.receiveShadow = true;
  root.add(bullnoseUpperBase);

  // Horizontal gothic stringcourse bands wrapping the bullnose pier
  const bullnoseBandGeo = trackGeo(buildBullnoseGeometry(bullnoseRadius + 0.09, 0.20, 0.03));
  for (const by of [2.14, 3.66]) {
    if (by > bullnoseHeight - 0.65) continue;
    const band = new THREE.Mesh(bullnoseBandGeo, darkStoneMat);
    band.position.set(0, by, bullnoseZ);
    band.castShadow = true;
    band.receiveShadow = true;
    root.add(band);
  }

  // Overhanging corbelled cornice crown on the bullnose pier
  const bullnoseCrownGeo = trackGeo(buildBullnoseGeometry(bullnoseRadius + 0.20, 0.28, 0.04));
  const bullnoseCrown = new THREE.Mesh(bullnoseCrownGeo, trimStoneMat);
  bullnoseCrown.position.set(0, bullnoseHeight - 0.06, bullnoseZ);
  bullnoseCrown.castShadow = true;
  bullnoseCrown.receiveShadow = true;
  root.add(bullnoseCrown);

  // Dark corbels tucked beneath the bullnose cornice
  const bullCorbelGeo = trackGeo(new THREE.BoxGeometry(0.22, 0.34, 0.22));
  for (let i = 1; i <= 5; i++) {
    const angle = Math.PI * (i / 6);
    const cx = Math.cos(angle) * (bullnoseRadius + 0.06);
    const cz = bullnoseZ + Math.sin(angle) * (bullnoseRadius + 0.06);
    const corbel = new THREE.Mesh(bullCorbelGeo, darkStoneMat);
    corbel.position.set(cx, bullnoseHeight - 0.24, cz);
    corbel.rotation.y = Math.atan2(cx, cz - bullnoseZ);
    corbel.castShadow = true;
    root.add(corbel);
  }

  // Crown merlons fanning around the south bullnose rim
  const bullMerlonGeo = trackGeo(new THREE.BoxGeometry(0.56, 0.56, 0.32));
  applyBoxPlanarUVs(bullMerlonGeo, 1.3);
  const bullMerlonCapGeo = trackGeo(buildChamferedCopingGeometry(0.64, 0.14, 0.40, 0.05));
  for (const angleDeg of [28, 90, 152]) {
    const angle = (angleDeg * Math.PI) / 180;
    const mx = Math.cos(angle) * (bullnoseRadius + 0.02);
    const mz = bullnoseZ + Math.sin(angle) * (bullnoseRadius + 0.02);
    const rotY = Math.atan2(mx, mz - bullnoseZ);

    const merlon = new THREE.Mesh(bullMerlonGeo, trimStoneMat);
    merlon.position.set(mx, bullnoseHeight + 0.44, mz);
    merlon.rotation.y = rotY;
    merlon.castShadow = true;
    merlon.receiveShadow = true;
    root.add(merlon);

    const cap = new THREE.Mesh(bullMerlonCapGeo, darkStoneMat);
    cap.position.set(mx, bullnoseHeight + 0.71, mz);
    cap.rotation.y = rotY;
    cap.castShadow = true;
    cap.receiveShadow = true;
    root.add(cap);
  }

  // Optional tattered crimson banner mounted prominently on the south bullnose pier
  if (showBanners) {
    const anchor = new THREE.Group();
    anchor.position.set(0, 3.12, bullnoseZ + bullnoseRadius + 0.14);

    const rod = new THREE.Mesh(southRodGeo, ironMat);
    rod.rotation.z = Math.PI * 0.5;
    anchor.add(rod);

    for (const fx of [-0.69, 0.69]) {
      const finial = new THREE.Mesh(finialGeo, ironMat);
      finial.position.set(fx, 0, 0);
      anchor.add(finial);
    }
    for (const bx of [-0.36, 0.36]) {
      const brk = new THREE.Mesh(rodBracketGeo, ironMat);
      brk.rotation.y = Math.PI * 0.5;
      brk.position.set(bx, 0, -0.09);
      anchor.add(brk);
    }

    const clothPivot = new THREE.Group();
    clothPivot.position.set(0, -0.02, 0.01);
    const cloth = new THREE.Mesh(southBannerGeo, bannerMat);
    cloth.castShadow = true;
    clothPivot.add(cloth);
    anchor.add(clothPivot);

    banners.push({ pivot: clothPivot, phase: 0.4 });
    root.add(anchor);
  }

  // Optional high iron wall sconce / torch mounted above the banner on the south bullnose pier
  if (showTorches) {
    addWallSconce(0, 3.92, bullnoseZ + bullnoseRadius + 0.05, 0, 1, 0.75);
  }

  // --- 6. Chamfered North End Pier (-Z) ---
  const northZ = -halfLen + northCapDepth * 0.5;
  const northPierW = wallThickness + 0.36;
  const northPierH = wallHeight + 0.36;
  const northPierGeo = trackGeo(new THREE.BoxGeometry(northPierW, northPierH, northCapDepth));
  applyBoxPlanarUVs(northPierGeo, 2.2);
  const northPier = new THREE.Mesh(northPierGeo, wallMat);
  northPier.position.set(0, northPierH * 0.5, northZ);
  northPier.castShadow = true;
  northPier.receiveShadow = true;
  root.add(northPier);

  const northBaseGeo = trackGeo(new THREE.BoxGeometry(northPierW + 0.24, 0.50, northCapDepth + 0.22));
  applyBoxPlanarUVs(northBaseGeo, 2.0);
  const northBase = new THREE.Mesh(northBaseGeo, darkStoneMat);
  northBase.position.set(0, 0.25, northZ);
  northBase.castShadow = true;
  northBase.receiveShadow = true;
  root.add(northBase);

  const northCapGeo = trackGeo(
    buildChamferedCopingGeometry(northPierW + 0.24, 0.28, northCapDepth + 0.24, 0.1)
  );
  const northCap = new THREE.Mesh(northCapGeo, trimStoneMat);
  northCap.position.set(0, northPierH - 0.04, northZ);
  northCap.castShadow = true;
  northCap.receiveShadow = true;
  root.add(northCap);

  for (const nx of [-0.72, 0.72]) {
    const merlon = new THREE.Mesh(bullMerlonGeo, trimStoneMat);
    merlon.position.set(nx, northPierH + 0.44, -halfLen + 0.14);
    merlon.castShadow = true;
    merlon.receiveShadow = true;
    root.add(merlon);

    const cap = new THREE.Mesh(bullMerlonCapGeo, darkStoneMat);
    cap.position.set(nx, northPierH + 0.71, -halfLen + 0.14);
    cap.castShadow = true;
    cap.receiveShadow = true;
    root.add(cap);
  }

  // --- 7. Accurate Local Obstacle Footprint (kind: 'wall') ---
  const obstacleRadius = halfThick + buttressProj * 0.55; // ~1.39m covers wall + plinth cleanly
  const obstacles = [];
  const stepZ = obstacleRadius * 1.15;
  const obsStartZ = -halfLen + obstacleRadius * 0.78;
  const obsEndZ = halfLen - obstacleRadius * 0.78;
  for (let z = obsStartZ; z <= obsEndZ + 0.001; z += stepZ) {
    obstacles.push({ x: 0, z: Number(z.toFixed(3)), radius: obstacleRadius, kind: 'wall' });
  }
  // Guarantee exact south bullnose tip coverage
  const lastObs = obstacles[obstacles.length - 1];
  if (!lastObs || lastObs.z < obsEndZ - 0.2) {
    obstacles.push({ x: 0, z: Number(obsEndZ.toFixed(3)), radius: obstacleRadius, kind: 'wall' });
  }

  function update(time = 0) {
    for (const f of flames) {
      const flicker =
        Math.sin(time * 9.4 + f.phase) * 0.11 + Math.sin(time * 16.2 + f.phase * 2) * 0.06;
      f.flame.scale.set(1 + flicker * 0.6, 1 + flicker * 1.4, 1 + flicker * 0.6);
      f.flame.rotation.z = flicker * 0.28;
      f.ember.scale.set(1.2 + flicker * 0.22, 0.55, 1.2 + flicker * 0.22);
    }

    for (const b of banners) {
      b.pivot.rotation.x =
        0.03 + Math.sin(time * 1.7 + b.phase) * 0.055 + Math.sin(time * 3.4 + b.phase) * 0.02;
      b.pivot.rotation.z = Math.sin(time * 1.2 + b.phase * 1.3) * 0.015;
    }
  }

  function dispose() {
    for (const g of geometries) g.dispose();
    for (const m of materials) m.dispose();
    stoneTex?.dispose();
    trimTex?.dispose();
    ironTex?.dispose();
    bannerTex?.dispose();
    brickTex?.dispose();
  }

  return {
    root,
    group,
    length,
    width: pierFullWidth,
    wallHeight,
    wallThickness,
    obstacles,
    wideMinZ: -halfLen,
    wideMaxZ: halfLen,
    torchPositions,
    update,
    dispose,
  };
}

export default createCastleForkModel;
