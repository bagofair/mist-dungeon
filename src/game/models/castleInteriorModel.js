import * as THREE from 'three';
import { cloneTiledTexture } from '../textures.js';

export const CASTLE_INTERIOR_HALF_WIDTH = 6.2;
export const CASTLE_INTERIOR_CHUNK_LENGTH = 12.0;
export const CASTLE_INTERIOR_WALL_HEIGHT = 5.8;
export const CASTLE_INTERIOR_WALL_THICKNESS = 2.4;

/**
 * Recomputes clean world-scaled box-projected UVs on an ExtrudeGeometry/BoxGeometry
 * so stone masonry and brick paving tile evenly across faces without stretching.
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
 * Generates a seamless 256x256 low-res PS2-style weathered castle interior brick paving
 * texture in muted gothic charcoal, umber-slate, and worn terracotta-ash tones.
 * Strictly seamless on both axes so adjacent chunks tile cleanly along Z.
 */
function createCastleBrickTexture() {
  if (typeof document === 'undefined') return null;

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  // Deep recessed mortar bed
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

  // Muted gothic castle interior brick palette (worn stone-brick & dark clay-umber)
  const palette = [
    [72, 62, 58],
    [64, 57, 55],
    [79, 66, 59],
    [56, 51, 51],
    [68, 60, 56],
    [61, 61, 66], // Cool slate variation
    [84, 65, 56], // Subtle worn terracotta-umber brick
    [52, 48, 49],
  ];

  const drawWrappedBrick = (x, y, w, h, rgb) => {
    const [r, g, b] = rgb;
    const drawAt = (ox, oy) => {
      // Base brick body
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.fillRect(ox, oy, w, h);

      // Subtle top/left worn bevel highlight
      const hl = 14;
      ctx.fillStyle = `rgb(${Math.min(255, r + hl)},${Math.min(255, g + hl)},${Math.min(255, b + hl)})`;
      ctx.fillRect(ox, oy, w, 1);
      ctx.fillRect(ox, oy, 1, h - 1);

      // Subtle bottom/right shadow bevel
      const sh = 16;
      ctx.fillStyle = `rgb(${Math.max(0, r - sh)},${Math.max(0, g - sh)},${Math.max(0, b - sh)})`;
      ctx.fillRect(ox, oy + h - 1, w, 1);
      ctx.fillRect(ox + w - 1, oy + 1, 1, h - 1);

      // Heavier pitted stone speckles & dirt grit
      for (let s = 0; s < 13; s++) {
        const sx = ox + 1 + Math.floor(rand() * Math.max(1, w - 2));
        const sy = oy + 1 + Math.floor(rand() * Math.max(1, h - 2));
        const delta = rand() > 0.65 ? 9 : -19;
        ctx.fillStyle = `rgb(${Math.max(0, Math.min(255, r + delta))},${Math.max(
          0,
          Math.min(255, g + delta - 1)
        )},${Math.max(0, Math.min(255, b + delta - 2))})`;
        ctx.fillRect(sx, sy, rand() > 0.5 ? 2 : 1, 1);
      }

      // Chipped brick corners
      if (rand() < 0.34) {
        const corner = Math.floor(rand() * 4);
        const cx = corner % 2 === 0 ? ox : ox + w - 3;
        const cy = corner < 2 ? oy : oy + h - 2;
        ctx.fillStyle = 'rgba(16, 13, 12, 0.85)';
        ctx.fillRect(cx, cy, 3, 2);
      }

      // Frequent cracks (some branching)
      if (rand() < 0.48) {
        const cx = ox + 3 + Math.floor(rand() * Math.max(1, w - 6));
        ctx.fillStyle = 'rgba(14, 11, 11, 0.78)';
        ctx.fillRect(cx, oy + 1, 1, Math.max(4, Math.floor(h * 0.7)));
        if (rand() > 0.38) {
          ctx.fillRect(cx + 1, oy + Math.floor(h * 0.45), 2 + (rand() > 0.5 ? 1 : 0), 1);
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
      const isDarkGrimy = rand() < 0.2;
      const jitter = Math.floor((rand() - 0.5) * 16) - (isDarkGrimy ? 14 : 4);
      const rgb = [
        Math.max(18, Math.min(120, base[0] + jitter)),
        Math.max(16, Math.min(114, base[1] + jitter)),
        Math.max(16, Math.min(112, base[2] + jitter)),
      ];
      drawWrappedBrick(bx, by, bw, bh, rgb);
    }
  }

  // Layered soot, dust & mud grime blotches wrapping seamlessly across edges
  for (let i = 0; i < 34; i++) {
    const x = Math.floor(rand() * size);
    const y = Math.floor(rand() * size);
    const w = 14 + Math.floor(rand() * 34);
    const h = 10 + Math.floor(rand() * 26);
    const isMud = rand() < 0.45;
    const alpha = (0.14 + rand() * 0.22).toFixed(2);
    ctx.fillStyle = isMud ? `rgba(38, 28, 20, ${alpha})` : `rgba(12, 10, 11, ${alpha})`;
    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        if (x + ox + w > 0 && x + ox < size && y + oy + h > 0 && y + oy < size) {
          ctx.fillRect(x + ox, y + oy, w, h);
        }
      }
    }
  }

  // Heavy foot-traffic grime streaks & dusty scuffs running seamlessly down Z
  for (let i = 0; i < 380; i++) {
    const x = Math.floor(rand() * size);
    const y = Math.floor(rand() * size);
    const w = 1 + Math.floor(rand() * 4);
    const h = 5 + Math.floor(rand() * 18);
    const r = rand();
    ctx.fillStyle =
      r > 0.72
        ? 'rgba(104, 88, 72, 0.14)'
        : r > 0.32
        ? 'rgba(10, 8, 9, 0.24)'
        : 'rgba(42, 30, 22, 0.22)';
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
 * Builds a low-poly tattered crimson banner hanging from an iron crossbar,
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
 * Builds a gothic stone arch wall-segment extruded along X with a recessed
 * pointed blind arch bay centered at local (0, 0).
 */
function buildBlindArchFrameGeometry(baySpan, wallHeight, depth, archHalfW, springY, archRise) {
  const shape = new THREE.Shape();
  const hb = baySpan * 0.5;

  shape.moveTo(-hb, 0);
  shape.lineTo(-archHalfW, 0);
  shape.lineTo(-archHalfW, springY);

  const archSegs = 12;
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
    curveSegments: 12,
  });
  // Center extrusion and rotate so shape X -> world Z, extrude depth -> world X
  geo.translate(0, 0, -depth * 0.5);
  geo.rotateY(Math.PI * 0.5);
  applyBoxPlanarUVs(geo, 2.35);
  return geo;
}

/**
 * Low-res PS2-style gothic Castle Interior corridor chunk designed to tile seamlessly
 * along the Z axis (default 12m deep, 12.4m walkable width matching WORLD config).
 *
 * Features:
 * - Weathered castle interior brick paving floor at y = 0.0 with stone edge curbs
 * - Tall left and right stone castle walls with recessed gothic blind arches
 * - Split end buttress piers so adjacent chunks join into full rhythmic piers with zero seams
 * - Engaged pilasters, radial voussoirs, keystones, corbelled cornices & crenellated battlements
 * - High-mounted flickering iron wall sconces, barred lancet windows, and swaying crimson banners
 *   (all kept clear of the walkable corridor)
 */
const _interiorPaletteCache = new Map();

export function createCastleInteriorModel(textures = {}, options = {}) {
  const root = new THREE.Group();
  const group = root;

  const halfWidth = options.halfWidth ?? CASTLE_INTERIOR_HALF_WIDTH;
  const length = options.length ?? options.chunkLength ?? CASTLE_INTERIOR_CHUNK_LENGTH;
  const halfLen = length * 0.5;
  const wallHeight = options.wallHeight ?? CASTLE_INTERIOR_WALL_HEIGHT;
  const wallThickness = options.wallThickness ?? CASTLE_INTERIOR_WALL_THICKNESS;
  const chunkIndex = options.chunkIndex ?? 0;
  const showBanners = options.showBanners ?? true;
  const showTorches = options.showTorches ?? true;
  const showRubble = options.showRubble ?? true;

  // Bay layout: 3 equal bays along Z => seamless chunk boundary piers at ±halfLen
  const bayCount = 3;
  const baySpan = length / bayCount; // 4.0 m for 12 m chunk
  const pierDepth = 1.04; // Full pier depth along Z (half-pier = 0.52 m at chunk ends)
  const archSpan = baySpan - pierDepth; // 2.96 m clear between piers
  const archHalfW = Math.min(1.06, archSpan * 0.36);
  const archSpringY = 2.65;
  const archRise = 1.55; // Crown at y = 4.20 m
  const nicheRecessDepth = 0.42;

  // --- Cached Shared Textures & Materials ---
  const baseStoneTex = textures.cityWallStone || textures.mossyRock;
  const paletteKey = [
    textures.castleBrick?.uuid || 'proc',
    baseStoneTex?.uuid || 'none',
    textures.rustedBlade?.uuid || 'none',
    textures.cloakCrimson?.uuid || 'none',
  ].join('|');

  let palette = _interiorPaletteCache.get(paletteKey);
  if (!palette) {
    const brickTex = textures.castleBrick
      ? configureLowResTexture(textures.castleBrick, 1, 1)
      : createCastleBrickTexture();
    const stoneTex = configureLowResTexture(baseStoneTex, 1, 1);
    const trimTex = configureLowResTexture(baseStoneTex, 1, 1);
    const ironTex = textures.rustedBlade ? configureLowResTexture(textures.rustedBlade, 1, 2) : null;
    const bannerTex = textures.cloakCrimson ? configureLowResTexture(textures.cloakCrimson, 1, 1) : null;

    palette = {
      brickFloorMat: new THREE.MeshStandardMaterial({
        map: brickTex,
        color: new THREE.Color('#c8bdb4'),
        roughness: 0.92,
        metalness: 0.05,
      }),
      inlayStoneMat: new THREE.MeshStandardMaterial({
        map: trimTex,
        color: new THREE.Color('#5a5652'),
        roughness: 0.9,
        metalness: 0.06,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
      wallMat: new THREE.MeshStandardMaterial({
        map: stoneTex,
        color: new THREE.Color('#b6b2aa'),
        roughness: 0.91,
        metalness: 0.06,
      }),
      weatheredWallMat: new THREE.MeshStandardMaterial({
        map: stoneTex,
        color: new THREE.Color('#96928b'),
        roughness: 0.94,
        metalness: 0.05,
      }),
      trimStoneMat: new THREE.MeshStandardMaterial({
        map: trimTex,
        color: new THREE.Color('#9a968e'),
        roughness: 0.86,
        metalness: 0.08,
      }),
      darkStoneMat: new THREE.MeshStandardMaterial({
        map: trimTex,
        color: new THREE.Color('#625f5a'),
        roughness: 0.93,
        metalness: 0.06,
      }),
      recessMat: new THREE.MeshStandardMaterial({
        map: stoneTex,
        color: new THREE.Color('#343234'),
        roughness: 0.96,
        metalness: 0.04,
      }),
      slitMat: new THREE.MeshBasicMaterial({
        color: 0x090a0f,
      }),
      slitMoonGlowMat: new THREE.MeshBasicMaterial({
        color: 0x3b4d66,
        transparent: true,
        opacity: 0.32,
      }),
      ironMat: new THREE.MeshStandardMaterial({
        map: ironTex,
        color: new THREE.Color('#363233'),
        roughness: 0.5,
        metalness: 0.74,
      }),
      bannerMat: new THREE.MeshStandardMaterial({
        map: bannerTex,
        color: bannerTex ? new THREE.Color('#92262d') : new THREE.Color('#741a20'),
        roughness: 0.88,
        metalness: 0.04,
        side: THREE.DoubleSide,
      }),
      flameMat: new THREE.MeshBasicMaterial({
        color: 0xffc66e,
        transparent: true,
        opacity: 0.95,
      }),
      emberMat: new THREE.MeshBasicMaterial({
        color: 0xff7b29,
        transparent: true,
        opacity: 0.8,
      }),
    };
    _interiorPaletteCache.set(paletteKey, palette);
  }

  const {
    brickFloorMat,
    inlayStoneMat,
    wallMat,
    weatheredWallMat,
    trimStoneMat,
    darkStoneMat,
    recessMat,
    slitMat,
    slitMoonGlowMat,
    ironMat,
    bannerMat,
    flameMat,
    emberMat,
  } = palette;

  const geometries = [];
  const trackGeo = (g) => {
    geometries.push(g);
    return g;
  };

  // --- Weathered Brick Paving Ground (top surface strictly at y = 0.0) ---
  const floorThickness = 0.36;
  const floorWidth = (halfWidth + 0.85) * 2;
  const floorGeo = trackGeo(new THREE.BoxGeometry(floorWidth, floorThickness, length));
  // Exact world-scaled UVs aligned to chunk length (3.0 m per texture tile => 4 exact tiles per 12 m chunk)
  applyBoxPlanarUVs(floorGeo, 3.0);
  const floorMesh = new THREE.Mesh(floorGeo, brickFloorMat);
  floorMesh.position.set(0, -floorThickness * 0.5, 0);
  floorMesh.receiveShadow = true;
  root.add(floorMesh);

  // Subtle dark stone border curbs hugging wall plinths (does not narrow the walkable path noticeably)
  const curbW = 0.34;
  const curbH = 0.045;
  const curbGeo = trackGeo(new THREE.BoxGeometry(curbW, curbH, length));
  applyBoxPlanarUVs(curbGeo, 2.0);

  // Flush dark ashlar runner strip guiding the eye north along the corridor edges
  const inlayGeo = trackGeo(new THREE.PlaneGeometry(0.28, length));
  inlayGeo.rotateX(-Math.PI * 0.5);
  applyBoxPlanarUVs(inlayGeo, 2.2);

  for (const side of [-1, 1]) {
    const curb = new THREE.Mesh(curbGeo, trimStoneMat);
    curb.position.set(side * (halfWidth - curbW * 0.5 + 0.04), curbH * 0.5, 0);
    curb.receiveShadow = true;
    curb.castShadow = true;
    root.add(curb);

    const inlay = new THREE.Mesh(inlayGeo, inlayStoneMat);
    inlay.position.set(side * (halfWidth - 0.82), 0.006, 0);
    inlay.receiveShadow = true;
    root.add(inlay);
  }

  // --- Shared Wall & Architectural Detail Geometries ---
  const backWallThickness = Math.max(0.9, wallThickness - nicheRecessDepth);
  const backWallGeo = trackGeo(new THREE.BoxGeometry(backWallThickness, wallHeight, length));
  applyBoxPlanarUVs(backWallGeo, 2.45);

  // Continuous stepped base plinth along bottom of wall
  const lowerPlinthH = 0.46;
  const upperPlinthH = 0.26;
  const lowerPlinthGeo = trackGeo(new THREE.BoxGeometry(nicheRecessDepth + 0.22, lowerPlinthH, length));
  applyBoxPlanarUVs(lowerPlinthGeo, 2.0);
  const upperPlinthGeo = trackGeo(new THREE.BoxGeometry(nicheRecessDepth + 0.10, upperPlinthH, length));
  applyBoxPlanarUVs(upperPlinthGeo, 1.9);

  // Continuous mid-height stringcourse molding & upper overhanging cornice
  const corniceLedgeGeo = trackGeo(new THREE.BoxGeometry(wallThickness + 0.42, 0.28, length));
  applyBoxPlanarUVs(corniceLedgeGeo, 2.1);
  const stringCourseGeo = trackGeo(new THREE.BoxGeometry(nicheRecessDepth + 0.18, 0.18, length));
  applyBoxPlanarUVs(stringCourseGeo, 1.9);

  // Wall-walk floor slab between inner and outer parapets
  const walkSlabGeo = trackGeo(new THREE.BoxGeometry(wallThickness - 0.28, 0.14, length));
  applyBoxPlanarUVs(walkSlabGeo, 2.2);

  // Recessed gothic blind-arch bay surround frame (3 per side)
  const archFrameGeo = trackGeo(
    buildBlindArchFrameGeometry(baySpan, wallHeight, nicheRecessDepth, archHalfW, archSpringY, archRise)
  );

  // Dark backing panel sitting recessed inside the blind arch
  const recessPanelGeo = trackGeo(new THREE.BoxGeometry(0.08, archSpringY + archRise + 0.25, archHalfW * 2.08));
  applyBoxPlanarUVs(recessPanelGeo, 2.0);

  // Voussoir, keystone, and jamb stones
  const voussoirGeo = trackGeo(new THREE.BoxGeometry(0.22, 0.30, 0.26));
  applyBoxPlanarUVs(voussoirGeo, 1.4);
  const keystoneGeo = trackGeo(new THREE.BoxGeometry(0.28, 0.46, 0.34));
  applyBoxPlanarUVs(keystoneGeo, 1.4);
  const jambBlockGeo = trackGeo(new THREE.BoxGeometry(0.22, 0.38, 0.26));
  applyBoxPlanarUVs(jambBlockGeo, 1.4);

  // Buttress piers (full inner piers + half-depth boundary piers for seamless Z tiling)
  const fullPierW = wallThickness + 0.56;
  const fullPierH = wallHeight + 0.46;
  const fullPierGeo = trackGeo(new THREE.BoxGeometry(fullPierW, fullPierH, pierDepth));
  applyBoxPlanarUVs(fullPierGeo, 2.3);
  const halfPierGeo = trackGeo(new THREE.BoxGeometry(fullPierW, fullPierH, pierDepth * 0.5));
  applyBoxPlanarUVs(halfPierGeo, 2.3);

  const fullPierBaseGeo = trackGeo(new THREE.BoxGeometry(fullPierW + 0.24, 0.58, pierDepth + 0.22));
  applyBoxPlanarUVs(fullPierBaseGeo, 2.0);
  const halfPierBaseGeo = trackGeo(new THREE.BoxGeometry(fullPierW + 0.24, 0.58, pierDepth * 0.5 + 0.11));
  applyBoxPlanarUVs(halfPierBaseGeo, 2.0);

  const fullPierCapGeo = trackGeo(new THREE.BoxGeometry(fullPierW + 0.28, 0.26, pierDepth + 0.22));
  applyBoxPlanarUVs(fullPierCapGeo, 1.9);
  const halfPierCapGeo = trackGeo(new THREE.BoxGeometry(fullPierW + 0.28, 0.26, pierDepth * 0.5 + 0.11));
  applyBoxPlanarUVs(halfPierCapGeo, 1.9);

  // Engaged decorative pilaster running up the inner face of each full pier
  const pilasterGeo = trackGeo(new THREE.BoxGeometry(0.18, wallHeight - 0.55, 0.42));
  applyBoxPlanarUVs(pilasterGeo, 1.8);
  const pilasterHalfGeo = trackGeo(new THREE.BoxGeometry(0.18, wallHeight - 0.55, 0.21));
  applyBoxPlanarUVs(pilasterHalfGeo, 1.8);

  // Pier turret merlon blocks atop piers
  const pierMerlonGeo = trackGeo(new THREE.BoxGeometry(0.36, 0.58, 0.46));
  applyBoxPlanarUVs(pierMerlonGeo, 1.4);
  const pierMerlonHalfGeo = trackGeo(new THREE.BoxGeometry(0.36, 0.58, 0.23));
  applyBoxPlanarUVs(pierMerlonHalfGeo, 1.4);

  // Cornice corbels & parapet merlons
  const corbelGeo = trackGeo(new THREE.BoxGeometry(0.28, 0.38, 0.24));
  const merlonGeo = trackGeo(new THREE.BoxGeometry(0.36, 0.72, 0.74));
  applyBoxPlanarUVs(merlonGeo, 1.5);
  const merlonCapGeo = trackGeo(new THREE.BoxGeometry(0.44, 0.11, 0.84));

  // Lancet barred slit window components (inside select recessed arches)
  const slitBackGeo = trackGeo(new THREE.BoxGeometry(0.06, 1.65, 0.42));
  const slitGlowGeo = trackGeo(new THREE.PlaneGeometry(0.38, 1.55));
  slitGlowGeo.rotateY(Math.PI * 0.5);
  const slitBarVGeo = trackGeo(new THREE.CylinderGeometry(0.022, 0.022, 1.68, 6));
  const slitBarHGeo = trackGeo(new THREE.BoxGeometry(0.05, 0.045, 0.46));
  const slitSillGeo = trackGeo(new THREE.BoxGeometry(0.22, 0.14, 0.64));
  applyBoxPlanarUVs(slitSillGeo, 1.3);

  // Iron wall torch / brazier sconce components (high-mounted, clear of walkway)
  const bracketGeo = trackGeo(new THREE.BoxGeometry(0.44, 0.10, 0.10));
  const strutGeo = trackGeo(new THREE.BoxGeometry(0.38, 0.07, 0.07));
  const bowlGeo = trackGeo(new THREE.CylinderGeometry(0.21, 0.11, 0.22, 10));
  const flameGeo = trackGeo(new THREE.ConeGeometry(0.125, 0.40, 8));
  const emberGeo = trackGeo(new THREE.SphereGeometry(0.10, 8, 6));

  // Hanging tattered crimson banner components
  const bannerGeo = trackGeo(buildTatteredBannerGeometry(0.98, 2.25));
  const rodGeo = trackGeo(new THREE.CylinderGeometry(0.032, 0.032, 1.24, 8));
  const finialGeo = trackGeo(new THREE.SphereGeometry(0.056, 7, 5));
  const rodBracketGeo = trackGeo(new THREE.BoxGeometry(0.20, 0.06, 0.06));

  // Subtle corner rubble accent blocks (kept tightly against wall plinth)
  const rubbleBlockGeo = trackGeo(new THREE.BoxGeometry(0.36, 0.22, 0.48));
  applyBoxPlanarUVs(rubbleBlockGeo, 1.2);
  const rubbleChunkGeo = trackGeo(new THREE.DodecahedronGeometry(0.16, 0));

  const flames = [];
  const banners = [];
  const torchPositions = [];

  // Build left (-1) and right (+1) castle walls symmetrically
  for (const side of [-1, 1]) {
    const innerX = side * halfWidth; // Inner pier face aligns cleanly with playable boundary
    const frameCenterX = side * (halfWidth + nicheRecessDepth * 0.5);
    const backWallCenterX = side * (halfWidth + nicheRecessDepth + backWallThickness * 0.5);
    const faceSign = -side; // Normal facing inward toward corridor center (x = 0)

    // 1. Solid outer/rear wall mass
    const backWall = new THREE.Mesh(
      backWallGeo,
      (chunkIndex + (side > 0 ? 1 : 0)) % 3 === 0 ? weatheredWallMat : wallMat
    );
    backWall.position.set(backWallCenterX, wallHeight * 0.5, 0);
    backWall.castShadow = true;
    backWall.receiveShadow = true;
    root.add(backWall);

    // 2. Continuous stepped interior plinth
    const lowerPlinth = new THREE.Mesh(lowerPlinthGeo, darkStoneMat);
    lowerPlinth.position.set(
      side * (halfWidth + nicheRecessDepth * 0.5 - 0.05),
      lowerPlinthH * 0.5,
      0
    );
    lowerPlinth.castShadow = true;
    lowerPlinth.receiveShadow = true;
    root.add(lowerPlinth);

    const upperPlinth = new THREE.Mesh(upperPlinthGeo, trimStoneMat);
    upperPlinth.position.set(
      side * (halfWidth + nicheRecessDepth * 0.5 + 0.01),
      lowerPlinthH + upperPlinthH * 0.5,
      0
    );
    upperPlinth.castShadow = true;
    upperPlinth.receiveShadow = true;
    root.add(upperPlinth);

    // 3. Continuous mid-height stringcourse, cornice ledge & wall-walk slab
    const stringCourse = new THREE.Mesh(stringCourseGeo, darkStoneMat);
    stringCourse.position.set(
      side * (halfWidth + nicheRecessDepth * 0.5 - 0.03),
      archSpringY + 0.05,
      0
    );
    stringCourse.castShadow = true;
    stringCourse.receiveShadow = true;
    root.add(stringCourse);

    const cornice = new THREE.Mesh(corniceLedgeGeo, trimStoneMat);
    cornice.position.set(side * (halfWidth + wallThickness * 0.5), wallHeight - 0.04, 0);
    cornice.castShadow = true;
    cornice.receiveShadow = true;
    root.add(cornice);

    const walkSlab = new THREE.Mesh(walkSlabGeo, darkStoneMat);
    walkSlab.position.set(side * (halfWidth + wallThickness * 0.5), wallHeight + 0.1, 0);
    walkSlab.receiveShadow = true;
    root.add(walkSlab);

    // 4. Recessed Gothic Blind Arch Bays (3 bays centered at z = -4.0, 0.0, +4.0)
    for (let b = 0; b < bayCount; b++) {
      const bayCenterZ = -halfLen + baySpan * (b + 0.5);
      const bayVariant = Math.abs(chunkIndex * 3 + b + (side > 0 ? 1 : 0)) % 3;

      // Extruded wall surround framing the gothic arch recess
      const archFrame = new THREE.Mesh(
        archFrameGeo,
        (b + chunkIndex) % 2 === 0 ? wallMat : weatheredWallMat
      );
      archFrame.position.set(frameCenterX, 0, bayCenterZ);
      archFrame.castShadow = true;
      archFrame.receiveShadow = true;
      root.add(archFrame);

      // Dark stone backing recessed inside the arch niche
      const recessPanel = new THREE.Mesh(recessPanelGeo, recessMat);
      recessPanel.position.set(
        side * (halfWidth + nicheRecessDepth - 0.02),
        (archSpringY + archRise + 0.25) * 0.5,
        bayCenterZ
      );
      recessPanel.receiveShadow = true;
      root.add(recessPanel);

      // Carved inner jamb stones running up to springing height
      const voussoirX = innerX + side * 0.04;
      for (const jSide of [-1, 1]) {
        for (let j = 0; j < 5; j++) {
          const jy = 0.90 + j * 0.37;
          const proj = j % 2 === 0 ? 0.03 : -0.02;
          const jamb = new THREE.Mesh(jambBlockGeo, j % 2 === 0 ? trimStoneMat : darkStoneMat);
          jamb.position.set(voussoirX + faceSign * proj, jy, bayCenterZ + jSide * (archHalfW + 0.09));
          jamb.castShadow = true;
          jamb.receiveShadow = true;
          root.add(jamb);
        }
      }

      // Radial arch voussoirs + projecting keystone
      const archBlockCount = 6;
      for (const aSide of [-1, 1]) {
        for (let v = 0; v < archBlockCount; v++) {
          const t = (v + 0.45) / archBlockCount;
          const pt = sampleGothicArchPoint(archHalfW + 0.12, archSpringY, archRise + 0.12, aSide, t);
          const ptNext = sampleGothicArchPoint(
            archHalfW + 0.12,
            archSpringY,
            archRise + 0.12,
            aSide,
            Math.min(1, t + 0.05)
          );
          const tz = ptNext.u - pt.u;
          const ty = ptNext.y - pt.y;
          const rotX = -Math.atan2(ty, tz) + Math.PI * 0.5;

          const block = new THREE.Mesh(voussoirGeo, v % 2 === 0 ? trimStoneMat : darkStoneMat);
          block.position.set(voussoirX, pt.y, bayCenterZ + pt.u);
          block.rotation.x = rotX;
          block.castShadow = true;
          block.receiveShadow = true;
          root.add(block);
        }
      }

      const keystone = new THREE.Mesh(keystoneGeo, trimStoneMat);
      keystone.position.set(voussoirX + faceSign * 0.04, archSpringY + archRise + 0.18, bayCenterZ);
      keystone.castShadow = true;
      keystone.receiveShadow = true;
      root.add(keystone);

      // Architectural bay interior feature
      if (bayVariant === 0 || (bayVariant === 2 && !showBanners)) {
        // Barred Gothic lancet slit window recessed inside the arch
        const winX = side * (halfWidth + nicheRecessDepth - 0.08);
        const winY = 2.65;

        const slitBack = new THREE.Mesh(slitBackGeo, slitMat);
        slitBack.position.set(winX, winY, bayCenterZ);
        root.add(slitBack);

        const glow = new THREE.Mesh(slitGlowGeo, slitMoonGlowMat);
        glow.position.set(winX + faceSign * 0.036, winY, bayCenterZ);
        if (side < 0) glow.rotation.y = 0; // PlaneGeometry rotated +PI/2 faces +X; flip for right wall
        if (side > 0) glow.rotation.y = Math.PI;
        root.add(glow);

        for (const bz of [-0.11, 0.11]) {
          const barV = new THREE.Mesh(slitBarVGeo, ironMat);
          barV.position.set(winX + faceSign * 0.07, winY, bayCenterZ + bz);
          root.add(barV);
        }
        for (const by of [-0.4, 0.05, 0.48]) {
          const barH = new THREE.Mesh(slitBarHGeo, ironMat);
          barH.position.set(winX + faceSign * 0.075, winY + by, bayCenterZ);
          root.add(barH);
        }

        const sill = new THREE.Mesh(slitSillGeo, darkStoneMat);
        sill.position.set(winX + faceSign * 0.08, winY - 0.88, bayCenterZ);
        sill.castShadow = true;
        sill.receiveShadow = true;
        root.add(sill);
      } else if (bayVariant === 2 && showBanners) {
        // Hanging tattered crimson banner suspended from iron crossbar inside arch
        const bannerAnchor = new THREE.Group();
        bannerAnchor.position.set(
          side * (halfWidth + nicheRecessDepth * 0.48),
          3.45,
          bayCenterZ
        );
        // Orient banner front perpendicular to corridor X axis
        bannerAnchor.rotation.y = side < 0 ? Math.PI * 0.5 : -Math.PI * 0.5;

        const rod = new THREE.Mesh(rodGeo, ironMat);
        rod.rotation.z = Math.PI * 0.5;
        bannerAnchor.add(rod);

        for (const fx of [-0.66, 0.66]) {
          const finial = new THREE.Mesh(finialGeo, ironMat);
          finial.position.set(fx, 0, 0);
          bannerAnchor.add(finial);
        }
        for (const bx of [-0.36, 0.36]) {
          const brk = new THREE.Mesh(rodBracketGeo, ironMat);
          brk.rotation.y = Math.PI * 0.5;
          brk.position.set(bx, 0, -0.10);
          bannerAnchor.add(brk);
        }

        const clothPivot = new THREE.Group();
        clothPivot.position.set(0, -0.02, 0.01);
        const cloth = new THREE.Mesh(bannerGeo, bannerMat);
        cloth.castShadow = true;
        clothPivot.add(cloth);
        bannerAnchor.add(clothPivot);

        banners.push({ pivot: clothPivot, phase: chunkIndex * 1.3 + b * 1.1 + side * 0.7 });
        root.add(bannerAnchor);
      }
    }

    // 5. Buttress Piers (half-piers at z = ±halfLen so chunks merge seamlessly; full piers inside)
    const pierConfigs = [
      { z: -halfLen + pierDepth * 0.25, isHalf: true },
      { z: -halfLen + baySpan, isHalf: false },
      { z: halfLen - baySpan, isHalf: false },
      { z: halfLen - pierDepth * 0.25, isHalf: true },
    ];

    const pierCenterX = innerX + side * (fullPierW * 0.5 - 0.14);

    for (let pi = 0; pi < pierConfigs.length; pi++) {
      const pc = pierConfigs[pi];
      const pGeo = pc.isHalf ? halfPierGeo : fullPierGeo;
      const bGeo = pc.isHalf ? halfPierBaseGeo : fullPierBaseGeo;
      const cGeo = pc.isHalf ? halfPierCapGeo : fullPierCapGeo;
      const pilGeo = pc.isHalf ? pilasterHalfGeo : pilasterGeo;
      const pmGeo = pc.isHalf ? pierMerlonHalfGeo : pierMerlonGeo;

      const pier = new THREE.Mesh(pGeo, wallMat);
      pier.position.set(pierCenterX, fullPierH * 0.5, pc.z);
      pier.castShadow = true;
      pier.receiveShadow = true;
      root.add(pier);

      const base = new THREE.Mesh(bGeo, darkStoneMat);
      base.position.set(pierCenterX, 0.29, pc.z);
      base.castShadow = true;
      base.receiveShadow = true;
      root.add(base);

      const cap = new THREE.Mesh(cGeo, trimStoneMat);
      cap.position.set(pierCenterX, fullPierH, pc.z);
      cap.castShadow = true;
      cap.receiveShadow = true;
      root.add(cap);

      const pilaster = new THREE.Mesh(pilGeo, trimStoneMat);
      pilaster.position.set(innerX + side * -0.02, 0.58 + (wallHeight - 0.55) * 0.5, pc.z);
      pilaster.castShadow = true;
      pilaster.receiveShadow = true;
      root.add(pilaster);

      // Pier top merlon accents on inner & outer parapet faces
      for (const mxOff of [-fullPierW * 0.5 + 0.18, fullPierW * 0.5 - 0.18]) {
        const pm = new THREE.Mesh(pmGeo, trimStoneMat);
        pm.position.set(pierCenterX + mxOff, fullPierH + 0.42, pc.z);
        pm.castShadow = true;
        pm.receiveShadow = true;
        root.add(pm);
      }

      // Mount flickering iron wall sconces on the two interior full piers (clear of walkable floor)
      if (showTorches && !pc.isHalf && (pi === 1 || pi === 2)) {
        const sconce = new THREE.Group();
        const sconceY = 2.68;
        const sconceX = innerX + faceSign * 0.08;
        sconce.position.set(sconceX, sconceY, pc.z);

        const bracket = new THREE.Mesh(bracketGeo, ironMat);
        bracket.position.set(faceSign * 0.16, -0.06, 0);
        sconce.add(bracket);

        const strut = new THREE.Mesh(strutGeo, ironMat);
        strut.position.set(faceSign * 0.14, -0.22, 0);
        strut.rotation.z = faceSign * 0.72;
        sconce.add(strut);

        const bowl = new THREE.Mesh(bowlGeo, ironMat);
        bowl.position.set(faceSign * 0.34, 0.08, 0);
        bowl.castShadow = true;
        sconce.add(bowl);

        const ember = new THREE.Mesh(emberGeo, emberMat);
        ember.scale.set(1.2, 0.55, 1.2);
        ember.position.set(faceSign * 0.34, 0.19, 0);
        sconce.add(ember);

        const flame = new THREE.Mesh(flameGeo, flameMat);
        flame.position.set(faceSign * 0.34, 0.36, 0);
        sconce.add(flame);

        flames.push({
          flame,
          ember,
          phase: chunkIndex * 2.1 + pi * 1.7 + side * 1.3,
        });
        torchPositions.push({
          x: sconceX + faceSign * 0.34,
          y: sconceY + 0.36,
          z: pc.z,
        });

        root.add(sconce);
      }
    }

    // 6. Cornice corbels & crenellated battlements between piers (seamless rhythm)
    const isNearPier = (z, margin) => {
      const pierCenters = [-halfLen, -halfLen + baySpan, halfLen - baySpan, halfLen];
      return pierCenters.some((pz) => Math.abs(z - pz) < margin);
    };

    // Corbels beneath cornice on inner corridor face
    const corbelX = innerX + side * -0.06;
    for (let z = -halfLen + 0.5; z <= halfLen - 0.5; z += 1.0) {
      if (isNearPier(z, 0.68)) continue;
      const corbel = new THREE.Mesh(corbelGeo, darkStoneMat);
      corbel.position.set(corbelX, wallHeight - 0.34, z);
      corbel.castShadow = true;
      corbel.receiveShadow = true;
      root.add(corbel);
    }

    // Crenellated merlons along inner and outer wall-walk edges
    for (const edgeX of [
      side * (halfWidth + 0.16),
      side * (halfWidth + wallThickness - 0.16),
    ]) {
      for (let z = -halfLen + 0.5; z <= halfLen - 0.5; z += 1.0) {
        if (isNearPier(z, 0.85)) continue;
        const merlon = new THREE.Mesh(merlonGeo, trimStoneMat);
        merlon.position.set(edgeX, wallHeight + 0.46, z);
        merlon.castShadow = true;
        merlon.receiveShadow = true;
        root.add(merlon);

        const mCap = new THREE.Mesh(merlonCapGeo, darkStoneMat);
        mCap.position.set(edgeX, wallHeight + 0.87, z);
        mCap.castShadow = true;
        mCap.receiveShadow = true;
        root.add(mCap);
      }
    }

    // 7. Subtle fallen rubble tucked strictly against the wall curb (optional, non-blocking)
    if (showRubble && (chunkIndex + (side > 0 ? 1 : 0)) % 2 === 0) {
      const rz = side < 0 ? -3.4 : 3.2;
      const rx = innerX + faceSign * 0.24;

      const rBlock = new THREE.Mesh(rubbleBlockGeo, darkStoneMat);
      rBlock.position.set(rx, 0.11, rz);
      rBlock.rotation.y = side * 0.18;
      rBlock.castShadow = true;
      rBlock.receiveShadow = true;
      root.add(rBlock);

      const rChunk = new THREE.Mesh(rubbleChunkGeo, trimStoneMat);
      rChunk.position.set(rx + faceSign * 0.12, 0.10, rz + 0.34);
      rChunk.scale.set(1.15, 0.65, 0.9);
      rChunk.rotation.set(0.2, 0.7, 0.1);
      rChunk.castShadow = true;
      rChunk.receiveShadow = true;
      root.add(rChunk);
    }
  }

  function update(time = 0) {
    for (const f of flames) {
      const flicker =
        Math.sin(time * 9.5 + f.phase) * 0.11 + Math.sin(time * 16.4 + f.phase * 2) * 0.06;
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
  }

  return {
    root,
    group,
    halfWidth,
    width: halfWidth * 2,
    length,
    chunkLength: length,
    wallHeight,
    wallThickness,
    torchPositions,
    update,
    dispose,
  };
}
