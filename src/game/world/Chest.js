import * as THREE from 'three';
import { CHEST } from '../config.js';
import { cloneTiledTexture } from '../textures.js';

export class Chest {
  constructor(textures, x = 0, z = 0, loot = null, variety = 'tree') {
    this.x = x;
    this.z = z;
    this.radius = CHEST.radius;
    this.interactRadius = CHEST.interactRadius;
    this.loot = loot;
    this.variety = variety;
    this.opened = false;
    this.openProgress = 0;

    this.group = new THREE.Group();
    this.group.position.set(x, 0, z);
    // Slight natural angle while facing south toward the approaching player
    this.group.rotation.y = (Math.random() - 0.5) * 0.45;

    this._disposables = [];
    this.poleLight = null;
    this.lanternPivot = null;
    this.padlockPivot = null;
    this.shackleGroup = null;
    this._buildMesh(textures);
  }

  _track(geo, mat) {
    if (geo) this._disposables.push(geo);
    if (mat) this._disposables.push(mat);
  }

  _cloneWoodTex(baseTex, repeatX, repeatY, rotateHalfPi = false, offsetX = 0, offsetY = 0) {
    if (!baseTex) return null;
    const tex = cloneTiledTexture(baseTex, repeatX, repeatY);
    tex.center.set(0.5, 0.5);
    if (rotateHalfPi) tex.rotation = Math.PI / 2;
    tex.offset.set(offsetX, offsetY);
    this._disposables.push(tex);
    return tex;
  }

  _makeBox(w, h, d, mat, x = 0, y = 0, z = 0, cast = true, receive = true) {
    const geo = new THREE.BoxGeometry(w, h, d);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = cast;
    mesh.receiveShadow = receive;
    this._track(geo);
    return mesh;
  }

  _buildMesh(textures) {
    // Rotate wood_iron.jpg so grain & plank seams run lengthwise along horizontal slats.
    // Brighter warm wood tints counteract the dark oak base texture so the wood reads clearly.
    const baseWoodTint =
      this.variety === 'rock' ? 0xc2936b : this.variety === 'lantern_pole' ? 0xde9f68 : 0xd09662;
    const lightWoodTint =
      this.variety === 'rock' ? 0xd9ab80 : this.variety === 'lantern_pole' ? 0xf0b57c : 0xe4ad76;
    const darkWoodTint =
      this.variety === 'rock' ? 0x876246 : this.variety === 'lantern_pole' ? 0x99633c : 0x8f5d38;

    const texHoriz = this._cloneWoodTex(textures.woodIron, 0.9, 1.35, true, 0.1, 0.0);
    const texHorizAlt = this._cloneWoodTex(textures.woodIron, 0.85, 1.25, true, 0.42, 0.18);
    const texVert = this._cloneWoodTex(textures.woodIron, 0.45, 0.7, false, 0.25, 0.1);

    const woodMainMat = new THREE.MeshStandardMaterial({
      map: texHoriz,
      color: baseWoodTint,
      roughness: 0.82,
      metalness: 0.04,
      flatShading: true,
    });
    const woodLightMat = new THREE.MeshStandardMaterial({
      map: texHorizAlt,
      color: lightWoodTint,
      roughness: 0.78,
      metalness: 0.04,
      flatShading: true,
    });
    const woodDarkMat = new THREE.MeshStandardMaterial({
      map: texVert,
      color: darkWoodTint,
      roughness: 0.9,
      metalness: 0.05,
      flatShading: true,
    });
    const ironMat = new THREE.MeshStandardMaterial({
      color: 0x3a3735,
      roughness: 0.46,
      metalness: 0.74,
      flatShading: true,
    });
    const ironDarkMat = new THREE.MeshStandardMaterial({
      color: 0x242221,
      roughness: 0.56,
      metalness: 0.78,
      flatShading: true,
    });
    const steelMat = new THREE.MeshStandardMaterial({
      color: 0x7b7f84,
      roughness: 0.34,
      metalness: 0.86,
      flatShading: true,
    });
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xdca84e,
      roughness: 0.36,
      metalness: 0.82,
      emissive: 0x3a2204,
      emissiveIntensity: 0.3,
      flatShading: true,
    });
    const brassBrightMat = new THREE.MeshStandardMaterial({
      color: 0xf2c86b,
      roughness: 0.3,
      metalness: 0.86,
      emissive: 0x452a06,
      emissiveIntensity: 0.35,
      flatShading: true,
    });
    const innerMat = new THREE.MeshBasicMaterial({ color: 0x160f0a });
    const velvetMat = new THREE.MeshStandardMaterial({
      color: 0x561918,
      roughness: 0.94,
      metalness: 0.02,
      flatShading: true,
    });
    this._disposables.push(
      woodMainMat,
      woodLightMat,
      woodDarkMat,
      ironMat,
      ironDarkMat,
      steelMat,
      brassMat,
      brassBrightMat,
      innerMat,
      velvetMat
    );

    const rivetGeo = new THREE.CylinderGeometry(0.015, 0.017, 0.014, 6);
    this._track(rivetGeo);
    const addRivet = (parent, x, y, z, rx = 0, ry = 0, rz = 0, mat = ironDarkMat, scale = 1) => {
      const r = new THREE.Mesh(rivetGeo, mat);
      r.position.set(x, y, z);
      r.rotation.set(rx, ry, rz);
      if (scale !== 1) r.scale.setScalar(scale);
      parent.add(r);
      return r;
    };

    // Dimensions (seated flush at y = 0)
    const bodyW = 0.82;
    const bodyD = 0.52;
    const footH = 0.045;
    const baseBottomY = footH;
    const baseH = 0.325;
    const lidSeamY = baseBottomY + baseH; // 0.37

    // 4 chunky wooden corner feet
    const footPositions = [
      [-bodyW / 2 + 0.075, -bodyD / 2 + 0.065],
      [bodyW / 2 - 0.075, -bodyD / 2 + 0.065],
      [-bodyW / 2 + 0.075, bodyD / 2 - 0.065],
      [bodyW / 2 - 0.075, bodyD / 2 - 0.065],
    ];
    for (const [fx, fz] of footPositions) {
      this.group.add(this._makeBox(0.11, footH, 0.1, woodDarkMat, fx, footH / 2, fz));
    }

    // Bottom plinth frame rail slightly wider than walls
    this.group.add(
      this._makeBox(bodyW + 0.03, 0.036, bodyD + 0.03, woodDarkMat, 0, baseBottomY + 0.018, 0)
    );

    // Recessed inner core box so plank gaps stay dark with zero light leak
    this.group.add(
      this._makeBox(
        bodyW - 0.055,
        baseH - 0.11,
        bodyD - 0.055,
        innerMat,
        0,
        baseBottomY + (baseH - 0.11) * 0.5,
        0,
        false,
        false
      )
    );

    // Interior crimson velvet lining visible when lid opens
    const cavityFloorGeo = new THREE.PlaneGeometry(bodyW - 0.085, bodyD - 0.085);
    const cavityFloor = new THREE.Mesh(cavityFloorGeo, velvetMat);
    cavityFloor.rotation.x = -Math.PI / 2;
    cavityFloor.position.y = baseBottomY + (baseH - 0.11) + 0.004;
    cavityFloor.receiveShadow = true;
    this.group.add(cavityFloor);
    this._track(cavityFloorGeo);

    // Thick wooden upper lip rim forming the open mouth of the chest
    const rimT = 0.048;
    const rimH = 0.042;
    const rimY = lidSeamY - rimH / 2;
    this.group.add(this._makeBox(bodyW + 0.02, rimH, rimT, woodDarkMat, 0, rimY, bodyD / 2 - rimT / 2 + 0.008));
    this.group.add(this._makeBox(bodyW + 0.02, rimH, rimT, woodDarkMat, 0, rimY, -bodyD / 2 + rimT / 2 - 0.008));
    this.group.add(this._makeBox(rimT, rimH, bodyD - rimT * 1.4, woodDarkMat, -bodyW / 2 + rimT / 2 - 0.008, rimY, 0));
    this.group.add(this._makeBox(rimT, rimH, bodyD - rimT * 1.4, woodDarkMat, bodyW / 2 - rimT / 2 + 0.008, rimY, 0));

    // Individual stacked horizontal wood planks (front & back)
    const plankCount = 3;
    const plankAreaH = baseH - 0.072; // space between plinth and upper rim
    const plankGap = 0.01;
    const plankH = (plankAreaH - plankGap * (plankCount - 1)) / plankCount;
    const plankStartY = baseBottomY + 0.036 + plankH / 2;
    const fbMats = [woodMainMat, woodLightMat, woodMainMat];
    const sideMats = [woodLightMat, woodMainMat, woodLightMat];

    for (let i = 0; i < plankCount; i++) {
      const py = plankStartY + i * (plankH + plankGap);
      const jitterFront = i === 1 ? 0.006 : 0;
      const jitterBack = i === 0 ? 0.004 : 0;
      const jitterSide = i === 1 ? 0.005 : 0;

      // Front plank
      this.group.add(
        this._makeBox(
          bodyW - 0.06,
          plankH,
          0.038,
          fbMats[i],
          0,
          py,
          bodyD / 2 - 0.014 + jitterFront
        )
      );
      // Back plank
      this.group.add(
        this._makeBox(
          bodyW - 0.06,
          plankH,
          0.038,
          fbMats[(i + 1) % 3],
          0,
          py,
          -bodyD / 2 + 0.014 - jitterBack
        )
      );
      // Left plank
      this.group.add(
        this._makeBox(
          0.038,
          plankH,
          bodyD - 0.06,
          sideMats[i],
          -bodyW / 2 + 0.014 - jitterSide,
          py,
          0
        )
      );
      // Right plank
      this.group.add(
        this._makeBox(
          0.038,
          plankH,
          bodyD - 0.06,
          sideMats[(i + 1) % 3],
          bodyW / 2 - 0.014 + jitterSide,
          py,
          0
        )
      );
    }

    // 4 vertical wooden corner posts framing the planks
    const postH = baseH - 0.02;
    const postY = baseBottomY + postH / 2 + 0.01;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        this.group.add(
          this._makeBox(
            0.068,
            postH,
            0.068,
            woodDarkMat,
            sx * (bodyW / 2 - 0.018),
            postY,
            sz * (bodyD / 2 - 0.018)
          )
        );
      }
    }

    // Forged iron corner brackets + rivets on the base
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const cx = sx * (bodyW / 2 + 0.008);
        const cz = sz * (bodyD / 2 + 0.008);
        for (const by of [baseBottomY + 0.068, lidSeamY - 0.068]) {
          // Wrap plate along X face
          this.group.add(this._makeBox(0.088, 0.044, 0.02, ironMat, cx - sx * 0.034, by, cz));
          // Wrap plate along Z face
          this.group.add(this._makeBox(0.02, 0.044, 0.088, ironMat, cx, by, cz - sz * 0.034));
          addRivet(this.group, cx - sx * 0.046, by, cz + sz * 0.012, Math.PI / 2, 0, 0, brassMat, 0.85);
          addRivet(this.group, cx + sx * 0.012, by, cz - sz * 0.046, 0, 0, Math.PI / 2, brassMat, 0.85);
        }
      }
    }

    // 2 vertical iron straps wrapping front, bottom, and back of the base
    const strapXPositions = [-0.23, 0.23];
    for (const bx of strapXPositions) {
      this.group.add(this._makeBox(0.064, baseH - 0.008, bodyD + 0.042, ironMat, bx, baseBottomY + baseH / 2, 0));
      for (const ry of [baseBottomY + 0.075, baseBottomY + 0.175, baseBottomY + 0.275]) {
        addRivet(this.group, bx, ry, bodyD / 2 + 0.026, Math.PI / 2, 0, 0, ironDarkMat, 1.0);
        addRivet(this.group, bx, ry, -bodyD / 2 - 0.026, Math.PI / 2, 0, 0, ironDarkMat, 1.0);
      }
    }

    // Side forged carrying handles (mounting plate + hanging iron ring)
    const ringGeo = new THREE.TorusGeometry(0.062, 0.014, 6, 12);
    this._track(ringGeo);
    for (const sx of [-1, 1]) {
      const hx = sx * (bodyW / 2 + 0.022);
      this.group.add(this._makeBox(0.024, 0.09, 0.12, ironMat, hx, baseBottomY + 0.195, 0));
      this.group.add(this._makeBox(0.038, 0.032, 0.056, ironDarkMat, hx + sx * 0.014, baseBottomY + 0.215, 0));
      const ring = new THREE.Mesh(ringGeo, steelMat);
      ring.rotation.y = Math.PI / 2;
      ring.rotation.x = sx * 0.12;
      ring.position.set(hx + sx * 0.028, baseBottomY + 0.155, 0);
      ring.castShadow = true;
      this.group.add(ring);
      addRivet(this.group, hx + sx * 0.014, baseBottomY + 0.17, -0.04, 0, 0, Math.PI / 2, brassMat, 0.78);
      addRivet(this.group, hx + sx * 0.014, baseBottomY + 0.17, 0.04, 0, 0, Math.PI / 2, brassMat, 0.78);
    }

    // Rear iron barrel hinges connecting base and lidPivot
    const hingeGeo = new THREE.CylinderGeometry(0.024, 0.024, 0.088, 7);
    hingeGeo.rotateZ(Math.PI / 2);
    this._track(hingeGeo);
    for (const bx of strapXPositions) {
      const hinge = new THREE.Mesh(hingeGeo, ironDarkMat);
      hinge.position.set(bx, lidSeamY, -bodyD / 2 - 0.018);
      hinge.castShadow = true;
      this.group.add(hinge);
    }

    // Front staple plate on the chest base (holds the huge padlock)
    const lockPlateY = lidSeamY - 0.075;
    const lockPlateZ = bodyD / 2 + 0.022;
    this.group.add(this._makeBox(0.22, 0.145, 0.026, ironMat, 0, lockPlateY, lockPlateZ));
    for (const rx of [-0.08, 0.08]) {
      for (const ry of [lockPlateY - 0.048, lockPlateY + 0.048]) {
        addRivet(this.group, rx, ry, lockPlateZ + 0.016, Math.PI / 2, 0, 0, brassMat, 0.9);
      }
    }
    // Iron staple U-loop protruding forward for the padlock shackle
    const stapleGeo = new THREE.TorusGeometry(0.036, 0.011, 6, 10, Math.PI);
    const staple = new THREE.Mesh(stapleGeo, steelMat);
    staple.rotation.y = Math.PI / 2;
    staple.rotation.z = -Math.PI / 2;
    staple.position.set(0, lidSeamY - 0.02, lockPlateZ + 0.015);
    this.group.add(staple);
    this._track(stapleGeo);

    // =========================================================================
    // HUGE PADLOCK (hero focal point — mounted on base staple so it stays
    // grounded and unlatches/tilts cleanly when the lid swings open)
    // =========================================================================
    this.padlockPivot = new THREE.Group();
    this.padlockPivot.position.set(0, lidSeamY - 0.01, bodyD / 2 + 0.076);
    this.group.add(this.padlockPivot);

    // Shackle sub-group (lifts slightly when chest opens)
    this.shackleGroup = new THREE.Group();
    this.padlockPivot.add(this.shackleGroup);

    const shackleArcGeo = new THREE.TorusGeometry(0.068, 0.021, 8, 16, Math.PI);
    const shackleArc = new THREE.Mesh(shackleArcGeo, steelMat);
    shackleArc.position.set(0, -0.028, 0);
    shackleArc.castShadow = true;
    this.shackleGroup.add(shackleArc);
    this._track(shackleArcGeo);

    const shankGeo = new THREE.CylinderGeometry(0.021, 0.021, 0.092, 8);
    this._track(shankGeo);
    for (const sx of [-0.068, 0.068]) {
      const shank = new THREE.Mesh(shankGeo, steelMat);
      shank.position.set(sx, -0.072, 0);
      shank.castShadow = true;
      this.shackleGroup.add(shank);
    }
    // Iron collars where shackle enters padlock body
    const collarGeo = new THREE.CylinderGeometry(0.03, 0.03, 0.022, 8);
    this._track(collarGeo);
    for (const sx of [-0.068, 0.068]) {
      const collar = new THREE.Mesh(collarGeo, ironDarkMat);
      collar.position.set(sx, -0.105, 0);
      this.padlockPivot.add(collar);
    }

    // Oversized chunky brass padlock body (beveled look via layered frame + main block)
    const padW = 0.23;
    const padH = 0.22;
    const padD = 0.086;
    const padCenterY = -0.21;
    // Main brass core
    this.padlockPivot.add(this._makeBox(padW, padH, padD, brassMat, 0, padCenterY, 0));
    // Slight chamfered front & back brass plates
    this.padlockPivot.add(this._makeBox(padW - 0.034, padH - 0.03, padD + 0.018, brassBrightMat, 0, padCenterY, 0));
    // Heavy hammered iron reinforcement band around perimeter
    this.padlockPivot.add(this._makeBox(padW + 0.016, 0.032, padD + 0.012, ironMat, 0, padCenterY + padH / 2 - 0.016, 0));
    this.padlockPivot.add(this._makeBox(padW + 0.016, 0.032, padD + 0.012, ironMat, 0, padCenterY - padH / 2 + 0.016, 0));
    this.padlockPivot.add(this._makeBox(0.024, padH + 0.01, padD + 0.012, ironMat, -padW / 2 + 0.004, padCenterY, 0));
    this.padlockPivot.add(this._makeBox(0.024, padH + 0.01, padD + 0.012, ironMat, padW / 2 - 0.004, padCenterY, 0));

    // Corner rivets on the huge padlock face
    for (const rx of [-0.082, 0.082]) {
      for (const ry of [padCenterY - 0.078, padCenterY + 0.078]) {
        addRivet(this.padlockPivot, rx, ry, padD / 2 + 0.012, Math.PI / 2, 0, 0, ironDarkMat, 1.05);
      }
    }

    // Bold oversized keyhole escutcheon plate + unmistakable keyhole recess
    const escutcheonGeo = new THREE.CylinderGeometry(0.044, 0.052, 0.014, 8);
    escutcheonGeo.rotateX(Math.PI / 2);
    const escutcheon = new THREE.Mesh(escutcheonGeo, ironDarkMat);
    escutcheon.position.set(0, padCenterY - 0.002, padD / 2 + 0.012);
    this.padlockPivot.add(escutcheon);
    this._track(escutcheonGeo);

    // Keyhole round upper hole
    const khTopGeo = new THREE.CylinderGeometry(0.022, 0.022, 0.012, 10);
    khTopGeo.rotateX(Math.PI / 2);
    const khTop = new THREE.Mesh(khTopGeo, innerMat);
    khTop.position.set(0, padCenterY + 0.016, padD / 2 + 0.018);
    this.padlockPivot.add(khTop);
    this._track(khTopGeo);

    // Keyhole flared lower slot
    const khSlotGeo = new THREE.CylinderGeometry(0.013, 0.022, 0.052, 4);
    khSlotGeo.rotateY(Math.PI / 4);
    const khSlot = new THREE.Mesh(khSlotGeo, innerMat);
    khSlot.scale.set(1.0, 1.0, 0.35);
    khSlot.position.set(0, padCenterY - 0.016, padD / 2 + 0.018);
    this.padlockPivot.add(khSlot);
    this._track(khSlotGeo);

    // =========================================================================
    // HINGED ARCHED WOODEN STAVE LID (pivots cleanly at the rear top edge)
    // =========================================================================
    this.lidPivot = new THREE.Group();
    this.lidPivot.position.set(0, lidSeamY, -bodyD / 2);
    this.group.add(this.lidPivot);

    const lidCenterZ = bodyD / 2;

    // Lower lid collar rim
    this.lidPivot.add(
      this._makeBox(bodyW + 0.036, 0.062, bodyD + 0.036, woodDarkMat, 0, 0.031, lidCenterZ)
    );

    // Arched inner core backing so stave gaps show crisp dark seams
    const coreArchGeo = new THREE.CylinderGeometry(0.218, 0.218, bodyW - 0.05, 8, 1, false, 0, Math.PI);
    coreArchGeo.rotateZ(Math.PI / 2);
    const coreArch = new THREE.Mesh(coreArchGeo, innerMat);
    coreArch.position.set(0, 0.05, lidCenterZ);
    this.lidPivot.add(coreArch);
    this._track(coreArchGeo);

    // 7 individual curved wooden barrel-stave planks across the arch
    const staveCount = 7;
    const archRadius = 0.236;
    const staveLen = bodyW - 0.04;
    const staveW = 0.106; // tangential width
    const staveT = 0.042; // radial thickness
    const staveMats = [woodMainMat, woodLightMat, woodMainMat, woodLightMat, woodMainMat, woodLightMat, woodMainMat];
    for (let i = 0; i < staveCount; i++) {
      const t = (i + 0.5) / staveCount;
      const angle = (t - 0.5) * Math.PI * 0.92; // fan from front edge to back edge
      const y = 0.052 + Math.cos(angle) * archRadius;
      const z = lidCenterZ + Math.sin(angle) * archRadius;
      const stave = this._makeBox(staveLen, staveT, staveW, staveMats[i], 0, y, z);
      stave.rotation.x = angle;
      this.lidPivot.add(stave);
    }

    // Solid arched wooden gable end-caps (left & right) with dark trim
    const gableGeo = new THREE.CylinderGeometry(0.246, 0.246, 0.046, 8, 1, false, 0, Math.PI);
    gableGeo.rotateZ(Math.PI / 2);
    this._track(gableGeo);
    for (const sx of [-1, 1]) {
      const gable = new THREE.Mesh(gableGeo, woodDarkMat);
      gable.position.set(sx * (bodyW / 2 - 0.008), 0.052, lidCenterZ);
      gable.castShadow = true;
      gable.receiveShadow = true;
      this.lidPivot.add(gable);
    }

    // Curved iron straps following the stave arch over the lid (2 side straps + subtle rivets)
    const lidBandSegs = 7;
    const bandRadius = archRadius + 0.03;
    for (const bx of strapXPositions) {
      for (let i = 0; i < lidBandSegs; i++) {
        const t = (i + 0.5) / lidBandSegs;
        const angle = (t - 0.5) * Math.PI * 0.98;
        const y = 0.052 + Math.cos(angle) * bandRadius;
        const z = lidCenterZ + Math.sin(angle) * bandRadius;
        const seg = this._makeBox(0.068, 0.024, 0.125, ironMat, bx, y, z);
        seg.rotation.x = angle;
        this.lidPivot.add(seg);
        if (i === 0 || i === 3 || i === 6) {
          addRivet(
            this.lidPivot,
            bx,
            y + Math.cos(angle) * 0.015,
            z + Math.sin(angle) * 0.015,
            angle,
            0,
            0,
            brassMat,
            0.9
          );
        }
      }
      // Side rim vertical band cap meeting base strap
      this.lidPivot.add(this._makeBox(0.068, 0.068, 0.026, ironMat, bx, 0.034, bodyD + 0.019));
      this.lidPivot.add(this._makeBox(0.068, 0.068, 0.026, ironMat, bx, 0.034, -0.019));
    }

    // Center iron lid spine strap wrapping continuously into the heavy front hasp
    for (let i = 0; i < lidBandSegs; i++) {
      const t = (i + 0.5) / lidBandSegs;
      const angle = (t - 0.5) * Math.PI * 0.98;
      const y = 0.052 + Math.cos(angle) * (bandRadius - 0.002);
      const z = lidCenterZ + Math.sin(angle) * (bandRadius - 0.002);
      const seg = this._makeBox(0.095, 0.022, 0.125, ironDarkMat, 0, y, z);
      seg.rotation.x = angle;
      this.lidPivot.add(seg);
      if (i === 0 || i === 3 || i === 6) {
        addRivet(
          this.lidPivot,
          0,
          y + Math.cos(angle) * 0.014,
          z + Math.sin(angle) * 0.014,
          angle,
          0,
          0,
          brassMat,
          0.92
        );
      }
    }
    this.lidPivot.add(this._makeBox(0.095, 0.068, 0.028, ironDarkMat, 0, 0.036, bodyD + 0.02));
    this.lidPivot.add(this._makeBox(0.095, 0.068, 0.028, ironDarkMat, 0, 0.036, -0.02));

    // Front iron hasp hanging from the lid front down toward the padlock staple
    this.lidPivot.add(this._makeBox(0.115, 0.092, 0.03, ironMat, 0, 0.025, bodyD + 0.026));
    this.lidPivot.add(this._makeBox(0.09, 0.044, 0.036, brassMat, 0, 0.01, bodyD + 0.03));
    addRivet(this.lidPivot, -0.036, 0.048, bodyD + 0.044, Math.PI / 2, 0, 0, brassBrightMat, 0.8);
    addRivet(this.lidPivot, 0.036, 0.048, bodyD + 0.044, Math.PI / 2, 0, 0, brassBrightMat, 0.8);

    // Wooden lantern pole standing behind-side of the chest, hanging a glowing lantern directly above it
    if (this.variety === 'lantern_pole') {
      this._buildLanternPole(textures, ironMat);
    }

    // Subtle golden glint beacon so the chest stands out beneath the pine canopy
    const glintGeo = new THREE.OctahedronGeometry(0.08, 0);
    const glintMat = new THREE.MeshBasicMaterial({
      color: 0xffd27a,
      transparent: true,
      opacity: 0.78,
    });
    this.glint = new THREE.Mesh(glintGeo, glintMat);
    this.glint.position.set(0, 0.94, 0);
    this.group.add(this.glint);
    this._track(glintGeo, glintMat);

    this.light = new THREE.PointLight(0xffbe5c, 2.2, 5.2, 1.6);
    this.light.position.set(0, 0.78, 0.2);
    this.group.add(this.light);
  }

  _buildLanternPole(textures, ironMat) {
    const poleMat = new THREE.MeshStandardMaterial({
      map: textures.treeBark,
      color: 0x6b4b32,
      roughness: 0.92,
      metalness: 0.05,
      flatShading: true,
    });
    const glowMat = new THREE.MeshBasicMaterial({ color: 0xffd27c });
    this._disposables.push(poleMat, glowMat);

    const poleGroup = new THREE.Group();
    const side = this.x >= 0 ? -0.46 : 0.46;
    poleGroup.position.set(side, 0, -0.34);

    // Vertical wooden post
    const postGeo = new THREE.CylinderGeometry(0.06, 0.085, 2.35, 6);
    const post = new THREE.Mesh(postGeo, poleMat);
    post.position.y = 1.175;
    post.castShadow = true;
    post.receiveShadow = true;
    poleGroup.add(post);
    this._track(postGeo);

    // Top cross-arm reaching over the chest
    const armLen = Math.hypot(side, 0.34);
    const armGeo = new THREE.BoxGeometry(0.08, 0.08, armLen + 0.12);
    const arm = new THREE.Mesh(armGeo, poleMat);
    arm.position.set(-side * 0.5, 2.24, 0.17);
    arm.rotation.y = Math.atan2(-side, 0.34);
    arm.castShadow = true;
    poleGroup.add(arm);
    this._track(armGeo);

    // Angled wooden brace
    const braceGeo = new THREE.BoxGeometry(0.055, 0.055, 0.42);
    const brace = new THREE.Mesh(braceGeo, poleMat);
    brace.position.set(-side * 0.24, 2.04, 0.08);
    brace.rotation.y = Math.atan2(-side, 0.34);
    brace.rotation.x = 0.65;
    poleGroup.add(brace);
    this._track(braceGeo);

    // Hanging lantern directly above the chest
    this.lanternPivot = new THREE.Group();
    this.lanternPivot.position.set(-side, 2.2, 0.34);

    const hookGeo = new THREE.CylinderGeometry(0.014, 0.014, 0.24, 5);
    const hook = new THREE.Mesh(hookGeo, ironMat);
    hook.position.y = -0.12;
    this.lanternPivot.add(hook);
    this._track(hookGeo);

    const capGeo = new THREE.ConeGeometry(0.13, 0.1, 6);
    const cap = new THREE.Mesh(capGeo, ironMat);
    cap.position.y = -0.26;
    this.lanternPivot.add(cap);
    this._track(capGeo);

    const glassGeo = new THREE.BoxGeometry(0.15, 0.2, 0.15);
    const glass = new THREE.Mesh(glassGeo, glowMat);
    glass.position.y = -0.39;
    this.lanternPivot.add(glass);
    this._track(glassGeo);

    const basePlateGeo = new THREE.BoxGeometry(0.17, 0.04, 0.17);
    const basePlate = new THREE.Mesh(basePlateGeo, ironMat);
    basePlate.position.y = -0.5;
    this.lanternPivot.add(basePlate);
    this._track(basePlateGeo);

    this.poleLight = new THREE.PointLight(0xffb85c, 7.2, 10.8, 1.4);
    this.poleLight.position.set(0, -0.4, 0);
    this.lanternPivot.add(this.poleLight);

    poleGroup.add(this.lanternPivot);
    this.group.add(poleGroup);
  }

  open() {
    if (this.opened) return false;
    this.opened = true;
    return true;
  }

  update(dt, time) {
    if (this.opened) {
      this.openProgress = Math.min(1, this.openProgress + dt * 4.5);
      const eased = 1 - Math.pow(1 - this.openProgress, 3);
      this.lidPivot.rotation.x = -1.22 * eased;
      // Unlatch shackle and dangle padlock off the front staple when opened
      if (this.padlockPivot) {
        this.padlockPivot.rotation.x = 0.26 * eased;
        this.padlockPivot.rotation.z = 0.22 * eased;
      }
      if (this.shackleGroup) {
        this.shackleGroup.position.y = 0.028 * eased;
        this.shackleGroup.rotation.y = 0.35 * eased;
      }
      this.glint.visible = false;
      this.light.intensity = Math.max(0, 2.2 * (1 - eased));
    } else {
      const bob = Math.sin(time * 3.4 + this.x) * 0.07;
      this.glint.position.y = 0.94 + bob;
      this.glint.rotation.y = time * 1.8;
      this.light.intensity = 2.0 + Math.sin(time * 4.2 + this.z) * 0.35;
    }

    if (this.lanternPivot && this.poleLight) {
      this.lanternPivot.rotation.z = Math.sin(time * 2.1 + this.x) * 0.05;
      this.poleLight.intensity = 7.2 + Math.sin(time * 9.5 + this.z) * 0.7;
    }
  }

  dispose() {
    for (const item of this._disposables) {
      item.dispose?.();
    }
    this._disposables.length = 0;
  }
}
