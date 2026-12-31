import * as THREE from 'three';
import { DEAD_BODY } from '../config.js';
import { createDeadSoldierModel } from '../models/deadSoldierModel.js';
import { createPooledPointLight } from '../systems/LightPool.js';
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

    this.light = createPooledPointLight(0xc2c8d8, 0.85, 3.6, 1.8);
    this.light.position.set(0, 0.65, 0);
    this.group.add(this.light);
  }

  interact() {
    if (this.interacted) return false;
    this.interacted = true;
    this.light.intensity = 0;
    return true;
  }

  update(_dt, time) {
    if (this.interacted) return;
    this.light.intensity = 0.75 + Math.sin(time * 2.8 + this.z) * 0.16;
  }

  dispose() {
    this.model?.dispose?.();
    this.light?.dispose?.();
    for (const item of this._disposables) {
      item.dispose?.();
    }
    this._disposables.length = 0;
  }
}
