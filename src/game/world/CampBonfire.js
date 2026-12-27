import * as THREE from 'three';

// Real camp bonfire with firewood logs and flickering red/crimson fire for large 5+ enemy packs.
export class CampBonfire {
  constructor(textures, x = 0, z = 0) {
    this.x = x;
    this.z = z;
    this.radius = 0.72;
    this.group = new THREE.Group();
    this.group.position.set(x, 0, z);

    this._disposables = [];
    this.flames = [];
    this._buildMesh(textures);
  }

  _track(geo, mat) {
    if (geo) this._disposables.push(geo);
    if (mat) this._disposables.push(mat);
  }

  _buildMesh(textures) {
    const stoneMat = new THREE.MeshStandardMaterial({
      map: textures.mossyRock,
      color: 0x5c5550,
      roughness: 0.92,
      metalness: 0.08,
      flatShading: true,
    });
    const logMat = new THREE.MeshStandardMaterial({
      map: textures.treeBark,
      color: 0x4f3524,
      roughness: 0.94,
      metalness: 0.04,
      flatShading: true,
    });
    const emberMat = new THREE.MeshBasicMaterial({ color: 0x8f1a0e });
    const outerFireMat = new THREE.MeshBasicMaterial({
      color: 0xd9291c,
      transparent: true,
      opacity: 0.9,
    });
    const midFireMat = new THREE.MeshBasicMaterial({
      color: 0xff5121,
      transparent: true,
      opacity: 0.92,
    });
    const innerFireMat = new THREE.MeshBasicMaterial({
      color: 0xff9a36,
      transparent: true,
      opacity: 0.95,
    });
    this._disposables.push(stoneMat, logMat, emberMat, outerFireMat, midFireMat, innerFireMat);

    // Stone fire ring
    const rockGeo = new THREE.DodecahedronGeometry(0.14, 0);
    this._track(rockGeo);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const rock = new THREE.Mesh(rockGeo, stoneMat);
      rock.position.set(Math.cos(a) * 0.56, 0.07, Math.sin(a) * 0.56);
      rock.scale.set(1.1, 0.72, 0.95);
      rock.rotation.y = a;
      rock.castShadow = true;
      rock.receiveShadow = true;
      this.group.add(rock);
    }

    // Glowing red coal/ember bed
    const emberGeo = new THREE.CylinderGeometry(0.42, 0.46, 0.06, 8);
    const emberBed = new THREE.Mesh(emberGeo, emberMat);
    emberBed.position.y = 0.03;
    this.group.add(emberBed);
    this._track(emberGeo);

    // Crossed wooden firewood logs stacked into a teepee/campfire
    const logGeo = new THREE.CylinderGeometry(0.065, 0.085, 0.95, 6);
    this._track(logGeo);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + 0.25;
      const log = new THREE.Mesh(logGeo, logMat);
      log.position.set(Math.cos(a) * 0.2, 0.24, Math.sin(a) * 0.2);
      log.rotation.order = 'YXZ';
      log.rotation.y = a;
      log.rotation.x = 0.85;
      log.castShadow = true;
      log.receiveShadow = true;
      this.group.add(log);
    }

    // Base horizontal logs
    for (const rotY of [0.3, 1.85]) {
      const baseLog = new THREE.Mesh(logGeo, logMat);
      baseLog.position.set(0, 0.07, 0);
      baseLog.rotation.z = Math.PI / 2;
      baseLog.rotation.y = rotY;
      baseLog.castShadow = true;
      this.group.add(baseLog);
    }

    // Layered red/crimson fire tongues
    const outerGeo = new THREE.ConeGeometry(0.32, 0.92, 6);
    const outer = new THREE.Mesh(outerGeo, outerFireMat);
    outer.position.y = 0.56;
    this.group.add(outer);
    this.flames.push({ mesh: outer, baseScale: 1.0, baseY: 0.56 });
    this._track(outerGeo);

    const midGeo = new THREE.ConeGeometry(0.22, 0.72, 6);
    const mid = new THREE.Mesh(midGeo, midFireMat);
    mid.position.y = 0.5;
    this.group.add(mid);
    this.flames.push({ mesh: mid, baseScale: 0.95, baseY: 0.5 });
    this._track(midGeo);

    const innerGeo = new THREE.ConeGeometry(0.13, 0.48, 5);
    const inner = new THREE.Mesh(innerGeo, innerFireMat);
    inner.position.y = 0.42;
    this.group.add(inner);
    this.flames.push({ mesh: inner, baseScale: 0.9, baseY: 0.42 });
    this._track(innerGeo);

    // Side flame licks
    const lickGeo = new THREE.ConeGeometry(0.13, 0.5, 5);
    this._track(lickGeo);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const lick = new THREE.Mesh(lickGeo, outerFireMat);
      lick.position.set(Math.cos(a) * 0.18, 0.44, Math.sin(a) * 0.18);
      lick.rotation.z = Math.cos(a) * -0.22;
      lick.rotation.x = Math.sin(a) * 0.22;
      this.group.add(lick);
      this.flames.push({ mesh: lick, baseScale: 0.82, baseY: 0.44 });
    }

    // Warm red-orange firelight (emits infinitely)
    this.light = new THREE.PointLight(0xff4c24, 9.8, 12.5, 1.4);
    this.light.position.set(0, 0.95, 0);
    this.group.add(this.light);
  }

  update(time) {
    const pulse = Math.sin(time * 13.0 + this.x) * 0.14 + Math.cos(time * 19.5 + this.z) * 0.09;
    this.flames.forEach((f, idx) => {
      const s = f.baseScale * (1 + pulse * (idx % 2 === 0 ? 1 : -0.75));
      f.mesh.scale.set(s, s * (1 + pulse * 0.95), s);
      f.mesh.rotation.y = time * (idx % 2 === 0 ? 1.8 : -1.4);
    });
    this.light.intensity = 9.8 + pulse * 2.6;
  }

  dispose() {
    for (const item of this._disposables) {
      item.dispose?.();
    }
    this._disposables.length = 0;
  }
}
