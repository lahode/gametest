import * as THREE from "three";

// Plane helpers extracted from proto-3d.js

export function makePlaneState(options = {}, deps = {}) {
  const { createDefaultPolygon, runSpeed = 1, nextId = 1 } = deps;
  let planeId = nextId;
  if (Number.isFinite(options.id)) {
    planeId = options.id;
  }

  const plane = {
    id: planeId,
    name: typeof options.name === "string" && options.name.length ? options.name : `Plan ${planeId}`,
    height: Number.isFinite(options.height) ? options.height : 0,
    polygon:
      Array.isArray(options.polygon) && options.polygon.length >= 3
        ? options.polygon.map(pt => ({
            x: Number.isFinite(pt?.x) ? pt.x : 0,
            z: Number.isFinite(pt?.z) ? pt.z : 0
          }))
        : typeof createDefaultPolygon === "function"
        ? createDefaultPolygon()
        : [],
    color: new THREE.Color().setHSL(Math.random() * 0.8, 0.55, 0.45),
    mesh: null,
    outline: null,
    handles: [],
    root: null,
    heightGuide: null,
    rotationX: Number.isFinite(options.rotationX) ? options.rotationX : 0,
    rotationY: Number.isFinite(options.rotationY) ? options.rotationY : 0,
    rotationPivot: {
      x: Number.isFinite(options.rotationPivot?.x) ? options.rotationPivot.x : 0,
      y: Number.isFinite(options.rotationPivot?.y) ? options.rotationPivot.y : 0
    },
    priority: Number.isFinite(options.priority) ? options.priority : 0,
    limitLateral: typeof options.limitLateral === "boolean" ? options.limitLateral : true,
    runSpeed: Number.isFinite(options.runSpeed) ? options.runSpeed : runSpeed,
    isPending: !!options.isPending,
    segmentHighlight: null
  };

  return { plane, nextId: Number.isFinite(options.id) ? Math.max(nextId, options.id + 1) : planeId + 1 };
}

export function destroyPlane(plane, deps = {}) {
  if (!plane) return;
  const { destroyPlaneHandleElement, planesRoot, scene, invalidateRunNavigationGrid } = deps;
  if (plane.handles?.length && typeof destroyPlaneHandleElement === "function") {
    plane.handles.forEach(handle => destroyPlaneHandleElement(handle));
    plane.handles.length = 0;
  }
  if (plane.heightGuide && scene) {
    scene.remove(plane.heightGuide);
    plane.heightGuide.geometry?.dispose();
    plane.heightGuide = null;
  }
  if (plane.mesh) {
    plane.mesh.geometry?.dispose();
    plane.meshMaterial?.dispose();
    plane.root?.remove(plane.mesh);
    plane.mesh = null;
    plane.meshMaterial = null;
  }
  if (plane.outline) {
    plane.outline.geometry?.dispose();
    plane.outlineMaterial?.dispose();
    plane.root?.remove(plane.outline);
    plane.outline = null;
    plane.outlineMaterial = null;
  }
  if (plane.segmentHighlight) {
    plane.segmentHighlight.geometry?.dispose();
    plane.segmentHighlight.material?.dispose();
    plane.root?.remove(plane.segmentHighlight);
    plane.segmentHighlight = null;
  }
  if (plane.root && planesRoot) {
    planesRoot.remove(plane.root);
    plane.root.clear();
    plane.root = null;
  }
  if (typeof invalidateRunNavigationGrid === "function") {
    invalidateRunNavigationGrid();
  }
}

export function clearAllPlanes(planes, deps = {}) {
  if (!Array.isArray(planes)) return;
  planes.forEach(plane => destroyPlane(plane, deps));
  planes.length = 0;
  if (typeof deps.invalidateRunNavigationGrid === "function") {
    deps.invalidateRunNavigationGrid();
  }
}
