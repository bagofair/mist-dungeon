import * as THREE from 'three';
import { createStylizedFire } from './fireEffect.js';
import { createPooledPointLight } from '../systems/LightPool.js';

// Real camp bonfire with firewood logs, glowing coal bed, and realistic flickering fire for large 5+ enemy packs.
export class CampBonfire {
  constructor(textures, x = 0, z = 0) {
    this.x = x;
    this.z = z;
    this.radius = 0.72;
    this.group = new THREE.Group();
    this.group.position.set(x, 0, z);

    this._disposables = [];
    this._buildMesh(textures);
  }

  _track(geo, mat) {
    if (geo) this._disposables.push(geo);
    if (mat) this._disposables.push(mat);
  }

  _buildMesh(textures) {
    const stoneMat = new THREE.MeshStandardMaterial({
      map: textures.mossyRock,
      color: 0x625a54,
      roughness: 0.92,
      metalness: 0.08,
      flatShading: true,
    });
    const logMat = new THREE.MeshStandardMaterial({
      map: textures.treeBark,
      color: 0x523726,
      roughness: 0.95,
      metalness: 0.03,
      flatShading: true,
    });
    const charMat = new THREE.MeshStandardMaterial({
      color: 0x1d1816,
      roughness: 0.97,
      metalness: 0.02,
      flatShading: true,
    });
    const coalMat = new THREE.MeshBasicMaterial({ color: 0xbd2d12 });
    const coalHotMat = new THREE.MeshBasicMaterial({ color: 0xff8d29 });
    this._disposables.push(stoneMat, logMat, charMat, coalMat, coalHotMat);

    // Irregular stone fire ring
    const rockGeo = new THREE.DodecahedronGeometry(0.145, 0);
    this._track(rockGeo);
    const rockCount = 9;
    for (let i = 0; i < rockCount; i++) {
      const a = (i / rockCount) * Math.PI * 2 + (i % 2 === 0 ? 0.08 : -0.06);
      const r = 0.56 + (i % 3) * 0.03;
      const rock = new THREE.Mesh(rockGeo, stoneMat);
      rock.position.set(Math.cos(a) * r, 0.065 + (i % 2) * 0.015, Math.sin(a) * r);
      rock.scale.set(1.0 + (i % 3) * 0.18, 0.62 + (i % 2) * 0.24, 0.88 + ((i + 1) % 3) * 0.14);
      rock.rotation.set(i * 0.35, a + i * 0.4, i * 0.2);
      rock.castShadow = true;
      rock.receiveShadow = true;
      this.group.add(rock);
    }

    // Dark charred ash mound
    const ashGeo = new THREE.CylinderGeometry(0.46, 0.52, 0.075, 9);
    const ashBed = new THREE.Mesh(ashGeo, charMat);
    ashBed.position.y = 0.036;
    ashBed.receiveShadow = true;
    this.group.add(ashBed);
    this._track(ashGeo);

    // Scattered glowing red-orange coal chunks
    const coalGeo = new THREE.DodecahedronGeometry(0.082, 0);
    this._track(coalGeo);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + (i % 2) * 0.22;
      const r = i === 0 ? 0.02 : 0.11 + (i % 3) * 0.095;
      const coal = new THREE.Mesh(coalGeo, i % 3 === 0 ? coalHotMat : coalMat);
      coal.position.set(Math.cos(a) * r, 0.07 + (i % 2) * 0.025, Math.sin(a) * r);
      coal.scale.set(1.1 + (i % 2) * 0.25, 0.56 + (i % 3) * 0.16, 0.92);
      coal.rotation.set(i * 0.6, a, i * 0.3);
      this.group.add(coal);
    }

    // Crossed wooden firewood logs stacked into a teepee/campfire
    const logGeo = new THREE.CylinderGeometry(0.058, 0.088, 0.96, 6);
    this._track(logGeo);
    const tipGeo = new THREE.CylinderGeometry(0.052, 0.062, 0.22, 6);
    this._track(tipGeo);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + 0.22 + (i % 2) * 0.12;
      const logGroup = new THREE.Group();
      logGroup.position.set(Math.cos(a) * 0.22, 0.23, Math.sin(a) * 0.22);
      logGroup.rotation.order = 'YXZ';
      logGroup.rotation.y = a;
      logGroup.rotation.x = 0.8 + (i % 2) * 0.1;

      const log = new THREE.Mesh(logGeo, logMat);
      log.scale.set(1, 0.92 + (i % 3) * 0.08, 1);
      log.castShadow = true;
      log.receiveShadow = true;
      logGroup.add(log);

      // Charred top inner tip facing the flames
      const charredTip = new THREE.Mesh(tipGeo, charMat);
      charredTip.position.y = -0.34;
      logGroup.add(charredTip);

      this.group.add(logGroup);
    }

    // Base horizontal split logs resting in the coals
    for (const rotY of [0.3, 1.85]) {
      const baseLog = new THREE.Mesh(logGeo, logMat);
      baseLog.position.set(0, 0.075, 0);
      baseLog.rotation.z = Math.PI / 2;
      baseLog.rotation.y = rotY;
      baseLog.castShadow = true;
      baseLog.receiveShadow = true;
      this.group.add(baseLog);
    }

    // Realistic layered shader fire with rising orange-gold ember sparks & light smoke wisps
    this.fire = createStylizedFire({
      width: 0.88,
      height: 1.18,
      colorOuter: 0xc92214,
      colorMid: 0xff621a,
      colorCore: 0xffe484,
      glowColor: 0xff5a1f,
      emberHot: 0xffebb0,
      emberFade: 0xff4214,
      wispColor: 0x615652,
      wispOpacity: 0.16,
      emberCount: 20,
      emberHeight: 1.95,
      emberSpread: 0.4,
      wispCount: 6,
      seed: Math.floor(Math.abs(this.x * 17 + this.z * 23)) + 11,
    });
    this.fire.group.position.y = 0.08;
    this.group.add(this.fire.group);

    // Warm red-orange firelight (emits infinitely)
    this.light = createPooledPointLight(0xff4c24, 9.8, 12.5, 1.4);
    this.light.position.set(0, 0.95, 0);
    this.group.add(this.light);
  }

  update(time) {
    this.fire.update(time, 1.0);
    const pulse = Math.sin(time * 13.0 + this.x) * 0.14 + Math.cos(time * 19.5 + this.z) * 0.09;
    this.light.intensity = 9.8 + pulse * 2.6;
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
