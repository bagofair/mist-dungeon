import * as THREE from 'three';
import { GOBLIN } from '../config.js';

const shaftGeo = new THREE.CylinderGeometry(0.014, 0.014, 0.72, 5);
shaftGeo.rotateX(Math.PI / 2);

const tipGeo = new THREE.ConeGeometry(0.036, 0.13, 4);
tipGeo.rotateX(Math.PI / 2);

const fletchGeo = new THREE.BoxGeometry(0.075, 0.012, 0.12);

const shaftMat = new THREE.MeshStandardMaterial({
  color: 0x8a5e42,
  roughness: 0.85,
  metalness: 0.05,
  flatShading: true,
});

const tipMat = new THREE.MeshStandardMaterial({
  color: 0xb69784,
  roughness: 0.45,
  metalness: 0.75,
  flatShading: true,
});

const fletchMat = new THREE.MeshBasicMaterial({ color: 0xd6c8b2 });
const friendlyFletchMat = new THREE.MeshBasicMaterial({ color: 0xc93a32 });

export class Arrow {
  constructor(x, z, angle, options = {}) {
    this.owner = options.owner || 'enemy';
    this.speed = options.speed ?? GOBLIN.archerArrowSpeed;
    this.maxDist = options.maxDist ?? GOBLIN.archerArrowMaxDist;
    this.damage = options.damage ?? GOBLIN.archerArrowDamage;
    this.x = x;
    this.y = 0.96;
    this.z = z;
    this.vx = Math.sin(angle) * this.speed;
    this.vz = Math.cos(angle) * this.speed;
    this.distTraveled = 0;
    this.alive = true;
    this.dodged = false;

    this.mesh = new THREE.Group();
    const shaft = new THREE.Mesh(shaftGeo, shaftMat);
    const tip = new THREE.Mesh(tipGeo, tipMat);
    tip.position.z = 0.39;
    const fletch = new THREE.Mesh(
      fletchGeo,
      this.owner === 'ally' ? friendlyFletchMat : fletchMat
    );
    fletch.position.z = -0.3;
    this.mesh.add(shaft, tip, fletch);

    this.mesh.position.set(this.x, this.y, this.z);
    this.mesh.rotation.y = angle;
  }

  update(dt) {
    if (!this.alive) return;
    const stepX = this.vx * dt;
    const stepZ = this.vz * dt;
    this.x += stepX;
    this.z += stepZ;
    this.distTraveled += Math.hypot(stepX, stepZ);
    this.mesh.position.set(this.x, this.y, this.z);

    if (this.distTraveled >= this.maxDist) {
      this.alive = false;
    }
  }
}
