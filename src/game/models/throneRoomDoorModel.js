import * as THREE from 'three';
import { cloneTiledTexture } from '../textures.js';
import {
  CASTLE_INTERIOR_HALF_WIDTH,
  CASTLE_INTERIOR_WALL_HEIGHT,
  CASTLE_INTERIOR_WALL_THICKNESS,
} from './castleInteriorModel.js';

export const THRONE_DOOR_HALF_WIDTH = 2.05;
export const THRONE_DOOR_SPRING_Y = 3.15;
export const THRONE_DOOR_ARCH_RISE = 1.5;
export const THRONE_DOOR_WALL_THICKNESS = 1.8;
export const THRONE_DOOR_TRIGGER_DIST = 7.2;

/**
 * Computes world-scaled box-projected UVs so stone masonry tiles evenly across faces.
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

function sampleGothicArchPoint(halfWidth, springY, archRise, side, t) {
  const angle = t * (Math.PI / 2);
  const x = side * halfWidth * Math.pow(Math.cos(angle), 0.92);
  const y = springY + archRise * Math.pow(Math.sin(angle), 0.88);
  return { x, y };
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

function createWornBrickFallbackTexture() {
  if (typeof document === 'undefined') return null;

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#171414';
  ctx.fillRect(0, 0, size, size);

  let seed = 7331;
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
    [68, 58, 54],
    [60, 53, 51],
    [74, 62, 56],
    [52, 48, 48],
    [62, 57, 60],
    [78, 60, 52],
  ];

  for (let r = 0; r < rows; r++) {
    const offsetX = r % 2 === 1 ? colW * 0.5 : 0;
    const by = Math.floor(r * rowH) + 1;
    const bh = Math.floor(rowH) - mortar;

    for (let c = -1; c <= cols; c++) {
      const bx = Math.floor(c * colW + offsetX) + 1;
      const bw = Math.floor(colW) - mortar;
      if (bx + bw <= 0 || bx >= size) continue;

      const base = palette[Math.floor(rand() * palette.length)];
      const jitter = Math.floor((rand() - 0.5) * 18) - (rand() < 0.2 ? 12 : 0);
      const cr = Math.max(20, Math.min(118, base[0] + jitter));
      const cg = Math.max(18, Math.min(112, base[1] + jitter));
      const cb = Math.max(18, Math.min(110, base[2] + jitter));

      const draw = (ox) => {
        ctx.fillStyle = `rgb(${cr},${cg},${cb})`;
        ctx.fillRect(ox, by, bw, bh);
        ctx.fillStyle = 'rgba(12,10,10,0.45)';
        ctx.fillRect(ox, by + bh - 1, bw, 1);
        ctx.fillRect(ox + bw - 1, by, 1, bh);
        if (rand() < 0.42) {
          const cx = ox + 3 + Math.floor(rand() * Math.max(1, bw - 6));
          ctx.fillStyle = 'rgba(14,11,11,0.75)';
          ctx.fillRect(cx, by + 1, 1, Math.max(4, Math.floor(bh * 0.65)));
        }
      };

      draw(bx);
      if (bx < 0) draw(bx + size);
      if (bx + bw > size) draw(bx - size);
    }
  }

  for (let i = 0; i < 24; i++) {
    const x = Math.floor(rand() * size);
    const y = Math.floor(rand() * size);
    const w = 14 + Math.floor(rand() * 32);
    const h = 10 + Math.floor(rand() * 24);
    ctx.fillStyle = `rgba(30,22,17,${(0.14 + rand() * 0.18).toFixed(2)})`;
    ctx.fillRect(x, y, w, h);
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

function buildTatteredBannerGeometry(width, height) {
  const shape = new THREE.Shape();
  const hw = width * 0.5;
  shape.moveTo(-hw, 0);
  shape.lineTo(hw, 0);
  shape.lineTo(hw, -height * 0.84);
  shape.lineTo(hw * 0.55, -height * 0.96);
  shape.lineTo(hw * 0.2, -height * 0.78);
  shape.lineTo(0, -height * 1.0);
  shape.lineTo(-hw * 0.28, -height * 0.8);
  shape.lineTo(-hw * 0.62, -height * 0.95);
  shape.lineTo(-hw, -height * 0.82);
  shape.closePath();

  const geo = new THREE.ShapeGeometry(shape, 1);
  const pos = geo.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const v = Math.max(0, -y / height);
    pos.setZ(i, Math.sin(v * Math.PI * 1.35) * 0.05 + Math.cos(x * 3.8) * 0.018 * v);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds one half-arch door leaf geometry in local coordinates relative to its hinge edge.
 * side = -1 (left leaf, extends from x=0..+halfW)
 * side = +1 (right leaf, extends from x=0..-halfW)
 */
function buildDoorLeafGeometry(halfW, springY, archRise, depth, side) {
  const shape = new THREE.Shape();
  const segs = 12;

  if (side < 0) {
    // Left leaf hinged at outer left edge (x = 0), meeting center seam at x = +halfW
    shape.moveTo(0, 0);
    shape.lineTo(halfW, 0);
    shape.lineTo(halfW, springY + archRise);
    for (let i = segs - 1; i >= 0; i--) {
      const t = i / segs;
      const pt = sampleGothicArchPoint(halfW, springY, archRise, -1, t);
      // Shift from [-halfW..0] into [0..+halfW]
      shape.lineTo(pt.x + halfW, pt.y);
    }
    shape.lineTo(0, 0);
  } else {
    // Right leaf hinged at outer right edge (x = 0), meeting center seam at x = -halfW
    shape.moveTo(0, 0);
    shape.lineTo(-halfW, 0);
    shape.lineTo(-halfW, springY + archRise);
    for (let i = segs - 1; i >= 0; i--) {
      const t = i / segs;
      const pt = sampleGothicArchPoint(halfW, springY, archRise, 1, t);
      // Shift from [0..+halfW] into [-halfW..0]
      shape.lineTo(pt.x - halfW, pt.y);
    }
    shape.lineTo(0, 0);
  }

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: false,
    curveSegments: 10,
  });
  geo.translate(0, 0, -depth * 0.5);
  applyBoxPlanarUVs(geo, 1.8);
  return geo;
}

/**
 * Grand Gothic Throne Room Wall with double arched wooden/iron doors.
 * Centered at (0, 0, 0) with floor at y = 0.
 * Doors are hinged at the outer arch edges and swing INWARD facing NORTH (-Z).
 */
export function createThroneRoomDoorModel(textures = {}, options = {}) {
  const halfWidth = options.halfWidth ?? CASTLE_INTERIOR_HALF_WIDTH;
  const wingThickness = options.wingThickness ?? CASTLE_INTERIOR_WALL_THICKNESS;
  const wallHeight = options.wallHeight ?? CASTLE_INTERIOR_WALL_HEIGHT + 0.6; // 6.4m grand wall
  const wallDepth = options.wallDepth ?? THRONE_DOOR_WALL_THICKNESS;
  const doorHalfW = options.doorHalfW ?? THRONE_DOOR_HALF_WIDTH;
  const springY = options.springY ?? THRONE_DOOR_SPRING_Y;
  const archRise = options.archRise ?? THRONE_DOOR_ARCH_RISE;
  const maxOpenAngle = options.maxOpenAngle ?? 1.4; // ~80 deg inward toward north (-Z)
  const triggerDistance = options.triggerDistance ?? THRONE_DOOR_TRIGGER_DIST;
  const showGround = options.showGround ?? false;
  const showTorches = options.showTorches ?? true;
  const showBanners = options.showBanners ?? true;
  const initialOpen = Boolean(options.initialOpen);

  const outerHalfW = halfWidth + wingThickness;
  const wallBaseZ = -wallDepth * 0.5;
  const root = new THREE.Group();
  const group = root;
  root.name = 'throneRoomDoor';

  const geometries = [];
  const materials = [];
  const ownedTextures = [];
  const trackGeo = (g) => {
    geometries.push(g);
    return g;
  };
  const trackMat = (m) => {
    materials.push(m);
    return m;
  };
  const trackTex = (t) => {
    if (t) ownedTextures.push(t);
    return t;
  };

  // --- Shared Textures & Materials ---
  const stoneTex = trackTex(configureLowResTexture(textures.cityWallStone || textures.mossyRock, 1, 1));
  const woodTex = trackTex(configureLowResTexture(textures.woodIron || textures.treeBark, 1, 1));
  const bannerTex = trackTex(configureLowResTexture(textures.cloakCrimson, 1, 1));
  const brickTex = trackTex(
    textures.castleBrick
      ? configureLowResTexture(textures.castleBrick, 3, 2)
      : createWornBrickFallbackTexture()
  );

  const wallMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: stoneTex,
      color: 0x6f6e6a,
      roughness: 0.94,
      metalness: 0.08,
      flatShading: true,
    })
  );
  const darkStoneMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: stoneTex,
      color: 0x4c4c4a,
      roughness: 0.96,
      metalness: 0.08,
      flatShading: true,
    })
  );
  const trimStoneMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: stoneTex,
      color: 0x8a877f,
      roughness: 0.88,
      metalness: 0.1,
      flatShading: true,
    })
  );
  const doorWoodMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: woodTex,
      color: 0x4a3425,
      roughness: 0.88,
      metalness: 0.08,
      flatShading: true,
    })
  );
  const doorPlankDarkMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: woodTex,
      color: 0x352419,
      roughness: 0.92,
      metalness: 0.06,
      flatShading: true,
    })
  );
  const ironMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x2a2c30,
      roughness: 0.56,
      metalness: 0.72,
      flatShading: true,
    })
  );
  const royalGoldMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xa9853b,
      roughness: 0.42,
      metalness: 0.78,
      flatShading: true,
    })
  );
  const bannerMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: bannerTex,
      color: 0x7b1d24,
      roughness: 0.9,
      metalness: 0.05,
      side: THREE.DoubleSide,
      flatShading: true,
    })
  );
  const recessMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x161417,
      roughness: 0.98,
      metalness: 0.02,
    })
  );
  const flameMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xffd07a,
    })
  );
  const flameCoreMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xfff3c8,
    })
  );
  const floorMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: brickTex,
      color: 0x7c706a,
      roughness: 0.95,
      metalness: 0.06,
      flatShading: true,
    })
  );

  // --- Optional Ground Floor Slab (sandbox preview) ---
  if (showGround) {
    const gLen = 18.0;
    const gWid = outerHalfW * 2;
    const floorGeo = trackGeo(new THREE.BoxGeometry(gWid, 0.36, gLen));
    applyBoxPlanarUVs(floorGeo, 4.2);
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.position.set(0, -0.18, 0);
    floor.receiveShadow = true;
    root.add(floor);
  }

  // --- Main Stone Wall with Central Pointed Gothic Arch Cutout ---
  const wallShape = new THREE.Shape();
  wallShape.moveTo(-outerHalfW, 0);
  wallShape.lineTo(outerHalfW, 0);
  wallShape.lineTo(outerHalfW, wallHeight);
  // Subtle taller central royal gable over the throne room doorway
  wallShape.lineTo(3.8, wallHeight);
  wallShape.lineTo(3.2, wallHeight + 0.95);
  wallShape.lineTo(0, wallHeight + 1.55);
  wallShape.lineTo(-3.2, wallHeight + 0.95);
  wallShape.lineTo(-3.8, wallHeight);
  wallShape.lineTo(-outerHalfW, wallHeight);
  wallShape.closePath();

  const archHole = new THREE.Path();
  archHole.moveTo(-doorHalfW, 0);
  archHole.lineTo(doorHalfW, 0);
  archHole.lineTo(doorHalfW, springY);
  const archSegs = 12;
  for (let i = 1; i <= archSegs; i++) {
    const pt = sampleGothicArchPoint(doorHalfW, springY, archRise, 1, i / archSegs);
    archHole.lineTo(pt.x, pt.y);
  }
  for (let i = archSegs - 1; i >= 0; i--) {
    const pt = sampleGothicArchPoint(doorHalfW, springY, archRise, -1, i / archSegs);
    archHole.lineTo(pt.x, pt.y);
  }
  archHole.closePath();
  wallShape.holes.push(archHole);

  const wallGeo = trackGeo(
    new THREE.ExtrudeGeometry(wallShape, {
      depth: wallDepth,
      bevelEnabled: false,
    })
  );
  wallGeo.translate(0, 0, wallBaseZ);
  applyBoxPlanarUVs(wallGeo, 2.4);
  const wallMesh = new THREE.Mesh(wallGeo, wallMat);
  wallMesh.castShadow = true;
  wallMesh.receiveShadow = true;
  root.add(wallMesh);

  // --- Bevelled Stone Threshold Step ---
  const stepGeo = trackGeo(new THREE.BoxGeometry(doorHalfW * 2 + 1.4, 0.14, wallDepth + 0.85));
  applyBoxPlanarUVs(stepGeo, 2.0);
  const step = new THREE.Mesh(stepGeo, darkStoneMat);
  step.position.set(0, 0.04, 0);
  step.receiveShadow = true;
  root.add(step);

  // --- Carved Door Jambs, Radial Voussoirs, and Keystone (both South & North faces) ---
  const jambGeo = trackGeo(new THREE.BoxGeometry(0.42, 0.56, 0.34));
  applyBoxPlanarUVs(jambGeo, 1.4);
  const voussoirGeo = trackGeo(new THREE.BoxGeometry(0.36, 0.44, 0.36));
  applyBoxPlanarUVs(voussoirGeo, 1.4);
  const keystoneGeo = trackGeo(new THREE.BoxGeometry(0.48, 0.62, 0.42));
  applyBoxPlanarUVs(keystoneGeo, 1.2);

  for (const faceDir of [1, -1]) {
    const faceZ = faceDir * (wallDepth * 0.5 + 0.06);

    for (const side of [-1, 1]) {
      for (let j = 0; j < 6; j++) {
        const jamb = new THREE.Mesh(jambGeo, j % 2 === 0 ? trimStoneMat : darkStoneMat);
        jamb.position.set(side * (doorHalfW + 0.2), 0.32 + j * 0.52, faceZ);
        jamb.castShadow = true;
        jamb.receiveShadow = true;
        root.add(jamb);
      }

      // Radial arch stones
      for (let i = 0; i < 6; i++) {
        const t = (i + 0.45) / 6;
        const pt = sampleGothicArchPoint(doorHalfW + 0.22, springY, archRise + 0.22, side, t);
        const ptNext = sampleGothicArchPoint(
          doorHalfW + 0.22,
          springY,
          archRise + 0.22,
          side,
          Math.min(1, t + 0.05)
        );
        const v = new THREE.Mesh(voussoirGeo, i % 2 === 0 ? trimStoneMat : darkStoneMat);
        v.position.set(pt.x, pt.y + 0.06, faceZ);
        v.rotation.z = Math.atan2(ptNext.y - pt.y, ptNext.x - pt.x) - Math.PI * 0.5;
        v.castShadow = true;
        v.receiveShadow = true;
        root.add(v);
      }
    }

    const keystone = new THREE.Mesh(keystoneGeo, trimStoneMat);
    keystone.position.set(0, springY + archRise + 0.28, faceZ + faceDir * 0.04);
    keystone.castShadow = true;
    root.add(keystone);
  }

  // --- Royal Gold Crest Emblem centered above the archway (South & North) ---
  const crestShieldGeo = trackGeo(new THREE.OctahedronGeometry(0.46, 0));
  crestShieldGeo.scale(0.85, 1.25, 0.28);
  const crestBarGeo = trackGeo(new THREE.BoxGeometry(1.15, 0.14, 0.16));
  const crestCrownGeo = trackGeo(new THREE.ConeGeometry(0.16, 0.38, 4));
  for (const faceDir of [1, -1]) {
    const cz = faceDir * (wallDepth * 0.5 + 0.12);
    const shield = new THREE.Mesh(crestShieldGeo, royalGoldMat);
    shield.position.set(0, wallHeight + 0.28, cz);
    shield.castShadow = true;
    root.add(shield);

    const bar = new THREE.Mesh(crestBarGeo, royalGoldMat);
    bar.position.set(0, wallHeight + 0.28, cz);
    root.add(bar);

    for (const cx of [-0.32, 0, 0.32]) {
      const tip = new THREE.Mesh(crestCrownGeo, royalGoldMat);
      tip.position.set(cx, wallHeight + (cx === 0 ? 0.92 : 0.78), cz);
      root.add(tip);
    }
  }

  // --- Flanking Buttress Piers, Stepped Plinths, Corbelled Cornice & Battlements ---
  const buttressGeo = trackGeo(new THREE.BoxGeometry(1.05, wallHeight + 0.4, wallDepth + 0.65));
  applyBoxPlanarUVs(buttressGeo, 2.2);
  const buttressCapGeo = trackGeo(new THREE.BoxGeometry(1.22, 0.32, wallDepth + 0.82));
  applyBoxPlanarUVs(buttressCapGeo, 2.0);
  const plinthGeo = trackGeo(new THREE.BoxGeometry(outerHalfW * 2, 0.62, wallDepth + 0.32));
  applyBoxPlanarUVs(plinthGeo, 2.4);

  const plinth = new THREE.Mesh(plinthGeo, darkStoneMat);
  plinth.position.set(0, 0.31, 0);
  plinth.receiveShadow = true;
  root.add(plinth);

  for (const bx of [-5.8, -3.15, 3.15, 5.8]) {
    const pier = new THREE.Mesh(buttressGeo, darkStoneMat);
    pier.position.set(bx, (wallHeight + 0.4) * 0.5, 0);
    pier.castShadow = true;
    pier.receiveShadow = true;
    root.add(pier);

    const cap = new THREE.Mesh(buttressCapGeo, trimStoneMat);
    cap.position.set(bx, wallHeight + 0.5, 0);
    root.add(cap);
  }

  // Corbelled cornice + merlon battlements along side wings
  const corniceGeo = trackGeo(new THREE.BoxGeometry(outerHalfW * 2 + 0.2, 0.34, wallDepth + 0.44));
  applyBoxPlanarUVs(corniceGeo, 2.4);
  const cornice = new THREE.Mesh(corniceGeo, trimStoneMat);
  cornice.position.set(0, wallHeight - 0.14, 0);
  root.add(cornice);

  const merlonGeo = trackGeo(new THREE.BoxGeometry(0.95, 0.72, 0.42));
  applyBoxPlanarUVs(merlonGeo, 1.4);
  for (const faceDir of [1, -1]) {
    const mz = faceDir * (wallDepth * 0.5 - 0.12);
    for (const mx of [-7.4, -5.6, -4.2, 4.2, 5.6, 7.4]) {
      const m = new THREE.Mesh(merlonGeo, darkStoneMat);
      m.position.set(mx, wallHeight + 0.36, mz);
      m.castShadow = true;
      root.add(m);
    }
  }

  // Recessed gothic blind arches in flanking bays
  const nicheGeo = trackGeo(new THREE.BoxGeometry(1.55, 3.25, 0.18));
  for (const side of [-1, 1]) {
    const nx = side * 4.48;
    const niche = new THREE.Mesh(nicheGeo, recessMat);
    niche.position.set(nx, 2.55, wallDepth * 0.5 - 0.04);
    root.add(niche);
  }

  // --- Double Heavy Throne Room Doors (Hinged at outer edges, swinging inward toward NORTH -Z) ---
  const doorDepth = 0.24;
  const leftDoorPivot = new THREE.Group();
  leftDoorPivot.position.set(-doorHalfW, 0.08, 0.02);
  leftDoorPivot.name = 'leftThroneDoorPivot';
  root.add(leftDoorPivot);

  const rightDoorPivot = new THREE.Group();
  rightDoorPivot.position.set(doorHalfW, 0.08, 0.02);
  rightDoorPivot.name = 'rightThroneDoorPivot';
  root.add(rightDoorPivot);

  const leftLeafGeo = trackGeo(buildDoorLeafGeometry(doorHalfW - 0.02, springY - 0.08, archRise - 0.02, doorDepth, -1));
  const rightLeafGeo = trackGeo(buildDoorLeafGeometry(doorHalfW - 0.02, springY - 0.08, archRise - 0.02, doorDepth, 1));

  const leftLeaf = new THREE.Mesh(leftLeafGeo, doorWoodMat);
  leftLeaf.castShadow = true;
  leftLeaf.receiveShadow = true;
  leftDoorPivot.add(leftLeaf);

  const rightLeaf = new THREE.Mesh(rightLeafGeo, doorWoodMat);
  rightLeaf.castShadow = true;
  rightLeaf.receiveShadow = true;
  rightDoorPivot.add(rightLeaf);

  // Decorative vertical plank ribs, iron straps, studs, gold inlay & ring knockers on both faces
  const ribGeo = trackGeo(new THREE.BoxGeometry(0.11, 2.95, doorDepth + 0.04));
  const strapGeo = trackGeo(new THREE.BoxGeometry(doorHalfW - 0.14, 0.16, doorDepth + 0.06));
  const studGeo = trackGeo(new THREE.BoxGeometry(0.08, 0.08, doorDepth + 0.08));
  const goldStripGeo = trackGeo(new THREE.BoxGeometry(0.08, 2.6, doorDepth + 0.07));
  const ringGeo = trackGeo(new THREE.TorusGeometry(0.17, 0.032, 6, 12));
  const plateGeo = trackGeo(new THREE.CylinderGeometry(0.11, 0.13, doorDepth + 0.08, 6));
  plateGeo.rotateX(Math.PI * 0.5);

  const decorateLeaf = (pivot, side) => {
    const dir = side < 0 ? 1 : -1; // toward center seam
    // Vertical plank grooves / ribs
    for (let p = 1; p <= 3; p++) {
      const rx = dir * ((doorHalfW * p) / 4);
      const rib = new THREE.Mesh(ribGeo, doorPlankDarkMat);
      rib.position.set(rx, 1.56, 0);
      pivot.add(rib);
    }
    // Horizontal forged iron straps + rivets
    for (const sy of [0.55, 1.55, 2.65]) {
      const strap = new THREE.Mesh(strapGeo, ironMat);
      strap.position.set(dir * (doorHalfW * 0.5), sy, 0);
      pivot.add(strap);

      for (let s = 0; s < 4; s++) {
        const stud = new THREE.Mesh(studGeo, royalGoldMat);
        stud.position.set(dir * (0.28 + s * 0.45), sy, 0);
        pivot.add(stud);
      }
    }
    // Subtle gold inner seam trim
    const seamTrim = new THREE.Mesh(goldStripGeo, royalGoldMat);
    seamTrim.position.set(dir * (doorHalfW - 0.1), 1.48, 0);
    pivot.add(seamTrim);

    // Royal iron/gold ring knockers on both sides
    const kx = dir * (doorHalfW - 0.42);
    const plate = new THREE.Mesh(plateGeo, ironMat);
    plate.position.set(kx, 1.52, 0);
    pivot.add(plate);

    for (const f of [1, -1]) {
      const ring = new THREE.Mesh(ringGeo, royalGoldMat);
      ring.position.set(kx, 1.38, f * (doorDepth * 0.5 + 0.055));
      pivot.add(ring);
    }
  };
  decorateLeaf(leftDoorPivot, -1);
  decorateLeaf(rightDoorPivot, 1);

  // --- Animated Crimson Banners ---
  const banners = [];
  if (showBanners) {
    const bGeo = trackGeo(buildTatteredBannerGeometry(1.15, 2.65));
    const rodGeo = trackGeo(new THREE.CylinderGeometry(0.04, 0.04, 1.38, 6));
    rodGeo.rotateZ(Math.PI * 0.5);
    for (const bx of [-4.48, 4.48]) {
      const rod = new THREE.Mesh(rodGeo, ironMat);
      rod.position.set(bx, 4.45, wallDepth * 0.5 + 0.14);
      root.add(rod);

      const bannerPivot = new THREE.Group();
      bannerPivot.position.set(bx, 4.42, wallDepth * 0.5 + 0.16);
      const b = new THREE.Mesh(bGeo, bannerMat);
      b.castShadow = true;
      bannerPivot.add(b);
      root.add(bannerPivot);
      banners.push({ pivot: bannerPivot, phase: bx * 0.7 });
    }
  }

  // --- Flickering Iron Wall Sconces / Torches ---
  const torches = [];
  const torchPositions = [];
  if (showTorches) {
    const bracketGeo = trackGeo(new THREE.BoxGeometry(0.14, 0.46, 0.46));
    const cupGeo = trackGeo(new THREE.CylinderGeometry(0.16, 0.09, 0.24, 6));
    const flameGeo = trackGeo(new THREE.ConeGeometry(0.13, 0.46, 5));
    flameGeo.translate(0, 0.23, 0);
    const coreGeo = trackGeo(new THREE.ConeGeometry(0.07, 0.26, 4));
    coreGeo.translate(0, 0.13, 0);

    for (const side of [-1, 1]) {
      const tx = side * 3.15;
      const ty = 2.95;
      const tz = wallDepth * 0.5 + 0.55;
      torchPositions.push({ x: tx, y: ty + 0.35, z: tz });

      const tg = new THREE.Group();
      tg.position.set(tx, ty, wallDepth * 0.5 + 0.32);

      const bracket = new THREE.Mesh(bracketGeo, ironMat);
      bracket.position.set(0, -0.18, 0.06);
      tg.add(bracket);

      const cup = new THREE.Mesh(cupGeo, ironMat);
      cup.position.set(0, 0.04, 0.26);
      tg.add(cup);

      const flame = new THREE.Mesh(flameGeo, flameMat);
      flame.position.set(0, 0.14, 0.26);
      tg.add(flame);

      const core = new THREE.Mesh(coreGeo, flameCoreMat);
      core.position.set(0, 0.15, 0.26);
      tg.add(core);

      const light = new THREE.PointLight(0xffb45a, 1.85, 11.5, 1.6);
      light.position.set(0, 0.42, 0.42);
      tg.add(light);

      root.add(tg);
      torches.push({ flame, core, light, phase: side * 1.9 });
    }
  }

  // --- Door Opening State (0 = closed, 1 = open facing north -Z) ---
  let doorProgress = initialOpen ? 1 : 0;
  let targetProgress = initialOpen ? 1 : 0;
  let lastUpdateTime = null;

  const applyDoorAngles = () => {
    // Ease smoothly for weighty stone-hall double doors
    const eased = doorProgress * doorProgress * (3 - 2 * doorProgress);
    const angle = eased * maxOpenAngle;
    // Right-hand rule around +Y:
    // Left leaf (extends +X from -doorHalfW): +angle swings toward -Z (NORTH)
    // Right leaf (extends -X from +doorHalfW): -angle swings toward -Z (NORTH)
    leftDoorPivot.rotation.y = angle;
    rightDoorPivot.rotation.y = -angle;
  };
  applyDoorAngles();

  const setDoorOpen = (open, instant = false) => {
    targetProgress = open ? 1 : 0;
    if (instant) {
      doorProgress = targetProgress;
      applyDoorAngles();
    }
  };

  const setDoorProgress = (p) => {
    const clamped = Math.max(0, Math.min(1, p));
    doorProgress = clamped;
    targetProgress = clamped;
    applyDoorAngles();
  };

  const update = (time = 0, dtOverride = null, playerZ = null, worldZ = null) => {
    let dt = dtOverride;
    if (dt === null || !Number.isFinite(dt)) {
      dt = lastUpdateTime === null ? 0.016 : Math.max(0, Math.min(0.1, time - lastUpdateTime));
      lastUpdateTime = time;
    }

    // Approach auto-open check when playerZ and worldZ are supplied
    if (playerZ !== null && worldZ !== null) {
      const dist = Math.abs(playerZ - worldZ);
      if (dist <= triggerDistance) {
        targetProgress = 1;
      }
    }

    if (Math.abs(doorProgress - targetProgress) > 0.0005) {
      const speed = targetProgress > doorProgress ? 0.85 : 1.05; // Heavy smooth opening
      if (doorProgress < targetProgress) {
        doorProgress = Math.min(targetProgress, doorProgress + dt * speed);
      } else {
        doorProgress = Math.max(targetProgress, doorProgress - dt * speed);
      }
      applyDoorAngles();
    }

    // Subtle banner draft sway
    for (const b of banners) {
      b.pivot.rotation.x = 0.05 + Math.sin(time * 1.65 + b.phase) * 0.055;
    }

    // Torch flicker
    for (const t of torches) {
      const f =
        0.88 +
        Math.sin(time * 9.5 + t.phase) * 0.08 +
        Math.cos(time * 14.2 + t.phase * 1.7) * 0.05;
      t.flame.scale.set(0.95 + (f - 0.88) * 0.4, f * 1.06, 0.95 + (f - 0.88) * 0.4);
      t.core.scale.setScalar(0.92 + (f - 0.88) * 0.5);
      t.light.intensity = 1.65 * f;
    }
  };

  const getObstacles = (worldZ = 0) => {
    const obs = [];
    // Left and right solid wall wings
    for (let x = doorHalfW + 0.9; x <= outerHalfW - 0.4; x += 1.4) {
      obs.push({ x: -x, z: worldZ, radius: 0.95, kind: 'wall' });
      obs.push({ x, z: worldZ, radius: 0.95, kind: 'wall' });
    }
    // Block the doorway while mostly closed
    if (doorProgress < 0.65) {
      for (let x = -doorHalfW + 0.55; x <= doorHalfW - 0.55; x += 1.0) {
        obs.push({ x, z: worldZ, radius: 0.65, kind: 'door' });
      }
    }
    return obs;
  };

  const dispose = () => {
    for (const g of geometries) g.dispose();
    for (const m of materials) m.dispose();
    for (const t of ownedTextures) t.dispose();
  };

  return {
    root,
    group,
    halfWidth,
    width: outerHalfW * 2,
    wallHeight,
    wallDepth,
    doorHalfW,
    triggerDistance,
    leftDoorPivot,
    rightDoorPivot,
    torchPositions,
    get isOpen() {
      return targetProgress >= 0.99;
    },
    get openProgress() {
      return doorProgress;
    },
    setDoorOpen,
    setDoorProgress,
    getObstacles,
    update,
    dispose,
  };
}

export default createThroneRoomDoorModel;
