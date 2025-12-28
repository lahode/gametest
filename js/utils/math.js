// Geometry helpers extracted from proto-3d.js
export function getPolygonCenter2D(points = []) {
  if (!points.length) return { x: 0, y: 0 };
  let sumX = 0;
  let sumY = 0;
  points.forEach(pt => {
    sumX += pt.x;
    sumY += -pt.z;
  });
  return { x: sumX / points.length, y: sumY / points.length };
}

export function getPolygonBottomAnchor2D(polygon = []) {
  if (!Array.isArray(polygon) || !polygon.length) return null;
  let minY = Infinity;
  const samples = [];
  polygon.forEach(pt => {
    if (!pt) return;
    const x = Number.isFinite(pt.x) ? pt.x : 0;
    const y = Number.isFinite(pt.z) ? -pt.z : 0;
    samples.push({ x, y });
    if (y < minY) minY = y;
  });
  if (!samples.length) return null;
  const tolerance = 2;
  const basePoints = samples.filter(sample => Math.abs(sample.y - minY) <= tolerance);
  if (basePoints.length) {
    let minX = Infinity;
    let maxX = -Infinity;
    basePoints.forEach(sample => {
      if (sample.x < minX) minX = sample.x;
      if (sample.x > maxX) maxX = sample.x;
    });
    const centerX = Number.isFinite(minX) && Number.isFinite(maxX) ? (minX + maxX) / 2 : basePoints[0].x;
    return { x: centerX, y: minY };
  }
  const lowest = samples.reduce((best, sample) => (sample.y < best.y ? sample : best), samples[0]);
  return { x: lowest.x, y: lowest.y };
}

export function getPlaneCenter2D(plane) {
  if (!plane?.polygon?.length) return { x: 0, y: 0 };
  let sumX = 0;
  let sumY = 0;
  plane.polygon.forEach(pt => {
    sumX += pt.x;
    sumY += -pt.z;
  });
  const count = plane.polygon.length || 1;
  return { x: sumX / count, y: sumY / count };
}

export function planeVertexTo2D(vertex) {
  return { x: vertex.x, y: -vertex.z };
}

export function twoDToPlaneVertex(pt) {
  return { x: pt.x, z: -pt.y };
}

// Projection helpers (need camera/renderer)
import * as THREE from "three";
import { projectWorldToScreen } from "./dom.js";

const _tmpWorldPosition = new THREE.Vector3();
const _tmpProjectVector = new THREE.Vector3();
const _tmpPlaneScaleBase = new THREE.Vector3();
const _tmpPlaneScaleX = new THREE.Vector3();
const _tmpPlaneScaleY = new THREE.Vector3();
const _tmpScreenBase = { x: 0, y: 0 };
const _tmpScreenDelta = { x: 0, y: 0 };
const _tmpScreenDeltaY = { x: 0, y: 0 };
const _tmpCameraRight = new THREE.Vector3();
const _tmpCameraUp = new THREE.Vector3();
const _tmpBillboardWorldBase = new THREE.Vector3();
const _tmpBillboardWorldOffset = new THREE.Vector3();
const _tmpScreenBillboardBase = { x: 0, y: 0 };
const _tmpScreenBillboardX = { x: 0, y: 0 };
const _tmpScreenBillboardY = { x: 0, y: 0 };
const _tmpLocalPosition = new THREE.Vector3();

export function getPlanePixelScale(camera, renderer, plane, center2D) {
  if (!plane?.root || !renderer?.domElement || !camera) return null;
  const widthPx = renderer.domElement.clientWidth || window.innerWidth;
  const heightPx = renderer.domElement.clientHeight || window.innerHeight;
  if (!widthPx || !heightPx) return null;
  plane.root.updateWorldMatrix(true, false);
  _tmpPlaneScaleBase.set(center2D.x, center2D.y, 0);
  _tmpPlaneScaleX.set(center2D.x + 1, center2D.y, 0);
  _tmpPlaneScaleY.set(center2D.x, center2D.y + 1, 0);
  const base = projectPlaneLocalToScreen(camera, plane, _tmpPlaneScaleBase, widthPx, heightPx, _tmpScreenBase);
  const xPoint = projectPlaneLocalToScreen(camera, plane, _tmpPlaneScaleX, widthPx, heightPx, _tmpScreenDelta);
  const yPoint = projectPlaneLocalToScreen(camera, plane, _tmpPlaneScaleY, widthPx, heightPx, _tmpScreenDeltaY);
  const scaleX = Math.hypot(xPoint.x - base.x, xPoint.y - base.y);
  const scaleY = Math.hypot(yPoint.x - base.x, yPoint.y - base.y);
  return {
    x: Math.max(scaleX, 1e-3),
    y: Math.max(scaleY, 1e-3)
  };
}

function projectPlaneLocalToScreen(camera, plane, localVec, widthPx, heightPx, target) {
  plane.root.localToWorld(_tmpWorldPosition.copy(localVec));
  return projectWorldToScreen(camera, _tmpWorldPosition, widthPx, heightPx, target);
}

export function getBillboardPixelScaleAtWorldPoint(camera, renderer, worldPoint) {
  if (!renderer?.domElement || !camera || !worldPoint) return null;
  const widthPx = renderer.domElement.clientWidth || window.innerWidth;
  const heightPx = renderer.domElement.clientHeight || window.innerHeight;
  if (!widthPx || !heightPx) return null;
  camera.updateMatrixWorld();
  _tmpCameraRight.setFromMatrixColumn(camera.matrixWorld, 0).normalize();
  _tmpCameraUp.setFromMatrixColumn(camera.matrixWorld, 1).normalize();
  _tmpBillboardWorldBase.copy(worldPoint);
  projectWorldToScreen(camera, _tmpBillboardWorldBase, widthPx, heightPx, _tmpScreenBillboardBase);
  _tmpBillboardWorldOffset.copy(_tmpBillboardWorldBase).add(_tmpCameraRight);
  const xPoint = projectWorldToScreen(camera, _tmpBillboardWorldOffset, widthPx, heightPx, _tmpScreenBillboardX);
  _tmpBillboardWorldOffset.copy(_tmpBillboardWorldBase).add(_tmpCameraUp);
  const yPoint = projectWorldToScreen(camera, _tmpBillboardWorldOffset, widthPx, heightPx, _tmpScreenBillboardY);
  const scaleX = Math.hypot(xPoint.x - _tmpScreenBillboardBase.x, xPoint.y - _tmpScreenBillboardBase.y);
  const scaleY = Math.hypot(yPoint.x - _tmpScreenBillboardBase.x, yPoint.y - _tmpScreenBillboardBase.y);
  if (!Number.isFinite(scaleX) || !Number.isFinite(scaleY)) return null;
  return {
    x: Math.max(scaleX, 1e-3),
    y: Math.max(scaleY, 1e-3)
  };
}

export function getBillboardPixelScaleAtPlanePoint(camera, renderer, plane, point2D) {
  if (!plane?.root) return null;
  plane.root.updateWorldMatrix(true, false);
  const localX = Number.isFinite(point2D?.x) ? point2D.x : 0;
  const localY = Number.isFinite(point2D?.y) ? point2D.y : 0;
  _tmpLocalPosition.set(localX, localY, 0);
  plane.root.localToWorld(_tmpWorldPosition.copy(_tmpLocalPosition));
  return getBillboardPixelScaleAtWorldPoint(camera, renderer, _tmpWorldPosition);
}
