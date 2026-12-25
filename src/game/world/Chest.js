import * as THREE from 'three';
import { CHEST } from '../config.js';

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
    this._buildMesh(textures);
  }

  _track(geo, mat) {
    if (geo) this._disposables.push(geo);
    if (mat) this._disposables.push(mat);
  }

  _buildMesh(textures) {
    const woodTint =
      this.variety === 'rock' ? 0x7c5942 : this.variety === 'lantern_pole' ? 0x9b6840 : 0x8d5e3c;
    const woodMat = new THREE.MeshStandardMaterial({
      map: textures.woodIron,
      color: woodTint,
      roughness: 0.86,
      metalness: 0.08,
      flatShading: true,
    });
    const ironMat = new THREE.MeshStandardMaterial({
      map: textures.woodIron,
      color: 0x3b3532,
      roughness: 0.55,
      metalness: 0.65,
      flatShading: true,
    });
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xd4a454,
      roughness: 0.42,
      metalness: 0.78,
      emissive: 0x3a2408,
      emissiveIntensity: 0.35,
      flatShading: true,
    });
    const innerMat = new THREE.MeshBasicMaterial({ color: 0x1a120c });
    this._disposables.push(woodMat, ironMat, brassMat, innerMat);

    // Chest base box
    const baseGeo = new THREE.BoxGeometry(0.78, 0.34, 0.5);
    const base = new THREE.Mesh(baseGeo, woodMat);
    base.position.y = 0.17;
    base.castShadow = true;
    base.receiveShadow = true;
    this.group.add(base);
    this._track(baseGeo);

    // Dark interior recess visible once opened
    const cavityGeo = new THREE.PlaneGeometry(0.68, 0.4);
    const cavity = new THREE.Mesh(cavityGeo, innerMat);
    cavity.rotation.x = -Math.PI / 2;
    cavity.position.y = 0.345;
    this.group.add(cavity);
    this._track(cavityGeo);

    // Iron bands wrapping the base
    const bandGeo = new THREE.BoxGeometry(0.075, 0.36, 0.53);
    for (const bx of [-0.26, 0.26]) {
      const band = new THREE.Mesh(bandGeo, ironMat);
      band.position.set(bx, 0.175, 0);
      band.castShadow = true;
      this.group.add(band);
    }
    this._track(bandGeo);

    // Front brass lock plate
    const lockGeo = new THREE.BoxGeometry(0.14, 0.14, 0.05);
    const lock = new THREE.Mesh(lockGeo, brassMat);
    lock.position.set(0, 0.3, 0.26);
    this.group.add(lock);
    this._track(lockGeo);

    // Hinged lid pivot at the back top edge so it swings open smoothly
    this.lidPivot = new THREE.Group();
    this.lidPivot.position.set(0, 0.34, -0.25);
    this.group.add(this.lidPivot);

    // Lower lid rim
    const lidRimGeo = new THREE.BoxGeometry(0.8, 0.1, 0.52);
    const lidRim = new THREE.Mesh(lidRimGeo, woodMat);
    lidRim.position.set(0, 0.05, 0.25);
    lidRim.castShadow = true;
    lidRim.receiveShadow = true;
    this.lidPivot.add(lidRim);
    this._track(lidRimGeo);

    // Rounded low-poly arched top
    const archGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.78, 6, 1, false, 0, Math.PI);
    archGeo.rotateZ(Math.PI / 2);
    const arch = new THREE.Mesh(archGeo, woodMat);
    arch.position.set(0, 0.08, 0.25);
    arch.castShadow = true;
    arch.receiveShadow = true;
    this.lidPivot.add(arch);
    this._track(archGeo);

    // Iron straps over the lid
    const lidBandGeo = new THREE.BoxGeometry(0.08, 0.26, 0.54);
    for (const bx of [-0.26, 0.26]) {
      const lBand = new THREE.Mesh(lidBandGeo, ironMat);
      lBand.position.set(bx, 0.14, 0.25);
      this.lidPivot.add(lBand);
    }
    this._track(lidBandGeo);

    // Brass clasp on the lid front
    const claspGeo = new THREE.BoxGeometry(0.1, 0.09, 0.05);
    const clasp = new THREE.Mesh(claspGeo, brassMat);
    clasp.position.set(0, 0.04, 0.52);
    this.lidPivot.add(clasp);
    this._track(claspGeo);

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
    this.glint.position.set(0, 0.88, 0);
    this.group.add(this.glint);
    this._track(glintGeo, glintMat);

    this.light = new THREE.PointLight(0xffbe5c, 2.2, 5.2, 1.6);
    this.light.position.set(0, 0.75, 0.15);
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
    const side = this.x >= 0 ? -0.44 : 0.44;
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

    this.poleLight = new THREE.PointLight(0xffb454, 4.8, 7.5, 1.5);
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
      this.glint.visible = false;
      this.light.intensity = Math.max(0, 2.2 * (1 - eased));
    } else {
      const bob = Math.sin(time * 3.4 + this.x) * 0.07;
      this.glint.position.y = 0.88 + bob;
      this.glint.rotation.y = time * 1.8;
      this.light.intensity = 2.0 + Math.sin(time * 4.2 + this.z) * 0.35;
    }

    if (this.lanternPivot && this.poleLight) {
      this.lanternPivot.rotation.z = Math.sin(time * 2.1 + this.x) * 0.05;
      this.poleLight.intensity = 4.6 + Math.sin(time * 9.5 + this.z) * 0.55;
    }
  }

  dispose() {
    for (const item of this._disposables) {
      item.dispose?.();
    }
    this._disposables.length = 0;
  }
}
