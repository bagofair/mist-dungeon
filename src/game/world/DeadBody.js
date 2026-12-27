import * as THREE from 'three';
import { DEAD_BODY } from '../config.js';
import { createDeadSoldierModel } from '../models/deadSoldierModel.js';
import { createDeadScoutModel } from '../models/deadScoutModel.js';

export class DeadBody {
  constructor(textures, x, z, characterData) {
    this.x = x;
    this.z = z;
    this.data = characterData;
    this.id = characterData.id;
    this.modelType = characterData.modelType === 'scout' ? 'scout' : 'soldier';
    this.poseVariant = characterData.poseVariant === 1 ? 1 : 0;
    this.radius = DEAD_BODY.radius;
    this.interactRadius = DEAD_BODY.interactRadius;
    this.interacted = false;

    this.group = new THREE.Group();
    this.group.position.set(x, 0, z);
    this.group.rotation.y = Math.random() * Math.PI * 2;

    this.model =
      this.modelType === 'scout'
        ? createDeadScoutModel(textures, this.poseVariant)
        : createDeadSoldierModel(textures, this.poseVariant);
    this.group.add(this.model.root);

    this._disposables = [];

    // Subtle pale glint so players can recognize an unexamined body in the mist
    const glintGeo = new THREE.OctahedronGeometry(0.068, 0);
    const glintMat = new THREE.MeshBasicMaterial({
      color: 0xd8d2c5,
      transparent: true,
      opacity: 0.72,
    });
    this.glint = new THREE.Mesh(glintGeo, glintMat);
    this.glint.position.set(0, 0.78, 0);
    this.group.add(this.glint);
    this._disposables.push(glintGeo, glintMat);

    this.light = new THREE.PointLight(0xc2c8d8, 0.85, 3.6, 1.8);
    this.light.position.set(0, 0.65, 0);
    this.group.add(this.light);
  }

  interact() {
    if (this.interacted) return false;
    this.interacted = true;
    this.glint.visible = false;
    this.light.intensity = 0;
    return true;
  }

  update(_dt, time) {
    if (this.interacted) return;
    const bob = Math.sin(time * 2.4 + this.x) * 0.065;
    this.glint.position.y = (this.poseVariant === 1 && this.modelType === 'scout' ? 0.92 : 0.74) + bob;
    this.glint.rotation.y = time * 1.4;
    this.light.intensity = 0.75 + Math.sin(time * 2.8 + this.z) * 0.16;
  }

  dispose() {
    this.model?.dispose?.();
    for (const item of this._disposables) {
      item.dispose?.();
    }
    this._disposables.length = 0;
  }
}
