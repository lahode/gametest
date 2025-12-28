// DOM/viewport helpers extracted from proto-3d.js
import * as THREE from "three";

const _tmpProjectVector = new THREE.Vector3();

export function projectWorldToScreen(camera, worldPoint, widthPx, heightPx, target) {
  _tmpProjectVector.copy(worldPoint).project(camera);
  target.x = (_tmpProjectVector.x * 0.5 + 0.5) * widthPx;
  target.y = (-_tmpProjectVector.y * 0.5 + 0.5) * heightPx;
  return target;
}
