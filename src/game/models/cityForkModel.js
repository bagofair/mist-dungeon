import * as THREE from 'three';
import { cloneTiledTexture } from '../textures.js';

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
 * Recomputes world-scaled box-projected UVs so stone masonry and slate tiles
 * repeat evenly across walls, gables, plinths, and beveled extrusions.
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
 * Seamless 128x128 PS2-style cobblestone texture matching `castleTownModel.js`
 * (used only when `options.showGround === true`).
 */
function createCobblestoneTexture(repeatX = 1, repeatY = 1) {
  if (typeof document === 'undefined') return null;

  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#1b1d1f';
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
      const gap = 2;
      const jitterX = (rng() - 0.5) * 2.2;
      const w = colW - gap - 0.5 + (rng() - 0.5) * 1.4;
      const h = rowH - gap - 0.3;
      const x = (c * colW + offset + jitterX + size) % size;

      const base = 76 + Math.floor(rng() * 34);
      const warm = Math.floor((rng() - 0.5) * 10);
      const moss = rng() < 0.2 ? 6 : 0;
      const sr = Math.max(40, Math.min(138, base + warm - moss));
      const sg = Math.max(42, Math.min(142, base + Math.floor(warm * 0.4) + moss));
      const sb = Math.max(42, Math.min(140, base - Math.floor(warm * 0.5) - Math.floor(moss * 0.5)));

      drawWrappedRect(x + 1, y + 1, w, h, `rgb(${sr},${sg},${sb})`);
      drawWrappedRect(x + 1, y + 1, w - 1, 2, 'rgba(176,180,178,0.22)');
      drawWrappedRect(x + 1, y + 1, 2, h - 1, 'rgba(168,172,170,0.16)');
      drawWrappedRect(x + 1, y + h - 1, w, 2, 'rgba(12,13,16,0.34)');
      drawWrappedRect(x + w - 1, y + 1, 2, h, 'rgba(12,13,16,0.26)');

      if (rng() < 0.28) {
        const cx = x + 4 + rng() * Math.max(4, w - 10);
        const cy = y + 3 + rng() * Math.max(2, h - 8);
        drawWrappedRect(cx, cy, 4 + rng() * 5, 1, 'rgba(18,20,22,0.45)');
      }
    }
  }

  for (let i = 0; i < 48; i++) {
    const mx = rng() * size;
    const my = Math.floor(rng() * rows) * rowH + (rng() - 0.5) * 2;
    const mw = 2 + Math.floor(rng() * 6);
    const mh = 1 + (rng() > 0.65 ? 1 : 0);
    drawWrappedRect(mx, my, mw, mh, `rgba(54,74,48,${(0.28 + rng() * 0.3).toFixed(2)})`);
  }

  for (let i = 0; i < 180; i++) {
    const gx = rng() * size;
    const gy = rng() * size;
    const light = rng() > 0.52;
    drawWrappedRect(
      gx,
      gy,
      2,
      1,
      light ? 'rgba(155,160,156,0.14)' : 'rgba(12,13,15,0.22)'
    );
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
 * Low-poly tattered crimson banner pivoted at y = 0 (top iron rod) for wind sway.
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
 * Builds a triangular/jagged ruined gable ExtrudeGeometry centered in Z.
 */
function buildGableShapeGeometry(spanW, baseH, peakH, depth, brokenSide = 0, trackGeo) {
  const hw = spanW * 0.5;
  const shape = new THREE.Shape();
  shape.moveTo(-hw, 0);
  shape.lineTo(hw, 0);

  if (brokenSide === 1) {
    shape.lineTo(hw, baseH * 0.44);
    shape.lineTo(hw * 0.6, baseH * 0.72);
    shape.lineTo(hw * 0.28, baseH * 0.58);
    shape.lineTo(-hw * 0.04, peakH * 0.92);
    shape.lineTo(-hw * 0.44, baseH + (peakH - baseH) * 0.56);
    shape.lineTo(-hw, baseH);
  } else if (brokenSide === -1) {
    shape.lineTo(hw, baseH);
    shape.lineTo(hw * 0.44, baseH + (peakH - baseH) * 0.56);
    shape.lineTo(hw * 0.05, peakH * 0.9);
    shape.lineTo(-hw * 0.28, baseH * 0.58);
    shape.lineTo(-hw * 0.6, baseH * 0.72);
    shape.lineTo(-hw, baseH * 0.42);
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
 * Builds a crumbling stepped stone wall segment along X (facing +Z / -Z),
 * optionally tapering lower from left (`startFrac`) to right (`endFrac`).
 */
function buildRuinedWallSegmentGeometry(
  width,
  height,
  depth,
  seed,
  trackGeo,
  startFrac = 1.0,
  endFrac = 0.52
) {
  const rng = mulberry32(seed);
  const hw = width * 0.5;
  const steps = Math.max(5, Math.round(width / 0.75));
  const shape = new THREE.Shape();
  shape.moveTo(-hw, 0);
  shape.lineTo(hw, 0);
  shape.lineTo(hw, height * endFrac * (0.72 + rng() * 0.28));

  for (let i = steps - 1; i >= 0; i--) {
    const t = i / steps;
    const x = -hw + t * width;
    const taper = startFrac + (endFrac - startFrac) * t;
    const notch = Math.max(0.22, taper * (0.58 + rng() * 0.42));
    shape.lineTo(x + (width / steps) * 0.14, height * notch);
    shape.lineTo(x, height * Math.max(0.18, notch - (rng() < 0.45 ? 0.16 : 0.0)));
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
 * Evaluates a point along a pointed gothic arch cutout.
 */
function sampleGothicArchPoint(halfWidth, springY, archRise, side, t) {
  const angle = t * (Math.PI / 2);
  return {
    x: side * halfWidth * Math.pow(Math.cos(angle), 0.92),
    y: springY + archRise * Math.pow(Math.sin(angle), 0.88),
  };
}

/**
 * Inside City (`castle_town`) forked road divider model:
 * a ruined medieval half-timber & ashlar building block standing between the
 * left and right cobblestone lanes (centered at `x = ±4.5`), tapering north
 * into a broken annex wing and crumbling courtyard wall.
 *
 * Coordinate convention:
 * - Centered at `(0, 0, 0)`, ground/plinth base at `y = 0.0`.
 * - Extends along Z from `-length / 2` (`wideMinZ`) to `+length / 2` (`wideMaxZ`).
 * - Main facade faces south (`+Z`) toward the approaching player.
 */
export function createCityForkModel(textures = {}, options = {}) {
  const root = new THREE.Group();
  const group = root;

  const length = options.length ?? 28.5;
  const halfLen = length * 0.5;
  const width = Math.min(4.4, Math.max(3.6, options.width ?? 4.2));
  const halfW = width * 0.5;
  const showGround = options.showGround ?? false;
  const showBrazier = options.showBrazier ?? true;
  const showBanner = options.showBanner ?? true;
  const seed = (options.seed ?? 4099) >>> 0;
  const rng = mulberry32(seed);

  const geometries = [];
  const materials = [];
  const extraTextures = [];
  const flames = [];
  const lights = [];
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

  // --- Shared low-res PS2 textures matching castleTownModel & cityWallModel ---
  const baseStoneTex = textures.cityWallStone || textures.mossyRock;
  const stoneTex = trackTex(configureLowResTexture(baseStoneTex, 1, 1));
  const darkStoneTex = trackTex(configureLowResTexture(baseStoneTex, 1, 1));
  const woodTex = trackTex(configureLowResTexture(textures.woodIron || textures.treeBark, 1, 1));
  const ironTex = trackTex(configureLowResTexture(textures.rustedBlade, 1, 2));
  const bannerTex = trackTex(configureLowResTexture(textures.cloakCrimson, 1, 1));

  // --- Material Palette (matches castleTownModel.js) ---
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

  const recessMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x0a0a0d,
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
      opacity: 0.82,
    })
  );

  // --- Shared Prop Geometries ---
  const rubbleBlockGeo = trackGeo(new THREE.BoxGeometry(0.54, 0.3, 0.38));
  applyBoxPlanarUVs(rubbleBlockGeo, 1.4);
  const rubbleChunkGeo = trackGeo(new THREE.DodecahedronGeometry(0.21, 0));
  const beamGeo = trackGeo(new THREE.BoxGeometry(0.13, 0.13, 1.0));
  const barrelGeo = trackGeo(new THREE.CylinderGeometry(0.22, 0.2, 0.58, 8));
  const barrelHoopGeo = trackGeo(new THREE.CylinderGeometry(0.228, 0.228, 0.045, 8));
  const quoinGeo = trackGeo(new THREE.BoxGeometry(0.3, 0.4, 0.3));
  applyBoxPlanarUVs(quoinGeo, 1.4);
  const brazierBracketGeo = trackGeo(new THREE.BoxGeometry(0.09, 0.09, 0.38));
  const brazierBowlGeo = trackGeo(new THREE.CylinderGeometry(0.18, 0.1, 0.2, 10));
  const flameGeo = trackGeo(new THREE.ConeGeometry(0.11, 0.34, 8));
  const emberGeo = trackGeo(new THREE.SphereGeometry(0.09, 8, 6));
  const bannerGeo = trackGeo(buildTatteredBannerGeometry(0.76, 1.55));
  const bannerRodGeo = trackGeo(new THREE.CylinderGeometry(0.026, 0.026, 0.98, 6));

  const addShadowBox = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0, parent = root) => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    if (rx || ry || rz) mesh.rotation.set(rx, ry, rz);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };

  const addWallBrazier = (x, y, z, rotY = 0, parent = root, phase = 0, withLight = false) => {
    if (!showBrazier) return;
    const sconce = new THREE.Group();
    sconce.position.set(x, y, z);
    sconce.rotation.y = rotY;

    const bracket = new THREE.Mesh(brazierBracketGeo, ironMat);
    bracket.position.set(0, -0.04, 0.15);
    sconce.add(bracket);

    const bowl = new THREE.Mesh(brazierBowlGeo, ironMat);
    bowl.position.set(0, 0.08, 0.31);
    bowl.castShadow = true;
    sconce.add(bowl);

    const ember = new THREE.Mesh(emberGeo, emberMat);
    ember.scale.set(1.2, 0.55, 1.2);
    ember.position.set(0, 0.19, 0.31);
    sconce.add(ember);

    const flame = new THREE.Mesh(flameGeo, flameMat);
    flame.position.set(0, 0.33, 0.31);
    sconce.add(flame);

    let light = null;
    if (withLight) {
      light = new THREE.PointLight(0xffa44a, 2.1, 7.5, 2);
      light.position.set(0, 0.55, 0.42);
      sconce.add(light);
      lights.push({ light, baseIntensity: 2.1, phase });
    }

    flames.push({ flame, ember, phase });
    parent.add(sconce);
  };

  const addRubbleCluster = (x, z, spreadX = 0.55, spreadZ = 0.55, count = 5, heightScale = 0.9) => {
    const pile = new THREE.Group();
    pile.position.set(x, 0, z);
    const maxAbsX = halfW + 0.36; // Keep forked lanes at x = ±4.5 completely clear

    for (let i = 0; i < count; i++) {
      const isBlock = i < Math.ceil(count * 0.48);
      const mesh = new THREE.Mesh(
        isBlock ? rubbleBlockGeo : rubbleChunkGeo,
        i % 3 === 0 ? darkStoneMat : i % 2 === 0 ? trimStoneMat : wallMat
      );
      const ox = (rng() - 0.5) * 2 * spreadX;
      const oz = (rng() - 0.5) * 2 * spreadZ;
      const clampedOx = Math.max(-maxAbsX - x, Math.min(maxAbsX - x, ox));
      const s = 0.55 + rng() * 0.6;

      if (isBlock) {
        mesh.scale.set(s * 0.92, s * 0.78 * heightScale, s * 0.88);
        mesh.position.set(
          clampedOx,
          0.11 * s * heightScale + (i > 1 && rng() > 0.62 ? 0.14 * heightScale : 0),
          oz
        );
        mesh.rotation.set((rng() - 0.5) * 0.28, rng() * Math.PI, (rng() - 0.5) * 0.28);
      } else {
        mesh.scale.set(s * 1.1, s * 0.65 * heightScale, s * 0.95);
        mesh.position.set(clampedOx, 0.075 * s * heightScale, oz);
        mesh.rotation.set(rng() * 0.8, rng() * Math.PI * 2, rng() * 0.8);
      }
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      pile.add(mesh);
    }

    root.add(pile);
  };

  const addBarrel = (x, z, tilted = false) => {
    const g = new THREE.Group();
    g.position.set(x, tilted ? 0.2 : 0.29, z);
    if (tilted) {
      g.rotation.set(Math.PI * 0.47, rng() * Math.PI, 0.14);
    } else {
      g.rotation.y = rng() * Math.PI * 2;
    }
    const body = new THREE.Mesh(barrelGeo, woodMat);
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);
    for (const hy of [-0.17, 0.17]) {
      const hoop = new THREE.Mesh(barrelHoopGeo, ironMat);
      hoop.position.y = hy;
      g.add(hoop);
    }
    root.add(g);
  };

  const addShutteredWindow = (parent, x, y, z, rotY, winW = 0.64, winH = 0.88, crooked = true) => {
    const win = new THREE.Group();
    win.position.set(x, y, z);
    win.rotation.y = rotY;

    const recessGeo = trackGeo(new THREE.BoxGeometry(winW, winH, 0.12));
    const recess = new THREE.Mesh(recessGeo, recessMat);
    win.add(recess);

    const sillGeo = trackGeo(new THREE.BoxGeometry(winW + 0.22, 0.11, 0.2));
    applyBoxPlanarUVs(sillGeo, 1.2);
    addShadowBox(sillGeo, darkStoneMat, 0, -winH * 0.52, 0.05, 0, 0, 0, win);

    const lintelGeo = trackGeo(new THREE.BoxGeometry(winW + 0.24, 0.14, 0.18));
    applyBoxPlanarUVs(lintelGeo, 1.2);
    addShadowBox(lintelGeo, trimStoneMat, 0, winH * 0.54, 0.04, 0, 0, 0, win);

    const mullionGeo = trackGeo(new THREE.BoxGeometry(0.06, winH, 0.13));
    addShadowBox(mullionGeo, darkWoodMat, 0, 0, 0.02, 0, 0, 0, win);

    const shutterGeo = trackGeo(new THREE.BoxGeometry(winW * 0.44, winH * 0.96, 0.05));
    for (const side of [-1, 1]) {
      const tilt = crooked && side === 1 ? -0.14 : 0;
      const swing = side * (crooked && side === -1 ? 0.35 : 0.18);
      addShadowBox(
        shutterGeo,
        side === -1 ? woodMat : darkWoodMat,
        side * (winW * 0.5 + winW * 0.2),
        tilt * 0.18,
        0.09,
        0,
        swing,
        tilt,
        win
      );
    }

    parent.add(win);
  };

  // =========================================================================
  // 0. OPTIONAL COBBLESTONE GROUND BASE (for sandbox preview; off in-game)
  // =========================================================================
  if (showGround) {
    const groundW = 19.2;
    const groundL = length + 4.0;
    const roadThickness = 0.36;

    const repeatX = Math.max(4, Math.round(groundW / 3.0));
    const repeatY = Math.max(4, Math.round(groundL / 3.0));
    const generatedCobble = createCobblestoneTexture(repeatX, repeatY);
    const cobbleTex = trackTex(
      generatedCobble || configureLowResTexture(baseStoneTex, repeatX, repeatY)
    );
    const runnerTex = trackTex(
      generatedCobble
        ? cloneTiledTexture(generatedCobble, 1, repeatY)
        : configureLowResTexture(baseStoneTex, 1, repeatY)
    );

    const roadMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: cobbleTex,
        color: new THREE.Color('#9a9ca0'),
        roughness: 0.92,
        metalness: 0.06,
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
    const curbMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: stoneTex,
        color: new THREE.Color('#8e8b84'),
        roughness: 0.88,
        metalness: 0.07,
      })
    );

    const groundGeo = trackGeo(new THREE.BoxGeometry(groundW, roadThickness, groundL));
    const ground = new THREE.Mesh(groundGeo, roadMat);
    ground.position.set(0, -roadThickness * 0.5, 0);
    ground.receiveShadow = true;
    root.add(ground);

    // Outer curbs framing the widened forked road (x = ±8.4)
    const outerCurbGeo = trackGeo(new THREE.BoxGeometry(0.42, 0.2, groundL));
    applyBoxPlanarUVs(outerCurbGeo, 1.8);
    const gutterGeo = trackGeo(new THREE.BoxGeometry(0.36, 0.022, groundL));
    applyBoxPlanarUVs(gutterGeo, 1.8);
    const laneCrownGeo = trackGeo(new THREE.BoxGeometry(1.4, 0.014, groundL));
    applyBoxPlanarUVs(laneCrownGeo, 2.0);

    for (const side of [-1, 1]) {
      const curb = new THREE.Mesh(outerCurbGeo, curbMat);
      curb.position.set(side * 8.6, 0.1, 0);
      curb.receiveShadow = true;
      root.add(curb);

      const outerGutter = new THREE.Mesh(gutterGeo, darkStoneMat);
      outerGutter.position.set(side * 8.05, 0.011, 0);
      outerGutter.receiveShadow = true;
      root.add(outerGutter);

      // Subtle crown strip down each forked lane (centered at x = ±4.5)
      const laneStrip = new THREE.Mesh(laneCrownGeo, sidewalkMat);
      laneStrip.position.set(side * 4.5, 0.007, 0);
      laneStrip.receiveShadow = true;
      root.add(laneStrip);
    }
  }

  // =========================================================================
  // 1. MAIN SOUTH RUINED TOWNHOUSE (faces +Z toward approaching player)
  // =========================================================================
  const mainDepth = Math.min(8.2, Math.max(5.8, length * 0.3));
  const mainZFront = halfLen - 0.55;
  const mainZCenter = mainZFront - mainDepth * 0.5;
  const mainGroup = new THREE.Group();
  mainGroup.position.set(0, 0, mainZCenter);
  root.add(mainGroup);

  const groundH = 2.45;
  const upperH = 2.25;
  const overhang = 0.22;
  const upperW = width + overhang * 2;
  const upperD = mainDepth + overhang;
  const upperY0 = groundH + 0.14;

  // Stepped weathered stone foundation plinth
  const mainPlinthGeo = trackGeo(new THREE.BoxGeometry(width + 0.32, 0.58, mainDepth + 0.32));
  applyBoxPlanarUVs(mainPlinthGeo, 2.0);
  addShadowBox(mainPlinthGeo, darkStoneMat, 0, 0.29, 0, 0, 0, 0, mainGroup);

  // Ground floor ashlar masonry body
  const mainBaseGeo = trackGeo(new THREE.BoxGeometry(width, groundH, mainDepth));
  applyBoxPlanarUVs(mainBaseGeo, 2.2);
  addShadowBox(mainBaseGeo, wallMat, 0, groundH * 0.5, 0, 0, 0, 0, mainGroup);

  // Corner ashlar quoins on all four corners of the main townhouse
  for (const cx of [-1, 1]) {
    for (const cz of [-1, 1]) {
      for (let q = 0; q < 5; q++) {
        addShadowBox(
          quoinGeo,
          q % 2 === 0 ? trimStoneMat : darkStoneMat,
          cx * (halfW - 0.05),
          0.38 + q * 0.48,
          cz * (mainDepth * 0.5 - 0.05),
          0,
          0,
          0,
          mainGroup
        );
      }
    }
  }

  // Front (+Z) broken doorway / gothic arched alcove
  const faceZ = mainDepth * 0.5;
  const doorHalfW = 0.68;
  const doorSpringY = 1.38;
  const doorRise = 0.62;
  const archShape = new THREE.Shape();
  archShape.moveTo(-doorHalfW, 0);
  archShape.lineTo(doorHalfW, 0);
  archShape.lineTo(doorHalfW, doorSpringY);
  const archSegs = 10;
  for (let i = 1; i <= archSegs; i++) {
    const pt = sampleGothicArchPoint(doorHalfW, doorSpringY, doorRise, 1, i / archSegs);
    archShape.lineTo(pt.x, pt.y);
  }
  for (let i = archSegs - 1; i >= 0; i--) {
    const pt = sampleGothicArchPoint(doorHalfW, doorSpringY, doorRise, -1, i / archSegs);
    archShape.lineTo(pt.x, pt.y);
  }
  archShape.closePath();

  const alcoveGeo = trackGeo(
    new THREE.ExtrudeGeometry(archShape, {
      depth: 0.24,
      bevelEnabled: false,
    })
  );
  const alcove = new THREE.Mesh(alcoveGeo, recessMat);
  alcove.position.set(0, 0.06, faceZ - 0.14);
  mainGroup.add(alcove);

  // Carved jamb stones & radial voussoirs around the south arched doorway
  const jambGeo = trackGeo(new THREE.BoxGeometry(0.24, 0.34, 0.22));
  applyBoxPlanarUVs(jambGeo, 1.3);
  for (const side of [-1, 1]) {
    for (let j = 0; j < 4; j++) {
      addShadowBox(
        jambGeo,
        j % 2 === 0 ? trimStoneMat : darkStoneMat,
        side * (doorHalfW + 0.12),
        0.24 + j * 0.34,
        faceZ + 0.05,
        0,
        0,
        0,
        mainGroup
      );
    }
  }
  const voussoirGeo = trackGeo(new THREE.BoxGeometry(0.22, 0.28, 0.22));
  applyBoxPlanarUVs(voussoirGeo, 1.3);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const t = (i + 0.45) / 4;
      const pt = sampleGothicArchPoint(doorHalfW + 0.13, doorSpringY, doorRise + 0.13, side, t);
      const ptNext = sampleGothicArchPoint(
        doorHalfW + 0.13,
        doorSpringY,
        doorRise + 0.13,
        side,
        Math.min(1, t + 0.06)
      );
      const rotZ = Math.atan2(ptNext.y - pt.y, ptNext.x - pt.x) - Math.PI * 0.5;
      addShadowBox(
        voussoirGeo,
        i % 2 === 0 ? trimStoneMat : darkStoneMat,
        pt.x,
        pt.y + 0.06,
        faceZ + 0.06,
        0,
        0,
        rotZ,
        mainGroup
      );
    }
  }
  const keystoneGeo = trackGeo(new THREE.BoxGeometry(0.28, 0.38, 0.26));
  applyBoxPlanarUVs(keystoneGeo, 1.2);
  addShadowBox(keystoneGeo, trimStoneMat, 0, doorSpringY + doorRise + 0.2, faceZ + 0.08, 0, 0, 0, mainGroup);

  // Stone threshold step in front of doorway
  const stepGeo = trackGeo(new THREE.BoxGeometry(doorHalfW * 2 + 0.55, 0.18, 0.46));
  applyBoxPlanarUVs(stepGeo, 1.6);
  addShadowBox(stepGeo, darkStoneMat, 0, 0.09, faceZ + 0.22, 0, 0, 0, mainGroup);

  // Crooked boarded timber planks sealing the broken doorway
  const plankGeo = trackGeo(new THREE.BoxGeometry(doorHalfW * 2 + 0.22, 0.13, 0.06));
  addShadowBox(plankGeo, woodMat, 0, 0.86, faceZ + 0.07, 0, 0, 0.16, mainGroup);
  addShadowBox(plankGeo, darkWoodMat, 0.04, 1.22, faceZ + 0.06, 0, 0, -0.22, mainGroup);

  // Warm flickering iron brazier mounted beside the south entrance facing +Z
  addWallBrazier(-1.32, 1.98, faceZ + 0.02, 0, mainGroup, 0.4, true);

  // Ground-floor shuttered side windows facing both lanes (+X / -X)
  for (const side of [-1, 1]) {
    addShutteredWindow(
      mainGroup,
      side * (halfW + 0.02),
      1.42,
      mainDepth * 0.12,
      side > 0 ? Math.PI * 0.5 : -Math.PI * 0.5,
      0.66,
      0.86,
      true
    );
    addShutteredWindow(
      mainGroup,
      side * (halfW + 0.02),
      1.42,
      -mainDepth * 0.24,
      side > 0 ? Math.PI * 0.5 : -Math.PI * 0.5,
      0.62,
      0.82,
      false
    );
  }

  // Timber jetty stringcourse & corbel brackets supporting the overhanging upper floor
  const jettyGeo = trackGeo(new THREE.BoxGeometry(upperW + 0.16, 0.22, upperD + 0.16));
  addShadowBox(jettyGeo, darkWoodMat, 0, groundH + 0.06, 0, 0, 0, 0, mainGroup);

  const corbelGeo = trackGeo(new THREE.BoxGeometry(0.16, 0.3, 0.26));
  for (const cx of [-halfW * 0.72, -halfW * 0.26, halfW * 0.26, halfW * 0.72]) {
    addShadowBox(corbelGeo, woodMat, cx, groundH - 0.16, faceZ + 0.1, 0.18, 0, 0, mainGroup);
  }
  const sideCorbelGeo = trackGeo(new THREE.BoxGeometry(0.26, 0.3, 0.16));
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const cz = -mainDepth * 0.36 + i * (mainDepth * 0.36);
      addShadowBox(
        sideCorbelGeo,
        woodMat,
        side * (halfW + 0.1),
        groundH - 0.16,
        cz,
        0,
        0,
        side * -0.18,
        mainGroup
      );
    }
  }

  // Upper floor half-timber & plaster story
  const upperGeo = trackGeo(new THREE.BoxGeometry(upperW, upperH, upperD));
  applyBoxPlanarUVs(upperGeo, 2.2);
  addShadowBox(upperGeo, plasterMat, 0, upperY0 + upperH * 0.5, 0, 0, 0, 0, mainGroup);

  // Half-timber framing beams on the south front (+Z) facade
  const uFaceZ = upperD * 0.5;
  const frontPostGeo = trackGeo(new THREE.BoxGeometry(0.14, upperH + 0.08, 0.14));
  for (const px of [-upperW * 0.48, -upperW * 0.17, upperW * 0.17, upperW * 0.48]) {
    addShadowBox(frontPostGeo, darkWoodMat, px, upperY0 + upperH * 0.5, uFaceZ + 0.03, 0, 0, 0, mainGroup);
  }
  const frontRailGeo = trackGeo(new THREE.BoxGeometry(upperW + 0.08, 0.14, 0.13));
  for (const ry of [0.1, upperH * 0.52, upperH - 0.06]) {
    addShadowBox(frontRailGeo, darkWoodMat, 0, upperY0 + ry, uFaceZ + 0.03, 0, 0, 0, mainGroup);
  }
  const frontBraceGeo = trackGeo(new THREE.BoxGeometry(0.1, 1.08, 0.1));
  for (const bx of [-1, 1]) {
    addShadowBox(
      frontBraceGeo,
      woodMat,
      bx * (upperW * 0.33),
      upperY0 + upperH * 0.28,
      uFaceZ + 0.035,
      0,
      0,
      bx * -0.58,
      mainGroup
    );
  }

  // Half-timber framing on both east (+X) and west (-X) lane facades
  const sideRailGeo = trackGeo(new THREE.BoxGeometry(0.13, 0.14, upperD + 0.08));
  for (const side of [-1, 1]) {
    const ux = side * (upperW * 0.5 + 0.03);
    for (const ry of [0.1, upperH * 0.52, upperH - 0.06]) {
      addShadowBox(sideRailGeo, darkWoodMat, ux, upperY0 + ry, 0, 0, 0, 0, mainGroup);
    }
    for (let i = 0; i <= 3; i++) {
      const pz = -upperD * 0.48 + (i / 3) * upperD * 0.96;
      addShadowBox(frontPostGeo, darkWoodMat, ux, upperY0 + upperH * 0.5, pz, 0, 0, 0, mainGroup);
    }
    // Upper side shuttered windows
    addShutteredWindow(
      mainGroup,
      side * (upperW * 0.5 + 0.02),
      upperY0 + upperH * 0.55,
      upperD * 0.16,
      side > 0 ? Math.PI * 0.5 : -Math.PI * 0.5,
      0.62,
      0.84,
      side === 1
    );
  }

  // Front south upper shuttered window (centered in the upper timber bay)
  addShutteredWindow(mainGroup, 0, upperY0 + upperH * 0.56, uFaceZ + 0.02, 0, 0.72, 0.94, true);

  // Tattered crimson banner hanging off the upper right south corner
  if (showBanner) {
    const anchor = new THREE.Group();
    anchor.position.set(1.42, upperY0 + upperH - 0.16, uFaceZ + 0.18);

    const rod = new THREE.Mesh(bannerRodGeo, ironMat);
    rod.rotation.z = Math.PI * 0.5;
    anchor.add(rod);

    const pivot = new THREE.Group();
    pivot.position.set(0, -0.02, 0.02);
    const cloth = new THREE.Mesh(bannerGeo, bannerMat);
    cloth.castShadow = true;
    pivot.add(cloth);
    anchor.add(pivot);

    banners.push({ pivot, phase: seed * 0.01 + 0.8 });
    mainGroup.add(anchor);
  }

  // --- Ruined gable roof with partially collapsed right slate slope & exposed rafters ---
  const roofBaseY = upperY0 + upperH;
  const gablePeakH = 2.15;
  const gableThick = 0.34;

  // Front (jagged broken right side) and rear gables
  const frontGableGeo = buildGableShapeGeometry(upperW + 0.1, 0.22, gablePeakH, gableThick, 1, trackGeo);
  const frontGable = new THREE.Mesh(frontGableGeo, plasterAltMat);
  frontGable.position.set(0, roofBaseY, uFaceZ - gableThick * 0.5);
  frontGable.castShadow = true;
  frontGable.receiveShadow = true;
  mainGroup.add(frontGable);

  const rearGableGeo = buildGableShapeGeometry(upperW + 0.1, 0.22, gablePeakH, gableThick, -1, trackGeo);
  const rearGable = new THREE.Mesh(rearGableGeo, darkStoneMat);
  rearGable.position.set(0, roofBaseY, -uFaceZ + gableThick * 0.5);
  rearGable.castShadow = true;
  rearGable.receiveShadow = true;
  mainGroup.add(rearGable);

  // Dark sagging timber ridge beam
  const ridgeGeo = trackGeo(new THREE.BoxGeometry(0.18, 0.18, upperD + 0.58));
  addShadowBox(ridgeGeo, darkWoodMat, 0, roofBaseY + gablePeakH - 0.12, 0.08, 0.025, 0, 0, mainGroup);

  const slopeLen = Math.hypot(upperW * 0.5 + 0.36, gablePeakH);
  const slopeAngle = Math.atan2(gablePeakH, upperW * 0.5);

  // Left (-X) slate roof slope — mostly intact for strong silhouette
  const leftRoofGeo = trackGeo(new THREE.BoxGeometry(slopeLen, 0.14, upperD + 0.42));
  applyBoxPlanarUVs(leftRoofGeo, 1.8);
  addShadowBox(
    leftRoofGeo,
    roofMat,
    -(upperW * 0.25 + 0.08),
    roofBaseY + gablePeakH * 0.5 + 0.02,
    0,
    0,
    0,
    slopeAngle,
    mainGroup
  );

  // Right (+X) slate roof slope — partially collapsed toward the south facade
  const partialRoofGeo = trackGeo(new THREE.BoxGeometry(slopeLen, 0.14, upperD * 0.52));
  applyBoxPlanarUVs(partialRoofGeo, 1.8);
  addShadowBox(
    partialRoofGeo,
    roofMat,
    upperW * 0.25 + 0.08,
    roofBaseY + gablePeakH * 0.5 + 0.02,
    -upperD * 0.24,
    0,
    0,
    -slopeAngle,
    mainGroup
  );

  // Exposed crooked timber rafters poking through the collapsed right roof opening
  const rafterGeo = trackGeo(new THREE.BoxGeometry(slopeLen * 0.94, 0.1, 0.11));
  for (let r = 0; r < 5; r++) {
    const rz = upperD * 0.42 - r * 0.62;
    addShadowBox(
      rafterGeo,
      r % 2 === 0 ? woodMat : darkWoodMat,
      upperW * 0.24,
      roofBaseY + gablePeakH * 0.47 - (r % 2 === 0 ? 0.02 : 0.08),
      rz,
      (rng() - 0.5) * 0.06,
      0,
      -(slopeAngle + (rng() - 0.5) * 0.09),
      mainGroup
    );
  }

  // Broken stone chimney stack rising from rear-left slope
  const chimneyH = 2.95;
  const chimneyGeo = trackGeo(new THREE.BoxGeometry(0.84, chimneyH, 0.9));
  applyBoxPlanarUVs(chimneyGeo, 1.6);
  addShadowBox(
    chimneyGeo,
    darkStoneMat,
    -halfW * 0.48,
    roofBaseY + chimneyH * 0.42,
    -mainDepth * 0.22,
    0,
    0,
    0,
    mainGroup
  );
  const chimneyNeckGeo = trackGeo(new THREE.BoxGeometry(0.98, 0.2, 1.04));
  applyBoxPlanarUVs(chimneyNeckGeo, 1.4);
  addShadowBox(
    chimneyNeckGeo,
    trimStoneMat,
    -halfW * 0.48,
    roofBaseY + chimneyH * 0.86,
    -mainDepth * 0.22,
    0,
    0,
    0,
    mainGroup
  );
  const chimneyShardGeo = trackGeo(new THREE.BoxGeometry(0.46, 0.4, 0.52));
  applyBoxPlanarUVs(chimneyShardGeo, 1.4);
  addShadowBox(
    chimneyShardGeo,
    wallMat,
    -halfW * 0.48 - 0.16,
    roofBaseY + chimneyH * 0.98,
    -mainDepth * 0.22 + 0.14,
    0.04,
    0.1,
    -0.06,
    mainGroup
  );

  // =========================================================================
  // 2. CONNECTED MID RUINED WING / ANNEX (extends north behind main building)
  // =========================================================================
  const wingDepth = Math.min(8.4, Math.max(5.2, length * 0.29));
  const wingW = width * 0.86;
  const wingHalfW = wingW * 0.5;
  const wingZStart = mainZCenter - mainDepth * 0.5;
  const wingZCenter = wingZStart - wingDepth * 0.5;
  const wingGroup = new THREE.Group();
  wingGroup.position.set(0, 0, wingZCenter);
  root.add(wingGroup);

  const wingGroundH = 2.25;
  const wingPlinthGeo = trackGeo(new THREE.BoxGeometry(wingW + 0.24, 0.48, wingDepth + 0.2));
  applyBoxPlanarUVs(wingPlinthGeo, 2.0);
  addShadowBox(wingPlinthGeo, darkStoneMat, 0, 0.24, 0, 0, 0, 0, wingGroup);

  // Ground floor shell with slightly recessed upper ruin walls
  const wingBaseGeo = trackGeo(new THREE.BoxGeometry(wingW, wingGroundH, wingDepth));
  applyBoxPlanarUVs(wingBaseGeo, 2.2);
  addShadowBox(wingBaseGeo, trimStoneMat, 0, wingGroundH * 0.5, 0, 0, 0, 0, wingGroup);

  // Crumbling half-collapsed upper side walls on top of the annex
  for (const side of [-1, 1]) {
    const uWallGeo = buildRuinedWallSegmentGeometry(
      wingDepth - 0.2,
      1.95,
      0.42,
      seed + side * 73,
      trackGeo,
      side === -1 ? 0.96 : 0.84,
      side === -1 ? 0.34 : 0.48
    );
    const uWall = new THREE.Mesh(uWallGeo, plasterAltMat);
    uWall.rotation.y = Math.PI * 0.5;
    uWall.position.set(side * (wingHalfW - 0.21), wingGroundH, 0);
    uWall.castShadow = true;
    uWall.receiveShadow = true;
    wingGroup.add(uWall);

    // Side shuttered window along the annex lower wall facing the lanes
    addShutteredWindow(
      wingGroup,
      side * (wingHalfW + 0.02),
      1.3,
      0.45,
      side > 0 ? Math.PI * 0.5 : -Math.PI * 0.5,
      0.58,
      0.78,
      side === -1
    );

    // Engaged stone buttress piers dividing the annex wall bays
    const buttressGeo = trackGeo(new THREE.BoxGeometry(0.32, wingGroundH + 0.15, 0.46));
    applyBoxPlanarUVs(buttressGeo, 1.8);
    for (const bz of [-wingDepth * 0.34, wingDepth * 0.32]) {
      addShadowBox(
        buttressGeo,
        darkStoneMat,
        side * (wingHalfW + 0.08),
        (wingGroundH + 0.15) * 0.5,
        bz,
        0,
        0,
        0,
        wingGroup
      );
    }
  }

  // Exposed broken timber floor joists spanning across the roofless annex
  const joistGeo = trackGeo(new THREE.BoxGeometry(wingW + 0.22, 0.14, 0.14));
  const joistCount = Math.max(4, Math.floor(wingDepth / 1.1));
  for (let i = 0; i < joistCount; i++) {
    const jz = -wingDepth * 0.42 + (i / (joistCount - 1)) * wingDepth * 0.84;
    const isBroken = i % 3 === 1;
    const geo = isBroken
      ? trackGeo(new THREE.BoxGeometry(wingW * 0.62, 0.13, 0.13))
      : joistGeo;
    addShadowBox(
      geo,
      i % 2 === 0 ? woodMat : darkWoodMat,
      isBroken ? -wingW * 0.19 : 0,
      wingGroundH + 0.06,
      jz,
      0,
      (rng() - 0.5) * 0.06,
      isBroken ? -0.14 : (rng() - 0.5) * 0.03,
      wingGroup
    );
  }

  // Small iron brazier mounted on the right (+X) annex wall for lane depth
  addWallBrazier(wingHalfW + 0.02, 1.92, 0.6, Math.PI * 0.5, wingGroup, 1.9, false);

  // =========================================================================
  // 3. NORTH RUINED COURTYARD & TAPERING WALL (extends to -halfLen)
  // =========================================================================
  const tailZStart = wingZCenter - wingDepth * 0.5;
  const tailZEnd = -halfLen + 0.45;
  const tailLength = Math.max(2.6, tailZStart - tailZEnd);
  const tailZCenter = (tailZStart + tailZEnd) * 0.5;
  const tailW = wingW * 0.84;
  const tailHalfW = tailW * 0.5;

  // Low courtyard floor slab & rubble base
  const courtyardGeo = trackGeo(new THREE.BoxGeometry(tailW + 0.1, 0.14, tailLength));
  applyBoxPlanarUVs(courtyardGeo, 2.2);
  addShadowBox(courtyardGeo, darkStoneMat, 0, 0.07, tailZCenter);

  // Left and right crumbling walls tapering steadily lower toward the north end (-Z)
  for (const side of [-1, 1]) {
    const cWallGeo = buildRuinedWallSegmentGeometry(
      tailLength,
      2.65,
      0.56,
      seed + 311 + side * 47,
      trackGeo,
      side === -1 ? 0.94 : 0.82,
      0.24
    );
    const cWall = new THREE.Mesh(cWallGeo, side === -1 ? wallMat : trimStoneMat);
    cWall.rotation.y = Math.PI * 0.5;
    cWall.position.set(side * (tailHalfW - 0.28), 0, tailZCenter);
    cWall.castShadow = true;
    cWall.receiveShadow = true;
    root.add(cWall);
  }

  // Low broken transverse wall closing the far north tip of the divider
  const endWallGeo = buildRuinedWallSegmentGeometry(tailW + 0.16, 1.35, 0.52, seed + 503, trackGeo, 0.72, 0.46);
  const endWall = new THREE.Mesh(endWallGeo, darkStoneMat);
  endWall.position.set(0, 0, tailZEnd + 0.26);
  endWall.castShadow = true;
  endWall.receiveShadow = true;
  root.add(endWall);

  // Interior courtyard debris & fallen timber beams
  addRubbleCluster(0, tailZCenter + tailLength * 0.22, tailHalfW * 0.55, 1.2, 6, 1.0);
  addRubbleCluster(0, tailZCenter - tailLength * 0.22, tailHalfW * 0.48, 1.0, 5, 0.85);
  const fallenBeam = new THREE.Mesh(beamGeo, darkWoodMat);
  fallenBeam.scale.set(1.1, 1.1, 3.2);
  fallenBeam.position.set(0.18, 0.2, tailZCenter);
  fallenBeam.rotation.set(0.08, 0.34, 0.1);
  fallenBeam.castShadow = true;
  fallenBeam.receiveShadow = true;
  root.add(fallenBeam);

  // =========================================================================
  // 4. FALLEN MASONRY RUBBLE SKIRT & PROPS (tightly hugging the footprint)
  // =========================================================================
  // South entrance flanking rubble + weathered barrels
  addRubbleCluster(-halfW * 0.72, mainZFront + 0.3, 0.55, 0.36, 5, 0.85);
  addRubbleCluster(halfW * 0.74, mainZFront + 0.28, 0.55, 0.36, 5, 0.8);
  addBarrel(-halfW + 0.15, mainZFront + 0.34, false);
  addBarrel(halfW - 0.18, mainZFront + 0.38, true);

  // Side masonry debris tucked closely along both lanes
  for (const side of [-1, 1]) {
    addRubbleCluster(side * (halfW + 0.12), mainZCenter + 1.4, 0.22, 0.85, 4, 0.72);
    addRubbleCluster(side * (halfW + 0.12), mainZCenter - 1.8, 0.22, 0.8, 4, 0.78);
    addRubbleCluster(side * (wingHalfW + 0.14), wingZCenter + 0.6, 0.22, 0.9, 4, 0.72);
    addRubbleCluster(side * (tailHalfW + 0.12), tailZCenter + 0.5, 0.2, 0.95, 4, 0.65);
  }

  // Far north rubble apron
  addRubbleCluster(0, tailZEnd - 0.08, 0.9, 0.32, 5, 0.65);

  // =========================================================================
  // 5. LOCAL OBSTACLES COVERING THE CENTRAL BUILDING FOOTPRINT
  // =========================================================================
  // Cover z ∈ [-halfLen, +halfLen] accurately along x = 0 while leaving lanes at ±4.5 clear
  const mainObsRadius = Math.min(2.05, halfW * 0.98);
  const wingObsRadius = Math.min(1.85, wingHalfW * 0.98);
  const tailObsRadius = Math.min(1.6, tailHalfW * 0.96);

  const pushObstacleStrip = (zFrom, zTo, radius) => {
    const span = Math.max(0.1, zTo - zFrom);
    const step = radius * 1.4;
    const count = Math.max(2, Math.round(span / step) + 1);
    for (let i = 0; i < count; i++) {
      const t = count === 1 ? 0.5 : i / (count - 1);
      obstacles.push({
        x: 0,
        z: zFrom + span * t,
        radius,
        kind: 'building',
      });
    }
  };

  pushObstacleStrip(mainZCenter - mainDepth * 0.5 + 0.6, mainZFront - 0.6, mainObsRadius);
  pushObstacleStrip(wingZCenter - wingDepth * 0.5 + 0.6, wingZStart - 0.8, wingObsRadius);
  pushObstacleStrip(tailZEnd + 0.5, tailZStart - 0.9, tailObsRadius);

  // =========================================================================
  // 6. ANIMATION & DISPOSAL
  // =========================================================================
  function update(time = 0) {
    for (const f of flames) {
      const flicker =
        Math.sin(time * 9.5 + f.phase) * 0.1 +
        Math.sin(time * 16.4 + f.phase * 2) * 0.06;
      f.flame.scale.set(1 + flicker * 0.6, 1 + flicker * 1.4, 1 + flicker * 0.6);
      f.flame.rotation.z = flicker * 0.32;
      f.ember.scale.set(1.2 + flicker * 0.25, 0.55, 1.2 + flicker * 0.25);
    }

    for (const l of lights) {
      const pulse =
        Math.sin(time * 7.8 + l.phase) * 0.14 +
        Math.sin(time * 13.6 + l.phase * 1.7) * 0.08;
      l.light.intensity = l.baseIntensity + pulse;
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
    length,
    width,
    obstacles,
    wideMinZ: -halfLen,
    wideMaxZ: halfLen,
    update,
    dispose,
  };
}

export default createCityForkModel;
