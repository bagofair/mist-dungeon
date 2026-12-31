import * as THREE from 'three';
import { createWoundedManModel } from '../models/woundedManModel.js';
import { animateFilik, createFilikModel } from '../models/filikModel.js';
import { createPooledPointLight } from '../systems/LightPool.js';
import { createStylizedFire } from './fireEffect.js';

export class Bonfire {
  constructor(textures, x = 0, z = 0, options = {}) {
    this.x = x;
    this.z = z;
    this.radius = 0.82;
    this.interactRadius = 2.05;
    this.used = false;
    this.group = new THREE.Group();
    this.group.position.set(x, 0, z);
    this.woundedMan = null;
    this.filik = null;
    this._disposables = [];
    this.fireIntensity = 0.78;
    this.targetFireIntensity = 0.78;

    this._buildMesh(textures);

    if (options.hasWoundedMan) {
      this.woundedMan = createWoundedManModel(textures);
      this.woundedMan.root.position.set(0.88, 0, 0.26);
      this.woundedMan.root.rotation.y = 0.42;
      this.group.add(this.woundedMan.root);
    }

    if (options.hasFilik) {
      this.filik = createFilikModel(textures);
      this.filik.root.position.set(1.08, 0, 0.35);
      this.filik.root.rotation.y = -0.62;
      this.group.add(this.filik.root);
    }
  }

  removeFilik() {
    if (!this.filik) return;
    this.group.remove(this.filik.root);
    this.filik = null;
  }

  _track(geo, mat) {
    if (geo) this._disposables.push(geo);
    if (mat) this._disposables.push(mat);
  }

  _buildMesh(textures) {
    const stoneMat = new THREE.MeshStandardMaterial({
      map: textures.mossyRock,
      roughness: 0.88,
      metalness: 0.12,
      color: 0x7a756f,
      flatShading: true,
    });
    const darkStoneMat = new THREE.MeshStandardMaterial({
      map: textures.mossyRock,
      roughness: 0.92,
      metalness: 0.08,
      color: 0x56524e,
      flatShading: true,
    });
    const ironMat = new THREE.MeshStandardMaterial({
      map: textures.woodIron,
      roughness: 0.56,
      metalness: 0.66,
      color: 0x3b3636,
      flatShading: true,
    });
    const ashMat = new THREE.MeshStandardMaterial({
      color: 0x161b22,
      roughness: 0.96,
      metalness: 0.04,
      flatShading: true,
    });
    const coalMat = new THREE.MeshBasicMaterial({ color: 0x1d7ed8 });
    const coalHotMat = new THREE.MeshBasicMaterial({ color: 0x73e3ff });
    this._disposables.push(stoneMat, darkStoneMat, ironMat, ashMat, coalMat, coalHotMat);

    // Stepped gothic stone pedestal base
    const baseStepGeo = new THREE.CylinderGeometry(0.76, 0.86, 0.17, 8);
    const baseStep = new THREE.Mesh(baseStepGeo, stoneMat);
    baseStep.position.y = 0.085;
    baseStep.castShadow = true;
    baseStep.receiveShadow = true;
    this.group.add(baseStep);
    this._track(baseStepGeo);

    // Chamfered trim plinth
    const midPlinthGeo = new THREE.CylinderGeometry(0.55, 0.67, 0.3, 8);
    const midPlinth = new THREE.Mesh(midPlinthGeo, darkStoneMat);
    midPlinth.position.y = 0.32;
    midPlinth.castShadow = true;
    midPlinth.receiveShadow = true;
    this.group.add(midPlinth);
    this._track(midPlinthGeo);

    // Corner stone buttress blocks around base
    const buttressGeo = new THREE.BoxGeometry(0.18, 0.28, 0.22);
    this._track(buttressGeo);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const b = new THREE.Mesh(buttressGeo, stoneMat);
      b.position.set(Math.cos(a) * 0.56, 0.28, Math.sin(a) * 0.56);
      b.rotation.y = -a + Math.PI / 2;
      b.rotation.x = 0.16;
      b.castShadow = true;
      b.receiveShadow = true;
      this.group.add(b);
    }

    // Tapered stone pillar & upper capital collar
    const pillarGeo = new THREE.CylinderGeometry(0.36, 0.44, 0.46, 6);
    const pillar = new THREE.Mesh(pillarGeo, stoneMat);
    pillar.position.y = 0.68;
    pillar.castShadow = true;
    pillar.receiveShadow = true;
    this.group.add(pillar);
    this._track(pillarGeo);

    const collarGeo = new THREE.CylinderGeometry(0.46, 0.39, 0.1, 8);
    const collar = new THREE.Mesh(collarGeo, darkStoneMat);
    collar.position.y = 0.92;
    collar.castShadow = true;
    collar.receiveShadow = true;
    this.group.add(collar);
    this._track(collarGeo);

    // Hammered iron brazier dish + flared rim + 4 iron support ribs
    const bowlGeo = new THREE.CylinderGeometry(0.56, 0.31, 0.26, 8);
    const bowl = new THREE.Mesh(bowlGeo, ironMat);
    bowl.position.y = 1.08;
    bowl.castShadow = true;
    bowl.receiveShadow = true;
    this.group.add(bowl);
    this._track(bowlGeo);

    const rimGeo = new THREE.TorusGeometry(0.55, 0.042, 6, 8);
    const rim = new THREE.Mesh(rimGeo, ironMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 1.21;
    rim.castShadow = true;
    this.group.add(rim);
    this._track(rimGeo);

    const ribGeo = new THREE.BoxGeometry(0.055, 0.34, 0.09);
    this._track(ribGeo);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const rib = new THREE.Mesh(ribGeo, ironMat);
      rib.position.set(Math.cos(a) * 0.44, 1.04, Math.sin(a) * 0.44);
      rib.rotation.order = 'YXZ';
      rib.rotation.y = -a + Math.PI / 2;
      rib.rotation.x = -0.52;
      rib.castShadow = true;
      this.group.add(rib);
    }

    // Charred ash bed & irregular glowing blue ember chunks inside the brazier
    const ashBedGeo = new THREE.CylinderGeometry(0.47, 0.36, 0.08, 8);
    const ashBed = new THREE.Mesh(ashBedGeo, ashMat);
    ashBed.position.y = 1.15;
    this.group.add(ashBed);
    this._track(ashBedGeo);

    const coalGeo = new THREE.DodecahedronGeometry(0.085, 0);
    this._track(coalGeo);
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * Math.PI * 2 + (i % 2) * 0.28;
      const r = i === 0 ? 0.03 : 0.12 + (i % 3) * 0.095;
      const chunk = new THREE.Mesh(coalGeo, i % 3 === 0 ? coalHotMat : coalMat);
      chunk.position.set(Math.cos(a) * r, 1.18 + (i % 2) * 0.025, Math.sin(a) * r);
      chunk.scale.set(1.1 + (i % 3) * 0.18, 0.58 + (i % 2) * 0.22, 0.95);
      chunk.rotation.set(i * 0.7, a, i * 0.4);
      this.group.add(chunk);
    }

    // Realistic layered blue fire shader with subtle rising cyan spark particles & wisps
    this.fire = createStylizedFire({
      width: 0.72,
      height: 0.96,
      colorOuter: 0x0b4fc9,
      colorMid: 0x26a8ff,
      colorCore: 0xc2f6ff,
      glowColor: 0x2ea8ff,
      emberHot: 0xd9fbff,
      emberFade: 0x1c79f2,
      wispColor: 0x5c7f99,
      wispOpacity: 0.15,
      emberCount: 22,
      emberHeight: 1.65,
      emberSpread: 0.34,
      wispCount: 6,
      seed: Math.floor(Math.abs(this.x * 13 + this.z * 29)) + 31,
    });
    this.fire.group.position.y = 1.17;
    this.group.add(this.fire.group);

    this.light = createPooledPointLight(0x38a6ff, 7.8, 13.5, 1.38);
    this.light.position.set(0, 1.8, 0);
    this.group.add(this.light);
  }

  ignite() {
    if (this.used) return false;
    this.used = true;
    this.targetFireIntensity = 1.22;
    return true;
  }

  update(time) {
    this.fireIntensity += (this.targetFireIntensity - this.fireIntensity) * 0.08;
    this.fire.update(time, this.fireIntensity);

    const pulse = Math.sin(time * 11.5) * 0.12 + Math.cos(time * 17.5) * 0.08;
    const targetIntensity = this.used ? 13.5 + pulse * 2.8 : 7.8 + pulse * 1.2;
    this.light.intensity += (targetIntensity - this.light.intensity) * 0.15;
    this.woundedMan?.update(time);
    if (this.filik) {
      animateFilik(this.filik, 'idle', time);
    }
  }

  dispose() {
    this.fire?.dispose();
    this.light?.dispose?.();
    for (const item of this._disposables) {
      item.dispose?.();
    }
    this._disposables.length = 0;
  }
}
