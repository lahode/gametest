// Centralized application state (scene, objects, selection, history)
export const state = {
  customPlanes: [],
  sceneObjects: [],
  activePlane: null,
  activeObject: null,
  hoveredObject: null,
  runPlane: null,
  sceneDirty: false,
  sceneConfig: null,
  nextPlanePriority: 1,
  history: {
    stack: [],
    index: -1,
    limit: 100,
    lastSaved: null
  }
};

// Basic setters/getters (can be expanded later)
export function setActivePlane(plane) {
  state.activePlane = plane || null;
}

export function setActiveObject(object) {
  state.activeObject = object || null;
}

export function setHoveredObject(object) {
  state.hoveredObject = object || null;
}

export function setRunPlane(plane) {
  state.runPlane = plane || null;
}

export function setSceneDirty(dirty = true) {
  state.sceneDirty = !!dirty;
}

export function pushHistory(snapshot) {
  if (!snapshot) return;
  const { stack, limit } = state.history;
  // Trim future entries if we’re mid-stack
  if (state.history.index < stack.length - 1) {
    stack.splice(state.history.index + 1);
  }
  stack.push(snapshot);
  // Enforce limit
  if (stack.length > limit) {
    stack.shift();
  }
  state.history.index = stack.length - 1;
}

export function canUndo() {
  return state.history.index > 0;
}

export function canRedo() {
  return state.history.index >= 0 && state.history.index < state.history.stack.length - 1;
}

export function undo() {
  if (!canUndo()) return null;
  state.history.index -= 1;
  return state.history.stack[state.history.index];
}

export function redo() {
  if (!canRedo()) return null;
  state.history.index += 1;
  return state.history.stack[state.history.index];
}
