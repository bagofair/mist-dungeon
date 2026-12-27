import * as THREE from 'three';
import { createWoundedManModel } from '../models/woundedManModel.js';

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

    this._buildMesh(textures);

    if (options.hasWoundedMan) {
      this.woundedMan = createWoundedManModel(textures);
      this.woundedMan.root.position.set(0.88, 0, 0.26);
      this.woundedMan.root.rotation.y = 0.42;
      this.group.add(this.woundedMan.root);
    }
  }

  _buildMesh(textures) {
    const stoneMat = new THREE.MeshStandardMaterial({
      map: textures.mossyRock,
      roughness: 0.88,
      metalness: 0.12,
      color: 0x76726c,
      flatShading: true,
    });
    const ironMat = new THREE.MeshStandardMaterial({
      map: textures.woodIron,
      roughness: 0.65,
      metalness: 0.55,
      color: 0x3b3432,
      flatShading: true,
    });

    // Stepped gothic stone pedestal base
    const baseStep = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.84, 0.18, 8), stoneMat);
    baseStep.position.y = 0.09;
    baseStep.castShadow = true;
    baseStep.receiveShadow = true;
    this.group.add(baseStep);

    const midPlinth = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.64, 0.34, 8), stoneMat);
    midPlinth.position.y = 0.35;
    midPlinth.castShadow = true;
    midPlinth.receiveShadow = true;
    this.group.add(midPlinth);

    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.44, 0.48, 6), stoneMat);
    pillar.position.y = 0.72;
    pillar.castShadow = true;
    pillar.receiveShadow = true;
    this.group.add(pillar);

    // Iron-rimmed brazier dish atop the pedestal
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.32, 0.24, 8), ironMat);
    bowl.position.y = 1.04;
    bowl.castShadow = true;
    bowl.receiveShadow = true;
    this.group.add(bowl);

    // Glowing deep-blue ember bed inside the brazier
    const emberBed = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.36, 0.06, 8),
      new THREE.MeshBasicMaterial({ color: 0x0c3b66 })
    );
    emberBed.position.y = 1.15;
    this.group.add(emberBed);

    // Purifying blue fire tongues (smouldering low until lit)
    this.flameMat = new THREE.MeshBasicMaterial({
      color: 0x1e88e5,
      transparent: true,
      opacity: 0.88,
    });
    this.innerFlameMat = new THREE.MeshBasicMaterial({
      color: 0x7ee8ff,
      transparent: true,
      opacity: 0.92,
    });

    this.flames = [];
    const outerGeo = new THREE.ConeGeometry(0.28, 0.82, 6);
    const outer = new THREE.Mesh(outerGeo, this.flameMat);
    outer.position.y = 1.46;
    this.group.add(outer);
    this.flames.push({ mesh: outer, baseScale: 0.5, baseY: 1.46 });

    const innerGeo = new THREE.ConeGeometry(0.16, 0.56, 5);
    const inner = new THREE.Mesh(innerGeo, this.innerFlameMat);
    inner.position.y = 1.38;
    this.group.add(inner);
    this.flames.push({ mesh: inner, baseScale: 0.5, baseY: 1.38 });

    // Side flame licks
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const lick = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.44, 5), this.flameMat);
      lick.position.set(Math.cos(a) * 0.16, 1.34, Math.sin(a) * 0.16);
      lick.rotation.z = Math.cos(a) * -0.18;
      lick.rotation.x = Math.sin(a) * 0.18;
      this.group.add(lick);
      this.flames.push({ mesh: lick, baseScale: 0.45, baseY: 1.34 });
    }

    this.light = new THREE.PointLight(0x38a6ff, 6.2, 12.5, 1.4);
    this.light.position.set(0, 1.65, 0);
    this.group.add(this.light);
  }

  ignite() {
    if (this.used) return false;
    this.used = true;
    for (const f of this.flames) {
      f.baseScale = 1.25;
    }
    return true;
  }

  update(time) {
    const pulse = Math.sin(time * 11.5) * 0.12 + Math.cos(time * 17.5) * 0.08;
    this.flames.forEach((f, idx) => {
      const s = f.baseScale * (1 + pulse * (idx % 2 === 0 ? 1 : -0.7));
      f.mesh.scale.set(s, s * (1 + pulse * 0.9), s);
      f.mesh.position.y = f.baseY + (f.baseScale - 0.5) * 0.18;
      f.mesh.rotation.y = time * (idx % 2 === 0 ? 1.5 : -1.2);
    });
    const targetIntensity = this.used ? 12.0 + pulse * 2.8 : 6.2 + pulse * 1.1;
    this.light.intensity += (targetIntensity - this.light.intensity) * 0.15;
    this.woundedMan?.update(time);
  }
}
