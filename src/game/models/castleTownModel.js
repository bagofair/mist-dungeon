import * as THREE from 'three';
import { cloneTiledTexture } from '../textures.js';

/**
 * Shared dimensional constants for the Castle Town ruined approach chunks.
 * Matches ForestWorld (`WORLD.chunkLength = 12`, `WORLD.halfWidth = 6.2`,
 * total ground width = `halfWidth*2 + borderDepth*2 + 6 = 32.4`).
 */
export const CASTLE_TOWN_CHUNK = {
  length: 12.0,
  width: 32.4,
  roadHalfWidth: 6.2,
  fullWalkHalfWidth: 6.2,
  blockedWalkHalfWidth: 4.6,
  variants: ['full', 'blocked'],
};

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

/**
 * Recomputes clean world-scaled box-projected UVs so stone masonry tiles
 * evenly across walls, pillars, curbs, and beveled extrusions.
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
 * Generates a seamless 128x128 low-res PS2-style medieval cobblestone / flagstone road texture
 * with dark mortar joints, weathered cool-grey/slate stones, subtle grit, and sparse moss seams.
 * Falls back to null in headless environments without `document`.
 */
function createCobblestoneTexture(repeatX = 1, repeatY = 1) {
  if (typeof document === 'undefined') return null;

  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Deep damp muddy mortar base
  ctx.fillStyle = '#131312';
  ctx.fillRect(0, 0, size, size);

  const rng = mulberry32(91043);
  const rows = 8;
  const rowH = size / rows;

  const drawWrappedRect = (x, y, w, h, color) => {
    ctx.fillStyle = color;
    const rx = Math.round(x);
    const ry = Math.round(y);
    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        const px = rx + ox;
        const py = ry + oy;
        if (px + w > 0 && px < size && py + h > 0 && py < size) {
          ctx.fillRect(px, py, w, h);
        }
      }
    }
  };

  for (let r = 0; r < rows; r++) {
    const cols = 4;
    const offset = r % 2 === 0 ? 0 : size / (cols * 2);
    const colW = size / cols;
    const y = r * rowH;

    for (let c = 0; c < cols; c++) {
      const gap = 2 + (rng() < 0.25 ? 1 : 0);
      const jitterX = (rng() - 0.5) * 2.6;
      const w = colW - gap - 0.5 + (rng() - 0.5) * 1.8;
      const h = rowH - gap - 0.3;
      const x = (c * colW + offset + jitterX + size) % size;

      // Heavily weathered slate/umber cobblestone (darker, dirtier, uneven wear)
      const isDeeplyWorn = rng() < 0.22;
      const base = isDeeplyWorn ? 46 + Math.floor(rng() * 24) : 64 + Math.floor(rng() * 34);
      const warm = Math.floor((rng() - 0.35) * 14); // bias slightly earthy brown
      const moss = rng() < 0.28 ? 8 : 0;
      const sr = Math.max(30, Math.min(126, base + warm - moss));
      const sg = Math.max(30, Math.min(124, base + Math.floor(warm * 0.35) + Math.floor(moss * 0.6)));
      const sb = Math.max(26, Math.min(118, base - Math.floor(warm * 0.65) - Math.floor(moss * 0.7)));

      drawWrappedRect(x + 1, y + 1, w, h, `rgb(${sr},${sg},${sb})`);

      // Worn top/left edge highlight (softer/chipped than clean stone)
      drawWrappedRect(x + 1, y + 1, w - 2, 1, `rgba(154,150,142,0.16)`);
      drawWrappedRect(x + 1, y + 1, 1, h - 2, `rgba(148,144,136,0.12)`);

      // Deep bottom/right shadow bevel
      drawWrappedRect(x + 1, y + h - 1, w, 2, `rgba(8,8,10,0.48)`);
      drawWrappedRect(x + w - 1, y + 1, 2, h, `rgba(8,8,10,0.38)`);

      // Chipped corners on worn cobbles
      if (rng() < 0.35) {
        const corner = Math.floor(rng() * 4);
        const cx = corner % 2 === 0 ? x + 1 : x + w - 2;
        const cy = corner < 2 ? y + 1 : y + h - 2;
        drawWrappedRect(cx, cy, 3, 2, 'rgba(18,16,14,0.82)');
      }

      // Frequent stone cracks (some forked)
      if (rng() < 0.5) {
        const cx = x + 3 + rng() * Math.max(4, w - 9);
        const cy = y + 2 + rng() * Math.max(2, h - 7);
        drawWrappedRect(cx, cy, 5 + rng() * 6, 1, 'rgba(14,13,12,0.62)');
        if (rng() < 0.5) {
          drawWrappedRect(cx + 2, cy + 1, 3 + rng() * 3, 1, 'rgba(14,13,12,0.45)');
        }
      }
    }
  }

  // Smeared mud / dirt / grime blotches wrapping seamlessly across tile edges
  for (let i = 0; i < 22; i++) {
    const dx = rng() * size;
    const dy = rng() * size;
    const dw = 10 + Math.floor(rng() * 20);
    const dh = 6 + Math.floor(rng() * 14);
    const alpha = (0.14 + rng() * 0.2).toFixed(2);
    const col = rng() < 0.55 ? `rgba(38,28,20,${alpha})` : `rgba(18,15,13,${alpha})`;
    drawWrappedRect(dx, dy, dw, dh, col);
    drawWrappedRect(dx + 3, dy + 2, Math.max(4, dw - 6), Math.max(3, dh - 4), col);
  }

  // Heavier damp moss & mud streaks along mortar seams
  for (let i = 0; i < 115; i++) {
    const mx = rng() * size;
    const my = Math.floor(rng() * rows) * rowH + (rng() - 0.5) * 2.5;
    const mw = 2 + Math.floor(rng() * 8);
    const mh = 1 + (rng() > 0.45 ? 1 : 0);
    const isMoss = rng() < 0.52;
    drawWrappedRect(
      mx,
      my,
      mw,
      mh,
      isMoss
        ? `rgba(48,66,38,${(0.32 + rng() * 0.32).toFixed(2)})`
        : `rgba(42,30,20,${(0.32 + rng() * 0.3).toFixed(2)})`
    );
  }

  // Dense low-res grit, scuff & dirt speckles
  for (let i = 0; i < 360; i++) {
    const gx = rng() * size;
    const gy = rng() * size;
    const r = rng();
    const col =
      r > 0.78
        ? 'rgba(146,142,130,0.16)'
        : r > 0.42
        ? 'rgba(12,11,10,0.30)'
        : 'rgba(54,38,26,0.28)';
    drawWrappedRect(gx, gy, r > 0.6 ? 2 : 1, 1, col);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.anisotropy = 1;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Low-poly tattered crimson banner pivoted at y = 0 (top iron crossbar) for gentle wind sway.
 */
function buildTatteredBannerGeometry(width, height) {
  const shape = new THREE.Shape();
  const hw = width * 0.5;
  shape.moveTo(-hw, 0);
  shape.lineTo(hw, 0);
  shape.lineTo(hw, -height * 0.84);
  shape.lineTo(hw * 0.55, -height * 0.96);
  shape.lineTo(hw * 0.25, -height * 0.78);
  shape.lineTo(0, -height * 1.0);
  shape.lineTo(-hw * 0.32, -height * 0.82);
  shape.lineTo(-hw * 0.68, -height * 0.95);
  shape.lineTo(-hw, -height * 0.8);
  shape.closePath();

  const geo = new THREE.ShapeGeometry(shape, 1);
  const pos = geo.getAttribute('position');
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    uv[i * 2] = (pos.getX(i) + hw) / width;
    uv[i * 2 + 1] = 1 + pos.getY(i) / height;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a triangular/jagged ruined gable wall ExtrudeGeometry centered in Z.
 */
function buildGableShapeGeometry(spanW, baseH, peakH, depth, brokenSide = 0, trackGeo) {
  const hw = spanW * 0.5;
  const shape = new THREE.Shape();
  shape.moveTo(-hw, 0);
  shape.lineTo(hw, 0);

  if (brokenSide === 1) {
    // Right slope sheared down into a jagged ruin
    shape.lineTo(hw, baseH * 0.42);
    shape.lineTo(hw * 0.58, baseH * 0.68);
    shape.lineTo(hw * 0.28, baseH * 0.55);
    shape.lineTo(-hw * 0.05, peakH * 0.92);
    shape.lineTo(-hw * 0.42, baseH + (peakH - baseH) * 0.58);
    shape.lineTo(-hw, baseH);
  } else if (brokenSide === -1) {
    // Left slope collapsed
    shape.lineTo(hw, baseH);
    shape.lineTo(hw * 0.42, baseH + (peakH - baseH) * 0.58);
    shape.lineTo(hw * 0.06, peakH * 0.9);
    shape.lineTo(-hw * 0.28, baseH * 0.56);
    shape.lineTo(-hw * 0.6, baseH * 0.72);
    shape.lineTo(-hw, baseH * 0.4);
  } else {
    shape.lineTo(hw, baseH);
    shape.lineTo(0, peakH);
    shape.lineTo(-hw, baseH);
  }
  shape.closePath();

  const geo = trackGeo(
    new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: false,
    })
  );
  geo.translate(0, 0, -depth * 0.5);
  applyBoxPlanarUVs(geo, 2.2);
  return geo;
}

/**
 * Builds a low-poly crumbling stepped stone wall segment along X (facing +Z / -Z).
 */
function buildRuinedWallSegmentGeometry(width, height, depth, seed, trackGeo) {
  const rng = mulberry32(seed);
  const hw = width * 0.5;
  const steps = Math.max(4, Math.round(width / 0.7));
  const shape = new THREE.Shape();
  shape.moveTo(-hw, 0);
  shape.lineTo(hw, 0);
  shape.lineTo(hw, height * (0.45 + rng() * 0.45));

  for (let i = steps - 1; i >= 0; i--) {
    const t = i / steps;
    const x = -hw + t * width;
    const notch = 0.42 + rng() * 0.58;
    shape.lineTo(x + (width / steps) * 0.12, height * notch);
    shape.lineTo(x, height * Math.max(0.32, notch - (rng() < 0.4 ? 0.18 : 0.0)));
  }

  shape.closePath();

  const geo = trackGeo(
    new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: true,
      bevelThickness: 0.025,
      bevelSize: 0.02,
      bevelSegments: 1,
    })
  );
  geo.translate(0, 0, -depth * 0.5);
  applyBoxPlanarUVs(geo, 2.0);
  return geo;
}

/**
 * Builds a high-quality low-poly PS2-style 3D chunk model for the Castle Town / ruined approach level.
 *
 * Variants (`options.variant`):
 * - `'full'` (default): full-width paved cobblestone road (`x` in `[-6.2, +6.2]`) lined with
 *   ruined medieval half-timber & stone houses, collapsed roofs, exposed rafters, rubble, and sconces.
 * - `'blocked'`: paved cobblestone main road with branching cobblestone side roads closed off on
 *   both left and right sides by barricades, sharpened spike palisades, collapsed masonry walls,
 *   rubble mounds, overturned timber cart, and ruined corner piers.
 *
 * Coordinate convention:
 * - Local origin `(0, 0, 0)` at center of chunk.
 * - Walkable cobblestone surface strictly at `y = 0.0`.
 * - Chunk extends along Z from `-length / 2` to `+length / 2` (`-6` to `+6`).
 */
const _townPaletteCache = new Map();

export function createCastleTownChunkModel(textures = {}, options = {}) {
  const root = new THREE.Group();
  const group = root;

  const variant = options.variant === 'blocked' ? 'blocked' : 'full';
  const length = options.length ?? CASTLE_TOWN_CHUNK.length;
  const width = options.width ?? CASTLE_TOWN_CHUNK.width;
  const roadHalfWidth = options.roadHalfWidth ?? CASTLE_TOWN_CHUNK.roadHalfWidth;
  const halfLen = length * 0.5;
  const halfTotalW = width * 0.5;
  const seed = (options.seed ?? (variant === 'blocked' ? 2027 : 1337)) >>> 0;
  const withBraziers = options.withBraziers ?? true;
  const rng = mulberry32(seed);

  const walkableHalfWidth =
    variant === 'blocked'
      ? Math.min(roadHalfWidth, CASTLE_TOWN_CHUNK.blockedWalkHalfWidth)
      : roadHalfWidth;

  const geometries = [];
  const materials = [];
  const extraTextures = [];
  const flames = [];
  const banners = [];
  const obstacles = [];

  const trackGeo = (g) => {
    geometries.push(g);
    return g;
  };
  const trackMat = (m) => {
    materials.push(m);
    return m;
  };
  const trackTex = (t) => {
    if (t) extraTextures.push(t);
    return t;
  };

  // --- Shared low-res PS2-style textures (cohesive with cityWallModel & castleGateModel) ---
  const baseStoneTex = textures.cityWallStone || textures.mossyRock;
  const stoneTex = trackTex(configureLowResTexture(baseStoneTex, 1, 1));
  const darkStoneTex = trackTex(configureLowResTexture(baseStoneTex, 1, 1));
  const woodTex = trackTex(configureLowResTexture(textures.woodIron || textures.treeBark, 1, 1));
  const ironTex = trackTex(configureLowResTexture(textures.rustedBlade, 1, 2));
  const bannerTex = trackTex(configureLowResTexture(textures.cloakCrimson, 1, 1));

  // Integer repeat along Z (4 tiles / 12m = 3m per tile) guarantees seamless chunk-to-chunk tiling
  const cobbleRepeatX = Math.max(4, Math.round(width / 3.0));
  const cobbleRepeatY = Math.max(2, Math.round(length / 3.0));
  const generatedCobble = createCobblestoneTexture(cobbleRepeatX, cobbleRepeatY);
  const cobbleTex = trackTex(
    generatedCobble || configureLowResTexture(baseStoneTex, cobbleRepeatX, cobbleRepeatY)
  );

  // Subtle flagstone runner strip texture for road edges / gutters
  const runnerTex = trackTex(
    generatedCobble
      ? cloneTiledTexture(generatedCobble, 1, cobbleRepeatY)
      : configureLowResTexture(baseStoneTex, 1, cobbleRepeatY)
  );

  // --- Material Palette (moody medieval stone, plaster, aged timber, dark slate) ---
  const roadMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: cobbleTex,
      color: new THREE.Color('#9a9ca0'),
      roughness: 0.92,
      metalness: 0.06,
    })
  );

  const curbMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: stoneTex,
      color: new THREE.Color('#8e8b84'),
      roughness: 0.88,
      metalness: 0.07,
    })
  );

  const sidewalkMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: runnerTex,
      color: new THREE.Color('#777672'),
      roughness: 0.94,
      metalness: 0.05,
    })
  );

  const wallMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: stoneTex,
      color: new THREE.Color('#b6b2aa'),
      roughness: 0.9,
      metalness: 0.06,
    })
  );

  const trimStoneMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: stoneTex,
      color: new THREE.Color('#98948c'),
      roughness: 0.86,
      metalness: 0.08,
    })
  );

  const darkStoneMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: darkStoneTex,
      color: new THREE.Color('#66625c'),
      roughness: 0.93,
      metalness: 0.06,
    })
  );

  const plasterMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: stoneTex,
      color: new THREE.Color('#8a8377'),
      roughness: 0.95,
      metalness: 0.02,
    })
  );

  const plasterAltMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: stoneTex,
      color: new THREE.Color('#7c7972'),
      roughness: 0.95,
      metalness: 0.02,
    })
  );

  const woodMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: woodTex,
      color: new THREE.Color('#4a372a'),
      roughness: 0.92,
      metalness: 0.03,
    })
  );

  const darkWoodMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: woodTex,
      color: new THREE.Color('#31251c'),
      roughness: 0.94,
      metalness: 0.03,
    })
  );

  const roofMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: darkStoneTex,
      color: new THREE.Color('#343a42'),
      roughness: 0.88,
      metalness: 0.08,
    })
  );

  const roofAltMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: darkStoneTex,
      color: new THREE.Color('#3f3b3a'),
      roughness: 0.9,
      metalness: 0.06,
    })
  );

  const recessMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x0b0b0e,
    })
  );

  const ironMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: ironTex,
      color: new THREE.Color('#383434'),
      roughness: 0.52,
      metalness: 0.72,
    })
  );

  const bannerMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: bannerTex,
      color: bannerTex ? new THREE.Color('#8e262c') : new THREE.Color('#6e191f'),
      roughness: 0.88,
      metalness: 0.04,
      side: THREE.DoubleSide,
    })
  );

  const flameMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xffc66e,
      transparent: true,
      opacity: 0.95,
    })
  );

  const emberMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xff7b29,
      transparent: true,
      opacity: 0.8,
    })
  );

  // --- Shared Prop Geometries ---
  const rubbleBlockGeo = trackGeo(new THREE.BoxGeometry(0.62, 0.34, 0.42));
  applyBoxPlanarUVs(rubbleBlockGeo, 1.5);
  const rubbleChunkGeo = trackGeo(new THREE.DodecahedronGeometry(0.24, 0));
  const stakeShaftGeo = trackGeo(new THREE.CylinderGeometry(0.04, 0.065, 1.38, 5));
  stakeShaftGeo.translate(0, 0.69, 0);
  const stakeTipGeo = trackGeo(new THREE.ConeGeometry(0.048, 0.32, 5));
  stakeTipGeo.translate(0, 1.52, 0);
  const crossBarGeo = trackGeo(new THREE.BoxGeometry(1.0, 0.09, 0.09));
  const beamGeo = trackGeo(new THREE.BoxGeometry(0.14, 0.14, 1.0));
  const barrelGeo = trackGeo(new THREE.CylinderGeometry(0.23, 0.21, 0.62, 8));
  const barrelHoopGeo = trackGeo(new THREE.CylinderGeometry(0.238, 0.238, 0.05, 8));
  const brazierBracketGeo = trackGeo(new THREE.BoxGeometry(0.10, 0.10, 0.44));
  const brazierBowlGeo = trackGeo(new THREE.CylinderGeometry(0.20, 0.11, 0.22, 10));
  const flameGeo = trackGeo(new THREE.ConeGeometry(0.12, 0.36, 8));
  const emberGeo = trackGeo(new THREE.SphereGeometry(0.10, 8, 6));
  const bannerGeo = trackGeo(buildTatteredBannerGeometry(0.88, 1.85));
  const bannerRodGeo = trackGeo(new THREE.CylinderGeometry(0.028, 0.028, 1.12, 6));

  // --- Helper builders ---
  const addShadowBox = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0, parent = root) => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    if (rx || ry || rz) mesh.rotation.set(rx, ry, rz);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };

  const addWallBrazier = (x, y, z, dirX, parent = root, phase = 0) => {
    if (!withBraziers) return;
    const sconce = new THREE.Group();
    sconce.position.set(x, y, z);
    // Orient bracket inward toward road (dirX = +1 on left side wall, -1 on right side wall)
    sconce.rotation.y = dirX > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;

    const bracket = new THREE.Mesh(brazierBracketGeo, ironMat);
    bracket.position.set(0, -0.05, 0.16);
    sconce.add(bracket);

    const bowl = new THREE.Mesh(brazierBowlGeo, ironMat);
    bowl.position.set(0, 0.09, 0.34);
    bowl.castShadow = true;
    sconce.add(bowl);

    const ember = new THREE.Mesh(emberGeo, emberMat);
    ember.scale.set(1.2, 0.55, 1.2);
    ember.position.set(0, 0.2, 0.34);
    sconce.add(ember);

    const flame = new THREE.Mesh(flameGeo, flameMat);
    flame.position.set(0, 0.35, 0.34);
    sconce.add(flame);
    flames.push({ flame, ember, phase });

    parent.add(sconce);
  };

  const addRubblePile = (x, z, spread = 1.0, count = 6, heightScale = 1.0, parent = root) => {
    const pile = new THREE.Group();
    pile.position.set(x, 0, z);

    for (let i = 0; i < count; i++) {
      const isBlock = i < Math.ceil(count * 0.45);
      const mesh = new THREE.Mesh(
        isBlock ? rubbleBlockGeo : rubbleChunkGeo,
        i % 3 === 0 ? darkStoneMat : i % 2 === 0 ? trimStoneMat : wallMat
      );
      const angle = rng() * Math.PI * 2;
      const dist = rng() * spread;
      const s = 0.65 + rng() * 0.72;
      if (isBlock) {
        mesh.scale.set(s * 0.95, s * 0.85 * heightScale, s * 0.9);
        mesh.position.set(
          Math.cos(angle) * dist * 0.75,
          0.14 * s * heightScale + (i > 1 && rng() > 0.55 ? 0.2 * heightScale : 0),
          Math.sin(angle) * dist * 0.75
        );
        mesh.rotation.set((rng() - 0.5) * 0.35, rng() * Math.PI, (rng() - 0.5) * 0.35);
      } else {
        mesh.scale.set(s * 1.15, s * 0.72 * heightScale, s);
        mesh.position.set(Math.cos(angle) * dist, 0.09 * s * heightScale, Math.sin(angle) * dist);
        mesh.rotation.set(rng() * 0.9, rng() * Math.PI * 2, rng() * 0.9);
      }
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      pile.add(mesh);
    }

    parent.add(pile);
    return pile;
  };

  const addBarrel = (x, z, tilted = false, parent = root) => {
    const g = new THREE.Group();
    g.position.set(x, tilted ? 0.22 : 0.31, z);
    if (tilted) {
      g.rotation.set(Math.PI * 0.47, rng() * Math.PI, 0.12);
    } else {
      g.rotation.y = rng() * Math.PI * 2;
    }
    const body = new THREE.Mesh(barrelGeo, woodMat);
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);
    for (const hy of [-0.18, 0.18]) {
      const hoop = new THREE.Mesh(barrelHoopGeo, ironMat);
      hoop.position.y = hy;
      g.add(hoop);
    }
    parent.add(g);
  };

  const addSpikeBarricade = (x, z, rotY, barLen, parent = root) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY;

    const stakeCount = Math.max(5, Math.round(barLen / 0.38));
    for (let i = 0; i < stakeCount; i++) {
      const u = stakeCount > 1 ? i / (stakeCount - 1) - 0.5 : 0;
      const sx = u * barLen;
      const hScale = 0.85 + rng() * 0.32;

      const stake = new THREE.Group();
      stake.position.set(sx, 0, (rng() - 0.5) * 0.08);
      stake.rotation.set(0.24 + rng() * 0.16, rng() * 0.35, (rng() - 0.5) * 0.1);
      stake.scale.set(1, hScale, 1);

      const shaft = new THREE.Mesh(stakeShaftGeo, i % 2 === 0 ? woodMat : darkWoodMat);
      shaft.castShadow = true;
      shaft.receiveShadow = true;
      stake.add(shaft);

      const tip = new THREE.Mesh(stakeTipGeo, darkWoodMat);
      tip.castShadow = true;
      stake.add(tip);

      g.add(stake);
    }

    for (const by of [0.42, 0.92]) {
      const bar = new THREE.Mesh(crossBarGeo, darkWoodMat);
      bar.scale.set(barLen + 0.25, 1, 1);
      bar.position.set(0, by, -0.02 + by * 0.2);
      bar.rotation.z = (rng() - 0.5) * 0.05;
      bar.castShadow = true;
      bar.receiveShadow = true;
      g.add(bar);
    }

    parent.add(g);
    return g;
  };

  /**
   * Builds a ruined medieval half-timber & stone town house facing the main road (`side = -1` left, `+1` right).
   */
  const addRuinedHouse = (side, zCenter, houseDepth, houseWidth, cfg = {}) => {
    const house = new THREE.Group();
    const inward = -side; // +1 for left houses (facing +X), -1 for right houses (facing -X)
    const frontX = side * (roadHalfWidth + 0.65);
    const centerX = frontX + side * (houseWidth * 0.5);
    house.position.set(centerX, 0, zCenter);

    const groundH = cfg.groundH ?? 2.35 + rng() * 0.45;
    const upperH = cfg.upperH ?? 2.15 + rng() * 0.55;
    const overhang = 0.24;
    const brokenSide = cfg.brokenSide ?? (rng() < 0.5 ? -1 : 1);
    const roofSlopeMat = cfg.altRoof ? roofAltMat : roofMat;
    const upperWallMat = cfg.altPlaster ? plasterAltMat : plasterMat;
    const hasBanner = Boolean(cfg.hasBanner);
    const hasBrazier = Boolean(cfg.hasBrazier);
    const hasChimney = cfg.hasChimney ?? rng() < 0.65;

    // 1. Dark stepped stone plinth / foundation
    const plinthGeo = trackGeo(new THREE.BoxGeometry(houseWidth + 0.26, 0.56, houseDepth + 0.22));
    applyBoxPlanarUVs(plinthGeo, 2.0);
    addShadowBox(plinthGeo, darkStoneMat, 0, 0.28, 0, 0, 0, 0, house);

    // 2. Ground floor masonry body
    const baseGeo = trackGeo(new THREE.BoxGeometry(houseWidth, groundH, houseDepth));
    applyBoxPlanarUVs(baseGeo, 2.2);
    addShadowBox(baseGeo, wallMat, 0, groundH * 0.5, 0, 0, 0, 0, house);

    // Corner ashlar quoins facing the street
    const quoinGeo = trackGeo(new THREE.BoxGeometry(0.32, 0.42, 0.34));
    applyBoxPlanarUVs(quoinGeo, 1.4);
    for (const cz of [-1, 1]) {
      for (let q = 0; q < Math.floor(groundH / 0.52); q++) {
        const qx = inward * (houseWidth * 0.5 - 0.06);
        const qy = 0.36 + q * 0.52;
        const qz = cz * (houseDepth * 0.5 - 0.06);
        addShadowBox(
          quoinGeo,
          q % 2 === 0 ? trimStoneMat : darkStoneMat,
          qx,
          qy,
          qz,
          0,
          0,
          0,
          house
        );
      }
    }

    // Recessed dark doorway facing the road
    const doorW = 1.05;
    const doorH = 1.72;
    const doorZ = (rng() - 0.5) * (houseDepth * 0.28);
    const faceX = inward * (houseWidth * 0.5);

    const doorRecessGeo = trackGeo(new THREE.BoxGeometry(0.14, doorH, doorW));
    const doorRecess = new THREE.Mesh(doorRecessGeo, recessMat);
    doorRecess.position.set(faceX + inward * 0.01, doorH * 0.5 + 0.04, doorZ);
    house.add(doorRecess);

    const doorLintelGeo = trackGeo(new THREE.BoxGeometry(0.24, 0.22, doorW + 0.38));
    applyBoxPlanarUVs(doorLintelGeo, 1.4);
    addShadowBox(doorLintelGeo, darkStoneMat, faceX + inward * 0.06, doorH + 0.14, doorZ, 0, 0, 0, house);

    const doorJambGeo = trackGeo(new THREE.BoxGeometry(0.22, doorH + 0.08, 0.18));
    applyBoxPlanarUVs(doorJambGeo, 1.4);
    for (const jz of [-1, 1]) {
      addShadowBox(
        doorJambGeo,
        trimStoneMat,
        faceX + inward * 0.05,
        doorH * 0.5 + 0.04,
        doorZ + jz * (doorW * 0.5 + 0.08),
        0,
        0,
        0,
        house
      );
    }

    // Crooked boarded plank across lower doorway (abandoned ruined feel)
    const plankGeo = trackGeo(new THREE.BoxGeometry(0.06, 0.14, doorW + 0.18));
    addShadowBox(
      plankGeo,
      woodMat,
      faceX + inward * 0.08,
      0.95,
      doorZ,
      0.18 * (rng() < 0.5 ? -1 : 1),
      0,
      0,
      house
    );

    // Timber jetty stringcourse & corbel brackets supporting the upper overhanging floor
    const jettyGeo = trackGeo(new THREE.BoxGeometry(houseWidth + overhang + 0.18, 0.22, houseDepth + 0.14));
    addShadowBox(
      jettyGeo,
      darkWoodMat,
      inward * (overhang * 0.5),
      groundH + 0.06,
      0,
      0,
      0,
      0,
      house
    );

    const corbelGeo = trackGeo(new THREE.BoxGeometry(0.28, 0.32, 0.16));
    const corbelCount = 4;
    for (let i = 0; i < corbelCount; i++) {
      const cz = -houseDepth * 0.42 + (i / (corbelCount - 1)) * houseDepth * 0.84;
      addShadowBox(
        corbelGeo,
        woodMat,
        faceX + inward * 0.12,
        groundH - 0.16,
        cz,
        0,
        0,
        inward * -0.18,
        house
      );
    }

    // 3. Upper floor overhanging half-timber body
    const upperW = houseWidth + overhang;
    const upperD = houseDepth + 0.06;
    const upperCenterX = inward * (overhang * 0.5);
    const upperY0 = groundH + 0.16;

    const upperGeo = trackGeo(new THREE.BoxGeometry(upperW, upperH, upperD));
    applyBoxPlanarUVs(upperGeo, 2.2);
    addShadowBox(upperGeo, upperWallMat, upperCenterX, upperY0 + upperH * 0.5, 0, 0, 0, 0, house);

    // Half-timber framing beams on the street-facing upper facade
    const uFaceX = upperCenterX + inward * (upperW * 0.5);
    const postGeo = trackGeo(new THREE.BoxGeometry(0.14, upperH + 0.08, 0.14));
    for (const pz of [-upperD * 0.48, -upperD * 0.16, upperD * 0.16, upperD * 0.48]) {
      addShadowBox(postGeo, darkWoodMat, uFaceX + inward * 0.03, upperY0 + upperH * 0.5, pz, 0, 0, 0, house);
    }
    const railGeo = trackGeo(new THREE.BoxGeometry(0.13, 0.14, upperD + 0.06));
    for (const ry of [0.1, upperH * 0.5, upperH - 0.06]) {
      addShadowBox(railGeo, darkWoodMat, uFaceX + inward * 0.03, upperY0 + ry, 0, 0, 0, 0, house);
    }
    // Diagonal bracing timbers
    const braceGeo = trackGeo(new THREE.BoxGeometry(0.1, 1.05, 0.1));
    for (const bz of [-1, 1]) {
      addShadowBox(
        braceGeo,
        woodMat,
        uFaceX + inward * 0.035,
        upperY0 + upperH * 0.28,
        bz * (upperD * 0.32),
        bz * 0.58,
        0,
        0,
        house
      );
    }

    // Dark recessed gothic/medieval windows on upper facade
    const winW = 0.68;
    const winH = 0.92;
    const winRecessGeo = trackGeo(new THREE.BoxGeometry(0.12, winH, winW));
    const winSillGeo = trackGeo(new THREE.BoxGeometry(0.22, 0.12, winW + 0.22));
    const winMullionGeo = trackGeo(new THREE.BoxGeometry(0.14, winH, 0.07));
    for (const wz of [-upperD * 0.32, upperD * 0.32]) {
      const wy = upperY0 + upperH * 0.56;
      const winRec = new THREE.Mesh(winRecessGeo, recessMat);
      winRec.position.set(uFaceX + inward * 0.015, wy, wz);
      house.add(winRec);
      addShadowBox(winSillGeo, darkStoneMat, uFaceX + inward * 0.06, wy - winH * 0.52, wz, 0, 0, 0, house);
      addShadowBox(winMullionGeo, woodMat, uFaceX + inward * 0.04, wy, wz, 0, 0, 0, house);
    }

    // 4. Ruined gable roof with broken side & exposed dark rafters
    const roofBaseY = upperY0 + upperH;
    const gablePeakH = 1.95 + rng() * 0.45;
    const wallThick = 0.32;

    // Front & back gable triangles (rotate so span runs along Z)
    for (const gz of [-1, 1]) {
      const gGeo = buildGableShapeGeometry(
        upperW + 0.08,
        0.18,
        gablePeakH,
        wallThick,
        gz === 1 ? brokenSide : 0,
        trackGeo
      );
      const gable = new THREE.Mesh(gGeo, gz === 1 ? upperWallMat : darkStoneMat);
      gable.position.set(upperCenterX, roofBaseY, gz * (upperD * 0.5 - wallThick * 0.5));
      gable.castShadow = true;
      gable.receiveShadow = true;
      house.add(gable);
    }

    // Ridge beam running along Z (slightly protruding at ruined end)
    const ridgeGeo = trackGeo(new THREE.BoxGeometry(0.18, 0.18, upperD + 0.52));
    addShadowBox(
      ridgeGeo,
      darkWoodMat,
      upperCenterX,
      roofBaseY + gablePeakH - 0.12,
      brokenSide * 0.12,
      0,
      0,
      brokenSide * 0.04,
      house
    );

    // Intact pitched roof slope (away from road or toward road depending on house)
    const slopeLen = Math.hypot(upperW * 0.5 + 0.35, gablePeakH);
    const slopeAngle = Math.atan2(gablePeakH, upperW * 0.5);
    const roofPanelGeo = trackGeo(new THREE.BoxGeometry(slopeLen, 0.14, upperD + 0.48));
    applyBoxPlanarUVs(roofPanelGeo, 1.8);

    // Far-side roof slope (mostly intact to give strong gothic silhouette)
    addShadowBox(
      roofPanelGeo,
      roofSlopeMat,
      upperCenterX + side * (upperW * 0.25 + 0.06),
      roofBaseY + gablePeakH * 0.5 + 0.02,
      0,
      0,
      0,
      -side * slopeAngle,
      house
    );

    // Street-facing roof slope: partially collapsed / ruined to expose wooden rafters
    const intactFrac = 0.52 + rng() * 0.18;
    const partialRoofGeo = trackGeo(
      new THREE.BoxGeometry(slopeLen, 0.14, upperD * intactFrac)
    );
    applyBoxPlanarUVs(partialRoofGeo, 1.8);
    const intactDir = brokenSide === 1 ? -1 : 1;
    addShadowBox(
      partialRoofGeo,
      roofSlopeMat,
      upperCenterX + inward * (upperW * 0.25 + 0.06),
      roofBaseY + gablePeakH * 0.5 + 0.02,
      intactDir * (upperD * (0.5 - intactFrac * 0.5) + 0.08),
      0,
      0,
      side * slopeAngle,
      house
    );

    // Exposed crooked timber rafters poking out where the roof collapsed
    const rafterCount = 4;
    const rafterGeo = trackGeo(new THREE.BoxGeometry(slopeLen * 0.92, 0.1, 0.11));
    for (let r = 0; r < rafterCount; r++) {
      const rz = -intactDir * (upperD * 0.42 - r * 0.55);
      addShadowBox(
        rafterGeo,
        r % 2 === 0 ? woodMat : darkWoodMat,
        upperCenterX + inward * (upperW * 0.23),
        roofBaseY + gablePeakH * 0.48 - (r % 2 === 0 ? 0.02 : 0.08),
        rz,
        (rng() - 0.5) * 0.08,
        0,
        side * (slopeAngle + (rng() - 0.5) * 0.1),
        house
      );
    }

    // Broken stone chimney stack rising above the far roof slope
    if (hasChimney) {
      const chH = 2.4 + rng() * 0.9;
      const chGeo = trackGeo(new THREE.BoxGeometry(0.82, chH, 0.88));
      applyBoxPlanarUVs(chGeo, 1.6);
      const cx = side * (houseWidth * 0.18);
      const cz = intactDir * (houseDepth * 0.22);
      addShadowBox(chGeo, darkStoneMat, cx, roofBaseY + chH * 0.46, cz, 0, 0, 0, house);
      const chCapGeo = trackGeo(new THREE.BoxGeometry(0.98, 0.16, 1.04));
      addShadowBox(chCapGeo, trimStoneMat, cx, roofBaseY + chH * 0.96, cz, 0, 0, 0, house);
    }

    // Wall brazier mounted beside doorway facing road
    if (hasBrazier) {
      addWallBrazier(
        faceX + inward * 0.04,
        2.05,
        doorZ + (doorZ > 0 ? -0.95 : 0.95),
        inward,
        house,
        zCenter * 0.5 + side * 1.4
      );
    }

    // Tattered crimson banner hanging from upper jetty
    if (hasBanner) {
      const anchor = new THREE.Group();
      anchor.position.set(uFaceX + inward * 0.16, upperY0 + upperH - 0.2, 0);
      anchor.rotation.y = inward > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;

      const rod = new THREE.Mesh(bannerRodGeo, ironMat);
      rod.rotation.z = Math.PI * 0.5;
      anchor.add(rod);

      const pivot = new THREE.Group();
      pivot.position.set(0, -0.02, 0.01);
      const cloth = new THREE.Mesh(bannerGeo, bannerMat);
      cloth.castShadow = true;
      pivot.add(cloth);
      anchor.add(pivot);

      banners.push({ pivot, phase: seed * 0.01 + side * 1.2 + zCenter * 0.4 });
      house.add(anchor);
    }

    root.add(house);
    return house;
  };

  // =========================================================================
  // 1. CONTINUOUS PAVED COBBLESTONE GROUND (seamless along Z across chunks)
  // =========================================================================
  const roadThickness = 0.4;
  const groundGeo = trackGeo(new THREE.BoxGeometry(width, roadThickness, length));
  const ground = new THREE.Mesh(groundGeo, roadMat);
  ground.position.set(0, -roadThickness * 0.5, 0);
  ground.receiveShadow = true;
  root.add(ground);

  // Subtle flagstone gutter / leading-line strips along the main road
  const gutterGeo = trackGeo(new THREE.BoxGeometry(0.42, 0.024, length));
  applyBoxPlanarUVs(gutterGeo, 1.8);
  for (const side of [-1, 1]) {
    const gutter = new THREE.Mesh(gutterGeo, darkStoneMat);
    gutter.position.set(side * (roadHalfWidth - 0.36), 0.012, 0);
    gutter.receiveShadow = true;
    root.add(gutter);
  }

  // Subtle central crown flagstones for readable avenue composition
  const crownGeo = trackGeo(new THREE.BoxGeometry(1.55, 0.016, length));
  applyBoxPlanarUVs(crownGeo, 2.1);
  const crown = new THREE.Mesh(crownGeo, sidewalkMat);
  crown.position.set(0, 0.008, 0);
  crown.receiveShadow = true;
  root.add(crown);

  // =========================================================================
  // 2. VARIANT 1: FULL-WIDTH ROAD WITH RUINED MEDIEVAL HOUSES ON BOTH SIDES
  // =========================================================================
  if (variant === 'full') {
    // Continuous stone curbs & narrow raised stone aprons outside x = ±roadHalfWidth
    const apronW = halfTotalW - roadHalfWidth;
    const apronGeo = trackGeo(new THREE.BoxGeometry(apronW, 0.14, length));
    applyBoxPlanarUVs(apronGeo, 2.1);
    const curbGeo = trackGeo(new THREE.BoxGeometry(0.38, 0.19, length));
    applyBoxPlanarUVs(curbGeo, 1.5);

    for (const side of [-1, 1]) {
      const curb = new THREE.Mesh(curbGeo, curbMat);
      curb.position.set(side * (roadHalfWidth + 0.19), 0.095, 0);
      curb.castShadow = true;
      curb.receiveShadow = true;
      root.add(curb);

      const apron = new THREE.Mesh(apronGeo, sidewalkMat);
      apron.position.set(side * (roadHalfWidth + apronW * 0.5 + 0.34), 0.07, 0);
      apron.receiveShadow = true;
      root.add(apron);

      // 2 ruined medieval houses per side separated by a dark narrow alley
      const h1Depth = 4.9 + rng() * 0.4;
      const h2Depth = 4.7 + rng() * 0.5;
      const h1Width = 5.6 + rng() * 1.1;
      const h2Width = 5.4 + rng() * 1.2;

      addRuinedHouse(side, -3.1, h1Depth, h1Width, {
        groundH: 2.35 + rng() * 0.35,
        upperH: 2.15 + rng() * 0.55,
        brokenSide: side === -1 ? 1 : -1,
        altRoof: rng() < 0.45,
        altPlaster: rng() < 0.5,
        hasBrazier: side === -1,
        hasBanner: side === 1 && rng() < 0.75,
        hasChimney: true,
      });

      addRuinedHouse(side, 3.15, h2Depth, h2Width, {
        groundH: 2.15 + rng() * 0.4,
        upperH: 1.95 + rng() * 0.5,
        brokenSide: side === -1 ? -1 : 1,
        altRoof: rng() < 0.55,
        altPlaster: rng() < 0.45,
        hasBrazier: side === 1,
        hasBanner: side === -1 && rng() < 0.65,
        hasChimney: rng() < 0.65,
      });

      // Low crumbling courtyard wall closing the narrow alley between the 2 houses
      const alleyWallGeo = buildRuinedWallSegmentGeometry(2.6, 2.2, 0.55, seed + side * 41, trackGeo);
      const alleyWall = new THREE.Mesh(alleyWallGeo, darkStoneMat);
      alleyWall.rotation.y = Math.PI * 0.5;
      alleyWall.position.set(side * (roadHalfWidth + 1.55), 0, 0.05);
      alleyWall.castShadow = true;
      alleyWall.receiveShadow = true;
      root.add(alleyWall);

      // Edge rubble & weathered barrels tucked cleanly behind the curb (never blocking x ∈ [-6.2, 6.2])
      addRubblePile(side * (roadHalfWidth + 0.52), (rng() - 0.5) * 1.4, 0.65, 6, 0.9);
      addBarrel(side * (roadHalfWidth + 0.55), -0.6 + rng() * 0.4, rng() < 0.35);
      if (rng() < 0.7) {
        addBarrel(side * (roadHalfWidth + 0.62), 0.1 + rng() * 0.4, false);
      }

      // Fallen crooked roof beam on the apron
      const fallenBeam = new THREE.Mesh(beamGeo, darkWoodMat);
      fallenBeam.scale.set(1, 1, 2.2);
      fallenBeam.position.set(side * (roadHalfWidth + 0.58), 0.09, -4.4 + rng() * 1.2);
      fallenBeam.rotation.set(0.04, side * 0.32, 0.06);
      fallenBeam.castShadow = true;
      fallenBeam.receiveShadow = true;
      root.add(fallenBeam);
    }
  } else {
    // =========================================================================
    // 3. VARIANT 2: BLOCKED SIDE ROADS WITH BARRICADES, RUBBLE & RUINED WALLS
    // =========================================================================
    const sideRoadHalfZ = 2.85; // 5.7m wide branching cobblestone side streets
    const cornerLenZ = halfLen - sideRoadHalfZ; // 3.15m corner piers/walls on north & south edges
    const cornerCenterZ = sideRoadHalfZ + cornerLenZ * 0.5;

    const sideCurbGeo = trackGeo(new THREE.BoxGeometry(halfTotalW - roadHalfWidth, 0.19, 0.38));
    applyBoxPlanarUVs(sideCurbGeo, 1.5);
    const cornerApronGeo = trackGeo(new THREE.BoxGeometry(halfTotalW - roadHalfWidth + 1.1, 0.14, cornerLenZ));
    applyBoxPlanarUVs(cornerApronGeo, 2.0);
    const cornerCurbGeo = trackGeo(new THREE.BoxGeometry(0.38, 0.19, cornerLenZ));
    applyBoxPlanarUVs(cornerCurbGeo, 1.5);
    const pierGeo = trackGeo(new THREE.BoxGeometry(1.45, 3.65, 1.45));
    applyBoxPlanarUVs(pierGeo, 2.0);
    const pierBaseGeo = trackGeo(new THREE.BoxGeometry(1.72, 0.52, 1.72));
    applyBoxPlanarUVs(pierBaseGeo, 1.8);
    const pierCapGeo = trackGeo(new THREE.BoxGeometry(1.66, 0.24, 1.66));
    applyBoxPlanarUVs(pierCapGeo, 1.6);

    for (const side of [-1, 1]) {
      const inward = -side;

      // Curbs turning outward along the north & south edges of the blocked side road
      for (const zDir of [-1, 1]) {
        const zEdge = zDir * (sideRoadHalfZ + 0.19);
        const turnCurb = new THREE.Mesh(sideCurbGeo, curbMat);
        turnCurb.position.set(side * (roadHalfWidth + (halfTotalW - roadHalfWidth) * 0.5), 0.095, zEdge);
        turnCurb.castShadow = true;
        turnCurb.receiveShadow = true;
        root.add(turnCurb);

        // Raised corner sidewalk slab flanking the side street mouth
        const cApron = new THREE.Mesh(cornerApronGeo, sidewalkMat);
        cApron.position.set(
          side * (roadHalfWidth - 0.55 + (halfTotalW - roadHalfWidth + 1.1) * 0.5),
          0.07,
          zDir * cornerCenterZ
        );
        cApron.receiveShadow = true;
        root.add(cApron);

        const cCurb = new THREE.Mesh(cornerCurbGeo, curbMat);
        cCurb.position.set(side * (roadHalfWidth - 0.55), 0.095, zDir * cornerCenterZ);
        cCurb.castShadow = true;
        cCurb.receiveShadow = true;
        root.add(cCurb);

        // Massive ruined corner gate pier framing the side-road entrance
        const pierX = side * 5.65;
        const pierZ = zDir * 3.55;
        const pierH = zDir === -1 ? 1.0 : 0.86;
        const pier = new THREE.Mesh(pierGeo, wallMat);
        pier.scale.set(1, pierH, 1);
        pier.position.set(pierX, 3.65 * pierH * 0.5, pierZ);
        pier.castShadow = true;
        pier.receiveShadow = true;
        root.add(pier);

        addShadowBox(pierBaseGeo, darkStoneMat, pierX, 0.26, pierZ);
        addShadowBox(pierCapGeo, trimStoneMat, pierX, 3.65 * pierH + 0.08, pierZ);

        // Register solid obstacle hint for corner pier
        obstacles.push({ x: pierX, z: pierZ, radius: 0.9, kind: 'pier' });

        // Warm flickering iron brazier on north corner pier facing the main road
        if (zDir === -1) {
          addWallBrazier(
            pierX + inward * 0.72,
            2.22,
            pierZ,
            inward,
            root,
            side * 1.7 + zDir * 0.5
          );
        }

        // Ruined masonry wall extending outward behind the corner pier (sealing the corner)
        const flankWallGeo = buildRuinedWallSegmentGeometry(
          8.6,
          3.4 + rng() * 0.9,
          0.95,
          seed + side * 73 + zDir * 19,
          trackGeo
        );
        const flankWall = new THREE.Mesh(flankWallGeo, zDir === -1 ? wallMat : trimStoneMat);
        flankWall.position.set(side * (roadHalfWidth + 4.3), 0, zDir * 3.95);
        flankWall.castShadow = true;
        flankWall.receiveShadow = true;
        root.add(flankWall);

        // Low ruined wing wall running toward chunk north/south seam for clean continuity
        const wingWallGeo = buildRuinedWallSegmentGeometry(
          2.2,
          2.3 + rng() * 0.6,
          0.85,
          seed + side * 101 + zDir * 29,
          trackGeo
        );
        const wingWall = new THREE.Mesh(wingWallGeo, darkStoneMat);
        wingWall.rotation.y = Math.PI * 0.5;
        wingWall.position.set(side * 5.85, 0, zDir * 5.0);
        wingWall.castShadow = true;
        wingWall.receiveShadow = true;
        root.add(wingWall);
      }

      // --- Main Side-Road Barricade Sealing the Opening (|x| ≈ 5.15 to 7.8) ---
      // 1) Collapsed jagged stone barrier wall spanning partway across the side street
      const blockWallGeo = buildRuinedWallSegmentGeometry(
        5.8,
        2.05 + rng() * 0.4,
        0.92,
        seed + side * 151,
        trackGeo
      );
      const blockWall = new THREE.Mesh(blockWallGeo, darkStoneMat);
      blockWall.rotation.y = Math.PI * 0.5;
      blockWall.position.set(side * 6.55, 0, (rng() - 0.5) * 0.25);
      blockWall.castShadow = true;
      blockWall.receiveShadow = true;
      root.add(blockWall);

      // 2) Heavy sharpened wooden spike palisade angled slightly outward across the opening
      addSpikeBarricade(
        side * 5.42,
        side * 0.35,
        inward > 0 ? Math.PI * 0.5 : -Math.PI * 0.5,
        5.1
      );

      // Crossed diagonal timber beams bracing the front of the barricade
      for (const bz of [-1.45, 1.35]) {
        const brace = new THREE.Mesh(beamGeo, darkWoodMat);
        brace.scale.set(1.15, 1.15, 2.35);
        brace.position.set(side * 5.12, 0.78, bz);
        brace.rotation.set(side * 0.55, (bz > 0 ? 1 : -1) * 0.28, 0.12);
        brace.castShadow = true;
        brace.receiveShadow = true;
        root.add(brace);
      }

      // 3) Massive rubble mound spilling to the inner barricade edge
      addRubblePile(side * 5.55, -1.65, 1.05, 9, 1.25);
      addRubblePile(side * 5.65, 1.55, 1.0, 8, 1.15);
      addRubblePile(side * 7.6, 0.0, 1.4, 10, 1.35);

      // Overturned broken handcart / barrel cluster wedged at the barricade
      addBarrel(side * 5.25, side === -1 ? 1.95 : -1.9, true);
      addBarrel(side * 5.15, side === -1 ? 1.28 : -1.25, false);

      if (side === -1) {
        // Simple low-poly overturned cart frame + spoked wheel leaning on the left barricade
        const cart = new THREE.Group();
        cart.position.set(side * 5.6, 0.62, 0.15);
        cart.rotation.set(0.18, 0.16, 0.55);
        const bedGeo = trackGeo(new THREE.BoxGeometry(1.1, 0.14, 1.75));
        addShadowBox(bedGeo, woodMat, 0, 0, 0, 0, 0, 0, cart);
        const sideRailGeo = trackGeo(new THREE.BoxGeometry(0.1, 0.42, 1.75));
        addShadowBox(sideRailGeo, darkWoodMat, -0.5, 0.26, 0, 0, 0, 0, cart);
        addShadowBox(sideRailGeo, darkWoodMat, 0.5, 0.26, 0, 0, 0, 0, cart);
        const wheelGeo = trackGeo(new THREE.CylinderGeometry(0.46, 0.46, 0.12, 10));
        const wheel = new THREE.Mesh(wheelGeo, darkWoodMat);
        wheel.rotation.z = Math.PI * 0.5;
        wheel.position.set(0.62, -0.1, 0.1);
        wheel.castShadow = true;
        cart.add(wheel);
        root.add(cart);
      }

      // 4) Rear ruined town wall silhouette behind the blocked street so fog reveals gothic depth
      const rearRuinsGeo = buildRuinedWallSegmentGeometry(
        6.4,
        4.2 + rng() * 0.9,
        1.1,
        seed + side * 211,
        trackGeo
      );
      const rearRuins = new THREE.Mesh(rearRuinsGeo, wallMat);
      rearRuins.rotation.y = Math.PI * 0.5;
      rearRuins.position.set(side * 12.6, 0, 0);
      rearRuins.castShadow = true;
      rearRuins.receiveShadow = true;
      root.add(rearRuins);

      // Register barricade collision hints along the blocked mouth (leaves x ∈ [-4.6, 4.6] open)
      for (const oz of [-2.2, -0.75, 0.75, 2.2]) {
        obstacles.push({ x: side * 5.35, z: oz, radius: 0.72, kind: 'barricade' });
      }
    }
  }

  function update(time = 0) {
    for (const f of flames) {
      const flicker =
        Math.sin(time * 9.5 + f.phase) * 0.1 +
        Math.sin(time * 16.4 + f.phase * 2) * 0.06;
      f.flame.scale.set(1 + flicker * 0.6, 1 + flicker * 1.4, 1 + flicker * 0.6);
      f.flame.rotation.z = flicker * 0.32;
      f.ember.scale.set(1.2 + flicker * 0.25, 0.55, 1.2 + flicker * 0.25);
    }

    for (const b of banners) {
      b.pivot.rotation.x =
        0.04 + Math.sin(time * 1.85 + b.phase) * 0.06 + Math.sin(time * 3.6 + b.phase) * 0.025;
      b.pivot.rotation.z = Math.sin(time * 1.25 + b.phase * 1.3) * 0.018;
    }
  }

  function dispose() {
    for (const g of geometries) g.dispose();
    for (const m of materials) m.dispose();
    for (const t of extraTextures) t.dispose();
  }

  return {
    root,
    group,
    variant,
    length,
    width,
    roadHalfWidth,
    walkableHalfWidth,
    obstacles,
    update,
    dispose,
  };
}

/** Convenience factory for Variant 1: full-width paved road lined with ruined medieval houses. */
export function createCastleTownFullChunk(textures = {}, options = {}) {
  return createCastleTownChunkModel(textures, { ...options, variant: 'full' });
}

/** Convenience factory for Variant 2: paved main road with blocked side streets/barricades. */
export function createCastleTownBlockedChunk(textures = {}, options = {}) {
  return createCastleTownChunkModel(textures, { ...options, variant: 'blocked' });
}
