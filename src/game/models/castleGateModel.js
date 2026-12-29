import * as THREE from 'three';
import { cloneTiledTexture } from '../textures.js';

/**
 * Recomputes clean world-scaled box-projected UVs on an ExtrudeGeometry/BoxGeometry
 * so stone masonry tiles evenly across front/back faces, sides, and the inner arch tunnel.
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

/**
 * Inverse helper: returns the arch crown/contour Y at horizontal coordinate |x|.
 */
function sampleGothicArchYAtX(halfWidth, springY, archRise, x) {
  const ratio = Math.min(1, Math.abs(x) / halfWidth);
  const cosAngle = Math.pow(ratio, 1 / 0.92);
  const sinAngle = Math.sqrt(Math.max(0, 1 - cosAngle * cosAngle));
  return springY + archRise * Math.pow(sinAngle, 0.88);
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
 * Builds a low-poly tattered crimson banner hanging from an iron crossbar,
 * pivoted at y = 0 (the top rod) so rotation.x creates a natural sway.
 */
function buildTatteredBannerGeometry(width, height) {
  const shape = new THREE.Shape();
  const hw = width * 0.5;
  shape.moveTo(-hw, 0);
  shape.lineTo(hw, 0);
  shape.lineTo(hw, -height * 0.86);
  shape.lineTo(hw * 0.68, -height * 0.96);
  shape.lineTo(hw * 0.42, -height * 0.78);
  shape.lineTo(hw * 0.16, -height * 1.0);
  shape.lineTo(0, -height * 0.84);
  shape.lineTo(-hw * 0.22, -height * 0.98);
  shape.lineTo(-hw * 0.52, -height * 0.76);
  shape.lineTo(-hw * 0.78, -height * 0.93);
  shape.lineTo(-hw, -height * 0.82);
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
 * Grand low-res PS2-style gothic stone Castle Gate for the level 70 bonfire.
 * Scaled up and more monumental than `createCityWallModel`, featuring:
 * - 34m wide × 6.2m tall × 3.0m deep curtain wall
 * - Open walk-through gothic arched gateway (4.2m wide × 4.70m crown height)
 * - Raised iron portcullis tucked high in the upper arch (bottom spikes > y=4.15)
 * - Twin 9.4m chamfered gatehouse towers with corbelled machicolations & arrow-slits
 * - Double-layered beveled voussoirs, carved keystone, and stepped jambs
 * - Hanging tattered crimson banners and flickering tower braziers/beacons
 */
export function createCastleGateModel(textures = {}, options = {}) {
  const root = new THREE.Group();
  const group = root;

  const wallWidth = options.width ?? 34.0;
  const halfWallW = wallWidth * 0.5;
  const wallHeight = 6.2;
  const wallDepth = 3.0;

  const gateWidth = 4.2;
  const gateHalfW = gateWidth * 0.5;
  const springY = 2.65;
  const archRise = 2.05; // Total arch crown height = 4.70 m
  const gateHeight = springY + archRise;

  const stoneTex = configureLowResStoneTexture(textures.cityWallStone || textures.mossyRock);
  const trimTex = configureLowResStoneTexture(textures.cityWallStone || textures.mossyRock);
  const ironTex = textures.rustedBlade ? cloneTiledTexture(textures.rustedBlade, 1, 2) : null;
  const bannerTex = textures.cloakCrimson ? cloneTiledTexture(textures.cloakCrimson, 1, 1) : null;
  if (bannerTex) {
    bannerTex.minFilter = THREE.LinearFilter;
    bannerTex.magFilter = THREE.NearestFilter;
    bannerTex.generateMipmaps = false;
    bannerTex.anisotropy = 1;
    bannerTex.needsUpdate = true;
  }

  const wallMat = new THREE.MeshStandardMaterial({
    map: stoneTex,
    color: new THREE.Color('#c2beb6'),
    roughness: 0.9,
    metalness: 0.06,
  });

  const trimStoneMat = new THREE.MeshStandardMaterial({
    map: trimTex,
    color: new THREE.Color('#9f9b93'),
    roughness: 0.84,
    metalness: 0.08,
  });

  const darkStoneMat = new THREE.MeshStandardMaterial({
    map: trimTex,
    color: new THREE.Color('#706c66'),
    roughness: 0.92,
    metalness: 0.07,
  });

  const slitRecessMat = new THREE.MeshBasicMaterial({
    color: 0x0b0a0c,
  });

  const ironMat = new THREE.MeshStandardMaterial({
    map: ironTex,
    color: new THREE.Color('#383434'),
    roughness: 0.5,
    metalness: 0.74,
  });

  const bannerMat = new THREE.MeshStandardMaterial({
    map: bannerTex,
    color: bannerTex ? new THREE.Color('#9e2b32') : new THREE.Color('#7a1c22'),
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
    trimStoneMat,
    darkStoneMat,
    slitRecessMat,
    ironMat,
    bannerMat,
    flameMat,
    emberMat,
  ];
  const trackGeo = (g) => {
    geometries.push(g);
    return g;
  };

  // --- Main curtain wall body with wide open central gothic arched gateway ---
  const wallShape = new THREE.Shape();
  wallShape.moveTo(-halfWallW, 0);
  wallShape.lineTo(-gateHalfW, 0);
  wallShape.lineTo(-gateHalfW, springY);

  const archSegs = 18;
  for (let i = 1; i <= archSegs; i++) {
    const pt = sampleGothicArchPoint(gateHalfW, springY, archRise, -1, i / archSegs);
    wallShape.lineTo(pt.x, pt.y);
  }
  for (let i = archSegs - 1; i >= 0; i--) {
    const pt = sampleGothicArchPoint(gateHalfW, springY, archRise, 1, i / archSegs);
    wallShape.lineTo(pt.x, pt.y);
  }

  wallShape.lineTo(gateHalfW, 0);
  wallShape.lineTo(halfWallW, 0);
  wallShape.lineTo(halfWallW, wallHeight);
  wallShape.lineTo(-halfWallW, wallHeight);
  wallShape.closePath();

  const mainWallGeo = trackGeo(
    new THREE.ExtrudeGeometry(wallShape, {
      depth: wallDepth,
      bevelEnabled: true,
      bevelThickness: 0.05,
      bevelSize: 0.04,
      bevelSegments: 2,
      curveSegments: 18,
    })
  );
  mainWallGeo.translate(0, 0, -wallDepth * 0.5);
  applyBoxPlanarUVs(mainWallGeo, 2.5);
  const mainWall = new THREE.Mesh(mainWallGeo, wallMat);
  mainWall.castShadow = true;
  mainWall.receiveShadow = true;
  root.add(mainWall);

  // --- Stepped stone plinths along both curtain wall wings ---
  for (const side of [-1, 1]) {
    const plinthW = halfWallW - gateHalfW + 0.1;
    const plinthX = side * (gateHalfW + plinthW * 0.5 - 0.05);

    const lowerPlinthGeo = trackGeo(new THREE.BoxGeometry(plinthW, 0.56, wallDepth + 0.44));
    applyBoxPlanarUVs(lowerPlinthGeo, 2.2);
    const lowerPlinth = new THREE.Mesh(lowerPlinthGeo, darkStoneMat);
    lowerPlinth.position.set(plinthX, 0.28, 0);
    lowerPlinth.castShadow = true;
    lowerPlinth.receiveShadow = true;
    root.add(lowerPlinth);

    const upperPlinthGeo = trackGeo(new THREE.BoxGeometry(plinthW, 0.34, wallDepth + 0.24));
    applyBoxPlanarUVs(upperPlinthGeo, 2.2);
    const upperPlinth = new THREE.Mesh(upperPlinthGeo, trimStoneMat);
    upperPlinth.position.set(plinthX, 0.72, 0);
    upperPlinth.castShadow = true;
    upperPlinth.receiveShadow = true;
    root.add(upperPlinth);
  }

  // --- Raised iron portcullis tucked high inside the upper arch (bottom spikes >= y 4.18) ---
  const portcullisZ = wallDepth * 0.5 - 0.52;
  const barRadius = 0.036;
  const spikeHeight = 0.14;
  const spikeGeo = trackGeo(new THREE.ConeGeometry(barRadius * 1.15, spikeHeight, 6));
  const barSpacing = 0.34;
  const portcullisHalfSpan = 1.08;

  for (let bx = -portcullisHalfSpan; bx <= portcullisHalfSpan + 0.001; bx += barSpacing) {
    const archTopY = sampleGothicArchYAtX(gateHalfW, springY, archRise, bx) + 0.04;
    const barBottomY = 4.30; // Tip of downward spike sits at y = 4.16 (> 4.15)
    if (archTopY <= barBottomY + 0.06) continue;

    const barLen = archTopY - barBottomY;
    const barGeo = trackGeo(new THREE.CylinderGeometry(barRadius, barRadius, barLen, 6));
    const bar = new THREE.Mesh(barGeo, ironMat);
    bar.position.set(bx, barBottomY + barLen * 0.5, portcullisZ);
    bar.castShadow = true;
    root.add(bar);

    const spike = new THREE.Mesh(spikeGeo, ironMat);
    spike.rotation.x = Math.PI;
    spike.position.set(bx, barBottomY - spikeHeight * 0.5 + 0.02, portcullisZ);
    root.add(spike);
  }

  // Horizontal iron cross-bars inside the raised portcullis
  const crossHeights = [4.36, 4.52];
  for (const cy of crossHeights) {
    // Compute max safe x inside arch at cy
    const frac = Math.min(0.99, (cy - springY) / archRise);
    const sinAngle = Math.pow(frac, 1 / 0.88);
    const cosAngle = Math.sqrt(Math.max(0, 1 - sinAngle * sinAngle));
    const maxX = Math.max(0.4, gateHalfW * Math.pow(cosAngle, 0.92) - 0.06);
    const crossGeo = trackGeo(new THREE.BoxGeometry(maxX * 2, 0.06, 0.08));
    const cross = new THREE.Mesh(crossGeo, ironMat);
    cross.position.set(0, cy, portcullisZ);
    root.add(cross);
  }

  // --- Double-layered beveled radial voussoirs, keystone & stepped jambs (front & back) ---
  const innerVoussoirGeo = trackGeo(new THREE.BoxGeometry(0.36, 0.44, 0.28));
  applyBoxPlanarUVs(innerVoussoirGeo, 1.5);
  const outerVoussoirGeo = trackGeo(new THREE.BoxGeometry(0.40, 0.28, 0.36));
  applyBoxPlanarUVs(outerVoussoirGeo, 1.5);
  const keystoneGeo = trackGeo(new THREE.BoxGeometry(0.52, 0.78, 0.44));
  applyBoxPlanarUVs(keystoneGeo, 1.5);
  const keystoneCapGeo = trackGeo(new THREE.BoxGeometry(0.62, 0.16, 0.50));
  applyBoxPlanarUVs(keystoneCapGeo, 1.4);
  const jambBlockGeo = trackGeo(new THREE.BoxGeometry(0.40, 0.42, 0.32));
  applyBoxPlanarUVs(jambBlockGeo, 1.5);

  for (const faceZ of [-1, 1]) {
    const zPos = faceZ * (wallDepth * 0.5 + 0.08);

    // Stepped vertical gate jamb stones up to springing line
    for (const side of [-1, 1]) {
      for (let j = 0; j < 6; j++) {
        const y = 0.25 + j * 0.42;
        const proj = j % 2 === 0 ? 0.04 : -0.02;
        const jamb = new THREE.Mesh(jambBlockGeo, j % 2 === 0 ? trimStoneMat : darkStoneMat);
        jamb.position.set(side * (gateHalfW + 0.16), y, zPos + faceZ * proj);
        jamb.castShadow = true;
        jamb.receiveShadow = true;
        root.add(jamb);
      }
    }

    // Inner & outer radial voussoirs following the gothic arch
    const archBlockCount = 9;
    for (const side of [-1, 1]) {
      for (let i = 0; i < archBlockCount; i++) {
        const t = (i + 0.45) / archBlockCount;

        // Inner layer
        const ptIn = sampleGothicArchPoint(gateHalfW + 0.18, springY, archRise + 0.18, side, t);
        const ptInNext = sampleGothicArchPoint(
          gateHalfW + 0.18,
          springY,
          archRise + 0.18,
          side,
          Math.min(1, t + 0.04)
        );
        const rotIn = Math.atan2(ptInNext.y - ptIn.y, ptInNext.x - ptIn.x) - Math.PI * 0.5;
        const blockIn = new THREE.Mesh(
          innerVoussoirGeo,
          i % 2 === 0 ? trimStoneMat : darkStoneMat
        );
        blockIn.position.set(ptIn.x, ptIn.y, zPos);
        blockIn.rotation.z = rotIn;
        blockIn.castShadow = true;
        blockIn.receiveShadow = true;
        root.add(blockIn);

        // Outer beveled hood-mold layer
        const ptOut = sampleGothicArchPoint(gateHalfW + 0.46, springY, archRise + 0.46, side, t);
        const ptOutNext = sampleGothicArchPoint(
          gateHalfW + 0.46,
          springY,
          archRise + 0.46,
          side,
          Math.min(1, t + 0.04)
        );
        const rotOut = Math.atan2(ptOutNext.y - ptOut.y, ptOutNext.x - ptOut.x) - Math.PI * 0.5;
        const blockOut = new THREE.Mesh(
          outerVoussoirGeo,
          i % 2 === 0 ? darkStoneMat : trimStoneMat
        );
        blockOut.position.set(ptOut.x, ptOut.y, zPos + faceZ * 0.06);
        blockOut.rotation.z = rotOut;
        blockOut.castShadow = true;
        blockOut.receiveShadow = true;
        root.add(blockOut);
      }
    }

    // Large projecting carved keystone at crown
    const keystone = new THREE.Mesh(keystoneGeo, trimStoneMat);
    keystone.position.set(0, gateHeight + 0.30, zPos + faceZ * 0.10);
    keystone.castShadow = true;
    keystone.receiveShadow = true;
    root.add(keystone);

    const keystoneCap = new THREE.Mesh(keystoneCapGeo, darkStoneMat);
    keystoneCap.position.set(0, gateHeight + 0.72, zPos + faceZ * 0.13);
    keystoneCap.castShadow = true;
    keystoneCap.receiveShadow = true;
    root.add(keystoneCap);
  }

  // --- Grand Flanking Gatehouse Towers (x = ±3.25, height = 9.4 m) ---
  const towerPositions = [-3.25, 3.25];
  const towerW = 2.30;
  const towerD = wallDepth + 1.35; // 4.35m deep
  const towerShaftH = 8.65;
  const towerTopY = 9.4;

  const towerShaftGeo = trackGeo(new THREE.BoxGeometry(towerW, towerShaftH, towerD));
  applyBoxPlanarUVs(towerShaftGeo, 2.4);
  const towerPilasterGeo = trackGeo(new THREE.BoxGeometry(0.36, towerShaftH + 0.15, 0.36));
  applyBoxPlanarUVs(towerPilasterGeo, 2.0);
  const towerBase1Geo = trackGeo(new THREE.BoxGeometry(towerW + 0.52, 0.62, towerD + 0.56));
  applyBoxPlanarUVs(towerBase1Geo, 2.2);
  const towerBase2Geo = trackGeo(new THREE.BoxGeometry(towerW + 0.30, 0.44, towerD + 0.34));
  applyBoxPlanarUVs(towerBase2Geo, 2.0);
  const towerStringGeo = trackGeo(new THREE.BoxGeometry(towerW + 0.22, 0.22, towerD + 0.24));
  applyBoxPlanarUVs(towerStringGeo, 1.8);
  const towerMachGeo = trackGeo(new THREE.BoxGeometry(towerW + 0.56, 0.34, towerD + 0.56));
  applyBoxPlanarUVs(towerMachGeo, 2.0);
  const towerCorbelGeo = trackGeo(new THREE.BoxGeometry(0.24, 0.44, 0.28));
  const towerMerlonGeo = trackGeo(new THREE.BoxGeometry(0.56, 0.66, 0.34));
  applyBoxPlanarUVs(towerMerlonGeo, 1.5);
  const towerMerlonCapGeo = trackGeo(new THREE.BoxGeometry(0.64, 0.12, 0.42));

  // Arrow-slit geometry components
  const slitRecessGeo = trackGeo(new THREE.BoxGeometry(0.22, 1.28, 0.14));
  const slitFrameSideGeo = trackGeo(new THREE.BoxGeometry(0.14, 1.44, 0.20));
  const slitFrameCapGeo = trackGeo(new THREE.BoxGeometry(0.50, 0.16, 0.24));
  const slitCrossGeo = trackGeo(new THREE.BoxGeometry(0.46, 0.10, 0.16));

  for (const px of towerPositions) {
    const tower = new THREE.Group();
    tower.position.set(px, 0, 0);

    // Main shaft
    const shaft = new THREE.Mesh(towerShaftGeo, wallMat);
    shaft.position.set(0, towerShaftH * 0.5, 0);
    shaft.castShadow = true;
    shaft.receiveShadow = true;
    tower.add(shaft);

    // Chamfered corner pilasters for gothic silhouette
    for (const cx of [-1, 1]) {
      for (const cz of [-1, 1]) {
        const pilaster = new THREE.Mesh(towerPilasterGeo, trimStoneMat);
        pilaster.position.set(cx * (towerW * 0.5 - 0.04), towerShaftH * 0.5, cz * (towerD * 0.5 - 0.04));
        pilaster.castShadow = true;
        pilaster.receiveShadow = true;
        tower.add(pilaster);
      }
    }

    // Two-tier stepped plinth base
    const base1 = new THREE.Mesh(towerBase1Geo, darkStoneMat);
    base1.position.set(0, 0.31, 0);
    base1.castShadow = true;
    base1.receiveShadow = true;
    tower.add(base1);

    const base2 = new THREE.Mesh(towerBase2Geo, trimStoneMat);
    base2.position.set(0, 0.84, 0);
    base2.castShadow = true;
    base2.receiveShadow = true;
    tower.add(base2);

    // Mid-height stringcourse band tied to curtain wall height
    const stringBand = new THREE.Mesh(towerStringGeo, darkStoneMat);
    stringBand.position.set(0, wallHeight - 0.05, 0);
    stringBand.castShadow = true;
    stringBand.receiveShadow = true;
    tower.add(stringBand);

    // Projecting upper corbelled machicolation / hoarding ledge
    const machLedge = new THREE.Mesh(towerMachGeo, trimStoneMat);
    machLedge.position.set(0, towerShaftH, 0);
    machLedge.castShadow = true;
    machLedge.receiveShadow = true;
    tower.add(machLedge);

    // Corbels beneath machicolation on front & back faces
    for (const fz of [-1, 1]) {
      const cz = fz * (towerD * 0.5 + 0.14);
      for (let cx = -0.82; cx <= 0.83; cx += 0.55) {
        const corbel = new THREE.Mesh(towerCorbelGeo, darkStoneMat);
        corbel.position.set(cx, towerShaftH - 0.32, cz);
        corbel.castShadow = true;
        tower.add(corbel);
      }
    }
    // Corbels on outer/inner tower sides
    for (const fx of [-1, 1]) {
      const cx = fx * (towerW * 0.5 + 0.14);
      for (let cz = -1.65; cz <= 1.66; cz += 0.82) {
        const corbel = new THREE.Mesh(towerCorbelGeo, darkStoneMat);
        corbel.rotation.y = Math.PI * 0.5;
        corbel.position.set(cx, towerShaftH - 0.32, cz);
        corbel.castShadow = true;
        tower.add(corbel);
      }
    }

    // Taller crenellated battlements topping out around y = 9.4–9.55 m
    const merlonY = towerTopY - 0.25;
    for (const mz of [-(towerD * 0.5 + 0.11), towerD * 0.5 + 0.11]) {
      for (const mx of [-0.95, 0, 0.95]) {
        const merlon = new THREE.Mesh(towerMerlonGeo, trimStoneMat);
        merlon.position.set(mx, merlonY, mz);
        merlon.castShadow = true;
        merlon.receiveShadow = true;
        tower.add(merlon);

        const cap = new THREE.Mesh(towerMerlonCapGeo, darkStoneMat);
        cap.position.set(mx, merlonY + 0.39, mz);
        cap.castShadow = true;
        tower.add(cap);
      }
    }
    for (const mx of [-(towerW * 0.5 + 0.11), towerW * 0.5 + 0.11]) {
      for (const mz of [-1.25, 0, 1.25]) {
        const merlon = new THREE.Mesh(towerMerlonGeo, trimStoneMat);
        merlon.rotation.y = Math.PI * 0.5;
        merlon.position.set(mx, merlonY, mz);
        merlon.castShadow = true;
        merlon.receiveShadow = true;
        tower.add(merlon);

        const cap = new THREE.Mesh(towerMerlonCapGeo, darkStoneMat);
        cap.rotation.y = Math.PI * 0.5;
        cap.position.set(mx, merlonY + 0.39, mz);
        cap.castShadow = true;
        tower.add(cap);
      }
    }

    // Narrow dark recessed gothic arrow-slit windows on front (+Z) and back (-Z) faces
    for (const fz of [-1, 1]) {
      const slitGroup = new THREE.Group();
      slitGroup.position.set(0, 7.15, fz * (towerD * 0.5 + 0.02));

      const recess = new THREE.Mesh(slitRecessGeo, slitRecessMat);
      slitGroup.add(recess);

      const slitCross = new THREE.Mesh(slitCrossGeo, slitRecessMat);
      slitCross.position.set(0, 0.16, fz * 0.01);
      slitGroup.add(slitCross);

      for (const sx of [-0.18, 0.18]) {
        const frameSide = new THREE.Mesh(slitFrameSideGeo, darkStoneMat);
        frameSide.position.set(sx, 0, fz * 0.04);
        slitGroup.add(frameSide);
      }
      const frameTop = new THREE.Mesh(slitFrameCapGeo, trimStoneMat);
      frameTop.position.set(0, 0.72, fz * 0.06);
      slitGroup.add(frameTop);

      const frameBot = new THREE.Mesh(slitFrameCapGeo, darkStoneMat);
      frameBot.position.set(0, -0.72, fz * 0.06);
      slitGroup.add(frameBot);

      tower.add(slitGroup);
    }

    root.add(tower);
  }

  // --- Intermediate curtain-wall buttress piers & end bastion piers ---
  const endPierPositions = [-halfWallW + 0.55, halfWallW - 0.55];
  const intermediateCandidates = [8.2, 12.6];
  const intermediatePierPositions = [];
  for (const dist of intermediateCandidates) {
    if (dist < halfWallW - 2.0) {
      intermediatePierPositions.push(-dist, dist);
    }
  }
  const allExtraPierPositions = [...intermediatePierPositions, ...endPierPositions];

  const extraPierGeo = trackGeo(new THREE.BoxGeometry(1.12, wallHeight + 0.55, wallDepth + 0.62));
  applyBoxPlanarUVs(extraPierGeo, 2.3);
  const extraCapGeo = trackGeo(new THREE.BoxGeometry(1.34, 0.28, wallDepth + 0.80));
  applyBoxPlanarUVs(extraCapGeo, 1.9);
  const extraBaseGeo = trackGeo(new THREE.BoxGeometry(1.36, 0.62, wallDepth + 0.86));
  applyBoxPlanarUVs(extraBaseGeo, 2.1);

  for (const px of allExtraPierPositions) {
    const pier = new THREE.Mesh(extraPierGeo, wallMat);
    pier.position.set(px, (wallHeight + 0.55) * 0.5, 0);
    pier.castShadow = true;
    pier.receiveShadow = true;
    root.add(pier);

    const base = new THREE.Mesh(extraBaseGeo, darkStoneMat);
    base.position.set(px, 0.31, 0);
    base.castShadow = true;
    base.receiveShadow = true;
    root.add(base);

    const cap = new THREE.Mesh(extraCapGeo, trimStoneMat);
    cap.position.set(px, wallHeight + 0.55, 0);
    cap.castShadow = true;
    cap.receiveShadow = true;
    root.add(cap);
  }

  const nearAnyPier = (x, margin) => {
    for (const tx of towerPositions) {
      if (Math.abs(x - tx) < margin + 0.62) return true;
    }
    return allExtraPierPositions.some((px) => Math.abs(x - px) < margin);
  };

  // --- Overhanging cornice ledge, corbels & crenellated battlements along full 34m width ---
  const ledgeGeo = trackGeo(new THREE.BoxGeometry(wallWidth + 0.32, 0.28, wallDepth + 0.48));
  applyBoxPlanarUVs(ledgeGeo, 2.1);
  const ledge = new THREE.Mesh(ledgeGeo, trimStoneMat);
  ledge.position.set(0, wallHeight - 0.04, 0);
  ledge.castShadow = true;
  ledge.receiveShadow = true;
  root.add(ledge);

  const corbelGeo = trackGeo(new THREE.BoxGeometry(0.26, 0.42, 0.30));
  for (const faceZ of [-1, 1]) {
    const cz = faceZ * (wallDepth * 0.5 + 0.16);
    for (let x = -halfWallW + 1.05; x <= halfWallW - 1.05; x += 0.92) {
      if (nearAnyPier(x, 0.72)) continue;
      const corbel = new THREE.Mesh(corbelGeo, darkStoneMat);
      corbel.position.set(x, wallHeight - 0.36, cz);
      corbel.castShadow = true;
      corbel.receiveShadow = true;
      root.add(corbel);
    }
  }

  const merlonGeo = trackGeo(new THREE.BoxGeometry(0.76, 0.78, 0.38));
  applyBoxPlanarUVs(merlonGeo, 1.5);
  const merlonCapGeo = trackGeo(new THREE.BoxGeometry(0.86, 0.12, 0.46));
  for (const faceZ of [-1, 1]) {
    const mz = faceZ * (wallDepth * 0.5 - 0.02);
    for (let x = -halfWallW + 1.3; x <= halfWallW - 1.3; x += 1.15) {
      if (nearAnyPier(x, 0.85)) continue;
      const merlon = new THREE.Mesh(merlonGeo, trimStoneMat);
      merlon.position.set(x, wallHeight + 0.49, mz);
      merlon.castShadow = true;
      merlon.receiveShadow = true;
      root.add(merlon);

      const mCap = new THREE.Mesh(merlonCapGeo, darkStoneMat);
      mCap.position.set(x, wallHeight + 0.94, mz);
      mCap.castShadow = true;
      mCap.receiveShadow = true;
      root.add(mCap);
    }
  }

  // Wall-walk floor slab between front & back parapets
  const walkSlabGeo = trackGeo(new THREE.BoxGeometry(wallWidth, 0.14, wallDepth - 0.36));
  applyBoxPlanarUVs(walkSlabGeo, 2.2);
  const walkSlab = new THREE.Mesh(walkSlabGeo, darkStoneMat);
  walkSlab.position.set(0, wallHeight + 0.1, 0);
  walkSlab.receiveShadow = true;
  root.add(walkSlab);

  // Flush stone threshold paving running straight through the open archway
  const thresholdGeo = trackGeo(new THREE.BoxGeometry(gateWidth + 0.16, 0.06, wallDepth + 1.2));
  applyBoxPlanarUVs(thresholdGeo, 1.7);
  const threshold = new THREE.Mesh(thresholdGeo, darkStoneMat);
  threshold.position.set(0, 0.03, 0);
  threshold.receiveShadow = true;
  root.add(threshold);

  // --- Hanging tattered crimson banners on front face of twin towers ---
  const banners = [];
  const bannerGeo = trackGeo(buildTatteredBannerGeometry(1.18, 2.45));
  const rodGeo = trackGeo(new THREE.CylinderGeometry(0.036, 0.036, 1.48, 8));
  const finialGeo = trackGeo(new THREE.SphereGeometry(0.068, 8, 6));
  const rodBracketGeo = trackGeo(new THREE.BoxGeometry(0.07, 0.07, 0.24));

  for (const side of [-1, 1]) {
    const anchor = new THREE.Group();
    anchor.position.set(side * 3.25, 4.18, towerD * 0.5 + 0.20);

    const rod = new THREE.Mesh(rodGeo, ironMat);
    rod.rotation.z = Math.PI * 0.5;
    anchor.add(rod);

    for (const fx of [-0.78, 0.78]) {
      const finial = new THREE.Mesh(finialGeo, ironMat);
      finial.position.set(fx, 0, 0);
      anchor.add(finial);
    }

    for (const bx of [-0.46, 0.46]) {
      const bracket = new THREE.Mesh(rodBracketGeo, ironMat);
      bracket.position.set(bx, 0, -0.11);
      anchor.add(bracket);
    }

    const clothPivot = new THREE.Group();
    clothPivot.position.set(0, -0.02, 0.01);
    const cloth = new THREE.Mesh(bannerGeo, bannerMat);
    cloth.castShadow = true;
    clothPivot.add(cloth);
    anchor.add(clothPivot);

    banners.push({ pivot: clothPivot, phase: side * 0.9 });
    root.add(anchor);
  }

  // --- Large iron wall braziers ABOVE the red banners & smaller upper tower beacons ---
  const flames = [];
  const wallBracketGeo = trackGeo(new THREE.BoxGeometry(0.14, 0.14, 0.58));
  const wallBowlGeo = trackGeo(new THREE.CylinderGeometry(0.32, 0.17, 0.34, 12));
  const wallFlameGeo = trackGeo(new THREE.ConeGeometry(0.19, 0.58, 10));
  const wallEmberGeo = trackGeo(new THREE.SphereGeometry(0.16, 10, 8));

  const beaconStandGeo = trackGeo(new THREE.CylinderGeometry(0.08, 0.14, 0.44, 8));
  const beaconBowlGeo = trackGeo(new THREE.CylinderGeometry(0.24, 0.12, 0.24, 10));
  const beaconFlameGeo = trackGeo(new THREE.ConeGeometry(0.14, 0.44, 8));
  const beaconEmberGeo = trackGeo(new THREE.SphereGeometry(0.12, 8, 6));

  for (const side of [-1, 1]) {
    // Large wall brazier mounted above the red banner on each gatehouse tower
    const sconce = new THREE.Group();
    sconce.position.set(side * 3.25, 5.12, towerD * 0.5 + 0.08);

    const bracket = new THREE.Mesh(wallBracketGeo, ironMat);
    bracket.position.set(0, -0.09, 0.24);
    sconce.add(bracket);

    const bowl = new THREE.Mesh(wallBowlGeo, ironMat);
    bowl.position.set(0, 0.12, 0.46);
    bowl.castShadow = true;
    sconce.add(bowl);

    const ember = new THREE.Mesh(wallEmberGeo, emberMat);
    ember.scale.set(1.25, 0.55, 1.25);
    ember.position.set(0, 0.28, 0.46);
    sconce.add(ember);

    const flame = new THREE.Mesh(wallFlameGeo, flameMat);
    flame.position.set(0, 0.52, 0.46);
    sconce.add(flame);
    flames.push({ flame, ember, phase: side * 1.4, speed: 9.2, baseScale: 1.0 });

    root.add(sconce);

    // Smaller upper tower beacon atop each gatehouse tower
    const beacon = new THREE.Group();
    beacon.position.set(side * 3.25, towerShaftH + 0.17, 0);

    const stand = new THREE.Mesh(beaconStandGeo, ironMat);
    stand.position.set(0, 0.22, 0);
    beacon.add(stand);

    const bBowl = new THREE.Mesh(beaconBowlGeo, ironMat);
    bBowl.position.set(0, 0.50, 0);
    bBowl.castShadow = true;
    beacon.add(bBowl);

    const bEmber = new THREE.Mesh(beaconEmberGeo, emberMat);
    bEmber.scale.set(1.2, 0.55, 1.2);
    bEmber.position.set(0, 0.62, 0);
    beacon.add(bEmber);

    const bFlame = new THREE.Mesh(beaconFlameGeo, flameMat);
    bFlame.position.set(0, 0.80, 0);
    beacon.add(bFlame);
    flames.push({ flame: bFlame, ember: bEmber, phase: side * 2.6 + 1.1, speed: 10.6, baseScale: 0.96 });

    root.add(beacon);
  }

  function update(time = 0) {
    for (const f of flames) {
      const flicker =
        Math.sin(time * f.speed + f.phase) * 0.11 +
        Math.sin(time * (f.speed * 1.7) + f.phase * 2) * 0.06;
      const s = f.baseScale;
      f.flame.scale.set(s * (1 + flicker * 0.6), s * (1 + flicker * 1.4), s * (1 + flicker * 0.6));
      f.flame.rotation.z = flicker * 0.32;
      f.ember.scale.set(s * (1.2 + flicker * 0.25), s * 0.55, s * (1.2 + flicker * 0.25));
    }

    for (const b of banners) {
      b.pivot.rotation.x = 0.04 + Math.sin(time * 1.9 + b.phase) * 0.06 + Math.sin(time * 3.7 + b.phase) * 0.025;
      b.pivot.rotation.z = Math.sin(time * 1.3 + b.phase * 1.4) * 0.018;
    }
  }

  function dispose() {
    for (const g of geometries) g.dispose();
    for (const m of materials) m.dispose();
    stoneTex?.dispose();
    trimTex?.dispose();
    ironTex?.dispose();
    bannerTex?.dispose();
  }

  return {
    root,
    group,
    width: wallWidth,
    gateWidth,
    gateHeight,
    update,
    dispose,
  };
}
