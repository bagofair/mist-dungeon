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
 * Low-res PS2-style gothic stone city wall with a wide open central arched gateway
 * (no door or portcullis so the player can walk straight through), carved voussoirs &
 * keystone, flanking bastion piers, crenellated battlements, and flickering wall braziers.
 */
export function createCityWallModel(textures = {}, options = {}) {
  const root = new THREE.Group();
  const group = root;

  const wallWidth = options.width ?? 28.0;
  const halfWallW = wallWidth * 0.5;
  const wallHeight = 4.4;
  const wallDepth = 2.2;

  const gateWidth = 2.85;
  const gateHalfW = gateWidth * 0.5;
  const springY = 1.85;
  const archRise = 1.38; // Total arch crown height = 3.23 m

  const stoneTex = configureLowResStoneTexture(textures.cityWallStone || textures.mossyRock);
  const trimTex = configureLowResStoneTexture(textures.cityWallStone || textures.mossyRock);

  const wallMat = new THREE.MeshStandardMaterial({
    map: stoneTex,
    color: new THREE.Color('#c8c4bc'),
    roughness: 0.9,
    metalness: 0.06,
  });

  const trimStoneMat = new THREE.MeshStandardMaterial({
    map: trimTex,
    color: new THREE.Color('#a8a49c'),
    roughness: 0.84,
    metalness: 0.08,
  });

  const darkStoneMat = new THREE.MeshStandardMaterial({
    map: trimTex,
    color: new THREE.Color('#7c7872'),
    roughness: 0.92,
    metalness: 0.06,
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

  const geometries = [];
  const materials = [wallMat, trimStoneMat, darkStoneMat, ironMat, flameMat, emberMat];
  const trackGeo = (g) => {
    geometries.push(g);
    return g;
  };

  // --- Main wall body with open central gothic arched gateway cutout ---
  const wallShape = new THREE.Shape();
  wallShape.moveTo(-halfWallW, 0);
  wallShape.lineTo(-gateHalfW, 0);
  wallShape.lineTo(-gateHalfW, springY);

  const archSegs = 16;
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
      bevelThickness: 0.04,
      bevelSize: 0.03,
      bevelSegments: 2,
      curveSegments: 16,
    })
  );
  mainWallGeo.translate(0, 0, -wallDepth * 0.5);
  applyBoxPlanarUVs(mainWallGeo, 2.35);
  const mainWall = new THREE.Mesh(mainWallGeo, wallMat);
  mainWall.castShadow = true;
  mainWall.receiveShadow = true;
  root.add(mainWall);

  // --- Sculpted stepped stone plinths along both sides of the gate ---
  for (const side of [-1, 1]) {
    const plinthW = halfWallW - gateHalfW + 0.08;
    const plinthX = side * (gateHalfW + plinthW * 0.5 - 0.04);
    const plinthGeo = trackGeo(new THREE.BoxGeometry(plinthW, 0.42, wallDepth + 0.28));
    applyBoxPlanarUVs(plinthGeo, 2.0);
    const plinth = new THREE.Mesh(plinthGeo, darkStoneMat);
    plinth.position.set(plinthX, 0.21, 0);
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    root.add(plinth);
  }

  // --- Carved stone archway voussoirs & keystone on front (+Z) and back (-Z) ---
  const voussoirGeo = trackGeo(new THREE.BoxGeometry(0.30, 0.38, 0.24));
  applyBoxPlanarUVs(voussoirGeo, 1.4);
  const keystoneGeo = trackGeo(new THREE.BoxGeometry(0.38, 0.54, 0.30));
  applyBoxPlanarUVs(keystoneGeo, 1.4);
  const jambBlockGeo = trackGeo(new THREE.BoxGeometry(0.30, 0.36, 0.24));
  applyBoxPlanarUVs(jambBlockGeo, 1.4);

  for (const faceZ of [-1, 1]) {
    const zPos = faceZ * (wallDepth * 0.5 + 0.06);

    // Vertical gate jamb stones up to springing line
    for (const side of [-1, 1]) {
      for (let j = 0; j < 5; j++) {
        const y = 0.22 + j * 0.38;
        const proj = j % 2 === 0 ? 0.02 : -0.02;
        const jamb = new THREE.Mesh(jambBlockGeo, j % 2 === 0 ? trimStoneMat : darkStoneMat);
        jamb.position.set(side * (gateHalfW + 0.12), y, zPos + faceZ * proj);
        jamb.castShadow = true;
        jamb.receiveShadow = true;
        root.add(jamb);
      }
    }

    // Radial voussoirs following both sides of the gothic arch
    const archBlockCount = 7;
    for (const side of [-1, 1]) {
      for (let i = 0; i < archBlockCount; i++) {
        const t = (i + 0.45) / archBlockCount;
        const pt = sampleGothicArchPoint(gateHalfW + 0.16, springY, archRise + 0.16, side, t);
        const ptNext = sampleGothicArchPoint(
          gateHalfW + 0.16,
          springY,
          archRise + 0.16,
          side,
          Math.min(1, t + 0.04)
        );
        const tx = ptNext.x - pt.x;
        const ty = ptNext.y - pt.y;
        const rotZ = Math.atan2(ty, tx) - Math.PI * 0.5;

        const block = new THREE.Mesh(voussoirGeo, i % 2 === 0 ? trimStoneMat : darkStoneMat);
        block.position.set(pt.x, pt.y, zPos);
        block.rotation.z = rotZ;
        block.castShadow = true;
        block.receiveShadow = true;
        root.add(block);
      }
    }

    // Projecting keystone at crown
    const keystone = new THREE.Mesh(keystoneGeo, trimStoneMat);
    keystone.position.set(0, springY + archRise + 0.20, zPos + faceZ * 0.04);
    keystone.castShadow = true;
    keystone.receiveShadow = true;
    root.add(keystone);
  }

  // --- Flanking gatehouse bastion buttresses ---
  for (const px of [-2.22, 2.22]) {
    const pierGeo = trackGeo(new THREE.BoxGeometry(1.08, wallHeight + 0.65, wallDepth + 0.68));
    applyBoxPlanarUVs(pierGeo, 2.2);
    const pier = new THREE.Mesh(pierGeo, wallMat);
    pier.position.set(px, (wallHeight + 0.65) * 0.5, 0);
    pier.castShadow = true;
    pier.receiveShadow = true;
    root.add(pier);

    const baseGeo = trackGeo(new THREE.BoxGeometry(1.28, 0.56, wallDepth + 0.92));
    applyBoxPlanarUVs(baseGeo, 2.0);
    const base = new THREE.Mesh(baseGeo, darkStoneMat);
    base.position.set(px, 0.28, 0);
    base.castShadow = true;
    base.receiveShadow = true;
    root.add(base);

    const capGeo = trackGeo(new THREE.BoxGeometry(1.26, 0.24, wallDepth + 0.86));
    applyBoxPlanarUVs(capGeo, 1.8);
    const cap = new THREE.Mesh(capGeo, trimStoneMat);
    cap.position.set(px, wallHeight + 0.65, 0);
    cap.castShadow = true;
    cap.receiveShadow = true;
    root.add(cap);

    for (const mx of [-0.36, 0.36]) {
      for (const mz of [-(wallDepth * 0.5 + 0.26), wallDepth * 0.5 + 0.26]) {
        const mGeo = trackGeo(new THREE.BoxGeometry(0.42, 0.52, 0.30));
        applyBoxPlanarUVs(mGeo, 1.4);
        const merlon = new THREE.Mesh(mGeo, trimStoneMat);
        merlon.position.set(px + mx, wallHeight + 1.03, mz);
        merlon.castShadow = true;
        merlon.receiveShadow = true;
        root.add(merlon);
      }
    }
  }

  // --- Intermediate curtain-wall buttress piers & end bastion piers ---
  const endPierPositions = [-halfWallW + 0.45, halfWallW - 0.45];
  const intermediatePierPositions = [];
  for (let dist = 6.8; dist < halfWallW - 2.2; dist += 4.6) {
    intermediatePierPositions.push(-dist, dist);
  }
  const allExtraPierPositions = [...intermediatePierPositions, ...endPierPositions];

  const endPierGeo = trackGeo(new THREE.BoxGeometry(0.95, wallHeight + 0.35, wallDepth + 0.44));
  applyBoxPlanarUVs(endPierGeo, 2.2);
  const endCapGeo = trackGeo(new THREE.BoxGeometry(1.12, 0.22, wallDepth + 0.60));
  applyBoxPlanarUVs(endCapGeo, 1.8);
  const endBaseGeo = trackGeo(new THREE.BoxGeometry(1.14, 0.50, wallDepth + 0.62));
  applyBoxPlanarUVs(endBaseGeo, 2.0);

  for (const px of allExtraPierPositions) {
    const endPier = new THREE.Mesh(endPierGeo, wallMat);
    endPier.position.set(px, (wallHeight + 0.35) * 0.5, 0);
    endPier.castShadow = true;
    endPier.receiveShadow = true;
    root.add(endPier);

    const endBase = new THREE.Mesh(endBaseGeo, darkStoneMat);
    endBase.position.set(px, 0.25, 0);
    endBase.castShadow = true;
    endBase.receiveShadow = true;
    root.add(endBase);

    const endCap = new THREE.Mesh(endCapGeo, trimStoneMat);
    endCap.position.set(px, wallHeight + 0.35, 0);
    endCap.castShadow = true;
    endCap.receiveShadow = true;
    root.add(endCap);
  }

  const allPierX = [-2.22, 2.22, ...allExtraPierPositions];
  const nearAnyPier = (x, margin) => allPierX.some((px) => Math.abs(x - px) < margin);

  // --- Overhanging cornice ledge, corbels & crenellated battlements ---
  const ledgeGeo = trackGeo(new THREE.BoxGeometry(wallWidth + 0.24, 0.24, wallDepth + 0.38));
  applyBoxPlanarUVs(ledgeGeo, 2.0);
  const ledge = new THREE.Mesh(ledgeGeo, trimStoneMat);
  ledge.position.set(0, wallHeight - 0.04, 0);
  ledge.castShadow = true;
  ledge.receiveShadow = true;
  root.add(ledge);

  const corbelGeo = trackGeo(new THREE.BoxGeometry(0.24, 0.34, 0.26));
  for (const faceZ of [-1, 1]) {
    const cz = faceZ * (wallDepth * 0.5 + 0.12);
    for (let x = -halfWallW + 0.9; x <= halfWallW - 0.9; x += 0.85) {
      if (nearAnyPier(x, 0.62)) continue;
      const corbel = new THREE.Mesh(corbelGeo, darkStoneMat);
      corbel.position.set(x, wallHeight - 0.30, cz);
      corbel.castShadow = true;
      corbel.receiveShadow = true;
      root.add(corbel);
    }
  }

  const merlonGeo = trackGeo(new THREE.BoxGeometry(0.68, 0.66, 0.34));
  applyBoxPlanarUVs(merlonGeo, 1.5);
  const merlonCapGeo = trackGeo(new THREE.BoxGeometry(0.76, 0.10, 0.42));
  for (const faceZ of [-1, 1]) {
    const mz = faceZ * (wallDepth * 0.5 - 0.04);
    for (let x = -halfWallW + 1.25; x <= halfWallW - 1.25; x += 1.05) {
      if (nearAnyPier(x, 0.72)) continue;
      const merlon = new THREE.Mesh(merlonGeo, trimStoneMat);
      merlon.position.set(x, wallHeight + 0.41, mz);
      merlon.castShadow = true;
      merlon.receiveShadow = true;
      root.add(merlon);

      const mCap = new THREE.Mesh(merlonCapGeo, darkStoneMat);
      mCap.position.set(x, wallHeight + 0.77, mz);
      mCap.castShadow = true;
      mCap.receiveShadow = true;
      root.add(mCap);
    }
  }

  // Wall-walk floor slab between front & back parapets
  const walkSlabGeo = trackGeo(new THREE.BoxGeometry(wallWidth, 0.12, wallDepth - 0.3));
  applyBoxPlanarUVs(walkSlabGeo, 2.0);
  const walkSlab = new THREE.Mesh(walkSlabGeo, darkStoneMat);
  walkSlab.position.set(0, wallHeight + 0.08, 0);
  walkSlab.receiveShadow = true;
  root.add(walkSlab);

  // Flush stone threshold paving running straight through the open archway
  const thresholdGeo = trackGeo(new THREE.BoxGeometry(gateWidth + 0.1, 0.06, wallDepth + 0.6));
  applyBoxPlanarUVs(thresholdGeo, 1.6);
  const threshold = new THREE.Mesh(thresholdGeo, darkStoneMat);
  threshold.position.set(0, 0.03, 0);
  threshold.receiveShadow = true;
  root.add(threshold);

  // --- Flanking Gothic Iron Wall Braziers with Warm Flicker ---
  const flames = [];
  const brazierBracketGeo = trackGeo(new THREE.BoxGeometry(0.10, 0.10, 0.42));
  const brazierBowlGeo = trackGeo(new THREE.CylinderGeometry(0.20, 0.11, 0.22, 12));
  const flameGeo = trackGeo(new THREE.ConeGeometry(0.12, 0.36, 10));
  const emberGeo = trackGeo(new THREE.SphereGeometry(0.10, 10, 8));

  for (const side of [-1, 1]) {
    const sconce = new THREE.Group();
    sconce.position.set(side * 2.22, 2.38, wallDepth * 0.5 + 0.34);

    const bracket = new THREE.Mesh(brazierBracketGeo, ironMat);
    bracket.position.set(0, -0.06, 0.14);
    sconce.add(bracket);

    const bowl = new THREE.Mesh(brazierBowlGeo, ironMat);
    bowl.position.set(0, 0.08, 0.30);
    bowl.castShadow = true;
    sconce.add(bowl);

    const ember = new THREE.Mesh(emberGeo, emberMat);
    ember.scale.set(1.2, 0.55, 1.2);
    ember.position.set(0, 0.18, 0.30);
    sconce.add(ember);

    const flame = new THREE.Mesh(flameGeo, flameMat);
    flame.position.set(0, 0.32, 0.30);
    sconce.add(flame);
    flames.push({ flame, ember, phase: side * 1.4 });

    root.add(sconce);
  }

  function update(time = 0) {
    for (const f of flames) {
      const flicker = Math.sin(time * 9.5 + f.phase) * 0.1 + Math.sin(time * 16.2 + f.phase * 2) * 0.06;
      f.flame.scale.set(1 + flicker * 0.6, 1 + flicker * 1.4, 1 + flicker * 0.6);
      f.flame.rotation.z = flicker * 0.35;
      f.ember.scale.set(1.2 + flicker * 0.25, 0.55, 1.2 + flicker * 0.25);
    }
  }

  function dispose() {
    for (const g of geometries) g.dispose();
    for (const m of materials) m.dispose();
    stoneTex?.dispose();
    trimTex?.dispose();
  }

  return {
    root,
    group,
    gateWidth,
    gateHeight: springY + archRise,
    update,
    dispose,
  };
}
