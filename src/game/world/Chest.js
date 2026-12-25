import * as THREE from 'three';
import { CHEST } from '../config.js';

export class Chest {
  constructor(textures, x = 0, z = 0, loot = null) {
    this.x = x;
    this.z = z;
    this.radius = CHEST.radius;
    this.interactRadius = CHEST.interactRadius;
    this.loot = loot;
    this.opened = false;
    this.openProgress = 0;

    this.group = new THREE.Group();
    this.group.position.set(x, 0, z);
    // Slight natural angle under the tree while facing south toward the approaching player
    this.group.rotation.y = (Math.random() - 0.5) * 0.45;

    this._disposables = [];
    this._buildMesh(textures);
  }

  _track(geo, mat) {
    if (geo) this._disposables.push(geo);
    if (mat) this._disposables.push(mat);
  }

  _buildMesh(textures) {
    const woodMat = new THREE.MeshStandardMaterial({
      map: textures.woodIron,
      color: 0x8d5e3c,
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
  }

  dispose() {
    for (const item of this._disposables) {
      item.dispose?.();
    }
    this._disposables.length = 0;
  }
}
