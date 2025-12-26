import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

const app = document.getElementById("app");
const viewportWrapper = document.getElementById("viewport-wrapper");
const viewportStage = document.getElementById("viewport-stage");
const viewportCanvasHost = document.getElementById("viewport-canvas-host");
const hudCoords = document.getElementById("coords");
const hudTitle = document.getElementById("hud-title");
const planesListEl = document.getElementById("planes-list");
const addPlaneButton = document.getElementById("btn-add-plane");
const addPlaneFreeButton = document.getElementById("btn-add-plane-free");
const planeNameInput = document.getElementById("plane-name-input");
const planeHeightInput = document.getElementById("plane-height");
const planeHeightValue = document.getElementById("plane-height-value");
const planePriorityInput = document.getElementById("plane-priority");
const planeLimitLateralInput = document.getElementById("plane-limit-lateral");
const planeRunSpeedInput = document.getElementById("plane-run-speed");
const handleLayer = document.getElementById("handle-layer");
const objectHandleLayer = document.getElementById("object-handle-layer");
const detourCanvas = document.getElementById("detour-overlay");
const detourCtx = detourCanvas ? detourCanvas.getContext("2d") : null;
const rotateXButton = document.getElementById("btn-rotate-x");
const rotateYButton = document.getElementById("btn-rotate-y");
const resetRotationButton = document.getElementById("btn-reset-rotation");
const runSceneButton = document.getElementById("btn-run-scene");
const saveSceneButton = document.getElementById("btn-save-scene");
const undoButton = document.getElementById("btn-undo");
const redoButton = document.getElementById("btn-redo");
const saveStatusEl = document.getElementById("save-status");
const deletePlaneButton = document.getElementById("btn-delete-plane");
const rotationXSlider = document.getElementById("rotation-x-slider");
const rotationYSlider = document.getElementById("rotation-y-slider");
const rotationXValue = document.getElementById("rotation-x-value");
const rotationYValue = document.getElementById("rotation-y-value");
const playerScaleSlider = document.getElementById("player-scale-slider");
const playerScaleValue = document.getElementById("player-scale-value");
const cameraLockToggle = document.getElementById("camera-lock-toggle");
const baseTiltSlider = document.getElementById("base-tilt-slider");
const baseTiltValue = document.getElementById("base-tilt-value");
const baseHeightSlider = document.getElementById("base-height-slider");
const baseHeightValue = document.getElementById("base-height-value");
const basePlaneButton = document.getElementById("btn-base-plane");
const newSceneButton = document.getElementById("btn-new-scene");
const deleteSceneButton = document.getElementById("btn-delete-scene");
const sceneListEl = document.getElementById("scene-list");
const sceneNameInput = document.getElementById("scene-name-input");
const sceneBackgroundInput = document.getElementById("scene-background-input");
const sceneBackgroundBrowseButton = document.getElementById("scene-background-browse");
const sceneBackgroundFileInput = document.getElementById("scene-background-file");
const backgroundWidthInput = document.getElementById("background-width-input");
const backgroundHeightInput = document.getElementById("background-height-input");
const backgroundLockRatioInput = document.getElementById("background-lock-ratio");
const scenePanel = document.getElementById("scene-panel");
const objectsPanel = document.getElementById("objects-panel");
const objectsListEl = document.getElementById("objects-list");
const addObjectButton = document.getElementById("btn-insert-object");
const detourObjectButton = document.getElementById("btn-detour-object");
const deleteObjectButton = document.getElementById("btn-delete-object");
const objectIdInput = document.getElementById("object-id-input");
const objectNameInput = document.getElementById("object-name-input");
const objectTypeInput = document.getElementById("object-type-input");
const objectPlaneSelect = document.getElementById("object-plane-select");
const objectSpriteInput = document.getElementById("object-sprite-input");
const objectSpriteBrowseButton = document.getElementById("object-sprite-browse");
const objectSpriteFileInput = document.getElementById("object-sprite-file");
const objectSpriteHiddenInput = document.getElementById("object-sprite-hidden");
const objectSpriteOffsetXInput = document.getElementById("object-sprite-offset-x");
const objectSpriteOffsetYInput = document.getElementById("object-sprite-offset-y");
const objectSpriteOffsetZInput = document.getElementById("object-sprite-offset-z");
const objectWidthInput = document.getElementById("object-width-input");
const objectHeightInput = document.getElementById("object-height-input");
const objectNamePosXInput = document.getElementById("object-name-pos-x");
const objectNamePosYInput = document.getElementById("object-name-pos-y");
const objectLockedInput = document.getElementById("object-locked-input");
const objectNameVisibleInput = document.getElementById("object-name-visible-input");
const objectNearbyInput = document.getElementById("object-nearby-input");
const objectHasCollisionInput = document.getElementById("object-has-collision");
const editSpriteButton = document.getElementById("btn-edit-sprite");
const maskEditorOverlay = document.getElementById("mask-editor");
const maskEditorCanvas = document.getElementById("mask-editor-canvas");
const maskEditorCtx = maskEditorCanvas ? maskEditorCanvas.getContext("2d") : null;
const maskCursorCanvas = document.createElement("canvas");
const maskCursorCtx = maskCursorCanvas.getContext("2d");
const maskApplyButton = document.getElementById("mask-apply");
const maskCancelButton = document.getElementById("mask-cancel");
const maskToolToggleButton = document.getElementById("mask-tool-toggle");
const maskZoomSlider = document.getElementById("mask-zoom-slider");
const maskBrushSlider = document.getElementById("mask-brush-slider");
const maskBrushValue = document.getElementById("mask-brush-value");
const maskCanvasWrapper = document.getElementById("mask-canvas-wrapper");
const maskShapeSquareButton = document.getElementById("mask-shape-square");
const maskShapeRoundButton = document.getElementById("mask-shape-round");
const pathfindingPanel = document.getElementById("pathfinding-panel");
const pathfindingModeValue = document.getElementById("pathfinding-mode");
const pathfindingTargetValue = document.getElementById("pathfinding-target");
const pathfindingLengthValue = document.getElementById("pathfinding-length");
const pathfindingSpeedValue = document.getElementById("pathfinding-speed");
const pathfindingAnimValue = document.getElementById("pathfinding-anim");
const pathfindingStatusValue = document.getElementById("pathfinding-status");
const PROTO_CONFIG = window.PROTO_CONFIG || {};
const PANEL_STORAGE_KEY = "proto3d.panels";
const SCENE_LIST_STORAGE_KEY = "proto3d.sceneList";
const DEFAULT_BACKGROUND_IMAGE = "assets/bg-exterieur.png";
const DEFAULT_SAVE_ENDPOINT = PROTO_CONFIG.saveUrl || "/save-proto-scene";
const DEFAULT_DELETE_ENDPOINT = PROTO_CONFIG.deleteSceneUrl || "/delete-proto-scene";
const SPRITE_DEBUG_LOG = true;
const FORCE_FIXED_SPRITE_SIZE = true;
let sceneDirty = false;
let lastSavedSnapshot = null;
let sceneConfirmDialogActive = false;

function syncViewportStageSize(width, height) {
  if (!viewportStage) return;
  const fallbackWidth =
    viewportStage.offsetWidth ||
    viewportWrapper?.clientWidth ||
    window.innerWidth ||
    1;
  const fallbackHeight =
    viewportStage.offsetHeight ||
    viewportWrapper?.clientHeight ||
    window.innerHeight ||
    1;
  const targetWidth = Math.max(1, width ?? fallbackWidth);
  const targetHeight = Math.max(1, height ?? fallbackHeight);
  viewportStage.style.width = `${targetWidth}px`;
  viewportStage.style.height = `${targetHeight}px`;
  clampViewportScroll(viewportWrapper?.scrollLeft ?? 0, viewportWrapper?.scrollTop ?? 0);
}

function clampViewportScroll(scrollX = 0, scrollY = 0) {
  if (!viewportWrapper) return { x: 0, y: 0 };
  const dom = renderer?.domElement;
  const stageWidth =
    viewportStage?.offsetWidth ||
    dom?.clientWidth ||
    dom?.width ||
    viewportWrapper.clientWidth ||
    window.innerWidth ||
    1;
  const stageHeight =
    viewportStage?.offsetHeight ||
    dom?.clientHeight ||
    dom?.height ||
    viewportWrapper.clientHeight ||
    window.innerHeight ||
    1;
  const viewWidth = viewportWrapper.clientWidth || stageWidth;
  const viewHeight = viewportWrapper.clientHeight || stageHeight;
  const maxScrollX = Math.max(0, stageWidth - viewWidth);
  const maxScrollY = Math.max(0, stageHeight - viewHeight);
  const clampedX = Math.min(Math.max(scrollX, 0), maxScrollX);
  const clampedY = Math.min(Math.max(scrollY, 0), maxScrollY);
  viewportWrapper.scrollLeft = clampedX;
  viewportWrapper.scrollTop = clampedY;
  return { x: clampedX, y: clampedY };
}

function setViewportRunState(active) {
  if (!viewportWrapper) return;
  viewportWrapper.classList.toggle("run-follow", !!active);
  if (active) {
    clampViewportScroll(viewportWrapper.scrollLeft, viewportWrapper.scrollTop);
    followPlayerInViewport(true);
  }
}

function followPlayerInViewport(forceCenter = false) {
  if (!viewportWrapper || !renderer?.domElement || !player) return;
  const dom = renderer.domElement;
  const stageWidth =
    viewportStage?.offsetWidth ||
    dom.clientWidth ||
    dom.width ||
    viewportWrapper.clientWidth ||
    window.innerWidth ||
    1;
  const stageHeight =
    viewportStage?.offsetHeight ||
    dom.clientHeight ||
    dom.height ||
    viewportWrapper.clientHeight ||
    window.innerHeight ||
    1;
  const viewWidth = viewportWrapper.clientWidth || stageWidth;
  const viewHeight = viewportWrapper.clientHeight || stageHeight;
  tmpPlayerScreen.copy(player.position).project(camera);
  const playerX = (tmpPlayerScreen.x * 0.5 + 0.5) * stageWidth;
  const playerY = (-tmpPlayerScreen.y * 0.5 + 0.5) * stageHeight;
  let scrollX = viewportWrapper.scrollLeft;
  let scrollY = viewportWrapper.scrollTop;
  if (forceCenter) {
    scrollX = playerX - viewWidth * 0.5;
    scrollY = playerY - viewHeight * 0.5;
  } else {
    const leftBoundary = scrollX + viewWidth * 0.25;
    const rightBoundary = scrollX + viewWidth * 0.75;
    if (playerX < leftBoundary) {
      scrollX = playerX - viewWidth * 0.25;
    } else if (playerX > rightBoundary) {
      scrollX = playerX - viewWidth * 0.75;
    }
    const topBoundary = scrollY + viewHeight * 0.25;
    const bottomBoundary = scrollY + viewHeight * 0.75;
    if (playerY < topBoundary) {
      scrollY = playerY - viewHeight * 0.25;
    } else if (playerY > bottomBoundary) {
      scrollY = playerY - viewHeight * 0.75;
    }
  }
  clampViewportScroll(scrollX, scrollY);
}

function loadPanelsState() {
  if (typeof window === "undefined" || !window.localStorage) {
    return {};
  }
  try {
    const raw = window.localStorage.getItem(PANEL_STORAGE_KEY);
    if (!raw) return {};
    const data = JSON.parse(raw);
    return typeof data === "object" && data ? data : {};
  } catch (err) {
    console.warn("Impossible de charger l'état des panneaux", err);
    return {};
  }
}

function savePanelsState(state) {
  if (typeof window === "undefined" || !window.localStorage) return;
  try {
    window.localStorage.setItem(PANEL_STORAGE_KEY, JSON.stringify(state || {}));
  } catch (err) {
    console.warn("Impossible d'enregistrer l'état des panneaux", err);
  }
}
let sceneId = PROTO_CONFIG.roomId || "exterieur";
let fallbackSceneName = sceneId || "Prototype 3D";
let sceneName = typeof PROTO_CONFIG.sceneName === "string" ? PROTO_CONFIG.sceneName : fallbackSceneName;
let sceneBackground = PROTO_CONFIG.background || DEFAULT_BACKGROUND_IMAGE;
let backgroundPlaneWidth = null;
let backgroundPlaneHeight = null;
let backgroundLockRatio = true;
let backgroundImageAspect = 1;

function getDisplaySceneName() {
  return sceneName && sceneName.length ? sceneName : fallbackSceneName;
}

function updateSceneNameUI(force = false) {
  if (sceneNameInput && (force || sceneNameInput !== document.activeElement)) {
    sceneNameInput.value = sceneName;
  }
  if (hudTitle) {
    hudTitle.textContent = getDisplaySceneName();
  }
}

function updateSceneBackgroundInput() {
  if (sceneBackgroundInput && sceneBackgroundInput !== document.activeElement) {
    sceneBackgroundInput.value = sceneBackground;
  }
}

function updateBackgroundSizeControls() {
  if (backgroundWidthInput && (backgroundWidthInput !== document.activeElement || !backgroundWidthInput.value)) {
    backgroundWidthInput.value = Number.isFinite(backgroundPlaneWidth) ? Math.round(backgroundPlaneWidth) : "";
  }
  if (backgroundHeightInput) {
    backgroundHeightInput.disabled = !!backgroundLockRatio;
    if (!backgroundLockRatio || backgroundHeightInput !== document.activeElement || !backgroundHeightInput.value) {
      backgroundHeightInput.value = Number.isFinite(backgroundPlaneHeight) ? Math.round(backgroundPlaneHeight) : "";
    }
  }
  if (backgroundLockRatioInput) {
    backgroundLockRatioInput.checked = !!backgroundLockRatio;
  }
}

function updateDocumentTitle() {
  if (typeof document === "undefined") return;
  const dirtyMark = sceneDirty ? " *" : "";
  document.title = `Prototype Scène 3D – ${getDisplaySceneName()}${dirtyMark}`;
}

function computeBackgroundViewportHeight() {
  return 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * backgroundDistance;
}

function computeBackgroundViewportWidth() {
  return computeBackgroundViewportHeight() * camera.aspect;
}

function sanitizeBackgroundDimension(value) {
  const num = typeof value === "string" ? Number(value) : value;
  if (!Number.isFinite(num)) return null;
  const absValue = Math.abs(num);
  return absValue > 0.01 ? absValue : null;
}

function ensureBackgroundSizeDefaults() {
  const aspect =
    Number.isFinite(backgroundImageAspect) && backgroundImageAspect > 0
      ? backgroundImageAspect
      : Math.max(camera.aspect || 1, 0.0001);
  const defaultHeight = computeBackgroundViewportHeight();
  const defaultWidth = computeBackgroundViewportWidth();
  let width = sanitizeBackgroundDimension(backgroundPlaneWidth);
  let height = sanitizeBackgroundDimension(backgroundPlaneHeight);
  if (backgroundLockRatio) {
    if (width && (!height || !Number.isFinite(height))) {
      height = width / aspect;
    } else if ((!width || !Number.isFinite(width)) && height) {
      width = height * aspect;
    } else if (width && height) {
      height = width / aspect;
    }
  }
  if (!width) {
    width = backgroundLockRatio ? defaultHeight * aspect : defaultWidth;
  }
  if (!height) {
    height = backgroundLockRatio ? width / aspect : defaultHeight;
  }
  backgroundPlaneWidth = width;
  backgroundPlaneHeight = height;
}

function setBackgroundWidthValue(value, options = {}) {
  const width = sanitizeBackgroundDimension(value);
  if (!width) return;
  backgroundPlaneWidth = width;
  if (backgroundLockRatio) {
    const aspect =
      Number.isFinite(backgroundImageAspect) && backgroundImageAspect > 0
        ? backgroundImageAspect
        : Math.max(camera.aspect || 1, 0.0001);
    backgroundPlaneHeight = width / aspect;
  }
  updateBackgroundPlane();
  updateBackgroundSizeControls();
  if (!options.skipHistory) {
    scheduleHistorySnapshot();
  }
}

function setBackgroundHeightValue(value, options = {}) {
  const height = sanitizeBackgroundDimension(value);
  if (!height) return;
  backgroundPlaneHeight = height;
  if (backgroundLockRatio) {
    const aspect =
      Number.isFinite(backgroundImageAspect) && backgroundImageAspect > 0
        ? backgroundImageAspect
        : Math.max(camera.aspect || 1, 0.0001);
    backgroundPlaneWidth = height * aspect;
  }
  updateBackgroundPlane();
  updateBackgroundSizeControls();
  if (!options.skipHistory) {
    scheduleHistorySnapshot();
  }
}

function setBackgroundLockRatioState(locked, options = {}) {
  const next = !!locked;
  if (backgroundLockRatio === next) return;
  backgroundLockRatio = next;
  ensureBackgroundSizeDefaults();
  updateBackgroundPlane();
  updateBackgroundSizeControls();
  if (!options.skipHistory) {
    scheduleHistorySnapshot();
  }
}

function appendSceneParam(base, sceneKey) {
  if (!base || !sceneKey) return base || null;
  const separator = base.includes("?") ? "&" : "?";
  return `${base}${separator}scene=${encodeURIComponent(sceneKey)}`;
}

function buildSceneSaveUrl(id, preferExactForDefault = false) {
  if (preferExactForDefault && PROTO_CONFIG.saveUrl) {
    return PROTO_CONFIG.saveUrl;
  }
  const base = PROTO_CONFIG.saveUrl || DEFAULT_SAVE_ENDPOINT;
  return appendSceneParam(base, id) || base;
}

function buildSceneDeleteUrl(id) {
  const base = PROTO_CONFIG.deleteSceneUrl || DEFAULT_DELETE_ENDPOINT;
  return appendSceneParam(base, id) || base;
}

function defaultSceneDataUrl(id) {
  if (id === (PROTO_CONFIG.roomId || "exterieur") && PROTO_CONFIG.sceneDataUrl) {
    return PROTO_CONFIG.sceneDataUrl;
  }
  return `data/scenes/${id}.json`;
}

function sanitizeSceneId(value) {
  return (value || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-_]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function normalizeSceneEntry(entry, options = {}) {
  if (!entry) return null;
  const id = sanitizeSceneId(entry.id || entry.sceneId || "");
  if (!id) return null;
  const normalized = {
    id,
    label: entry.label || entry.name || entry.title || id,
    dataUrl:
      entry.dataUrl ||
      entry.url ||
      (options.isDefault && PROTO_CONFIG.sceneDataUrl ? PROTO_CONFIG.sceneDataUrl : defaultSceneDataUrl(id)),
    saveUrl:
      entry.saveUrl ||
      (options.isDefault && PROTO_CONFIG.saveUrl ? PROTO_CONFIG.saveUrl : buildSceneSaveUrl(id)),
    deleteUrl: entry.deleteUrl || buildSceneDeleteUrl(id),
    protected: !!entry.protected || !!options.protected
  };
  return normalized;
}

function loadStoredSceneList() {
  if (typeof window === "undefined" || !window.localStorage) return null;
  try {
    const raw = window.localStorage.getItem(SCENE_LIST_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : null;
  } catch (err) {
    console.warn("Impossible de charger la liste des scènes", err);
    return null;
  }
}

function persistSceneList() {
  if (typeof window === "undefined" || !window.localStorage) return;
  try {
    const payload = scenesConfig.map(scene => ({
      id: scene.id,
      label: scene.label,
      dataUrl: scene.dataUrl,
      saveUrl: scene.saveUrl,
      deleteUrl: scene.deleteUrl,
      protected: !!scene.protected
    }));
    window.localStorage.setItem(SCENE_LIST_STORAGE_KEY, JSON.stringify(payload));
  } catch (err) {
    console.warn("Impossible d'enregistrer la liste des scènes", err);
  }
}

const storedScenes = loadStoredSceneList();
const configScenes = Array.isArray(PROTO_CONFIG.scenes) ? PROTO_CONFIG.scenes : null;
let scenesConfigSource =
  (storedScenes && storedScenes.length && storedScenes) ||
  (configScenes && configScenes.length && configScenes) || [
    {
      id: sceneId,
      label: fallbackSceneName,
      dataUrl: PROTO_CONFIG.sceneDataUrl || "data/proto-3d.json",
      saveUrl: PROTO_CONFIG.saveUrl,
      deleteUrl: buildSceneDeleteUrl(sceneId),
      protected: true
    }
  ];
let scenesConfig = scenesConfigSource
  .map((entry, index) =>
    normalizeSceneEntry(entry, {
      isDefault: !storedScenes && index === 0,
      protected: entry.protected
    })
  )
  .filter(Boolean);
if (!scenesConfig.length) {
  scenesConfig = [
    normalizeSceneEntry(
      {
        id: sceneId || "scene-1",
        label: fallbackSceneName,
        dataUrl: PROTO_CONFIG.sceneDataUrl || "data/proto-3d.json",
        saveUrl: PROTO_CONFIG.saveUrl,
        deleteUrl: buildSceneDeleteUrl(sceneId || "scene-1"),
        protected: true
      },
      { isDefault: true, protected: true }
    )
  ];
}
let activeSceneConfig = scenesConfig.find(scene => scene.id === sceneId) || scenesConfig[0];
sceneId = activeSceneConfig.id;
fallbackSceneName = activeSceneConfig.label || activeSceneConfig.id || fallbackSceneName;
let sceneDataUrl =
  activeSceneConfig.dataUrl ||
  (activeSceneConfig.id === (PROTO_CONFIG.roomId || "exterieur") ? PROTO_CONFIG.sceneDataUrl || "data/proto-3d.json" : defaultSceneDataUrl(activeSceneConfig.id));
let sceneSaveUrl = activeSceneConfig.saveUrl || buildSceneSaveUrl(activeSceneConfig.id);
if (!activeSceneConfig.deleteUrl) {
  activeSceneConfig.deleteUrl = buildSceneDeleteUrl(activeSceneConfig.id);
}
updateSceneNameUI(true);
updateSceneBackgroundInput();
updateDocumentTitle();
updateSceneSelectionUI();
persistSceneList();

function updateDeleteSceneButtonState() {
  if (!deleteSceneButton) return;
  const disabled = !activeSceneConfig || activeSceneConfig.protected || scenesConfig.length <= 1;
  deleteSceneButton.disabled = disabled;
}

function updateSceneSelectionUI() {
  if (!sceneListEl) return;
  sceneListEl.textContent = "";
  scenesConfig.forEach(scene => {
    const button = document.createElement("button");
    button.textContent = scene.label || scene.id;
    if (scene === activeSceneConfig) {
      button.classList.add("active");
    }
    button.addEventListener("click", () => {
      if (scene !== activeSceneConfig) {
        handleSceneSelection(scene);
      }
    });
    sceneListEl.appendChild(button);
  });
  updateDeleteSceneButtonState();
}

function setActiveSceneConfig(scene, options = {}) {
  if (!scene) return;
  activeSceneConfig = scene;
  sceneId = scene.id;
  fallbackSceneName = scene.label || scene.id || "Prototype 3D";
  sceneDataUrl =
    scene.dataUrl ||
    (scene.id === (PROTO_CONFIG.roomId || "exterieur") ? PROTO_CONFIG.sceneDataUrl || "data/proto-3d.json" : defaultSceneDataUrl(scene.id));
  sceneSaveUrl = scene.saveUrl || buildSceneSaveUrl(scene.id, scene.protected);
  if (!scene.deleteUrl) {
    scene.deleteUrl = buildSceneDeleteUrl(scene.id);
  }
  if (Object.prototype.hasOwnProperty.call(options, "presetName")) {
    sceneName = options.presetName;
  } else {
    sceneName = scene.label || scene.id || sceneName;
  }
  if (Object.prototype.hasOwnProperty.call(options, "presetBackground")) {
    sceneBackground = options.presetBackground;
    updateSceneBackgroundInput();
  }
  updateSceneNameUI(true);
  updateSceneSelectionUI();
  updateDocumentTitle();
}

async function handleSceneSelection(scene) {
  if (!scene || scene === activeSceneConfig) return;
  if (sceneDirty) {
    const choice = await confirmSceneNavigation("Sauvegarder la scène actuelle avant d'en charger une autre ?");
    if (choice === "cancel") {
      return;
    }
    if (choice === "save") {
      await saveCurrentScene();
    }
  }
  await switchToScene(scene);
}

async function switchToScene(scene) {
  if (!scene) return;
  setActiveSceneConfig(scene);
  persistSceneList();
  const success = await fetchSavedScene();
  if (!success) {
    applyScenePayload(buildEmptyScenePayload(), { resetHistory: true, markSavedState: false });
  }
}

function generateSceneId(base = "scene") {
  const seed = sanitizeSceneId(base) || "scene";
  return `${seed}-${Math.random().toString(36).slice(2, 7)}`;
}

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
// Retina activé par défaut, toggle interne (UI supprimée).
let useRetinaScale = true;
function applyRendererScale() {
  const cssWidth =
    viewportCanvasHost?.clientWidth ||
    viewportWrapper?.clientWidth ||
    viewportStage?.clientWidth ||
    window.innerWidth;
  const cssHeight =
    viewportCanvasHost?.clientHeight ||
    viewportWrapper?.clientHeight ||
    viewportStage?.clientHeight ||
    window.innerHeight;
  const targetPixelRatio = useRetinaScale ? window.devicePixelRatio || 1 : 1;
  renderer.setPixelRatio(targetPixelRatio);
  renderer.setSize(cssWidth, cssHeight);
  syncViewportStageSize(cssWidth, cssHeight);
  renderer.domElement.style.width = `${cssWidth}px`;
  renderer.domElement.style.height = `${cssHeight}px`;
  console.log("[Viewport] applyRendererScale", {
    cssWidth,
    cssHeight,
    pixelRatio: targetPixelRatio,
    domWidth: renderer.domElement.width,
    domHeight: renderer.domElement.height,
    styleWidth: renderer.domElement.style.width,
    styleHeight: renderer.domElement.style.height
  });
}
applyRendererScale();
if (viewportCanvasHost) {
  viewportCanvasHost.appendChild(renderer.domElement);
} else {
  app.appendChild(renderer.domElement);
}
if (detourCanvas) {
  updateDetourCanvasSize();
}

const customPlanes = [];
const sceneObjects = [];
if (typeof window !== "undefined") {
  window.__listSceneObjects = () => sceneObjects;
}
let activePlane = null;
let activeObject = null;
let hoveredObject = null;
let suppressClickToggle = false;
let planeIdCounter = 1;
let objectIdCounter = 1;
let objectMode = null;
const polygonHandleState = {
  active: false,
  kind: null,
  owner: null,
  plane: null,
  index: -1,
  pointerId: null,
  element: null,
  startLocal: { x: 0, y: 0 },
  preservedAnchor: null
};
let panelZIndexCounter = 50;
const ROTATION_SENSITIVITY = 0.2;
const ROTATION_MIN = -90;
const ROTATION_MAX = 90;
let rotationTool = null;
let playerZoomFactor = playerScaleSlider ? Number(playerScaleSlider.value) : 0.6;
let cameraFov = 40;
let isRunMode = false;
let runPlane = null;
let currentSlopeDeg = 0;
let currentSlopeIsSteep = false;
let isCameraLocked = true;
let nextPlanePriority = 1;
let pendingAttachment = null;
let saveStatusTimeout = null;
const HISTORY_LIMIT = 100;
const HISTORY_SNAPSHOT_DELAY = 150;
let historyStack = [];
let historyIndex = -1;
let historyDebounceHandle = null;
let suppressHistory = false;
let historyApplyInProgress = false;
if (typeof window !== "undefined") {
  Object.defineProperty(window, "activePlane", {
    get() {
      return activePlane || null;
    }
  });
  Object.defineProperty(window, "runPlane", {
    get() {
      return runPlane || null;
    }
  });
  Object.defineProperty(window, "activeSceneConfig", {
    get() {
      return activeSceneConfig || null;
    }
  });
  Object.defineProperty(window, "customPlanes", {
    get() {
      return customPlanes;
    }
  });
}
let interactionSnapshot = null;
let detourSession = null;
const maskEditorState = {
  active: false,
  object: null,
  tool: "paint",
  pointerDown: false,
  zoom: 2,
  imageData: null,
  originalImageData: null,
  brushSize: 10,
  gridSize: 1,
  brushShape: "round",
  lineAnchor: null
};
const rotationSession = {
  active: false,
  axis: null,
  plane: null,
  startPointerY: 0,
  startAngle: 0,
  pivotLocal: new THREE.Vector3()
};
const objectHandleState = {
  handles: new Map()
};
const objectTextureLoader = new THREE.TextureLoader();
const defaultObjectTexture = createDefaultObjectSpriteTexture();
let objectScaleHandle = null;
const objectDragState = {
  active: false,
  object: null,
  plane: null,
  pointerId: null,
  mode: "move",
  startLocal: { x: 0, y: 0 },
  startPolygon: [],
  startWidth: 0,
  startHeight: 0
};
const panelDragState = {
  active: false,
  panel: null,
  pointerId: null,
  startX: 0,
  startY: 0,
  startLeft: 0,
  startTop: 0,
  captureTarget: null
};
let generatedPanelIdCounter = 1;
function getDraggablePanels() {
  return Array.from(document.querySelectorAll(".tool-panel, [data-panel-draggable]"));
}
let runModePanelCollapseSnapshot = null;
const dragPlaneHelper = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
const dragIntersection = new THREE.Vector3();
const tmpProjectVector = new THREE.Vector3();
const tmpWorldPosition = new THREE.Vector3();
const tmpLocalPosition = new THREE.Vector3();
const tmpPlanesRootLocal = new THREE.Vector3();
const tmpNormal = new THREE.Vector3();
const tmpQuaternion = new THREE.Quaternion();
const tmpHeightVector = new THREE.Vector3();
const tmpRayDirection = new THREE.Vector3();
const detourPointerNDC = new THREE.Vector2();
const tmpHeightOffset = new THREE.Vector3();
const tmpGuideBase = new THREE.Vector3();
const tmpPivotVector = new THREE.Vector3();
const tmpRotatedPivot = new THREE.Vector3();
const tmpPositionVector = new THREE.Vector3();
const tmpEuler = new THREE.Euler();
const tmpPointer2D = { x: 0, y: 0 };
const tmpRunCheckPoint = { x: 0, y: 0, z: 0 };
const tmpPlayerTarget = new THREE.Vector3();
const tmpPlayerScreen = new THREE.Vector3();
const runLocalPosition = new THREE.Vector2();
const runWorldPosition = new THREE.Vector3();
const baseRunLocal = new THREE.Vector3();
const tmpStepPoint = { x: 0, y: 0 };
const tmpWorldCheck = new THREE.Vector3();
const tmpWorldStartEdge = new THREE.Vector3();
const tmpWorldEndEdge = new THREE.Vector3();
const tmpPlanesRootLocalStart = new THREE.Vector3();
const tmpPlanesRootLocalEnd = new THREE.Vector3();
const tmpPlaneLocalStart = new THREE.Vector3();
const tmpPlaneLocalEnd = new THREE.Vector3();
const tmpRootOffset = new THREE.Vector3();
const tmpWorldStart = new THREE.Vector3();
const tmpWorldEnd = new THREE.Vector3();
const tmpWorldMid = new THREE.Vector3();
const lockedCameraTarget = new THREE.Vector3();
const tmpPlaneScaleBase = new THREE.Vector3();
const tmpPlaneScaleX = new THREE.Vector3();
const tmpPlaneScaleY = new THREE.Vector3();
const tmpScreenBase = { x: 0, y: 0 };
const tmpScreenDelta = { x: 0, y: 0 };
const tmpScreenDeltaY = { x: 0, y: 0 };
const tmpCameraRight = new THREE.Vector3();
const tmpCameraUp = new THREE.Vector3();
const tmpBillboardWorldBase = new THREE.Vector3();
const tmpBillboardWorldOffset = new THREE.Vector3();
const tmpScreenBillboardBase = { x: 0, y: 0 };
const tmpScreenBillboardX = { x: 0, y: 0 };
const tmpScreenBillboardY = { x: 0, y: 0 };
const tmpCameraSpacePosition = new THREE.Vector3();
const tmpPrevRunLocal = { x: 0, y: 0 };
const tmpPrevRunWorld = new THREE.Vector3();
const tmpNavWorldPoint = new THREE.Vector3();
const tmpNavPlaneLocal = new THREE.Vector3();
const tmpNavPoint2D = { x: 0, y: 0 };
const tmpNearestLocal = new THREE.Vector3();
const tmpNearestCandidate = new THREE.Vector3();
const tmpNearest2D = { x: 0, y: 0 };
const tmpNavCell = { col: 0, row: 0 };
const tmpNavCellGoal = { col: 0, row: 0 };
const MOVE_KEY_CODES = new Set(["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"]);
const keyState = { ArrowUp: false, ArrowDown: false, ArrowLeft: false, ArrowRight: false };
const RUN_SPEED = 1.6;
const RUN_PATH_NODE_THRESHOLD = 6;
const RUN_PATH_STUCK_LIMIT = 20;
const NAV_POINT_TOLERANCE = 1e-3;
const NAV_TRIANGLE_AREA_EPS = 1e-3;
const NAV_PORTAL_TOLERANCE = 0.5;
const NAV_PORTAL_WORLD_TOLERANCE = 1.5;
const NAV_MESH_ENABLED = true;
const FORCE_ORTHOGONAL_AUTO_PATH = false;
const NAV_GRID_CELL_SIZE = 18;
const NAV_GRID_OBSTACLE_MARGIN = 12;
let navMeshTriangles = [];
let navMeshDirty = true;
let navMeshBuildId = 0;
if (typeof window !== "undefined") {
  window.__dumpNavMeshPlane = planeId => {
    const target = Number(planeId);
    const result = navMeshTriangles
      .filter(tri => !Number.isFinite(target) || tri.plane?.id === target)
      .map(tri => ({
        id: tri.id,
        planeId: tri.plane?.id,
        vertices: tri.worldVertices?.map(v => ({ x: v.x, y: v.y, z: v.z }))
      }));
    console.log("[NavMesh] dump", result);
    return result;
  };
  window.__rebuildNavMesh = () => {
    navMeshDirty = true;
    const result = buildRunNavigationMesh();
    if (!result.length) {
      console.warn("[NavMesh] Rebuild produced no triangles", {
        planes: customPlanes.map(p => ({
          id: p.id,
          name: p.name,
          verts: p.polygon?.length || 0
        }))
      });
    } else {
      console.info("[NavMesh] rebuilt", result.length, "triangles");
    }
    return result;
  };
}
let runClickPath = [];
let runClickTarget = null;
let autoRunStuckFrames = 0;
let currentRunMode = "idle";
let currentRunAnim = "idle";
const planeNavGrids = new Map();
const pathPanelState = {
  mode: "idle",
  target: "-",
  length: "0",
  speed: "0",
  anim: "idle",
  status: "Active uniquement en mode RUN."
};

function getPathDebug() {
  if (!window.__pathDebug) {
    window.__pathDebug = {
      obstacles: [],
      fallbacks: []
    };
  } else {
    window.__pathDebug.obstacles = window.__pathDebug.obstacles || [];
    window.__pathDebug.fallbacks = window.__pathDebug.fallbacks || [];
  }
  return window.__pathDebug;
}

function logNavFallback(reason, extra = {}) {
  const log = getPathDebug();
  if (!log.fallbacks) log.fallbacks = [];
  const entry = {
    reason: reason || "unknown",
    time: typeof performance !== "undefined" && performance.now ? performance.now() : Date.now()
  };
  Object.assign(entry, extra);
  log.fallbacks.push(entry);
}

function makeNavFailureResult(message) {
  return {
    points: null,
    meta: {
      usedNavMesh: false,
      status: message || "Aucun chemin disponible."
    }
  };
}
function ensureObjectScaleHandleElement() {
  if (!objectHandleLayer || objectScaleHandle) return;
  objectScaleHandle = document.createElement("div");
  objectScaleHandle.className = "handle object-handle object-scale-handle inactive";
  objectScaleHandle.style.display = "none";
  objectHandleLayer.appendChild(objectScaleHandle);
  objectScaleHandle.addEventListener("pointerdown", onObjectScaleHandlePointerDown);
  objectScaleHandle.addEventListener("pointerenter", onObjectScaleHandlePointerEnter);
  objectScaleHandle.addEventListener("pointerleave", onObjectScaleHandlePointerLeave);
}
ensureObjectScaleHandleElement();
let lastFrameTime = 0;
const HEIGHT_GRADIENT_MIN = -200;
const HEIGHT_GRADIENT_MAX = 200;
const HEIGHT_GRADIENT_STOPS = [
  { at: 0, color: new THREE.Color(0x084c61) },
  { at: 0.5, color: new THREE.Color(0x56f39a) },
  { at: 1, color: new THREE.Color(0xffc857) }
];
const tmpEdgeDir2D = new THREE.Vector2();
const tmpPerp2D = new THREE.Vector2();
const tmpCenter2D = new THREE.Vector2();
const tmpOutVector2D = new THREE.Vector2();
const DEFAULT_ATTACHMENT_DEPTH = 90;
const tmpForwardAxisWorld = new THREE.Vector3();
const tmpSideAxisWorld = new THREE.Vector3();
const tmpSideAxisProjected = new THREE.Vector3();
const tmpRunWorldDir = new THREE.Vector3();
const tmpRunLocalDir = new THREE.Vector3();
const tmpHighlightColor = new THREE.Color();
const tmpOverlapLocal = { x: 0, y: 0, z: 0 };
const tmpOverlapPlanes = [];
const segmentHoverState = {
  kind: null,
  owner: null,
  plane: null,
  index: -1
};
const segmentDragState = {
  active: false,
  kind: null,
  owner: null,
  plane: null,
  index: -1,
  startLocal: { x: 0, y: 0 },
  startVertexA: { x: 0, y: 0 },
  startVertexB: { x: 0, y: 0 },
  extrudeIndexA: -1,
  extrudeIndexB: -1,
  extruding: false,
  normal: { x: 0, y: 0 },
  preservedAnchor: null
};
const planeClickCycle = {
  lastTime: 0,
  point: new THREE.Vector3(),
  planes: [],
  index: -1
};
const PLANE_CLICK_TIME_MS = 450;
const PLANE_CLICK_DISTANCE = 10;
const tmpPlaneHits = [];
const tmpPlaneMeshes = [];
const SEGMENT_HOVER_DISTANCE = 18;
const SEGMENT_HOVER_DISTANCE_SQ = SEGMENT_HOVER_DISTANCE * SEGMENT_HOVER_DISTANCE;
const HANDLE_SNAP_DISTANCE = 14;
const HANDLE_SNAP_DISTANCE_SQ = HANDLE_SNAP_DISTANCE * HANDLE_SNAP_DISTANCE;
const MIN_VERTEX_DISTANCE = 8;
const MIN_VERTEX_DISTANCE_SQ = MIN_VERTEX_DISTANCE * MIN_VERTEX_DISTANCE;
const runAxesCache = {
  forward: new THREE.Vector3(),
  side: new THREE.Vector3(),
  steep: false,
  slopeDeg: 0
};
const STEEP_SLOPE_THRESHOLD = 80;
const STEEP_SLOPE_VERTICAL = Math.sin(THREE.MathUtils.degToRad(STEEP_SLOPE_THRESHOLD));
let highlightedPlane = null;
const currentPlayerOverlaps = [];
const PLANE_DISTANCE_EPS = 0.8;
const POLYGON_EDGE_EPS = 0.8;
const camera = new THREE.PerspectiveCamera(
  cameraFov,
  window.innerWidth / window.innerHeight,
  0.1,
  2000
);
camera.position.set(0, 60, 360);
camera.lookAt(0, 20, 0);
let controls = null;
let backgroundPlane = null;
const backgroundDistance = 600;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x03030a);

scene.add(camera);

controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 60, 0);
controls.enablePan = false;
controls.enableDamping = true;
controls.minAzimuthAngle = controls.maxAzimuthAngle = controls.getAzimuthalAngle();
controls.update();

const objectsGroup = new THREE.Group();
scene.add(objectsGroup);
const spriteHighlightMaterial = new THREE.LineBasicMaterial({
  color: 0x8ef9ff,
  transparent: true,
  opacity: 0.9,
  depthTest: false,
  depthWrite: false
});
const spriteHighlightGeometry = new THREE.BufferGeometry();
const spriteHighlight = new THREE.LineLoop(spriteHighlightGeometry, spriteHighlightMaterial);
spriteHighlight.visible = false;
spriteHighlight.renderOrder = 10000;
scene.add(spriteHighlight);

function logSpriteSummary(reason = "") {
  const entries = sceneObjects.map(obj => ({
    id: obj.id,
    name: obj.name,
    hasMesh: !!obj.spriteMesh,
    hidden: !!obj.spriteHidden,
    parent: obj.spriteMesh?.parent === backgroundSpriteLayer ? "backgroundLayer" : obj.spriteMesh?.parent === objectsGroup ? "objectsGroup" : "other",
    visible: !!obj.spriteMesh?.visible,
    position: obj.spriteMesh ? obj.spriteMesh.position.clone() : null,
    scale: obj.spriteMesh ? obj.spriteMesh.scale.clone() : null
  }));
  console.log("[Sprites]", reason, {
    backgroundLayerVisible: backgroundSpriteLayer?.visible,
    backgroundLayerChildren: backgroundSpriteLayer?.children?.length || 0,
    objectsGroupChildren: objectsGroup.children.length,
    entries
  });
}
if (typeof window !== "undefined") {
  window.__logSprites = logSpriteSummary;
}

const ambient = new THREE.AmbientLight(0xffffff, 0.7);
scene.add(ambient);
const directional = new THREE.DirectionalLight(0xffffff, 0.6);
directional.position.set(150, 400, 200);
scene.add(directional);
const navMeshDebugGroup = new THREE.Group();
navMeshDebugGroup.visible = false;
const navMeshLines = new THREE.Group();
const navMeshPolys = new THREE.Group();
navMeshDebugGroup.add(navMeshLines);
navMeshDebugGroup.add(navMeshPolys);
scene.add(navMeshDebugGroup);

const loader = new THREE.TextureLoader();
let backgroundSpriteLayer = null;
function ensureBackgroundPlane() {
  if (backgroundPlane) return backgroundPlane;
  const geometry = new THREE.PlaneGeometry(1, 1);
  const material = new THREE.MeshBasicMaterial({
    depthTest: false,
    depthWrite: false
  });
  backgroundPlane = new THREE.Mesh(geometry, material);
  backgroundPlane.position.set(0, 0, -backgroundDistance);
  backgroundPlane.visible = false;
  camera.add(backgroundPlane);
  backgroundSpriteLayer = new THREE.Group();
  backgroundSpriteLayer.frustumCulled = false;
  backgroundSpriteLayer.renderOrder = 9800;
  backgroundSpriteLayer.position.set(0, 0, 0.002);
  backgroundSpriteLayer.onBeforeRender = () => {
    // Clear depth so 2D detour sprites are always on top of the backdrop.
    renderer?.clearDepth();
  };
  backgroundPlane.add(backgroundSpriteLayer);
  return backgroundPlane;
}

function ensureBackgroundSpriteLayer() {
  const plane = ensureBackgroundPlane();
  if (!backgroundSpriteLayer) {
    backgroundSpriteLayer = new THREE.Group();
    backgroundSpriteLayer.frustumCulled = false;
    backgroundSpriteLayer.renderOrder = 9800;
    backgroundSpriteLayer.position.set(0, 0, 0.002);
    backgroundSpriteLayer.onBeforeRender = () => {
      renderer?.clearDepth();
    };
    plane.add(backgroundSpriteLayer);
  }
  return backgroundSpriteLayer;
}

function disposeTexture(texture) {
  if (texture && typeof texture.dispose === "function") {
    texture.dispose();
  }
}

function setSceneBackground(path, options = {}) {
  const { skipHistory = false } = options;
  const target = (path && path.trim()) || DEFAULT_BACKGROUND_IMAGE;
  if (!target) return;
  if (sceneBackground === target && backgroundPlane?.material?.map) {
    ensureBackgroundSizeDefaults();
    updateBackgroundPlane();
    updateBackgroundSizeControls();
    if (!skipHistory) scheduleHistorySnapshot();
    return;
  }
  if (sceneBackgroundInput && document.activeElement !== sceneBackgroundInput) {
    sceneBackgroundInput.value = target;
  }
  loader.load(
    target,
    texture => {
      texture.colorSpace = THREE.SRGBColorSpace;
      const plane = ensureBackgroundPlane();
      const oldMap = plane.material.map;
      plane.material.map = texture;
      plane.material.needsUpdate = true;
      plane.visible = true;
      sceneBackground = target;
      if (texture.image && Number.isFinite(texture.image.width) && Number.isFinite(texture.image.height) && texture.image.height > 0) {
        const aspect = texture.image.width / texture.image.height;
        if (Number.isFinite(aspect) && aspect > 0) {
          backgroundImageAspect = aspect;
        }
      }
      ensureBackgroundSizeDefaults();
      updateBackgroundSizeControls();
      updateSceneBackgroundInput();
      updateBackgroundPlane();
      if (oldMap && oldMap !== texture) {
        disposeTexture(oldMap);
      }
      if (!skipHistory) {
        scheduleHistorySnapshot();
      }
    },
    undefined,
    error => {
      console.warn("Impossible de charger l'image de fond :", error);
      updateSceneBackgroundInput();
      updateBackgroundSizeControls();
    }
  );
}
setSceneBackground(sceneBackground, { skipHistory: true });
updateBackgroundSizeControls();

const DEFAULT_TILT = 82;
const BASE_HEIGHT_MIN = -400;
const BASE_HEIGHT_MAX = 400;
let globalTilt = DEFAULT_TILT;

const walkPlane = new THREE.Mesh(
  new THREE.PlaneGeometry(520, 300),
  new THREE.MeshBasicMaterial({
    color: 0x072709,
    opacity: 0.25,
    transparent: true,
    side: THREE.DoubleSide
  })
);
walkPlane.position.set(0, 0, 0);
scene.add(walkPlane);

const walkGrid = new THREE.GridHelper(1000, 40, 0x66ffd9, 0x1dffb5);
walkGrid.material.opacity = 0.7;
walkGrid.material.transparent = true;
walkGrid.material.depthWrite = false;
walkGrid.rotation.x = Math.PI / 2;
walkGrid.position.set(0, 0.01, 0);
walkPlane.add(walkGrid);

const panelsState = loadPanelsState();

const planesRoot = new THREE.Group();
scene.add(planesRoot);
const planesRootInvQuat = new THREE.Quaternion();
const heightAxis = new THREE.Vector3();

function setWalkPlaneTilt(deg) {
  globalTilt = deg;
  const rad = THREE.MathUtils.degToRad(deg);
  const rotation = -rad;
  walkPlane.rotation.x = rotation;
  planesRoot.rotation.copy(walkPlane.rotation);
  planesRoot.position.copy(walkPlane.position);
  planesRootInvQuat.copy(planesRoot.quaternion).invert();
  heightAxis.set(0, 1, 0).applyQuaternion(planesRootInvQuat).normalize();
}
setWalkPlaneTilt(DEFAULT_TILT);
updateBaseTiltControls();
updateBaseHeightControls();

const PLAYER_EDIT_OPACITY = 0.5;
const PLAYER_RUN_OPACITY = 1;
const playerSpriteTexture = createPlayerSpriteTexture();
const playerMaterial = new THREE.SpriteMaterial({
  map: playerSpriteTexture,
  transparent: true,
  opacity: PLAYER_EDIT_OPACITY,
  depthWrite: false,
  depthTest: false
});
const player = new THREE.Sprite(playerMaterial);
player.center.set(0.5, 0);
const PLAYER_BASE_WIDTH = 32;
const PLAYER_BASE_HEIGHT = 96;
player.scale.set(PLAYER_BASE_WIDTH, PLAYER_BASE_HEIGHT, 1);
player.renderOrder = 10;
scene.add(player);

function updatePlayerOpacity() {
  playerMaterial.opacity = isRunMode ? PLAYER_RUN_OPACITY : PLAYER_EDIT_OPACITY;
  playerMaterial.needsUpdate = true;
}
updatePlayerOpacity();

function createDefaultObjectSpriteTexture() {
  const size = 64;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#151515";
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = "#46c9ff";
  ctx.fillRect(8, 8, size - 16, size - 16);
  ctx.strokeStyle = "#0ff";
  ctx.lineWidth = 4;
  ctx.strokeRect(10, 10, size - 20, size - 20);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function createDefaultPolygon(size = 60) {
  return [
    { x: -size, z: -size },
    { x: size, z: -size },
    { x: size, z: size },
    { x: -size, z: size }
  ];
}

function createDefaultObjectPolygon(center2D = { x: 0, y: 0 }, size = 20) {
  const cx = Number.isFinite(center2D.x) ? center2D.x : 0;
  const cy = Number.isFinite(center2D.y) ? center2D.y : 0;
  const pts = [
    { x: cx - size, y: cy - size },
    { x: cx + size, y: cy - size },
    { x: cx + size, y: cy + size },
    { x: cx - size, y: cy + size }
  ];
  return pts.map(twoDToPlaneVertex);
}

function createSceneObject(options = {}) {
  const plane = options.plane || null;
  const polygon = Array.isArray(options.polygon) && options.polygon.length >= 3
    ? options.polygon.map(pt => ({ x: pt.x, z: pt.z }))
    : plane
      ? createDefaultObjectPolygon({ x: 0, y: 0 }, 20)
      : [];
  const detourPolygon = Array.isArray(options.detourPolygon)
    ? options.detourPolygon.map(pt => ({ x: pt.x, y: pt.y }))
    : null;
  const widthSpecified = Number.isFinite(options.width);
  const heightSpecified = Number.isFinite(options.height);
  let object = null;
  const spriteHidden = !!options.spriteHidden;
  const spriteSource = typeof options.sprite === "string" ? options.sprite : "";
  object = {
    id: typeof options.id === "string" && options.id.length ? options.id : `obj_${objectIdCounter++}`,
    name: typeof options.name === "string" && options.name.length ? options.name : `Objet ${sceneObjects.length + 1}`,
    type: typeof options.type === "string" && options.type.length ? options.type : "generic",
    planeId: plane?.id ?? options.planeId ?? null,
    polygon,
    detourPolygon,
    sprite: spriteSource,
    spriteHidden,
    spriteTexture: null,
    spriteMesh: null,
    spriteOffset: {
      x: Number.isFinite(options.spriteOffset?.x) ? options.spriteOffset.x : 0,
      y: Number.isFinite(options.spriteOffset?.y) ? options.spriteOffset.y : 0,
      z: Number.isFinite(options.spriteOffset?.z) ? options.spriteOffset.z : 0
    },
    width: widthSpecified ? options.width : 80,
    height: heightSpecified ? options.height : 80,
    hasCollision: options.hasCollision !== false,
    autoSize: {
      width: options.autoSize?.width !== undefined ? !!options.autoSize.width : !widthSpecified,
      height: options.autoSize?.height !== undefined ? !!options.autoSize.height : !heightSpecified
    },
    namePos: {
      x: Number.isFinite(options.namePos?.x) ? options.namePos.x : 0,
      y: Number.isFinite(options.namePos?.y) ? options.namePos.y : -60
    },
    nameVisible: options.nameVisible !== undefined ? !!options.nameVisible : true,
    locked: !!options.locked,
    nearby: !!options.nearby,
    detourData: options.detourData || null,
    fixedScreenSizePx:
      options.fixedScreenSizePx && Number.isFinite(options.fixedScreenSizePx.width) && Number.isFinite(options.fixedScreenSizePx.height)
        ? { width: options.fixedScreenSizePx.width, height: options.fixedScreenSizePx.height }
        : null
  };
  setObjectSpriteHidden(object, spriteHidden);
  updateSceneObjectTransform(object);
  return object;
}

function createObjectSprite(source, onReady) {
  let texture;
  if (source && source.length) {
    texture = objectTextureLoader.load(source, () => {
      texture.needsUpdate = true;
      if (onReady) onReady(texture);
    });
    texture.colorSpace = THREE.SRGBColorSpace;
  } else {
    texture = defaultObjectTexture.clone();
    texture.needsUpdate = true;
    if (onReady) onReady(texture);
  }
  const material = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthWrite: false,
    depthTest: false,
    sizeAttenuation: true,
    toneMapped: false,
    opacity: 1,
    alphaTest: 0.001,
    color: 0xffffff
  });
  const sprite = new THREE.Sprite(material);
  sprite.frustumCulled = false;
  sprite.center.set(0.5, 0);
  sprite.renderOrder = 40;
  sprite.scale.set(80, 80, 1);
  return { texture, mesh: sprite };
}

function getObjectSpriteParent(object) {
  return objectsGroup;
}

function destroyObjectSpriteMesh(object) {
  if (!object?.spriteMesh) return;
  if (object.spriteMesh.material?.map) {
    object.spriteMesh.material.map.dispose?.();
  }
  object.spriteMesh.material?.dispose?.();
  object.spriteMesh.geometry?.dispose?.();
  if (object.spriteMesh.parent) {
    object.spriteMesh.parent.remove(object.spriteMesh);
  }
  object.spriteMesh = null;
  object.spriteTexture = null;
}

function ensureObjectSpriteVisible(object) {
  if (!object || object.spriteHidden) return;
  if (!object.spriteMesh) {
    const spriteData = createObjectSprite(object.sprite, texture => applySpriteAutoSize(object, texture));
    object.spriteMesh = spriteData.mesh;
    object.spriteTexture = spriteData.texture;
    const parentGroup = getObjectSpriteParent(object);
    parentGroup?.add(spriteData.mesh);
  }
  updateSceneObjectTransform(object);
}

function setObjectSpriteHidden(object, hidden) {
  if (!object) return;
  const nextHidden = !!hidden;
  const prevHidden = !!object.spriteHidden;
  object.spriteHidden = nextHidden;
  if (nextHidden) {
    destroyObjectSpriteMesh(object);
    updateSceneObjectTransform(object);
    return;
  }
  if (prevHidden && object.sprite && !object.spriteMesh) {
    const spriteData = createObjectSprite(object.sprite, texture => applySpriteAutoSize(object, texture));
    object.spriteMesh = spriteData.mesh;
    object.spriteTexture = spriteData.texture;
    const parentGroup = getObjectSpriteParent(object);
    parentGroup?.add(spriteData.mesh);
  }
  ensureObjectSpriteVisible(object);
}

function ensureObjectAutoSize(object) {
  if (!object) return;
  if (!object.autoSize) {
    object.autoSize = { width: false, height: false };
  }
}

function applySpriteAutoSize(object, texture) {
  if (!object || !texture) return;
  ensureObjectAutoSize(object);
  const image = texture.image;
  if (!image || !image.width || !image.height) return;
  // Si la taille fixe est déjà définie et l'auto-size désactivé, ne pas écraser les valeurs existantes
  if (
    FORCE_FIXED_SPRITE_SIZE &&
    object.fixedScreenSizePx &&
    object.autoSize.width === false &&
    object.autoSize.height === false
  ) {
    return;
  }
  if (FORCE_FIXED_SPRITE_SIZE) {
    if (!object.fixedScreenSizePx) {
      const pr = renderer?.getPixelRatio ? renderer.getPixelRatio() : window.devicePixelRatio || 1;
      object.fixedScreenSizePx = { width: image.width / pr, height: image.height / pr };
    }
    object.autoSize.width = false;
    object.autoSize.height = false;
    const plane = getObjectPlane(object);
    const center2D = getObjectPolygonCenter2D(object);
    const pixelScale = plane ? getBillboardPixelScaleAtPlanePoint(plane, center2D) : null;
    const worldW =
      object.fixedScreenSizePx && pixelScale?.x ? object.fixedScreenSizePx.width / pixelScale.x : image.width;
    const worldH =
      object.fixedScreenSizePx && pixelScale?.y ? object.fixedScreenSizePx.height / pixelScale.y : image.height;
    if (Number.isFinite(worldW) && worldW > 0) object.width = worldW;
    if (Number.isFinite(worldH) && worldH > 0) object.height = worldH;
    if (object === activeObject) {
      if (objectWidthInput) objectWidthInput.value = Math.round(object.width || worldW || 0);
      if (objectHeightInput) objectHeightInput.value = Math.round(object.height || worldH || 0);
    }
    updateSceneObjectTransform(object);
    return;
  }
  let changed = false;
  const plane = getObjectPlane(object);
  const center2D = getObjectPolygonCenter2D(object);
  const pixelScale = plane ? getPlanePixelScale(plane, center2D) : null;
  const widthUnits = pixelScale ? image.width / pixelScale.x : image.width;
  const heightUnits = pixelScale ? image.height / pixelScale.y : image.height;
  if (object.autoSize.width && Number.isFinite(widthUnits) && widthUnits > 0) {
    object.width = widthUnits;
    changed = true;
  }
  if (object.autoSize.height && Number.isFinite(heightUnits) && heightUnits > 0) {
    object.height = heightUnits;
    changed = true;
  }
  if (changed && object.spriteOffset) {
    // Bottom-center anchor, no vertical shift needed.
    object.spriteOffset.y = 0;
  }
  if (changed) {
    if (object === activeObject) {
      if (objectWidthInput) objectWidthInput.value = Math.round(object.width);
      if (objectHeightInput) objectHeightInput.value = Math.round(object.height);
    }
    updateSceneObjectTransform(object);
  }
}

function getObjectPlane(object) {
  if (!object) return null;
  const plane = getPlaneById(object.planeId);
  return plane || customPlanes[0] || null;
}

function getObjectPolygonCenter2D(object) {
  if (!object?.polygon?.length) return { x: 0, y: 0 };
  let sumX = 0;
  let sumY = 0;
  object.polygon.forEach(pt => {
    sumX += pt.x;
    sumY += -pt.z;
  });
  const count = object.polygon.length || 1;
  return { x: sumX / count, y: sumY / count };
}

function getObjectAnchorLocal(object) {
  if (!object) return null;
  const center = getObjectPolygonCenter2D(object);
  const offsetX = Number.isFinite(object.spriteOffset?.x) ? object.spriteOffset.x : 0;
  const offsetY = Number.isFinite(object.spriteOffset?.y) ? object.spriteOffset.y : 0;
  return {
    x: center.x + offsetX,
    y: center.y + offsetY
  };
}

function applyObjectAnchorLocal(object, anchor) {
  if (!object || !anchor) return;
  const center = getObjectPolygonCenter2D(object);
  if (!object.spriteOffset) {
    object.spriteOffset = { x: 0, y: 0, z: 0 };
  }
  object.spriteOffset.x = anchor.x - center.x;
  object.spriteOffset.y = anchor.y - center.y;
}

function getPolygonCenter2D(points = []) {
  if (!points.length) return { x: 0, y: 0 };
  let sumX = 0;
  let sumY = 0;
  points.forEach(pt => {
    sumX += pt.x;
    sumY += -pt.z;
  });
  return { x: sumX / points.length, y: sumY / points.length };
}

function isPointNearObjectCollision(object, point, eps = POLYGON_EDGE_EPS) {
  if (!object?.polygon?.length) return false;
  const threshold = eps * eps;
  for (let i = 0; i < object.polygon.length; i++) {
    const current = object.polygon[i];
    const next = object.polygon[(i + 1) % object.polygon.length];
    if (!current || !next) continue;
    if (distanceSqPointToSegment(point, current, next) <= threshold) {
      return true;
    }
  }
  return false;
}

function isPointInsideObjectCollision(object, point, edgeEps = POLYGON_EDGE_EPS) {
  if (!object?.polygon?.length) return false;
  if (isPointNearObjectCollision(object, point, edgeEps)) return true;
  let inside = false;
  for (let i = 0, j = object.polygon.length - 1; i < object.polygon.length; j = i++) {
    const current = object.polygon[i];
    const prev = object.polygon[j];
    const xi = current?.x ?? 0;
    const yi = -(current?.z ?? 0);
    const xj = prev?.x ?? 0;
    const yj = -(prev?.z ?? 0);
    const intersect =
      yi > point.y !== yj > point.y &&
      point.x < ((xj - xi) * (point.y - yi)) / (yj - yi || 1e-6) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function findBlockingObjectOnPlane(plane, point) {
  if (!plane || !point) return null;
  const planeId = plane.id;
  if (!Number.isFinite(planeId)) return null;
  for (let i = 0; i < sceneObjects.length; i++) {
    const object = sceneObjects[i];
    if (!object || object.planeId !== planeId) continue;
    if (object.hasCollision === false) continue;
    if (!object.polygon || object.polygon.length < 3) continue;
    if (isPointInsideObjectCollision(object, point, POLYGON_EDGE_EPS)) {
      return object;
    }
  }
  return null;
}

function getPlanePolygonBounds(polygon = []) {
  if (!Array.isArray(polygon) || !polygon.length) return null;
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  polygon.forEach(pt => {
    if (!pt) return;
    const x = Number.isFinite(pt.x) ? pt.x : 0;
    const y = Number.isFinite(pt.z) ? -pt.z : 0;
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  });
  if (!Number.isFinite(minX) || !Number.isFinite(maxX) || !Number.isFinite(minY) || !Number.isFinite(maxY)) {
    return null;
  }
  return {
    minX,
    maxX,
    minY,
    maxY,
    width: maxX - minX,
    height: maxY - minY
  };
}

function serializeObjectState(object) {
  if (!object) return null;
  return {
    id: object.id,
    name: object.name,
    type: object.type,
    planeId: object.planeId,
    polygon: Array.isArray(object.polygon)
      ? object.polygon.map(pt => ({ x: pt.x, z: pt.z }))
      : [],
    sprite: object.sprite,
    spriteHidden: !!object.spriteHidden,
    spriteOffset: {
      x: object.spriteOffset?.x ?? 0,
      y: object.spriteOffset?.y ?? 0,
      z: object.spriteOffset?.z ?? 0
    },
    width: object.width,
    height: object.height,
    autoSize: {
      width: !!object.autoSize?.width,
      height: !!object.autoSize?.height
    },
    namePos: {
      x: object.namePos?.x ?? 0,
      y: object.namePos?.y ?? 0
    },
    nameVisible: object.nameVisible !== false,
    hasCollision: object.hasCollision !== false,
    locked: !!object.locked,
    nearby: !!object.nearby,
    detourPolygon: Array.isArray(object.detourPolygon)
      ? object.detourPolygon.map(pt => ({ x: pt.x, y: pt.y }))
      : null,
    detourData: object.detourData || null,
    fixedScreenSizePx: object.fixedScreenSizePx
      ? { width: object.fixedScreenSizePx.width, height: object.fixedScreenSizePx.height }
      : null
  };
}

function serializeSceneState() {
  const payload = buildScenePayload();
  if (payload && typeof payload === "object") {
    delete payload.updatedAt;
  }
  return JSON.stringify(payload);
}

function setSceneDirty(value) {
  const next = !!value;
  if (sceneDirty === next) return;
  sceneDirty = next;
  if (scenePanel) {
    scenePanel.classList.toggle("dirty", sceneDirty);
  }
  if (typeof document !== "undefined" && document.body) {
    document.body.classList.toggle("scene-dirty", sceneDirty);
  }
  updateDocumentTitle();
}

function refreshSceneDirtyFlag() {
  const currentSnapshot = historyStack[historyIndex] || null;
  if (!currentSnapshot) {
    setSceneDirty(false);
    return;
  }
  if (!lastSavedSnapshot) {
    setSceneDirty(true);
    return;
  }
  setSceneDirty(currentSnapshot !== lastSavedSnapshot);
}

function markSceneSaved(snapshot) {
  lastSavedSnapshot = snapshot || serializeSceneState();
  setSceneDirty(false);
}

function ensureSceneDialogStyles() {
  if (document.getElementById("scene-confirm-style")) return;
  const style = document.createElement("style");
  style.id = "scene-confirm-style";
  style.textContent = `
    .scene-confirm-overlay {
      position: fixed;
      inset: 0;
      background: rgba(8, 12, 20, 0.75);
      z-index: 10000;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .scene-confirm-dialog {
      background: #111a26;
      border: 1px solid rgba(0, 255, 255, 0.25);
      border-radius: 8px;
      padding: 24px;
      max-width: 420px;
      width: 100%;
      box-shadow: 0 10px 30px rgba(0, 0, 0, 0.4);
      color: #f5faff;
      font-family: "Space Grotesk", "Inter", sans-serif;
    }
    .scene-confirm-dialog h3 {
      margin: 0 0 8px;
      font-size: 1.2rem;
    }
    .scene-confirm-dialog p {
      margin: 0 0 16px;
      line-height: 1.4;
      color: rgba(255, 255, 255, 0.82);
    }
    .scene-confirm-actions {
      display: flex;
      gap: 12px;
      flex-wrap: wrap;
      justify-content: flex-end;
    }
    .scene-confirm-actions button {
      flex: 1 1 auto;
      min-width: 120px;
      padding: 8px 12px;
      background: #0c1f2f;
      border: 1px solid rgba(0, 255, 255, 0.3);
      color: #e7f9ff;
      cursor: pointer;
      border-radius: 4px;
      font-size: 0.95rem;
      transition: background 0.2s ease, border 0.2s ease;
    }
    .scene-confirm-actions button.primary {
      background: #0f3f5f;
      border-color: rgba(0, 200, 255, 0.6);
    }
    .scene-confirm-actions button:hover {
      background: #16405c;
    }
    .scene-confirm-actions button.danger {
      background: #351515;
      border-color: rgba(255, 80, 80, 0.8);
    }
  `;
  document.head.appendChild(style);
}

function confirmSceneNavigation(message) {
  if (!sceneDirty) {
    return Promise.resolve("continue");
  }
  if (sceneConfirmDialogActive) {
    return Promise.resolve("cancel");
  }
  ensureSceneDialogStyles();
  sceneConfirmDialogActive = true;
  return new Promise(resolve => {
    const overlay = document.createElement("div");
    overlay.className = "scene-confirm-overlay";
    const dialog = document.createElement("div");
    dialog.className = "scene-confirm-dialog";
    dialog.innerHTML = `
      <h3>Scène non sauvegardée</h3>
      <p>${message || "La scène courante contient des modifications non sauvegardées."}</p>
      <div class="scene-confirm-actions">
        <button type="button" class="primary" data-action="save">Sauver la scène</button>
        <button type="button" data-action="discard">Ne pas sauver</button>
        <button type="button" class="danger" data-action="cancel">Rester ici</button>
      </div>
    `;
    overlay.appendChild(dialog);
    document.body.appendChild(overlay);

    function closeDialog(result) {
      if (!sceneConfirmDialogActive) return;
      sceneConfirmDialogActive = false;
      overlay.remove();
      resolve(result);
    }

    overlay.addEventListener("click", event => {
      if (event.target === overlay) {
        closeDialog("cancel");
      }
    });

    dialog.addEventListener("click", event => {
      const button = event.target.closest("button[data-action]");
      if (!button) return;
      const action = button.getAttribute("data-action");
      closeDialog(action);
    });
  });
}

function updateHistoryButtons() {
  if (undoButton) {
    undoButton.disabled = historyIndex <= 0;
  }
  if (redoButton) {
    redoButton.disabled = historyIndex < 0 || historyIndex >= historyStack.length - 1;
  }
}

function resetHistoryWithCurrentState(options = {}) {
  historyStack = [];
  historyIndex = -1;
  const snapshot = serializeSceneState();
  historyStack.push(snapshot);
  historyIndex = 0;
  updateHistoryButtons();
  if (options.markSaved) {
    markSceneSaved(snapshot);
  } else if (options.forceDirty) {
    if (!options.preserveLastSaved) {
      lastSavedSnapshot = null;
    }
    setSceneDirty(true);
  } else {
    refreshSceneDirtyFlag();
  }
}

function pushHistorySnapshot() {
  if (suppressHistory || historyApplyInProgress) return;
  const snapshot = serializeSceneState();
  if (historyStack[historyIndex] === snapshot) return;
  if (historyIndex < historyStack.length - 1) {
    historyStack = historyStack.slice(0, historyIndex + 1);
  }
  historyStack.push(snapshot);
  if (historyStack.length > HISTORY_LIMIT) {
    historyStack.shift();
    historyIndex = Math.max(0, historyIndex - 1);
  }
  historyIndex = historyStack.length - 1;
  updateHistoryButtons();
  refreshSceneDirtyFlag();
}

function scheduleHistorySnapshot() {
  if (suppressHistory || historyApplyInProgress) return;
  setSceneDirty(true);
  if (historyDebounceHandle) {
    clearTimeout(historyDebounceHandle);
  }
  historyDebounceHandle = setTimeout(() => {
    historyDebounceHandle = null;
    pushHistorySnapshot();
  }, HISTORY_SNAPSHOT_DELAY);
}

function beginInteractionCapture() {
  if (suppressHistory || historyApplyInProgress || interactionSnapshot) return;
  interactionSnapshot = serializeSceneState();
}

function commitInteractionCapture() {
  if (!interactionSnapshot) return;
  interactionSnapshot = null;
  pushHistorySnapshot();
}

function cancelInteractionCapture() {
  if (!interactionSnapshot) return false;
  const snapshot = interactionSnapshot;
  interactionSnapshot = null;
  applySceneSnapshot(snapshot, { fromHistory: true });
  updateHistoryButtons();
  return true;
}

function applySceneSnapshot(snapshot, options = {}) {
  if (!snapshot) return false;
  try {
    const payload = JSON.parse(snapshot);
    const previousSuppress = suppressHistory;
    suppressHistory = true;
    historyApplyInProgress = true;
    try {
      applyScenePayload(payload, { fromHistory: true });
    } finally {
      historyApplyInProgress = false;
      suppressHistory = previousSuppress;
    }
    refreshSceneDirtyFlag();
    return true;
  } catch (error) {
    console.warn("Impossible d'appliquer l'instantané d'historique", error);
    return false;
  }
}

function undoHistory() {
  if (interactionSnapshot) {
    cancelInteractionCapture();
    return;
  }
  if (historyIndex <= 0 || historyStack.length <= 1) return;
  historyIndex -= 1;
  const snapshot = historyStack[historyIndex];
  applySceneSnapshot(snapshot, { fromHistory: true });
  updateHistoryButtons();
}

function redoHistory() {
  if (interactionSnapshot) return;
  if (historyIndex >= historyStack.length - 1) return;
  historyIndex += 1;
  const snapshot = historyStack[historyIndex];
  applySceneSnapshot(snapshot, { fromHistory: true });
  updateHistoryButtons();
}

function handleHistoryShortcuts(event) {
  if (!event) return false;
  const key = event.key?.toLowerCase();
  const modifier = event.metaKey || event.ctrlKey;
  if (!modifier) return false;
  if (key === "z" && !event.shiftKey) {
    event.preventDefault();
    undoHistory();
    return true;
  }
  if (key === "y" || (key === "z" && event.shiftKey)) {
    event.preventDefault();
    redoHistory();
    return true;
  }
  return false;
}

function cancelCurrentAction() {
  if (maskEditorState.active) {
    closeMaskEditor(false);
    return true;
  }
  if (segmentDragState.active) {
    endSegmentDrag(true);
    return true;
  }
  if (polygonHandleState.active) {
    endPolygonHandleDrag(true);
    return true;
  }
  if (objectDragState.active) {
    endObjectDrag(true);
    return true;
  }
  if (rotationSession.active) {
    finishRotationSession(true);
    return true;
  }
  if (pendingAttachment) {
    clearPendingAttachment(true);
    cancelInteractionCapture();
    return true;
  }
  if (objectMode) {
    setObjectMode(null);
    return true;
  }
  if (rotationTool) {
    rotationTool = null;
    updateRotationButtons();
    return true;
  }
  if (runClickPath.length) {
    cancelRunClickPath(true);
    return true;
  }
  return false;
}

function getPolygonBottomAnchor2D(polygon = []) {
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

function clearFixedScreenSize(object) {
  if (object && object.fixedScreenSizePx) {
    object.fixedScreenSizePx = null;
  }
}

function computeScreenRenderOrder(worldPosition, bias = 0) {
  if (!worldPosition) return 0;
  tmpCameraSpacePosition.copy(worldPosition);
  tmpCameraSpacePosition.applyMatrix4(camera.matrixWorldInverse);
  const depthScore = (tmpCameraSpacePosition.z || 0) * 200;
  tmpProjectVector.copy(worldPosition).project(camera);
  const screenY = -tmpProjectVector.y * 0.5 + 0.5;
  return 600 + depthScore + screenY * 200 + bias;
}

function updateObjectRenderOrder(object) {
  if (!object?.spriteMesh) return;
  const worldPos = tmpWorldPosition.set(0, 0, 0);
  object.spriteMesh.getWorldPosition(worldPos);
  if (object.spriteMesh.parent === backgroundSpriteLayer) {
    // Keep detour sprites above the background and other geometry.
    object.spriteMesh.renderOrder = 9900;
  } else {
    const baseOrder = 10;
    object.spriteMesh.renderOrder = computeScreenRenderOrder(worldPos, baseOrder);
  }
}

function updateSpriteHighlight(targetObject) {
  if (!spriteHighlight || !spriteHighlightMaterial) return;
  if (!targetObject || !targetObject.spriteMesh || targetObject.spriteHidden || !targetObject.spriteMesh.visible) {
    spriteHighlight.visible = false;
    return;
  }
  const mesh = targetObject.spriteMesh;
  const w = mesh.scale.x || 0;
  const h = mesh.scale.y || 0;
  const cx = mesh.center?.x ?? 0.5;
  const cy = mesh.center?.y ?? 0.5;
  const left = -cx * w;
  const right = (1 - cx) * w;
  const bottom = -cy * h;
  const top = (1 - cy) * h;
  const corners = [
    new THREE.Vector3(left, bottom, 0),
    new THREE.Vector3(right, bottom, 0),
    new THREE.Vector3(right, top, 0),
    new THREE.Vector3(left, top, 0)
  ];
  const positions = [];
  corners.forEach(corner => {
    const worldCorner = mesh.localToWorld(corner.clone());
    positions.push(worldCorner.x, worldCorner.y, worldCorner.z);
  });
  // close loop
  positions.push(positions[0], positions[1], positions[2]);
  spriteHighlightGeometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  spriteHighlightGeometry.computeBoundingSphere();
  spriteHighlight.visible = true;
  if (SPRITE_DEBUG_LOG && targetObject === activeObject) {
    const img = targetObject.spriteTexture?.image;
    const imgSize = img ? `${img.width}x${img.height}` : "n/a";
    console.log("[SpriteDebug] highlight", {
      id: targetObject.id,
      name: targetObject.name,
      meshPos: mesh.position.clone(),
      meshScale: mesh.scale.clone(),
      meshCenter: mesh.center ? mesh.center.clone?.() || { x: mesh.center.x, y: mesh.center.y } : { x: 0.5, y: 0.5 },
      imageSize: imgSize,
      detourBounds: targetObject.detourData?.bounds || null,
      anchorLocal: targetObject.detourData?.anchorLocal || null,
      anchorWorld: targetObject.detourData?.anchorWorld || null
    });
  }
}

function updateSceneObjectTransform(object) {
  if (!object) return;
  const desiredParent = getObjectSpriteParent(object);
  if (object.spriteMesh && object.spriteMesh.parent !== desiredParent) {
    object.spriteMesh.parent?.remove(object.spriteMesh);
    desiredParent?.add(object.spriteMesh);
  }
  const plane = getObjectPlane(object);
  if (plane?.root && object.spriteMesh && !object.spriteHidden) {
    const isScreenFixed = !!object.fixedScreenSizePx;
    if (object.spriteMesh.material) {
      const desiredAttenuation = !isScreenFixed;
      if (object.spriteMesh.material.sizeAttenuation !== desiredAttenuation) {
        object.spriteMesh.material.sizeAttenuation = desiredAttenuation;
        object.spriteMesh.material.needsUpdate = true;
      }
    }
    object.spriteMesh.material.depthTest = false;
    object.spriteMesh.material.depthWrite = false;
    plane.root.updateWorldMatrix(true, false);
    object.spriteMesh.visible = true;
    const anchor = getObjectPolygonCenter2D(object);
    const offsetX = Number.isFinite(object.spriteOffset?.x) ? object.spriteOffset.x : 0;
    const offsetY = Number.isFinite(object.spriteOffset?.y) ? object.spriteOffset.y : 0;
    const offsetZ = Number.isFinite(object.spriteOffset?.z) ? object.spriteOffset.z : 0;
    tmpLocalPosition.set(anchor.x + offsetX, anchor.y + offsetY, offsetZ);
    plane.root.localToWorld(tmpWorldPosition.copy(tmpLocalPosition));
    object.spriteMesh.position.copy(tmpWorldPosition);
    if (isScreenFixed && object.fixedScreenSizePx?.width && object.fixedScreenSizePx?.height) {
      const screenScale = getBillboardPixelScaleAtWorldPoint(object.spriteMesh.position);
      if (screenScale?.x && screenScale?.y) {
        const worldW = object.fixedScreenSizePx.width / screenScale.x;
        const worldH = object.fixedScreenSizePx.height / screenScale.y;
        object.spriteMesh.scale.set(worldW, worldH, 1);
      } else {
        object.spriteMesh.scale.set(object.fixedScreenSizePx.width, object.fixedScreenSizePx.height, 1);
      }
    } else {
      let width = Number.isFinite(object.width) ? object.width : 80;
      let heightVal = Number.isFinite(object.height) ? object.height : 80;
      if (object.fixedScreenSizePx?.width && object.fixedScreenSizePx?.height) {
        const screenScale = getBillboardPixelScaleAtWorldPoint(object.spriteMesh.position);
        if (screenScale) {
          width = object.fixedScreenSizePx.width / screenScale.x;
          heightVal = object.fixedScreenSizePx.height / screenScale.y;
        }
      }
      object.spriteMesh.scale.set(width, heightVal, 1);
    }
    updateObjectRenderOrder(object);
  } else if (object.spriteMesh) {
    object.spriteMesh.visible = false;
  }
  if (plane?.root) {
    plane.root.updateWorldMatrix(true, false);
  }
  updateObjectCollisionVisual(object, plane);
  if (object === activeObject) {
    updateObjectHandlePositions();
  }
  updateSpriteHighlight(object === activeObject ? object : null);
  invalidateRunNavigationGrid();
}

function updateSceneObjectSprite(object) {
  if (!object) return;
  if (object.spriteHidden) {
    destroyObjectSpriteMesh(object);
    return;
  }
  const previous = object.spriteMesh;
  const spriteData = createObjectSprite(object.sprite, texture => applySpriteAutoSize(object, texture));
  object.spriteMesh = spriteData.mesh;
  object.spriteTexture = spriteData.texture;
  const parentGroup = getObjectSpriteParent(object);
  parentGroup?.add(spriteData.mesh);
  if (previous) {
    if (previous.material?.map) previous.material.map.dispose?.();
    previous.material?.dispose?.();
    previous.geometry?.dispose?.();
    previous.parent?.remove(previous);
  }
  updateSceneObjectTransform(object);
  if (object === activeObject) {
    logSpriteSummary("updateSceneObjectSprite");
  }
}

function clearAllObjects() {
  sceneObjects.forEach(object => {
    destroyObjectSpriteMesh(object);
    if (object.collisionLine) {
      object.collisionLine.geometry?.dispose?.();
      object.collisionMaterial?.dispose?.();
      object.collisionLine.parent?.remove(object.collisionLine);
      object.collisionLine = null;
      object.collisionMaterial = null;
    }
    if (object.segmentHighlight) {
      object.segmentHighlight.geometry?.dispose?.();
      object.segmentHighlightMaterial?.dispose?.();
      object.segmentHighlight.parent?.remove(object.segmentHighlight);
      object.segmentHighlight = null;
      object.segmentHighlightMaterial = null;
    }
    clearObjectHandleElements(object);
  });
  sceneObjects.length = 0;
  invalidateRunNavigationGrid();
  activeObject = null;
  hoveredObject = null;
  objectsGroup.children.slice().forEach(child => {
    if (child.material?.map) child.material.map.dispose?.();
    child.material?.dispose?.();
    child.geometry?.dispose?.();
    objectsGroup.remove(child);
  });
  refreshObjectsList();
  updateObjectForm();
  objectHandleState.handles.forEach(handles => {
    handles.forEach(handle => destroyObjectHandleElement(handle));
  });
  objectHandleState.handles.clear();
  if (objectScaleHandle) objectScaleHandle.style.display = "none";
  updateObjectCollisionVisibility();
}

function setActiveObject(object) {
  if (activeObject !== object) {
    clearSegmentHover();
  }
  activeObject = object || null;
  refreshObjectsList();
  updateObjectForm();
  updateObjectCollisionVisibility();
  updateHandleOverlayPositions();
  updateSpriteHighlight(activeObject);
  logSpriteSummary("setActiveObject");
}

function refreshObjectsList() {
  if (!objectsListEl) return;
  objectsListEl.textContent = "";
  if (!sceneObjects.length) {
    const empty = document.createElement("p");
    empty.textContent = "Aucun objet";
    empty.style.margin = "4px 0";
    empty.style.color = "#8ef9ff";
    objectsListEl.appendChild(empty);
    return;
  }
  sceneObjects.forEach(obj => {
    const btn = document.createElement("button");
    btn.textContent = `${obj.name || obj.id}`;
    if (obj === activeObject) btn.classList.add("active");
    btn.addEventListener("click", () => setActiveObject(obj));
    objectsListEl.appendChild(btn);
  });
}

function updateObjectForm() {
  const obj = activeObject;
  if (!objectIdInput) return;
  objectIdInput.value = obj?.id || "";
  objectNameInput.value = obj?.name || "";
  objectTypeInput.value = obj?.type || "";
  objectPlaneSelect.textContent = "";
  const placeholder = document.createElement("option");
  placeholder.value = "";
  placeholder.textContent = "Choisir un plan";
  objectPlaneSelect.appendChild(placeholder);
  customPlanes.forEach(plane => {
    const option = document.createElement("option");
    option.value = plane.id;
    option.textContent = plane.name;
    if (obj?.planeId === plane.id) option.selected = true;
    objectPlaneSelect.appendChild(option);
  });
  objectSpriteInput.value = obj?.sprite || "";
  if (objectSpriteHiddenInput) {
    objectSpriteHiddenInput.checked = !!obj?.spriteHidden;
    objectSpriteHiddenInput.disabled = !obj;
  }
  objectSpriteOffsetXInput.value = obj?.spriteOffset?.x ?? 0;
  objectSpriteOffsetYInput.value = obj?.spriteOffset?.y ?? 0;
  if (objectSpriteOffsetZInput) objectSpriteOffsetZInput.value = obj?.spriteOffset?.z ?? 0;
  objectWidthInput.value = obj?.width ?? 80;
  objectHeightInput.value = obj?.height ?? 80;
  objectNamePosXInput.value = obj?.namePos?.x ?? 0;
  objectNamePosYInput.value = obj?.namePos?.y ?? -60;
  objectLockedInput.checked = !!obj?.locked;
  objectNameVisibleInput.checked = obj?.nameVisible !== false;
  if (objectHasCollisionInput) {
    objectHasCollisionInput.checked = obj ? obj.hasCollision !== false : true;
    objectHasCollisionInput.disabled = !obj;
  }
  objectNearbyInput.checked = !!obj?.nearby;
  if (editSpriteButton) {
    editSpriteButton.disabled = !obj?.sprite;
  }
  if (deleteObjectButton) deleteObjectButton.disabled = !obj;
}

function syncActiveObjectFromForm() {
  if (!activeObject) return;
  const previousSprite = activeObject.sprite;
  const previousPlaneId = activeObject.planeId;
  const previousOffsets = {
    x: activeObject.spriteOffset?.x ?? 0,
    y: activeObject.spriteOffset?.y ?? 0,
    z: activeObject.spriteOffset?.z ?? 0
  };
  const previousSize = { width: activeObject.width, height: activeObject.height };
  ensureObjectAutoSize(activeObject);
  activeObject.id = objectIdInput.value.trim() || activeObject.id;
  activeObject.name = objectNameInput.value.trim() || activeObject.name;
  activeObject.type = objectTypeInput.value.trim() || activeObject.type;
  const planeId = Number(objectPlaneSelect.value);
  activeObject.planeId = Number.isFinite(planeId) ? planeId : null;
  activeObject.sprite = objectSpriteInput.value.trim();
  const spriteHiddenValue = objectSpriteHiddenInput ? !!objectSpriteHiddenInput.checked : false;
  activeObject.spriteOffset.x = Number(objectSpriteOffsetXInput.value) || 0;
  activeObject.spriteOffset.y = Number(objectSpriteOffsetYInput.value) || 0;
  if (objectSpriteOffsetZInput) {
    activeObject.spriteOffset.z = Number(objectSpriteOffsetZInput.value) || 0;
  }
  const spriteChanged = activeObject.sprite !== previousSprite;
  if (spriteChanged) {
    activeObject.autoSize.width = true;
    activeObject.autoSize.height = true;
  }
  let manualSizeChanged = false;
  if (!spriteChanged) {
    const widthValue = Number(objectWidthInput.value);
    if (Number.isFinite(widthValue) && widthValue > 0) {
      activeObject.width = widthValue;
      activeObject.autoSize.width = false;
      manualSizeChanged = manualSizeChanged || widthValue !== previousSize.width;
    }
    const heightValue = Number(objectHeightInput.value);
    if (Number.isFinite(heightValue) && heightValue > 0) {
      activeObject.height = heightValue;
      activeObject.autoSize.height = false;
      manualSizeChanged = manualSizeChanged || heightValue !== previousSize.height;
    }
  }
  if (manualSizeChanged) {
    clearFixedScreenSize(activeObject);
  }
  activeObject.namePos.x = Number(objectNamePosXInput.value) || 0;
  activeObject.namePos.y = Number(objectNamePosYInput.value) || 0;
  activeObject.locked = !!objectLockedInput.checked;
  activeObject.nameVisible = !!objectNameVisibleInput.checked;
  activeObject.nearby = !!objectNearbyInput.checked;
  activeObject.hasCollision = objectHasCollisionInput ? !!objectHasCollisionInput.checked : true;
  refreshObjectsList();
  const transformChanged =
    spriteChanged ||
    activeObject.planeId !== previousPlaneId ||
    activeObject.spriteOffset.x !== previousOffsets.x ||
    activeObject.spriteOffset.y !== previousOffsets.y ||
    (activeObject.spriteOffset.z ?? 0) !== previousOffsets.z ||
    (!spriteChanged &&
      (activeObject.width !== previousSize.width || activeObject.height !== previousSize.height));
  setObjectSpriteHidden(activeObject, spriteHiddenValue);
  if (spriteChanged) {
    if (!activeObject.spriteHidden) {
      updateSceneObjectSprite(activeObject);
    } else {
      destroyObjectSpriteMesh(activeObject);
    }
  } else if (transformChanged) {
    updateSceneObjectTransform(activeObject);
  }
  updateObjectCollisionVisibility();
  updateObjectHandlePositions();
  invalidateRunNavigationGrid();
  scheduleHistorySnapshot();
}

function deleteActiveObject() {
  if (!activeObject) return;
  const idx = sceneObjects.indexOf(activeObject);
  if (idx >= 0) sceneObjects.splice(idx, 1);
  destroyObjectSpriteMesh(activeObject);
  if (activeObject.collisionLine) {
    activeObject.collisionLine.geometry?.dispose?.();
    activeObject.collisionMaterial?.dispose?.();
    if (activeObject.collisionLine.parent) {
      activeObject.collisionLine.parent.remove(activeObject.collisionLine);
    }
    activeObject.collisionLine = null;
    activeObject.collisionMaterial = null;
  }
  if (activeObject.segmentHighlight) {
    activeObject.segmentHighlight.geometry?.dispose?.();
    activeObject.segmentHighlightMaterial?.dispose?.();
    activeObject.segmentHighlight.parent?.remove(activeObject.segmentHighlight);
    activeObject.segmentHighlight = null;
    activeObject.segmentHighlightMaterial = null;
  }
  clearObjectHandleElements(activeObject);
  setActiveObject(sceneObjects[Math.min(idx, sceneObjects.length - 1)] || null);
  invalidateRunNavigationGrid();
  scheduleHistorySnapshot();
}

function updateObjectModeUI() {
  if (addObjectButton) {
    addObjectButton.classList.toggle("active", objectMode === "insert");
  }
  if (detourObjectButton) {
    detourObjectButton.classList.toggle("active", objectMode === "detour");
  }
  if (detourCanvas) {
    detourCanvas.classList.toggle("active", objectMode === "detour");
  }
}

function clearDetourSession() {
  detourSession = null;
  if (detourCtx && detourCanvas) {
    detourCtx.clearRect(0, 0, detourCanvas.width, detourCanvas.height);
  }
}

function setObjectMode(nextMode) {
  const mode = objectMode === nextMode ? null : nextMode;
  if (objectMode === "detour" && mode !== "detour") {
    clearDetourSession();
  }
  objectMode = mode;
  clearSegmentHover();
  if (objectMode === "detour") {
    startDetourSession();
    setHoveredObject(null);
    endObjectDrag();
    endPolygonHandleDrag(true);
  } else {
    updateObjectHover();
  }
  updateObjectModeUI();
  updateObjectCollisionVisibility();
  updateHandleOverlayPositions();
}

function startDetourSession() {
  if (!detourCanvas) return;
  updateDetourCanvasSize();
  resetDetourSession();
}

function updateDetourCanvasSize() {
  if (!detourCanvas) return;
  const width =
    viewportStage?.offsetWidth ||
    renderer?.domElement?.clientWidth ||
    renderer?.domElement?.width ||
    window.innerWidth;
  const height =
    viewportStage?.offsetHeight ||
    renderer?.domElement?.clientHeight ||
    renderer?.domElement?.height ||
    window.innerHeight;
  if (detourCanvas.width !== width || detourCanvas.height !== height) {
    detourCanvas.width = width;
    detourCanvas.height = height;
    detourCanvas.style.width = `${width}px`;
    detourCanvas.style.height = `${height}px`;
  }
  if (detourCtx) {
    detourCtx.clearRect(0, 0, detourCanvas.width, detourCanvas.height);
  }
}

function getDetourCanvasPoint(event) {
  if (!detourCanvas) return null;
  const rect = detourCanvas.getBoundingClientRect();
  return {
    x: event.clientX - rect.left,
    y: event.clientY - rect.top
  };
}

function drawDetourOverlay(hoverPoint = null) {
  if (!detourCtx) return;
  detourCtx.clearRect(0, 0, detourCanvas.width, detourCanvas.height);
  if (!detourSession || !detourSession.polygon?.length) return;
  const points = detourSession.polygon;
  detourCtx.lineWidth = 2;
  detourCtx.strokeStyle = "rgba(255, 255, 150, 0.9)";
  detourCtx.fillStyle = "rgba(255, 255, 150, 0.18)";
  detourCtx.beginPath();
  points.forEach((pt, index) => {
    if (index === 0) detourCtx.moveTo(pt.x, pt.y);
    else detourCtx.lineTo(pt.x, pt.y);
  });
  if (hoverPoint) detourCtx.lineTo(hoverPoint.x, hoverPoint.y);
  detourCtx.closePath();
  detourCtx.fill();
  detourCtx.stroke();
  points.forEach(pt => {
    detourCtx.beginPath();
    detourCtx.arc(pt.x, pt.y, 4, 0, Math.PI * 2);
    detourCtx.fillStyle = "#fff783";
    detourCtx.fill();
    detourCtx.strokeStyle = "#4a4100";
    detourCtx.stroke();
  });
}

function resetDetourSession() {
  detourSession = detourSession
    ? {
        polygon: [],
        planePoints: [],
        planeId: detourSession.planeId || null
      }
    : { polygon: [], planePoints: [], planeId: activePlane?.id || null };
  if (detourCtx) {
    detourCtx.clearRect(0, 0, detourCanvas.width, detourCanvas.height);
  }
}

function addDetourPoint(event) {
  if (!detourSession) resetDetourSession();
  const point = getDetourCanvasPoint(event);
  if (!point) return;
  const plane = activePlane || customPlanes[0];
  if (!plane || !plane.root) {
    window.alert("Sélectionne un plan avant de détourer un objet.");
    return;
  }
  updatePointer(event);
  const localPoint = getPointerIntersectionOnPlane(plane, { allowBehind: true });
  if (!localPoint) return;
  detourSession.polygon.push(point);
  detourSession.planePoints.push({ x: localPoint.x, z: -localPoint.y });
  detourSession.planeId = plane.id;
  drawDetourOverlay(point);
}

async function finalizeDetourPolygon() {
  if (!detourSession || detourSession.polygon.length < 3) {
    window.alert("Ajoute au moins trois points pour définir le contour.");
    return;
  }
  const capture = await captureDetourSprite(detourSession);
  if (!capture) {
    window.alert("Impossible de créer l'image détourée.");
    return;
  }
  const plane =
    getPlaneById(detourSession.planeId) || activePlane || customPlanes[0] || null;
  if (!plane) {
    window.alert("Aucun plan disponible pour l'objet.");
    return;
  }
  const planePolygonCandidates = detourSession.planePoints.length
    ? detourSession.planePoints.map(pt => ({
        x: pt.x,
        z: pt.z
      }))
    : [];
  if (!planePolygonCandidates.length && detourCanvas) {
    const overlayRect = detourCanvas.getBoundingClientRect();
    const canvasWidth = detourCanvas.width || overlayRect.width || 1;
    const canvasHeight = detourCanvas.height || overlayRect.height || 1;
    detourSession.polygon.forEach(pt => {
      const clientX = overlayRect.left + (pt.x / canvasWidth) * overlayRect.width;
      const clientY = overlayRect.top + (pt.y / canvasHeight) * overlayRect.height;
      const projected = getPlaneIntersectionFromClientPoint(clientX, clientY, plane, { allowBehind: true });
      if (projected) {
        planePolygonCandidates.push({ x: projected.x, z: -projected.y });
      }
    });
  }
  const planePolygonRaw = planePolygonCandidates.length ? planePolygonCandidates : plane.polygon.slice();
  const polygonCenterRaw = planePolygonRaw.length ? getPolygonCenter2D(planePolygonRaw) : getPlaneCenter2D(plane);
  const planePolygonForAnchor =
    planePolygonRaw.length > 0
      ? planePolygonRaw.map(pt => {
          const vec2 = { x: pt.x, y: -pt.z };
          const clampedVec = { x: vec2.x, y: vec2.y };
          clampPointToPolygon(plane, clampedVec);
          return { x: clampedVec.x, z: -clampedVec.y };
        })
      : plane.polygon.slice();
  const planeBounds =
    planePolygonForAnchor.length >= 2 ? getPlanePolygonBounds(planePolygonForAnchor) : null;
  const polygonCenterForAnchor =
    planePolygonForAnchor.length ? getPolygonCenter2D(planePolygonForAnchor) : polygonCenterRaw;
  const anchorFromPlaneRaw =
    planePolygonRaw.length >= 2 ? getPolygonBottomAnchor2D(planePolygonRaw) : null;
  let screenWidthPx = null;
  let screenHeightPx = null;
  let screenMinX = Infinity;
  let screenMaxX = -Infinity;
  let screenMinY = Infinity;
  let screenMaxY = -Infinity;
  if (detourSession.polygon.length >= 2) {
    detourSession.polygon.forEach(pt => {
      screenMinX = Math.min(screenMinX, pt.x);
      screenMaxX = Math.max(screenMaxX, pt.x);
      screenMinY = Math.min(screenMinY, pt.y);
      screenMaxY = Math.max(screenMaxY, pt.y);
    });
    screenWidthPx = Math.max(1, screenMaxX - screenMinX);
    screenHeightPx = Math.max(1, screenMaxY - screenMinY);
  }
  let inferredWidth = null;
  let inferredHeight = null;
  if ((inferredWidth == null || inferredHeight == null) && screenWidthPx != null && screenHeightPx != null) {
    const billboardScale = getBillboardPixelScaleAtPlanePoint(plane, polygonCenterRaw);
    if (billboardScale) {
      if (inferredWidth == null) inferredWidth = screenWidthPx / billboardScale.x;
      if (inferredHeight == null) inferredHeight = screenHeightPx / billboardScale.y;
    }
  }
  if ((inferredWidth == null || inferredHeight == null) && screenWidthPx != null && screenHeightPx != null) {
    const pixelScale = getPlanePixelScale(plane, polygonCenterRaw);
    if (pixelScale) {
      if (inferredWidth == null) inferredWidth = screenWidthPx / pixelScale.x;
      if (inferredHeight == null) inferredHeight = screenHeightPx / pixelScale.y;
    }
  }
  if ((inferredWidth == null || inferredHeight == null) && planeBounds) {
    if (inferredWidth == null && planeBounds.width > 0) inferredWidth = planeBounds.width;
    if (inferredHeight == null && planeBounds.height > 0) inferredHeight = planeBounds.height;
  }
  let bottomLocal2D = null;
  const anchorFromPlane =
    planePolygonForAnchor.length >= 2 ? getPolygonBottomAnchor2D(planePolygonForAnchor) : null;
  let anchorFromScreenRaw = null;
  if (detourCanvas && Number.isFinite(screenMinX) && Number.isFinite(screenMaxX) && Number.isFinite(screenMaxY)) {
    const overlayRect = detourCanvas.getBoundingClientRect();
    const canvasWidth = detourCanvas.width || overlayRect.width || 1;
    const canvasHeight = detourCanvas.height || overlayRect.height || 1;
    const bottomCenterCanvasX = (screenMinX + screenMaxX) * 0.5;
    const bottomCanvasY = screenMaxY;
    const clientX = overlayRect.left + (bottomCenterCanvasX / canvasWidth) * overlayRect.width;
    const clientY = overlayRect.top + (bottomCanvasY / canvasHeight) * overlayRect.height;
    const bottomLocal = getPlaneIntersectionFromClientPoint(clientX, clientY, plane, { allowBehind: true });
    if (bottomLocal) {
      anchorFromScreenRaw = { x: bottomLocal.x, y: -bottomLocal.y };
    }
  }
  const anchorFromPlaneClamped =
    planePolygonForAnchor.length >= 2 ? getPolygonBottomAnchor2D(planePolygonForAnchor) : null;
  let anchorFromScreenClamped = null;
  if (anchorFromScreenRaw) {
    const copy = { x: anchorFromScreenRaw.x, y: anchorFromScreenRaw.y };
    clampPointToPolygon(plane, copy);
    anchorFromScreenClamped = copy;
  }
  if (anchorFromPlaneClamped && anchorFromScreenClamped) {
    bottomLocal2D = { x: anchorFromScreenClamped.x, y: anchorFromPlaneClamped.y };
  } else {
    bottomLocal2D = anchorFromPlaneClamped || anchorFromScreenClamped || null;
  }
  const collisionCenter = bottomLocal2D || anchorFromScreenRaw || polygonCenterForAnchor || polygonCenterRaw;
  const collisionPolygon = createDefaultObjectPolygon(collisionCenter, 20);
  const spriteAnchor2D = anchorFromPlaneRaw || anchorFromScreenRaw || polygonCenterRaw;
  const spriteAnchorLocal = spriteAnchor2D ? { x: spriteAnchor2D.x, y: spriteAnchor2D.y } : null;
  let spriteAnchorWorld = null;
  if (spriteAnchorLocal && plane?.root) {
    const local = new THREE.Vector3(spriteAnchorLocal.x, spriteAnchorLocal.y, 0);
    plane.root.updateWorldMatrix(true, false);
    spriteAnchorWorld = plane.root.localToWorld(local);
  }
  const spriteOffset = { x: 0, y: 0, z: 0 };
  const fixedScreenSizePx = {
    width: capture.bounds.width,
    height: capture.bounds.height
  };
  const pixelScale = getBillboardPixelScaleAtPlanePoint(plane, polygonCenterRaw);
  const pr = renderer?.getPixelRatio ? renderer.getPixelRatio() : window.devicePixelRatio || 1;
  const scaleDivisorX = pixelScale?.x || null;
  const scaleDivisorY = pixelScale?.y || null;
  const targetWidth = scaleDivisorX ? (capture.bounds.width / pr) / scaleDivisorX : undefined;
  const targetHeight = scaleDivisorY ? (capture.bounds.height / pr) / scaleDivisorY : undefined;
  const sceneObject = createSceneObject({
    plane,
    polygon: collisionPolygon,
    sprite: capture.dataUrl,
    detourPolygon: detourSession.polygon.map(pt => ({ x: pt.x, y: pt.y })),
    detourData: {
      bounds: capture.bounds,
      anchor: spriteAnchor2D || null
    },
    width: FORCE_FIXED_SPRITE_SIZE ? targetWidth ?? capture.bounds.width : targetWidth ?? undefined,
    height: FORCE_FIXED_SPRITE_SIZE ? targetHeight ?? capture.bounds.height : targetHeight ?? undefined,
    spriteOffset,
    fixedScreenSizePx: FORCE_FIXED_SPRITE_SIZE
      ? { width: capture.bounds.width / pr, height: capture.bounds.height / pr }
      : fixedScreenSizePx,
    autoSize: FORCE_FIXED_SPRITE_SIZE ? { width: false, height: false } : { width: false, height: false }
  });
  sceneObjects.push(sceneObject);
  setActivePlane(plane);
  setActiveObject(sceneObject);
  refreshObjectsList();
  updateObjectForm();
  if (objectSpriteInput) objectSpriteInput.value = sceneObject.sprite;
  updateSceneObjectSprite(sceneObject);
  setObjectMode(null);
  scheduleHistorySnapshot();
}

async function captureDetourSprite(session) {
  if (!session?.polygon?.length || !backgroundPlane || !backgroundPlane.material?.map || !detourCanvas) {
    return null;
  }
  const overlayRect = detourCanvas.getBoundingClientRect();
  const backgroundRect = renderer.domElement.getBoundingClientRect();
  const tex = backgroundPlane.material.map;
  const image = tex.image;
  if (!image || !image.width || !image.height) return null;
  const scaleX = image.width / (backgroundRect.width || 1);
  const scaleY = image.height / (backgroundRect.height || 1);
  const canvasWidth = detourCanvas.width || overlayRect.width || 1;
  const canvasHeight = detourCanvas.height || overlayRect.height || 1;
  const rendererRect = renderer.domElement.getBoundingClientRect();
  const points = session.polygon.map(pt => {
    const clientX = overlayRect.left + (pt.x / canvasWidth) * overlayRect.width;
    const clientY = overlayRect.top + (pt.y / canvasHeight) * overlayRect.height;
    let projectedPoint = null;
    if (rendererRect.width && rendererRect.height) {
      const ndcX = ((clientX - rendererRect.left) / rendererRect.width) * 2 - 1;
      const ndcY = -((clientY - rendererRect.top) / rendererRect.height) * 2 + 1;
      detourPointerNDC.set(ndcX, ndcY);
      raycaster.setFromCamera(detourPointerNDC, camera);
      const hit = raycaster.intersectObject(backgroundPlane, false)[0];
      if (hit?.uv) {
        projectedPoint = {
          x: hit.uv.x * image.width,
          y: (1 - hit.uv.y) * image.height
        };
      }
    }
    if (projectedPoint) return projectedPoint;
    const screenX = clientX - backgroundRect.left;
    const screenY = clientY - backgroundRect.top;
    return {
      x: screenX * scaleX,
      y: screenY * scaleY
    };
  });
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  points.forEach(pt => {
    minX = Math.min(minX, pt.x);
    minY = Math.min(minY, pt.y);
    maxX = Math.max(maxX, pt.x);
    maxY = Math.max(maxY, pt.y);
  });
  const width = Math.max(1, Math.ceil(maxX - minX));
  const height = Math.max(1, Math.ceil(maxY - minY));
  if (!width || !height) return null;
  const targetCanvas = document.createElement("canvas");
  targetCanvas.width = width;
  targetCanvas.height = height;
  const ctx = targetCanvas.getContext("2d");
  if (!ctx) return null;
  ctx.save();
  ctx.beginPath();
  points.forEach((pt, index) => {
    const x = pt.x - minX;
    const y = pt.y - minY;
    if (index === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.closePath();
  ctx.clip();
  ctx.drawImage(image, -minX, -minY);
  ctx.restore();
  return {
    dataUrl: targetCanvas.toDataURL("image/png"),
    bounds: {
      x: minX,
      y: minY,
      width,
      height,
      imageWidth: image.width,
      imageHeight: image.height
    }
  };
}

function onDetourPointerDown(event) {
  if (objectMode !== "detour") return;
  event.preventDefault();
  addDetourPoint(event);
}

function onDetourPointerMove(event) {
  if (objectMode !== "detour") return;
  if (!detourSession || !detourSession.polygon?.length) return;
  const point = getDetourCanvasPoint(event);
  drawDetourOverlay(point);
}

function onDetourDoubleClick(event) {
  if (objectMode !== "detour") return;
  event.preventDefault();
  finalizeDetourPolygon();
}

function openMaskEditor(object) {
  if (!maskEditorOverlay || !maskEditorCanvas || !maskEditorCtx || !object?.sprite) {
    return;
  }
  maskEditorState.active = true;
  maskEditorState.object = object;
  maskEditorState.pointerDown = false;
  maskEditorState.lineAnchor = null;
  maskEditorOverlay.classList.add("visible");
  maskEditorState.tool = "erase";
  updateMaskToolLabel();
  updateMaskBrushShapeButtons();
  updateMaskCursor();
  loadMaskImage(object.sprite);
}

function loadMaskImage(source) {
  const img = new Image();
  img.onload = () => {
    maskEditorCanvas.width = img.width;
    maskEditorCanvas.height = img.height;
    maskEditorCtx.clearRect(0, 0, maskEditorCanvas.width, maskEditorCanvas.height);
    maskEditorCtx.drawImage(img, 0, 0);
    const data = maskEditorCtx.getImageData(0, 0, maskEditorCanvas.width, maskEditorCanvas.height);
    maskEditorState.imageData = data;
    maskEditorState.originalImageData = new ImageData(
      new Uint8ClampedArray(data.data),
      data.width,
      data.height
    );
    fitMaskEditorZoomToSprite();
  };
  img.onerror = () => {
    window.alert("Impossible de charger l'image à éditer.");
    closeMaskEditor(false);
  };
  img.src = source;
}

function closeMaskEditor(applyChanges) {
  if (!maskEditorState.active) return;
  if (applyChanges && maskEditorState.imageData) {
    maskEditorCtx.putImageData(maskEditorState.imageData, 0, 0);
    const dataUrl = maskEditorCanvas.toDataURL("image/png");
    if (maskEditorState.object) {
      const targetObject = maskEditorState.object;
      const previousFixedSize = targetObject.fixedScreenSizePx
        ? { width: targetObject.fixedScreenSizePx.width, height: targetObject.fixedScreenSizePx.height }
        : null;
      targetObject.sprite = dataUrl;
      if (previousFixedSize) {
        targetObject.fixedScreenSizePx = previousFixedSize;
      } else {
        targetObject.fixedScreenSizePx = {
          width: maskEditorCanvas.width,
          height: maskEditorCanvas.height
        };
      }
      if (targetObject === activeObject && objectSpriteInput) {
        objectSpriteInput.value = dataUrl;
      }
      updateSceneObjectSprite(targetObject);
      scheduleHistorySnapshot();
    }
  } else if (maskEditorState.originalImageData) {
    maskEditorCtx.putImageData(maskEditorState.originalImageData, 0, 0);
  }
  maskEditorOverlay.classList.remove("visible");
  maskEditorState.active = false;
  maskEditorState.object = null;
  maskEditorState.imageData = null;
  maskEditorState.originalImageData = null;
  maskEditorState.pointerDown = false;
  maskEditorState.lineAnchor = null;
  updateMaskCursor();
}

function updateMaskToolLabel() {
  if (!maskToolToggleButton) return;
  const label = maskEditorState.tool === "erase" ? "Outil: gomme" : "Outil: pinceau";
  maskToolToggleButton.textContent = label;
}

function toggleMaskTool() {
  maskEditorState.tool = maskEditorState.tool === "paint" ? "erase" : "paint";
  updateMaskToolLabel();
  updateMaskCursor();
}

function updateMaskZoom() {
  if (!maskEditorCanvas) return;
  const value = maskZoomSlider ? Number(maskZoomSlider.value) : 2;
  maskEditorState.zoom = Number.isFinite(value) ? value : 2;
  maskEditorCanvas.style.transform = `scale(${maskEditorState.zoom})`;
}

function updateMaskBrushSize() {
  if (!maskBrushSlider) return;
  const value = Number(maskBrushSlider.value);
  maskEditorState.brushSize = Number.isFinite(value) ? value : 10;
  if (maskBrushValue) {
    maskBrushValue.textContent = `${maskEditorState.brushSize.toFixed(0)}px`;
  }
  updateMaskCursor();
}

function setMaskBrushShape(shape) {
  maskEditorState.brushShape = shape === "square" ? "square" : "round";
  updateMaskBrushShapeButtons();
  updateMaskCursor();
}

function updateMaskBrushShapeButtons() {
  if (maskShapeSquareButton) {
    maskShapeSquareButton.classList.toggle("active", maskEditorState.brushShape === "square");
  }
  if (maskShapeRoundButton) {
    maskShapeRoundButton.classList.toggle("active", maskEditorState.brushShape === "round");
  }
}

function fitMaskEditorZoomToSprite() {
  if (!maskEditorCanvas) return;
  if (!maskCanvasWrapper) {
    updateMaskZoom();
    return;
  }
  const wrapperRect = maskCanvasWrapper.getBoundingClientRect();
  if (!wrapperRect.width || !wrapperRect.height || !maskEditorCanvas.width || !maskEditorCanvas.height) {
    updateMaskZoom();
    return;
  }
  const padding = 0.9;
  const scaleX = wrapperRect.width / maskEditorCanvas.width;
  const scaleY = wrapperRect.height / maskEditorCanvas.height;
  let targetZoom = Math.min(scaleX, scaleY) * padding;
  if (!Number.isFinite(targetZoom) || targetZoom <= 0) {
    updateMaskZoom();
    return;
  }
  targetZoom = Math.min(6, Math.max(1, Math.round(targetZoom * 2) / 2));
  if (maskZoomSlider) {
    maskZoomSlider.value = targetZoom.toString();
  }
  updateMaskZoom();
}

function handleMaskPointerDown(event) {
  if (!maskEditorState.active) return;
  event.preventDefault();
  const point = getMaskCanvasPixel(event);
  if (!point) return;
  if (event.shiftKey) {
    if (maskEditorState.lineAnchor) {
      drawMaskLine(maskEditorState.lineAnchor, point);
    } else {
      applyMaskStroke(point);
    }
    maskEditorState.lineAnchor = { x: point.x, y: point.y };
    return;
  }
  maskEditorState.pointerDown = true;
  if (event.pointerId != null && maskEditorCanvas.setPointerCapture) {
    try {
      maskEditorCanvas.setPointerCapture(event.pointerId);
    } catch (err) {
      /* noop */
    }
  }
  applyMaskStroke(point);
}

function handleMaskPointerMove(event) {
  if (!maskEditorState.active || !maskEditorState.pointerDown) return;
  applyMaskStroke(event);
}

function handleMaskPointerUp(event) {
  if (maskEditorCanvas && event.pointerId != null && maskEditorCanvas.releasePointerCapture) {
    try {
      maskEditorCanvas.releasePointerCapture(event.pointerId);
    } catch (err) {
      /* noop */
    }
  }
  maskEditorState.pointerDown = false;
}

function getMaskCanvasPixel(event) {
  if (!maskEditorCanvas) return null;
  const rect = maskEditorCanvas.getBoundingClientRect();
  const scaleX = maskEditorCanvas.width / rect.width;
  const scaleY = maskEditorCanvas.height / rect.height;
  const x = Math.floor((event.clientX - rect.left) * scaleX);
  const y = Math.floor((event.clientY - rect.top) * scaleY);
  if (Number.isNaN(x) || Number.isNaN(y)) return null;
  return { x, y };
}

function updateMaskCursor() {
  if (!maskEditorCanvas || !maskCursorCtx || !maskCursorCanvas) return;
  if (!maskEditorState.active) {
    maskEditorCanvas.style.cursor = "default";
    return;
  }
  const brushSize = Math.max(1, Math.round(maskEditorState.brushSize || 10));
  const padding = 6;
  const size = Math.min(Math.max(brushSize + padding * 2, 24), 256);
  const dpr = window.devicePixelRatio || 1;
  maskCursorCanvas.width = maskCursorCanvas.height = size * dpr;
  maskCursorCtx.setTransform(1, 0, 0, 1, 0, 0);
  maskCursorCtx.clearRect(0, 0, maskCursorCanvas.width, maskCursorCanvas.height);
  maskCursorCtx.save();
  maskCursorCtx.scale(dpr, dpr);
  const center = size / 2;
  const radius = brushSize / 2;
  maskCursorCtx.strokeStyle = maskEditorState.tool === "erase" ? "#ff8a8a" : "#0ff";
  maskCursorCtx.lineWidth = 1.5;
  if (maskEditorState.brushShape === "square") {
    maskCursorCtx.strokeRect(center - radius, center - radius, brushSize, brushSize);
  } else {
    maskCursorCtx.beginPath();
    maskCursorCtx.arc(center, center, radius, 0, Math.PI * 2);
    maskCursorCtx.stroke();
  }
  maskCursorCtx.beginPath();
  maskCursorCtx.moveTo(center - 4, center);
  maskCursorCtx.lineTo(center + 4, center);
  maskCursorCtx.moveTo(center, center - 4);
  maskCursorCtx.lineTo(center, center + 4);
  maskCursorCtx.stroke();
  maskCursorCtx.restore();
  const hotspot = Math.round(center);
  const cursorUrl = maskCursorCanvas.toDataURL("image/png");
  maskEditorCanvas.style.cursor = `url(${cursorUrl}) ${hotspot} ${hotspot}, crosshair`;
}

function applyMaskStroke(target) {
  if (!maskEditorState.imageData || !maskEditorCanvas) return;
  let point = null;
  if (target && typeof target.x === "number" && typeof target.y === "number" && target.clientX === void 0) {
    point = { x: Math.round(target.x), y: Math.round(target.y) };
  } else {
    point = getMaskCanvasPixel(target);
  }
  if (!point) return;
  paintMaskAt(point.x, point.y);
  maskEditorState.lineAnchor = { x: point.x, y: point.y };
  commitMaskStroke();
}

function paintMaskAt(centerX, centerY) {
  const image = maskEditorState.imageData;
  if (!image) return;
  const { width, height, data } = image;
  const brushSize = Math.max(1, Math.round(maskEditorState.brushSize));
  const half = Math.floor(brushSize / 2);
  if (maskEditorState.brushShape === "square") {
    for (let dy = -half; dy <= half; dy++) {
      for (let dx = -half; dx <= half; dx++) {
        const px = centerX + dx;
        const py = centerY + dy;
        if (px < 0 || py < 0 || px >= width || py >= height) continue;
        const index = (py * width + px) * 4;
        updateMaskPixelAlpha(data, index, 255);
      }
    }
    return;
  }
  const radius = Math.max(1, brushSize / 2);
  const radiusSq = radius * radius;
  for (let dy = -Math.ceil(radius); dy <= Math.ceil(radius); dy++) {
    for (let dx = -Math.ceil(radius); dx <= Math.ceil(radius); dx++) {
      const px = centerX + dx;
      const py = centerY + dy;
      if (px < 0 || py < 0 || px >= width || py >= height) continue;
      const distSq = dx * dx + dy * dy;
      if (distSq > radiusSq) continue;
      const dist = Math.sqrt(distSq);
      const falloff = 1 - dist / radius;
      if (falloff <= 0) continue;
      const index = (py * width + px) * 4;
      updateMaskPixelAlpha(data, index, Math.round(255 * falloff));
    }
  }
}

function updateMaskPixelAlpha(data, index, delta) {
  if (delta <= 0) return;
  if (maskEditorState.tool === "paint") {
    data[index + 3] = Math.min(255, data[index + 3] + delta);
  } else {
    data[index + 3] = Math.max(0, data[index + 3] - delta);
  }
}

function drawMaskLine(start, end) {
  if (!maskEditorState.imageData || !start || !end) return;
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const steps = Math.max(Math.abs(dx), Math.abs(dy));
  if (steps === 0) {
    paintMaskAt(start.x, start.y);
    commitMaskStroke();
    return;
  }
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = Math.round(start.x + dx * t);
    const y = Math.round(start.y + dy * t);
    paintMaskAt(x, y);
  }
  maskEditorState.lineAnchor = { x: end.x, y: end.y };
  commitMaskStroke();
}

function commitMaskStroke() {
  if (maskEditorState.imageData && maskEditorCtx) {
    maskEditorCtx.putImageData(maskEditorState.imageData, 0, 0);
  }
}

function createObjectAtSelection() {
  if (!customPlanes.length) {
    window.alert("Crée d'abord un plan avant d'ajouter un objet.");
    return null;
  }
  const plane = activePlane || customPlanes[0];
  const center = getPlaneCenter2D(plane);
  const polygon = createDefaultObjectPolygon(center, 20);
  const sceneObject = createSceneObject({ plane, polygon });
  sceneObjects.push(sceneObject);
  setActiveObject(sceneObject);
  refreshObjectsList();
  updateObjectForm();
  scheduleHistorySnapshot();
  return sceneObject;
}

function getObjectHandleElements(object) {
  if (!object) return [];
  let handles = objectHandleState.handles.get(object);
  if (!handles) {
    handles = [];
    objectHandleState.handles.set(object, handles);
  }
  while (handles.length < (object.polygon?.length || 0)) {
    handles.push(createObjectHandleElement());
  }
  while (handles.length > (object.polygon?.length || 0)) {
    const handle = handles.pop();
    destroyObjectHandleElement(handle);
  }
  return handles;
}

function clearObjectHandleElements(object) {
  const handles = objectHandleState.handles.get(object);
  if (!handles) return;
  handles.forEach(handle => destroyObjectHandleElement(handle));
  objectHandleState.handles.delete(object);
}

function ensureObjectCollisionLine(object) {
  if (!object) return null;
  if (!object.collisionMaterial) {
    object.collisionMaterial = new THREE.LineBasicMaterial({
      color: 0xffdd87,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      depthTest: false
    });
  }
  if (!object.collisionLine) {
    object.collisionLine = new THREE.LineLoop(new THREE.BufferGeometry(), object.collisionMaterial);
    object.collisionLine.renderOrder = 45;
  }
  return object.collisionLine;
}

function updateObjectCollisionVisual(object, planeOverride = null) {
  if (!object) return;
  if (object.hasCollision === false) {
    if (object.collisionLine) object.collisionLine.visible = false;
    return;
  }
  const plane = planeOverride || getObjectPlane(object);
  const shouldShow = object === activeObject && objectMode !== "detour";
  if (!plane || !plane.root) {
    if (object.collisionLine) object.collisionLine.visible = false;
    return;
  }
  plane.root.updateWorldMatrix(true, false);
  const line = ensureObjectCollisionLine(object);
  if (!line) return;
  if (line.parent !== plane.root) {
    plane.root.add(line);
  }
  const points = (object.polygon || []).map(pt => new THREE.Vector3(pt.x, -pt.z, 0.04));
  if (!points.length) {
    line.visible = false;
    return;
  }
  line.geometry.dispose();
  line.geometry = new THREE.BufferGeometry().setFromPoints(points);
  line.visible = shouldShow;
  invalidateRunNavigationGrid();
}

function updateObjectCollisionVisibility() {
  sceneObjects.forEach(object => {
    if (object === activeObject && object.hasCollision !== false) {
      updateObjectCollisionVisual(object);
    } else if (object.collisionLine) {
      object.collisionLine.visible = false;
    }
  });
}

function projectWorldToScreen(worldPoint, widthPx, heightPx, target) {
  tmpProjectVector.copy(worldPoint).project(camera);
  target.x = (tmpProjectVector.x * 0.5 + 0.5) * widthPx;
  target.y = (-tmpProjectVector.y * 0.5 + 0.5) * heightPx;
  return target;
}

function projectPlaneLocalToScreen(plane, localVec, widthPx, heightPx, target) {
  plane.root.localToWorld(tmpWorldPosition.copy(localVec));
  return projectWorldToScreen(tmpWorldPosition, widthPx, heightPx, target);
}

function getPlanePixelScale(plane, center2D) {
  if (!plane?.root || !renderer?.domElement) return null;
  const widthPx = renderer.domElement.clientWidth || window.innerWidth;
  const heightPx = renderer.domElement.clientHeight || window.innerHeight;
  if (!widthPx || !heightPx) return null;
  plane.root.updateWorldMatrix(true, false);
  tmpPlaneScaleBase.set(center2D.x, center2D.y, 0);
  tmpPlaneScaleX.set(center2D.x + 1, center2D.y, 0);
  tmpPlaneScaleY.set(center2D.x, center2D.y + 1, 0);
  const base = projectPlaneLocalToScreen(plane, tmpPlaneScaleBase, widthPx, heightPx, tmpScreenBase);
  const xPoint = projectPlaneLocalToScreen(plane, tmpPlaneScaleX, widthPx, heightPx, tmpScreenDelta);
  const yPoint = projectPlaneLocalToScreen(plane, tmpPlaneScaleY, widthPx, heightPx, tmpScreenDeltaY);
  const scaleX = Math.hypot(xPoint.x - base.x, xPoint.y - base.y);
  const scaleY = Math.hypot(yPoint.x - base.x, yPoint.y - base.y);
  return {
    x: Math.max(scaleX, 1e-3),
    y: Math.max(scaleY, 1e-3)
  };
}

function getBillboardPixelScaleAtWorldPoint(worldPoint) {
  if (!renderer?.domElement || !camera || !worldPoint) return null;
  const widthPx = renderer.domElement.clientWidth || window.innerWidth;
  const heightPx = renderer.domElement.clientHeight || window.innerHeight;
  if (!widthPx || !heightPx) return null;
  camera.updateMatrixWorld();
  tmpCameraRight.setFromMatrixColumn(camera.matrixWorld, 0).normalize();
  tmpCameraUp.setFromMatrixColumn(camera.matrixWorld, 1).normalize();
  tmpBillboardWorldBase.copy(worldPoint);
  projectWorldToScreen(tmpBillboardWorldBase, widthPx, heightPx, tmpScreenBillboardBase);
  tmpBillboardWorldOffset.copy(tmpBillboardWorldBase).add(tmpCameraRight);
  const xPoint = projectWorldToScreen(tmpBillboardWorldOffset, widthPx, heightPx, tmpScreenBillboardX);
  tmpBillboardWorldOffset.copy(tmpBillboardWorldBase).add(tmpCameraUp);
  const yPoint = projectWorldToScreen(tmpBillboardWorldOffset, widthPx, heightPx, tmpScreenBillboardY);
  const scaleX = Math.hypot(xPoint.x - tmpScreenBillboardBase.x, xPoint.y - tmpScreenBillboardBase.y);
  const scaleY = Math.hypot(yPoint.x - tmpScreenBillboardBase.x, yPoint.y - tmpScreenBillboardBase.y);
  if (!Number.isFinite(scaleX) || !Number.isFinite(scaleY)) return null;
  return {
    x: Math.max(scaleX, 1e-3),
    y: Math.max(scaleY, 1e-3)
  };
}

function getBillboardPixelScaleAtPlanePoint(plane, point2D) {
  if (!plane?.root) return null;
  plane.root.updateWorldMatrix(true, false);
  const localX = Number.isFinite(point2D?.x) ? point2D.x : 0;
  const localY = Number.isFinite(point2D?.y) ? point2D.y : 0;
  tmpLocalPosition.set(localX, localY, 0);
  plane.root.localToWorld(tmpWorldPosition.copy(tmpLocalPosition));
  return getBillboardPixelScaleAtWorldPoint(tmpWorldPosition);
}

function updateObjectHandlePositions() {
  if (!objectHandleLayer) return;
  const width = objectHandleLayer.clientWidth || window.innerWidth;
  const height = objectHandleLayer.clientHeight || window.innerHeight;
  if (activeObject) {
    getObjectHandleElements(activeObject);
  }
  objectHandleState.handles.forEach((handles, object) => {
  const show =
    object === activeObject &&
    !isRunMode &&
    objectMode !== "detour" &&
    !object.locked &&
    object.hasCollision !== false &&
    (object.polygon?.length || 0) >= 3;
    const plane = getObjectPlane(object);
    if (!show || !plane?.root) {
      handles.forEach(handle => {
        if (handle) handle.style.display = "none";
      });
      return;
    }
    plane.root.updateWorldMatrix(true, false);
    handles.forEach((handle, index) => {
      if (!handle) return;
      const vertex = object.polygon[index];
      if (!vertex) {
        handle.style.display = "none";
        return;
      }
      tmpLocalPosition.set(vertex.x, -vertex.z, 0);
      plane.root.localToWorld(tmpWorldPosition.copy(tmpLocalPosition));
      tmpProjectVector.copy(tmpWorldPosition).project(camera);
      const visible = tmpProjectVector.z > -1 && tmpProjectVector.z < 1;
      handle.style.visibility = visible ? "visible" : "hidden";
      handle.style.display = visible && show ? "block" : "none";
      const x = (tmpProjectVector.x * 0.5 + 0.5) * width;
      const y = (-tmpProjectVector.y * 0.5 + 0.5) * height;
      handle.style.left = `${x}px`;
      handle.style.top = `${y}px`;
      handle.dataset.objectId = object.id;
      handle.dataset.index = index;
    });
  });
  updateObjectScaleHandlePosition();
}

function updateObjectScaleHandlePosition() {
  if (!objectScaleHandle) return;
  const show =
    activeObject &&
    !isRunMode &&
    objectMode !== "detour" &&
    !activeObject.locked &&
    activeObject.spriteMesh &&
    !activeObject.spriteHidden &&
    activeObject.polygon?.length;
  if (!show) {
    objectScaleHandle.style.display = "none";
    return;
  }
  const plane = getObjectPlane(activeObject);
  if (!plane?.root) {
    objectScaleHandle.style.display = "none";
    return;
  }
  plane.root.updateWorldMatrix(true, false);
  const center = getObjectPolygonCenter2D(activeObject);
  const offsetX = Number.isFinite(activeObject.spriteOffset?.x) ? activeObject.spriteOffset.x : 0;
  const offsetY = Number.isFinite(activeObject.spriteOffset?.y) ? activeObject.spriteOffset.y : 0;
  tmpLocalPosition.set(center.x + offsetX, center.y + offsetY, 0);
  plane.root.localToWorld(tmpWorldPosition.copy(tmpLocalPosition));
  tmpProjectVector.copy(tmpWorldPosition).project(camera);
  if (tmpProjectVector.z <= -1 || tmpProjectVector.z >= 1) {
    objectScaleHandle.style.display = "none";
    return;
  }
  const width = objectHandleLayer.clientWidth || window.innerWidth;
  const height = objectHandleLayer.clientHeight || window.innerHeight;
  const x = (tmpProjectVector.x * 0.5 + 0.5) * width;
  const y = (-tmpProjectVector.y * 0.5 + 0.5) * height - 26;
  objectScaleHandle.style.left = `${x}px`;
  objectScaleHandle.style.top = `${y}px`;
  objectScaleHandle.style.display = "block";
  objectScaleHandle.dataset.objectId = activeObject.id;
}

function pickSceneObjectUnderPointer() {
  if (!objectsGroup?.children?.length) return null;
  raycaster.setFromCamera(pointer, camera);
  const intersects = raycaster.intersectObjects(objectsGroup.children, true);
  if (!intersects.length) return null;
  const mesh = intersects[0].object;
  return sceneObjects.find(obj => obj.spriteMesh === mesh) || null;
}

function setHoveredObject(object) {
  const target = object || null;
  if (hoveredObject === target) return;
  hoveredObject = target;
  updateCanvasCursor();
}

function updateObjectHover() {
  if (
    isRunMode ||
    rotationSession.active ||
    pendingAttachment ||
    polygonHandleState.active ||
    segmentDragState.active ||
    objectMode === "detour"
  ) {
    setHoveredObject(null);
    return;
  }
  const object = pickSceneObjectUnderPointer();
  if (object?.locked) {
    setHoveredObject(null);
  } else {
    setHoveredObject(object);
  }
}

function trySelectObjectFromPointer() {
  const object = pickSceneObjectUnderPointer();
  if (!object) return false;
  setActiveObject(object);
  const plane = getObjectPlane(object);
  if (plane) {
    setActivePlane(plane);
  }
  suppressClickToggle = true;
  return true;
}

function handleSceneObjectPointerDown(event) {
  if (objectMode === "detour") return false;
  if (event.button && event.button !== 0) return false;
  const object = pickSceneObjectUnderPointer();
  if (!object) return false;
  setActiveObject(object);
  const plane = getObjectPlane(object);
  if (plane) {
    setActivePlane(plane);
  }
  const mode = event.shiftKey ? "scale" : "move";
  if (startObjectDrag(event, object, mode)) {
    event.preventDefault();
  }
  return true;
}

function startObjectDrag(event, object, mode) {
  if (!object || object.locked) return false;
  const plane = getObjectPlane(object);
  if (!plane || !plane.root) return false;
  const localPoint = getPointerIntersectionOnPlane(plane);
  if (!localPoint) return false;
  beginInteractionCapture();
  objectDragState.active = true;
  objectDragState.object = object;
  objectDragState.plane = plane;
  objectDragState.pointerId = event.pointerId ?? null;
  objectDragState.mode = mode === "scale" ? "scale" : "move";
  objectDragState.startLocal.x = localPoint.x;
  objectDragState.startLocal.y = localPoint.y;
  objectDragState.startPolygon = object.polygon.map(vertex => ({
    x: vertex.x,
    y: -vertex.z
  }));
  objectDragState.startWidth = Number.isFinite(object.width) ? object.width : 80;
  objectDragState.startHeight = Number.isFinite(object.height) ? object.height : 80;
  refreshControlsEnabled();
  suppressClickToggle = true;
  if (event.pointerId != null && renderer.domElement.setPointerCapture) {
    try {
      renderer.domElement.setPointerCapture(event.pointerId);
    } catch (err) {
      /* noop */
    }
  }
  updateCanvasCursor();
  updateObjectDrag(event);
  return true;
}

function updateObjectDrag(event = null) {
  if (!objectDragState.active || !objectDragState.object || !objectDragState.plane) return;
  if (
    objectDragState.pointerId != null &&
    event?.pointerId != null &&
    event.pointerId !== objectDragState.pointerId
  ) {
    return;
  }
  const plane = objectDragState.plane;
  const localPoint = getPointerIntersectionOnPlane(plane);
  if (!localPoint) return;
  const object = objectDragState.object;
  if (objectDragState.mode === "scale") {
    const dx = localPoint.x - objectDragState.startLocal.x;
    const dy = localPoint.y - objectDragState.startLocal.y;
    const nextWidth = Math.max(8, objectDragState.startWidth + dx * 2);
    const nextHeight = Math.max(8, objectDragState.startHeight - dy * 2);
    clearFixedScreenSize(object);
    object.width = nextWidth;
    object.height = nextHeight;
    ensureObjectAutoSize(object);
    object.autoSize.width = false;
    object.autoSize.height = false;
    if (object === activeObject) {
      if (objectWidthInput) objectWidthInput.value = nextWidth.toFixed(0);
      if (objectHeightInput) objectHeightInput.value = nextHeight.toFixed(0);
    }
  } else {
    const dx = localPoint.x - objectDragState.startLocal.x;
    const dy = localPoint.y - objectDragState.startLocal.y;
    const updated = objectDragState.startPolygon.map(pt => ({
      x: pt.x + dx,
      z: -(pt.y + dy)
    }));
    object.polygon = updated;
  }
  updateSceneObjectTransform(object);
}

function endObjectDrag(cancelled = false) {
  if (!objectDragState.active) return;
  if (objectDragState.pointerId != null && renderer.domElement.releasePointerCapture) {
    try {
      renderer.domElement.releasePointerCapture(objectDragState.pointerId);
    } catch (err) {
      /* noop */
    }
  }
  objectDragState.active = false;
  objectDragState.object = null;
  objectDragState.plane = null;
  objectDragState.pointerId = null;
  objectDragState.mode = "move";
  objectDragState.startPolygon = [];
  refreshControlsEnabled();
  updateCanvasCursor();
  if (cancelled) {
    cancelInteractionCapture();
  } else {
    commitInteractionCapture();
  }
}

function handleInsertObjectClick() {
  const newObject = createObjectAtSelection();
  if (newObject) {
    setObjectMode("insert");
  }
}

function handleDetourObjectClick() {
  setObjectMode("detour");
}

function getOrCreatePanelState(id) {
  if (!id) return null;
  if (!panelsState[id]) panelsState[id] = {};
  return panelsState[id];
}

function clampPanelPosition(panel, left, top) {
  const parentRect = app?.getBoundingClientRect();
  const boundsWidth = parentRect ? parentRect.width : window.innerWidth;
  const boundsHeight = parentRect ? parentRect.height : window.innerHeight;
  const rect = panel.getBoundingClientRect();
  const width = rect.width || panel.offsetWidth || 0;
  const height = rect.height || panel.offsetHeight || 0;
  const maxLeft = Math.max(0, boundsWidth - width);
  const maxTop = Math.max(0, boundsHeight - height);
  return {
    left: THREE.MathUtils.clamp(left, 0, maxLeft || 0),
    top: THREE.MathUtils.clamp(top, 0, maxTop || 0)
  };
}

function setPanelPosition(panel, left, top, persist = true) {
  if (!panel) return;
  const state = getOrCreatePanelState(panel.dataset.panelId);
  const target = clampPanelPosition(panel, left, top);
  panel.style.left = `${target.left}px`;
  panel.style.top = `${target.top}px`;
  if (state) {
    state.left = target.left;
    state.top = target.top;
    if (persist) savePanelsState(panelsState);
  }
}

function bringPanelToFront(panel, persist = true) {
  if (!panel) return;
  panelZIndexCounter += 1;
  panel.style.zIndex = panelZIndexCounter;
  const state = getOrCreatePanelState(panel.dataset.panelId);
  if (state) {
    state.z = panelZIndexCounter;
    if (persist) savePanelsState(panelsState);
  }
}

function setPanelCollapsed(panel, collapsed, persist = true) {
  if (!panel) return;
  panel.classList.toggle("collapsed", !!collapsed);
  const state = getOrCreatePanelState(panel.dataset.panelId);
  if (state && persist) {
    state.collapsed = !!collapsed;
    savePanelsState(panelsState);
  }
}

function togglePanelCollapse(panel) {
  if (!panel) return;
  const willCollapse = !panel.classList.contains("collapsed");
  setPanelCollapsed(panel, willCollapse, true);
}

function startPanelDrag(event, panel) {
  if (!panel || panelDragState.active) return;
  panelDragState.active = true;
  panelDragState.panel = panel;
  panelDragState.pointerId = event.pointerId ?? null;
  panelDragState.startX = event.clientX ?? 0;
  panelDragState.startY = event.clientY ?? 0;
  const state = getOrCreatePanelState(panel.dataset.panelId) || {};
  const currentLeft = Number.isFinite(state?.left) ? state.left : parseFloat(panel.style.left) || 0;
  const currentTop = Number.isFinite(state?.top) ? state.top : parseFloat(panel.style.top) || 0;
  panelDragState.startLeft = currentLeft;
  panelDragState.startTop = currentTop;
  panelDragState.captureTarget = event.currentTarget || panel;
  if (panelDragState.captureTarget?.setPointerCapture && event.pointerId != null) {
    try {
      panelDragState.captureTarget.setPointerCapture(event.pointerId);
    } catch (err) {
      console.warn("Impossible de capturer le pointeur du panneau", err);
    }
  }
  panel.classList.add("dragging");
  bringPanelToFront(panel, true);
  event.preventDefault();
  event.stopPropagation();
}

function updatePanelDrag(event) {
  if (!panelDragState.active || !panelDragState.panel) return;
  const dx = (event.clientX ?? panelDragState.startX) - panelDragState.startX;
  const dy = (event.clientY ?? panelDragState.startY) - panelDragState.startY;
  const nextLeft = panelDragState.startLeft + dx;
  const nextTop = panelDragState.startTop + dy;
  setPanelPosition(panelDragState.panel, nextLeft, nextTop);
}

function endPanelDrag() {
  if (!panelDragState.active) return;
  if (panelDragState.captureTarget && panelDragState.pointerId != null) {
    try {
      panelDragState.captureTarget.releasePointerCapture(panelDragState.pointerId);
    } catch (err) {
      /* noop */
    }
  }
  if (panelDragState.panel) {
    panelDragState.panel.classList.remove("dragging");
  }
  panelDragState.active = false;
  panelDragState.panel = null;
  panelDragState.captureTarget = null;
  panelDragState.pointerId = null;
}

function onGlobalPanelPointerMove(event) {
  if (!panelDragState.active) return;
  updatePanelDrag(event);
}

function onGlobalPanelPointerUp(event) {
  if (!panelDragState.active) return;
  updatePanelDrag(event);
  endPanelDrag();
}

function attachPanelEvents(panel) {
  if (!panel || panel.dataset.panelEventsBound === "1") return;
  const header = panel.querySelector("[data-panel-drag-handle]");
  const collapseBtn = panel.querySelector(".panel-btn.panel-collapse");
  if (header) {
    header.addEventListener("pointerdown", event => {
      if (event.button && event.button !== 0) return;
      if (event.target?.closest?.(".panel-btn")) return;
      startPanelDrag(event, panel);
    });
  }
  if (collapseBtn) {
    collapseBtn.addEventListener("click", event => {
      event.preventDefault();
      event.stopPropagation();
      togglePanelCollapse(panel);
    });
  }
  panel.addEventListener("pointerdown", () => bringPanelToFront(panel));
  panel.dataset.panelEventsBound = "1";
}

function clampAllPanelsToViewport() {
  const panels = getDraggablePanels();
  let updated = false;
  panels.forEach(panel => {
    const id = panel.dataset.panelId;
    const state = getOrCreatePanelState(id);
    if (!state) return;
    setPanelPosition(panel, state.left ?? 0, state.top ?? 0, false);
    updated = true;
  });
  if (updated) savePanelsState(panelsState);
}

function collapsePanelsForRunMode() {
  const panels = getDraggablePanels();
  runModePanelCollapseSnapshot = new Map();
  panels.forEach(panel => {
    const id = panel.dataset.panelId || panel.dataset.panel;
    if (!id) return;
    runModePanelCollapseSnapshot.set(id, panel.classList.contains("collapsed"));
    if (panel.dataset.panel === "pathfinding") return;
    setPanelCollapsed(panel, true, false);
  });
}

function restorePanelsAfterRunMode() {
  if (!runModePanelCollapseSnapshot) return;
  const panels = getDraggablePanels();
  panels.forEach(panel => {
    const id = panel.dataset.panelId || panel.dataset.panel;
    if (!id) return;
    const prev = runModePanelCollapseSnapshot.has(id)
      ? runModePanelCollapseSnapshot.get(id)
      : panel.classList.contains("collapsed");
    setPanelCollapsed(panel, prev, false);
  });
  runModePanelCollapseSnapshot = null;
}

function initToolPanels() {
  if (!app) return;
  const parentRect = app.getBoundingClientRect();
  window.addEventListener("pointermove", onGlobalPanelPointerMove);
  window.addEventListener("pointerup", onGlobalPanelPointerUp);
  window.addEventListener("pointercancel", onGlobalPanelPointerUp);
  getDraggablePanels().forEach(panel => {
    const explicitId = panel.dataset.panelId || panel.dataset.panel;
    const id = explicitId || `panel-${generatedPanelIdCounter++}`;
    panel.dataset.panelId = id;
    panel.style.position = "absolute";
    panel.style.right = "auto";
    panel.style.bottom = "auto";
    const state = getOrCreatePanelState(id);
    if (!Number.isFinite(state.left) || !Number.isFinite(state.top)) {
      const rect = panel.getBoundingClientRect();
      state.left = rect.left - parentRect.left;
      state.top = rect.top - parentRect.top;
      state.z = state.z ?? panelZIndexCounter++;
      savePanelsState(panelsState);
    }
    setPanelPosition(panel, state.left ?? 0, state.top ?? 0, false);
    panel.style.zIndex = Number.isFinite(state.z) ? state.z : panelZIndexCounter++;
    if (state.collapsed) panel.classList.add("collapsed");
    else panel.classList.remove("collapsed");
    attachPanelEvents(panel);
  });
  savePanelsState(panelsState);
}

function getPlanePriorityValue(plane) {
  return Number.isFinite(plane?.priority) ? plane.priority : 0;
}

function getPlaneById(id) {
  if (!Number.isFinite(id)) return null;
  return customPlanes.find(plane => plane.id === id) || null;
}

function sortPlanesByPriorityDesc(list) {
  return list.sort((a, b) => {
    const diff = getPlanePriorityValue(b) - getPlanePriorityValue(a);
    if (Math.abs(diff) > 0.0001) return diff;
    return a.id - b.id;
  });
}

function getHeightColor(height = 0) {
  const min = HEIGHT_GRADIENT_MIN;
  const max = HEIGHT_GRADIENT_MAX;
  const range = max - min || 1;
  const ratio = THREE.MathUtils.clamp((height - min) / range, 0, 1);
  let lower = HEIGHT_GRADIENT_STOPS[0];
  let upper = HEIGHT_GRADIENT_STOPS[HEIGHT_GRADIENT_STOPS.length - 1];
  for (let i = 0; i < HEIGHT_GRADIENT_STOPS.length - 1; i++) {
    const current = HEIGHT_GRADIENT_STOPS[i];
    const next = HEIGHT_GRADIENT_STOPS[i + 1];
    if (ratio >= current.at && ratio <= next.at) {
      lower = current;
      upper = next;
      break;
    }
  }
  const t = (ratio - lower.at) / ((upper.at - lower.at) || 1);
  return lower.color.clone().lerp(upper.color, THREE.MathUtils.clamp(t, 0, 1));
}

function applyHeightColors(plane) {
  if (!plane?.meshMaterial || !plane.outlineMaterial) return;
  const baseColor = getHeightColor(plane.height || 0);
  const isHighlight = plane === highlightedPlane;
  if (isHighlight) {
    tmpHighlightColor.copy(baseColor).offsetHSL(0, 0, 0.18);
    baseColor.copy(tmpHighlightColor);
  }
  plane.meshMaterial.color.copy(baseColor);
  plane.meshMaterial.needsUpdate = true;
  const outlineColor = baseColor.clone().offsetHSL(0, 0, isHighlight ? 0.3 : 0.15);
  plane.outlineMaterial.color.copy(outlineColor);
}

function updateCanvasCursor() {
  if (!renderer?.domElement) return;
  if (isRunMode) {
    renderer.domElement.style.cursor = "";
    return;
  }
  if (objectDragState.active) {
    renderer.domElement.style.cursor = objectDragState.mode === "scale" ? "nwse-resize" : "grabbing";
    return;
  }
  if (polygonHandleState.active) {
    renderer.domElement.style.cursor = "grabbing";
    return;
  }
  if (segmentDragState.active) {
    renderer.domElement.style.cursor = "grabbing";
    return;
  }
  if (hoveredObject && !hoveredObject.locked) {
    renderer.domElement.style.cursor = "grab";
    return;
  }
  if (segmentHoverState.index >= 0 && segmentHoverState.owner) {
    const hoverPlane = segmentHoverState.kind === "plane" && segmentHoverState.owner === activePlane;
    const hoverObject =
      segmentHoverState.kind === "object" &&
      segmentHoverState.owner === activeObject &&
      !segmentHoverState.owner.locked &&
      objectMode !== "detour";
    if (hoverPlane || hoverObject) {
      renderer.domElement.style.cursor = "grab";
      return;
    }
  }
  renderer.domElement.style.cursor = "";
}

function clearSegmentHover() {
  if (segmentHoverState.index === -1 && !segmentHoverState.owner) return;
  const prevKind = segmentHoverState.kind;
  const prevOwner = segmentHoverState.owner;
  segmentHoverState.index = -1;
  segmentHoverState.owner = null;
  segmentHoverState.kind = null;
  segmentHoverState.plane = null;
  hidePolygonSegmentHighlight(prevKind, prevOwner);
  updateCanvasCursor();
}

function refreshControlsEnabled() {
  const busy =
    rotationSession.active || polygonHandleState.active || segmentDragState.active || objectDragState.active;
  controls.enabled = !isCameraLocked && !busy;
}

function updateCameraLockUI() {
  if (cameraLockToggle) {
    cameraLockToggle.checked = isCameraLocked;
  }
}

function setCameraLock(locked) {
  const nextState = !!locked;
  if (isCameraLocked === nextState) {
    updateCameraLockUI();
    refreshControlsEnabled();
    updateBaseHeightControls();
    return;
  }
  isCameraLocked = nextState;
  if (isCameraLocked) {
    lockedCameraTarget.copy(controls.target);
  }
  updateCameraLockUI();
  refreshControlsEnabled();
  updateBaseHeightControls();
}

function bumpNextPlanePriority(value) {
  if (!Number.isFinite(value)) return;
  nextPlanePriority = Math.max(nextPlanePriority, value + 1);
}

function setHighlightedPlane(plane) {
  const nextPlane = plane && plane.root ? plane : null;
  if (highlightedPlane === nextPlane) return;
  const previous = highlightedPlane;
  highlightedPlane = nextPlane;
  if (previous) {
    previous.isHighlighted = false;
    applyHeightColors(previous);
  }
  if (highlightedPlane) {
    highlightedPlane.isHighlighted = true;
    applyHeightColors(highlightedPlane);
  }
}

function updatePlayerPlaneHighlight() {
  if (isRunMode) {
    setHighlightedPlane(runPlane);
  }
}

function updatePlayerOverlaps() {
  currentPlayerOverlaps.length = 0;
  if (!isRunMode || !currentPoint) return;
  const overlaps = [];
  findPlaneAtWorldPoint(currentPoint, runPlane, overlaps);
  overlaps.forEach(plane => {
    if (plane && !currentPlayerOverlaps.includes(plane)) {
      currentPlayerOverlaps.push(plane);
    }
  });
}

function computeRunAxes(plane) {
  if (!plane?.root) return null;
  plane.root.updateWorldMatrix(true, false);
  plane.root.getWorldQuaternion(tmpQuaternion);
  tmpForwardAxisWorld.set(1, 0, 0).applyQuaternion(tmpQuaternion).normalize();
  tmpSideAxisWorld.set(0, 1, 0).applyQuaternion(tmpQuaternion).normalize();
  let forward = tmpForwardAxisWorld;
  let side = tmpSideAxisWorld;
  const forwardVertical = Math.abs(forward.y);
  const sideVertical = Math.abs(side.y);
  if (sideVertical > forwardVertical) {
    forward = tmpSideAxisWorld;
    side = tmpForwardAxisWorld;
  }
  if (forward.y < 0) forward.multiplyScalar(-1);
  const verticalComponent = Math.max(forwardVertical, sideVertical);
  runAxesCache.steep = verticalComponent >= STEEP_SLOPE_VERTICAL;
  runAxesCache.forward.copy(forward);
  runAxesCache.side.copy(side);
  if (runAxesCache.steep) {
    tmpSideAxisProjected.copy(runAxesCache.side);
    tmpSideAxisProjected.y = 0;
    if (tmpSideAxisProjected.lengthSq() > 1e-6) {
      tmpSideAxisProjected.normalize();
      runAxesCache.side.copy(tmpSideAxisProjected);
    }
  }
  runAxesCache.slopeDeg = THREE.MathUtils.radToDeg(
    Math.asin(THREE.MathUtils.clamp(verticalComponent, -1, 1))
  );
  return runAxesCache;
}

function isSteepLimitedPlane(plane) {
  if (!plane || plane.limitLateral === false) return false;
  const axes = computeRunAxes(plane);
  return !!axes?.steep;
}

function makePlaneState(options = {}) {
  let assignedId;
  if (Number.isFinite(options.id)) {
    assignedId = options.id;
    planeIdCounter = Math.max(planeIdCounter, assignedId + 1);
  } else {
    assignedId = planeIdCounter++;
  }
  const plane = {
    id: assignedId,
    name: typeof options.name === "string" && options.name.length ? options.name : `Plan ${assignedId}`,
    height: Number.isFinite(options.height) ? options.height : 0,
    polygon: Array.isArray(options.polygon) && options.polygon.length >= 3
      ? options.polygon.map(pt => ({
          x: Number.isFinite(pt?.x) ? pt.x : 0,
          z: Number.isFinite(pt?.z) ? pt.z : 0
        }))
      : createDefaultPolygon(),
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
    runSpeed: Number.isFinite(options.runSpeed) ? options.runSpeed : RUN_SPEED,
    isPending: !!options.isPending,
    segmentHighlight: null
  };
  return plane;
}

function destroyPlane(plane) {
  if (!plane) return;
  if (plane.handles?.length) {
    plane.handles.forEach(handle => destroyPlaneHandleElement(handle));
    plane.handles.length = 0;
  }
  if (plane.heightGuide) {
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
  if (plane.root) {
    planesRoot.remove(plane.root);
    plane.root.clear();
    plane.root = null;
  }
  invalidateRunNavigationGrid();
}

function clearAllPlanes() {
  customPlanes.forEach(destroyPlane);
  customPlanes.length = 0;
  invalidateRunNavigationGrid();
}

function createPlayerSpriteTexture() {
  const width = 64;
  const height = 120;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = "#1e1e1e";
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = "#f7d045";
  ctx.fillRect(width * 0.35, height * 0.25, width * 0.3, height * 0.55);
  ctx.fillStyle = "#b95c00";
  ctx.fillRect(width * 0.28, height * 0.1, width * 0.44, height * 0.2);
  ctx.fillStyle = "#fff";
  ctx.fillRect(width * 0.35, height * 0.75, width * 0.12, height * 0.2);
  ctx.fillRect(width * 0.53, height * 0.75, width * 0.12, height * 0.2);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function createPlaneHandleElement() {
  if (!handleLayer) return null;
  const handle = document.createElement("div");
  handle.className = "handle inactive";
  handle.style.display = "none";
  handle.dataset.kind = "plane";
  handle.addEventListener("pointerdown", onHandlePointerDown);
  handle.addEventListener("contextmenu", onHandleContextMenu);
  handle.addEventListener("pointerenter", onHandlePointerEnter);
  handle.addEventListener("pointerleave", onHandlePointerLeave);
  handleLayer.appendChild(handle);
  return handle;
}

function destroyPlaneHandleElement(handle) {
  if (!handle) return;
  handle.removeEventListener("pointerdown", onHandlePointerDown);
  handle.removeEventListener("contextmenu", onHandleContextMenu);
  handle.removeEventListener("pointerenter", onHandlePointerEnter);
  handle.removeEventListener("pointerleave", onHandlePointerLeave);
  handle.remove();
}

function createObjectHandleElement() {
  if (!objectHandleLayer) return null;
  const handle = document.createElement("div");
  handle.className = "handle object-handle inactive";
  handle.style.display = "none";
  handle.dataset.kind = "object";
  handle.addEventListener("pointerdown", onObjectHandlePointerDown);
  handle.addEventListener("contextmenu", onObjectHandleContextMenu);
  handle.addEventListener("pointerenter", onObjectHandlePointerEnter);
  handle.addEventListener("pointerleave", onObjectHandlePointerLeave);
  objectHandleLayer.appendChild(handle);
  return handle;
}

function destroyObjectHandleElement(handle) {
  if (!handle) return;
  handle.removeEventListener("pointerdown", onObjectHandlePointerDown);
  handle.removeEventListener("contextmenu", onObjectHandleContextMenu);
  handle.removeEventListener("pointerenter", onObjectHandlePointerEnter);
  handle.removeEventListener("pointerleave", onObjectHandlePointerLeave);
  handle.remove();
}

function ensurePlaneMaterials(plane) {
  if (!plane.meshMaterial) {
    plane.meshMaterial = new THREE.MeshBasicMaterial({
      color: getHeightColor(plane.height || 0),
      transparent: true,
      opacity: 0.32,
      side: THREE.DoubleSide,
      depthWrite: false,
      depthTest: false
    });
  }
  if (!plane.outlineMaterial) {
    plane.outlineMaterial = new THREE.LineBasicMaterial({
      color: 0xffffff,
      linewidth: 1,
      transparent: true,
      opacity: 0.8,
      depthWrite: false,
      depthTest: false
    });
  }
  applyHeightColors(plane);
}

function applyPlaneTransform(plane) {
  if (!plane.root) return;
  const rotX = THREE.MathUtils.degToRad(plane.rotationX || 0);
  const rotY = THREE.MathUtils.degToRad(plane.rotationY || 0);
  tmpEuler.set(rotX, rotY, 0, "XYZ");
  plane.root.rotation.copy(tmpEuler);
  tmpHeightVector.set(0, plane.height, 0);
  tmpHeightVector.applyQuaternion(planesRootInvQuat);
  const pivot = plane.rotationPivot || { x: 0, y: 0 };
  tmpPivotVector.set(pivot.x, pivot.y, 0);
  tmpRotatedPivot.copy(tmpPivotVector).applyEuler(tmpEuler);
  tmpPivotVector.sub(tmpRotatedPivot);
  tmpPositionVector.copy(tmpHeightVector).add(tmpPivotVector);
  plane.root.position.copy(tmpPositionVector);
}

function updatePlaneVisuals(plane) {
  if (!plane) return;
  const skipMerge =
    (segmentDragState.active &&
      segmentDragState.extruding &&
      segmentDragState.kind === "plane" &&
      segmentDragState.owner === plane) ||
    (polygonHandleState.active && polygonHandleState.kind === "plane" && polygonHandleState.owner === plane);
  if (!skipMerge) {
    enforceMinimumVertexDistance(plane);
  }
  if (!plane.polygon || plane.polygon.length < 3) return;
  ensurePlaneMaterials(plane);
  if (!plane.root) {
    plane.root = new THREE.Group();
    planesRoot.add(plane.root);
  }
  if (!plane.rotationPivot) {
    plane.rotationPivot = { x: 0, y: 0 };
  }
  if (typeof plane.rotationX !== "number") plane.rotationX = 0;
  if (typeof plane.rotationY !== "number") plane.rotationY = 0;
  applyPlaneTransform(plane);

  if (!plane.mesh) {
    plane.mesh = new THREE.Mesh(new THREE.BufferGeometry(), plane.meshMaterial);
    plane.mesh.userData.plane = plane;
    plane.root.add(plane.mesh);
  } else {
    plane.mesh.userData.plane = plane;
  }
  const shape = new THREE.Shape();
  plane.polygon.forEach((pt, index) => {
    const y = -pt.z;
    if (index === 0) shape.moveTo(pt.x, y);
    else shape.lineTo(pt.x, y);
  });
  const geometry = new THREE.ShapeGeometry(shape);
  plane.mesh.geometry.dispose();
  plane.mesh.geometry = geometry;
  plane.mesh.position.set(0, 0, 0);

  if (!plane.outline) {
    plane.outline = new THREE.LineLoop(new THREE.BufferGeometry(), plane.outlineMaterial);
    plane.root.add(plane.outline);
  }
  const outlinePoints = plane.polygon.map(pt => new THREE.Vector3(pt.x, -pt.z, 0.1));
  plane.outline.geometry.dispose();
  plane.outline.geometry = new THREE.BufferGeometry().setFromPoints(outlinePoints);

  if (!plane.handles) plane.handles = [];
  while (plane.handles.length < plane.polygon.length) {
    const element = createPlaneHandleElement();
    plane.handles.push(element);
  }
  while (plane.handles.length > plane.polygon.length) {
    const element = plane.handles.pop();
    destroyPlaneHandleElement(element);
  }
  plane.handles.forEach((handle, index) => {
    if (!handle) return;
    handle.dataset.planeId = plane.id;
    handle.dataset.index = index;
    const showHandle = !plane.isPending && plane === activePlane;
    handle.style.display = showHandle ? "block" : "none";
    handle.classList.toggle("inactive", plane !== activePlane);
  });
  const pending = !!plane.isPending;
  plane.meshMaterial.opacity = pending ? 0.28 : plane === activePlane ? 0.42 : 0.2;
  plane.outlineMaterial.opacity = pending ? 0.75 : plane === activePlane ? 1 : 0.45;
  applyHeightColors(plane);
  updateHeightGuides(plane);
  if (plane.segmentHighlight) {
    ensurePlaneSegmentHighlight(plane);
  }
  invalidateRunNavigationGrid();
}

function getPointerIntersectionOnPlane(plane, options = {}) {
  if (!plane || !plane.root) return null;
  raycaster.setFromCamera(pointer, camera);
  plane.root.updateWorldMatrix(true, false);
  plane.root.getWorldQuaternion(tmpQuaternion);
  tmpNormal.set(0, 0, 1).applyQuaternion(tmpQuaternion);
  plane.root.getWorldPosition(tmpWorldPosition);
  dragPlaneHelper.normal.copy(tmpNormal);
  dragPlaneHelper.constant = -tmpNormal.dot(tmpWorldPosition);
  let intersection = raycaster.ray.intersectPlane(dragPlaneHelper, dragIntersection);
  if (!intersection && options.allowBehind) {
    const denom = dragPlaneHelper.normal.dot(raycaster.ray.direction);
    if (Math.abs(denom) > 1e-6) {
      const dist = dragPlaneHelper.distanceToPoint(raycaster.ray.origin);
      const t = Math.abs(dist / denom);
      tmpRayDirection.copy(raycaster.ray.direction);
      if (denom > 0) {
        tmpRayDirection.negate();
      }
      dragIntersection.copy(raycaster.ray.origin).addScaledVector(tmpRayDirection, t);
      intersection = dragIntersection;
    }
  }
  if (!intersection) return null;
  tmpLocalPosition.copy(intersection);
  plane.root.worldToLocal(tmpLocalPosition);
  return tmpLocalPosition;
}

function findSegmentIndexForPoint(plane, point) {
  const polygon = plane.polygon;
  let bestIndex = 0;
  let bestDistance = Infinity;
  for (let i = 0; i < polygon.length; i++) {
    const current = polygon[i];
    const next = polygon[(i + 1) % polygon.length];
    const distance = distanceSqPointToSegment(point, current, next);
    if (distance < bestDistance) {
      bestDistance = distance;
      bestIndex = i;
    }
  }
  return bestIndex;
}

function distanceSqPointToSegment(point, a, b) {
  const ax = a.x;
  const ay = -a.z;
  const bx = b.x;
  const by = -b.z;
  const px = point.x;
  const py = point.y;
  const vx = bx - ax;
  const vy = by - ay;
  const wx = px - ax;
  const wy = py - ay;
  const denom = vx * vx + vy * vy;
  let t = denom === 0 ? 0 : (wx * vx + wy * vy) / denom;
  t = THREE.MathUtils.clamp(t, 0, 1);
  const projX = ax + vx * t;
  const projY = ay + vy * t;
  const dx = px - projX;
  const dy = py - projY;
  return dx * dx + dy * dy;
}

function isPointNearPolygonEdge(plane, point, eps = POLYGON_EDGE_EPS) {
  if (!plane?.polygon?.length) return false;
  const threshold = eps * eps;
  for (let i = 0; i < plane.polygon.length; i++) {
    const current = plane.polygon[i];
    const next = plane.polygon[(i + 1) % plane.polygon.length];
    if (distanceSqPointToSegment(point, current, next) <= threshold) {
      return true;
    }
  }
  return false;
}

function isPointInsidePolygon(plane, point, edgeEps = POLYGON_EDGE_EPS) {
  if (!plane?.polygon?.length) return false;
  if (isPointNearPolygonEdge(plane, point, edgeEps)) return true;
  let inside = false;
  for (let i = 0, j = plane.polygon.length - 1; i < plane.polygon.length; j = i++) {
    const xi = plane.polygon[i].x;
    const yi = -plane.polygon[i].z;
    const xj = plane.polygon[j].x;
    const yj = -plane.polygon[j].z;
    const intersect =
      yi > point.y !== yj > point.y &&
      point.x < ((xj - xi) * (point.y - yi)) / (yj - yi || 1e-6) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function clampPointToPolygon(plane, vector2) {
  if (!plane?.polygon?.length || !vector2) return;
  if (isPointInsidePolygon(plane, vector2, POLYGON_EDGE_EPS)) return;
  const closest = closestPointOnPolygonEdges(plane, vector2);
  if (closest) {
    vector2.x = closest.x;
    vector2.y = closest.y;
  }
}

function clampNavPointToWalkable(plane, vector2) {
  if (!plane || !vector2) return vector2;
  clampPointToPolygon(plane, vector2);
  const obstacles = collectPlaneObstaclePolygons(plane);
  if (!obstacles?.length) return vector2;
  if (!isPointBlockedByObstacles(obstacles, vector2.x, vector2.y, NAV_POINT_TOLERANCE)) {
    return vector2;
  }
  const grid = ensurePlaneNavGrid(plane);
  if (!grid || !grid.walkableCount) return vector2;
  let cell = resolveNavPointToGridCell(grid, vector2);
  if (!cell || !isGridCellWalkable(grid, cell.col, cell.row)) {
    cell = findNearestWalkableCell(grid, vector2);
  }
  if (!cell) return vector2;
  const snapped = gridCellToNavPoint(grid, cell, plane);
  if (snapped) {
    vector2.x = snapped.x;
    vector2.y = snapped.y;
  }
  return vector2;
}

function closestPointOnPolygonEdges(plane, point) {
  if (!plane || !plane.polygon?.length) return null;
  let bestPoint = null;
  let bestDistance = Infinity;
  for (let i = 0; i < plane.polygon.length; i++) {
    const current = plane.polygon[i];
    const next = plane.polygon[(i + 1) % plane.polygon.length];
    const ax = current.x;
    const ay = -current.z;
    const bx = next.x;
    const by = -next.z;
    const vx = bx - ax;
    const vy = by - ay;
    const wx = point.x - ax;
    const wy = point.y - ay;
    const denom = vx * vx + vy * vy;
    let t = denom === 0 ? 0 : (wx * vx + wy * vy) / denom;
    t = THREE.MathUtils.clamp(t, 0, 1);
    const projX = ax + vx * t;
    const projY = ay + vy * t;
    const dx = point.x - projX;
    const dy = point.y - projY;
    const dist = dx * dx + dy * dy;
    if (dist < bestDistance) {
      bestDistance = dist;
      bestPoint = { x: projX, y: projY };
    }
  }
  return bestPoint;
}

function planeVertexTo2D(vertex) {
  return { x: vertex.x, y: -vertex.z };
}

function twoDToPlaneVertex(pt) {
  return { x: pt.x, z: -pt.y };
}

function getPlaneCenter2D(plane) {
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

function getPlaneLocalPointFromWorld(plane, worldPoint, target = tmpRunCheckPoint) {
  if (!plane?.root || !worldPoint) return null;
  plane.root.updateWorldMatrix(true, false);
  plane.root.worldToLocal(tmpLocalPosition.copy(worldPoint));
  target.x = tmpLocalPosition.x;
  target.y = tmpLocalPosition.y;
  target.z = tmpLocalPosition.z;
  return target;
}

function findPlaneAtWorldPoint(worldPoint, preferredPlane = null, overlapList = null) {
  if (!worldPoint) return null;
  let best = null;
  let bestPriority = -Infinity;
  const preferredId = preferredPlane?.id ?? null;
  customPlanes.forEach(plane => {
    if (!plane?.polygon?.length) return;
    const localPoint = getPlaneLocalPointFromWorld(plane, worldPoint, tmpRunCheckPoint);
    if (!localPoint) return;
    if (Math.abs(tmpRunCheckPoint.z || 0) > PLANE_DISTANCE_EPS) return;
    if (!isPointInsidePolygon(plane, tmpRunCheckPoint, POLYGON_EDGE_EPS)) return;
    if (overlapList && !overlapList.includes(plane)) overlapList.push(plane);
    const priority = getPlanePriorityValue(plane);
    const isPreferred = preferredId != null && plane.id === preferredId;
    if (
      !best ||
      priority > bestPriority ||
      (Math.abs(priority - bestPriority) < 0.0001 && !best.preferred && isPreferred)
    ) {
      best = {
        plane,
        localX: tmpRunCheckPoint.x,
        localY: tmpRunCheckPoint.y,
        preferred: isPreferred
      };
      bestPriority = priority;
    }
  });
  if (!best) return null;
  return {
    plane: best.plane,
    local: { x: best.localX, y: best.localY }
  };
}

function invalidateRunNavigationGrid() {
  navMeshDirty = true;
  navMeshTriangles.length = 0;
  navMeshBuildId++;
  planeNavGrids.clear();
}

function planeLocalToNavPoint(localPoint, target = tmpNavPoint2D) {
  if (!localPoint) return null;
  target.x = localPoint.x;
  target.y = localPoint.y;
  return target;
}

function findNearestWalkableNavPoint(worldPoint, preferredPlane = null) {
  if (!worldPoint) return null;
  let best = null;
  let bestDistSq = Infinity;
  const visitPlane = plane => {
    if (!plane || !plane.root || !plane.polygon?.length) return;
    plane.root.updateWorldMatrix(true, false);
    plane.root.worldToLocal(tmpNearestLocal.copy(worldPoint));
    tmpNearest2D.x = tmpNearestLocal.x;
    tmpNearest2D.y = tmpNearestLocal.y;
    clampNavPointToWalkable(plane, tmpNearest2D);
    const candidateWorld = navPointToWorldOnPlane(tmpNearest2D, plane, tmpNearestCandidate);
    if (!candidateWorld) return;
    const distSq = candidateWorld.distanceToSquared(worldPoint);
    if (distSq < bestDistSq) {
      bestDistSq = distSq;
      best = {
        plane,
        navPoint: { x: tmpNearest2D.x, y: tmpNearest2D.y }
      };
    }
  };
  if (preferredPlane) visitPlane(preferredPlane);
  customPlanes.forEach(plane => {
    if (plane === preferredPlane) return;
    visitPlane(plane);
  });
  return best;
}

function planeVertexToNavPoint(vertex, target = tmpNavPoint2D) {
  if (!vertex) return null;
  target.x = vertex.x || 0;
  target.y = -(vertex.z || 0);
  return target;
}

function navPointToPlaneLocal(point, plane, target = tmpNavPlaneLocal) {
  if (!plane?.root || !point) return null;
  const vertex = twoDToPlaneVertex(point);
  target.set(vertex.x, -vertex.z, 0);
  return target;
}

function navPointToWorldOnPlane(point, plane, target = tmpNavWorldPoint) {
  if (!plane?.root || !point) return null;
  const local = navPointToPlaneLocal(point, plane, tmpNavPlaneLocal);
  plane.root.localToWorld(target.copy(local));
  return target;
}

function planeLocalToWorldPoint(plane, localPoint, target = tmpWorldPosition) {
  if (!plane?.root || !localPoint) return null;
  target.set(localPoint.x, localPoint.y, 0);
  plane.root.localToWorld(target);
  return target;
}

function buildNavPolygonForPlane(plane) {
  const polygon = [];
  if (!plane?.polygon?.length) return polygon;
  plane.polygon.forEach(vertex => {
    if (!vertex) return;
    const navPoint = planeVertexToNavPoint(vertex, tmpNavPoint2D);
    polygon.push({ x: navPoint.x, y: navPoint.y });
  });
  if (typeof console !== "undefined" && plane?.id === 9) {
    console.log("[NavMesh] Plane", plane.id, "polygon", polygon);
  }
  return polygon;
}

function buildNavPolygonForObject(object) {
  if (!object?.polygon?.length) return null;
  const polygon = [];
  object.polygon.forEach(vertex => {
    if (!vertex) return;
    const navPoint = planeVertexToNavPoint(vertex, tmpNavPoint2D);
    polygon.push({ x: navPoint.x, y: navPoint.y });
  });
  if (typeof console !== "undefined" && object?.planeId === 9) {
    console.log("[NavMesh] Object", object.id, "polygon", polygon);
  }
  return polygon;
}

function pointInPolygon2D(polygon, x, y) {
  if (!polygon || polygon.length < 3) return false;
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i].x;
    const yi = polygon[i].y;
    const xj = polygon[j].x;
    const yj = polygon[j].y;
    const intersect =
      yi > y !== yj > y &&
      x < ((xj - xi) * (y - yi)) / (yj - yi || 1e-6) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function buildRunNavigationMesh() {
  const clearGroup = group => {
    group.children.slice().forEach(child => {
      child.geometry?.dispose?.();
      child.material?.dispose?.();
      group.remove(child);
    });
  };
  clearGroup(navMeshLines);
  clearGroup(navMeshPolys);
  navMeshTriangles.length = 0;
  navMeshDirty = false;
  if (!NAV_MESH_ENABLED) {
    return navMeshTriangles;
  }
  console.log("[NavMesh] Build start", {
    planes: customPlanes.map(p => ({
      id: p.id,
      name: p.name,
      verts: p.polygon?.length || 0
    }))
  });
  customPlanes.forEach(plane => {
    const basePolygon = buildNavPolygonForPlane(plane);
    if (!basePolygon || basePolygon.length < 3) {
      console.warn("[NavMesh] Plane skipped (invalid polygon)", {
        planeId: plane?.id,
        name: plane?.name,
        polygon: basePolygon
      });
      return;
    }
    const polygon = ensureCounterClockwisePolygon(basePolygon);
    const rawObstacles = collectPlaneObstaclePolygons(plane);
    const obstaclePolygons = rawObstacles
      .map(hole => ensureClockwisePolygon(hole))
      .filter(hole => hole && hole.length >= 3);
    let triangleList = null;
    let usedHoleTriangulation = false;
    try {
      console.log("[NavMesh] Triangulation start", {
        planeId: plane?.id,
        name: plane?.name,
        polygon,
        polygonArea: polygonArea2D(polygon),
        obstacles: obstaclePolygons.map(hole => ({
          points: hole,
          area: polygonArea2D(hole)
        }))
      });
      triangleList = triangulatePolygonWithHoles(polygon, obstaclePolygons);
      usedHoleTriangulation = !!triangleList?.length;
    } catch (error) {
      console.error("[NavMesh] Triangulation error", {
        planeId: plane?.id,
        name: plane?.name,
        polygon,
        obstacles: obstaclePolygons,
        polygonArea: polygonArea2D(polygon),
        error
      });
      triangleList = null;
    }
    if (!triangleList || !triangleList.length) {
      console.warn("[NavMesh] Hole triangulation failed, using outer polygon only", {
        planeId: plane?.id,
        name: plane?.name,
        polygon,
        obstacles: obstaclePolygons
      });
      try {
        const fallbackPolygon = ensureCounterClockwisePolygon(basePolygon);
        triangleList = triangulatePolygon(fallbackPolygon);
        console.debug("[NavMesh] Fallback triangulation result", {
          planeId: plane?.id,
          fallbackTriangles: triangleList?.length || 0,
          fallbackPolygon
        });
      } catch (fallbackError) {
        console.error("[NavMesh] Outer triangulation error", {
          planeId: plane?.id,
          name: plane?.name,
          error: fallbackError
        });
        triangleList = [];
      }
      usedHoleTriangulation = false;
    }
    console.log("[NavMesh] Triangulate result", {
      planeId: plane?.id,
      triangles: triangleList?.length || 0,
      polygon,
      obstacles: obstaclePolygons,
      triangleList
    });
    const effectiveObstacles = usedHoleTriangulation ? [] : obstaclePolygons;
    if (!triangleList || !triangleList.length) {
      console.warn("[NavMesh] No triangles generated", {
        planeId: plane?.id,
        name: plane?.name,
        polygon,
        obstacles: obstaclePolygons,
        area: polygonArea2D(polygon)
      });
      return;
    }
    triangleList.forEach(tri => {
      const area = triangleArea2D(tri);
      if (area <= NAV_TRIANGLE_AREA_EPS) return;
      const centroid = {
        x: (tri[0].x + tri[1].x + tri[2].x) / 3,
        y: (tri[0].y + tri[1].y + tri[2].y) / 3
      };
      const navVertices = tri.map(pt => ({ x: pt.x, y: pt.y }));
      if (triangleIntersectsAnyHole(navVertices, effectiveObstacles, centroid)) {
        return;
      }
      const worldVertices = navVertices.map(pt => {
        const world = navPointToWorldOnPlane({ x: pt.x, y: pt.y }, plane, new THREE.Vector3());
        return world ? world.clone() : new THREE.Vector3();
      });
      const triEntry = {
        id: navMeshTriangles.length + 1,
        plane,
        vertices: navVertices,
        worldVertices,
        centroid,
        neighbors: []
      };
      navMeshTriangles.push(triEntry);
      const triGeometry = new THREE.BufferGeometry().setFromPoints([
        worldVertices[0],
        worldVertices[1],
        worldVertices[2],
        worldVertices[0]
      ]);
      const triMaterial = new THREE.LineBasicMaterial({
        color: 0x00ffea,
        transparent: true,
        opacity: 0.35,
        depthWrite: false,
        depthTest: false
      });
      const triLine = new THREE.Line(triGeometry, triMaterial);
      navMeshLines.add(triLine);
      const filledGeometry = new THREE.BufferGeometry().setFromPoints([
        worldVertices[0],
        worldVertices[1],
        worldVertices[2]
      ]);
      filledGeometry.setIndex([0, 1, 2]);
      const filledMaterial = new THREE.MeshBasicMaterial({
        color: 0x00ffea,
        transparent: true,
        opacity: 0.15,
        side: THREE.DoubleSide,
        depthWrite: false,
        depthTest: false
      });
      const triMesh = new THREE.Mesh(filledGeometry, filledMaterial);
      navMeshPolys.add(triMesh);
    });
  });
  console.log("[NavMesh] Debug objects summary", {
    lineSegments: navMeshLines.children.length,
    filledPolys: navMeshPolys.children.length
  });
  buildNavMeshAdjacency(navMeshTriangles);
  return navMeshTriangles;
}

function ensureCounterClockwisePolygon(points = []) {
  if (!points.length) return [];
  const area = polygonArea2D(points);
  if (area >= 0) {
    return points.map(pt => ({ x: pt.x, y: pt.y }));
  }
  const reversed = points.slice().reverse();
  return reversed.map(pt => ({ x: pt.x, y: pt.y }));
}

function ensureClockwisePolygon(points = []) {
  if (!points.length) return [];
  const area = polygonArea2D(points);
  if (area <= 0) {
    return points.map(pt => ({ x: pt.x, y: pt.y }));
  }
  const reversed = points.slice().reverse();
  return reversed.map(pt => ({ x: pt.x, y: pt.y }));
}

function triangulatePolygonWithHoles(outer = [], holes = []) {
  if (!outer?.length) return [];
  const contour = ensureCounterClockwisePolygon(outer).map(
    pt => new THREE.Vector2(pt.x, pt.y)
  );
  const holeVectors = [];
  const combined = contour.slice();
  holes
    .filter(hole => hole && hole.length >= 3)
    .forEach(hole => {
      const oriented = ensureClockwisePolygon(hole);
      const vectors = oriented.map(pt => new THREE.Vector2(pt.x, pt.y));
      holeVectors.push(vectors);
      vectors.forEach(vec => combined.push(vec));
    });
  const triangles = THREE.ShapeUtils.triangulateShape(contour, holeVectors);
  if (!triangles?.length) return [];
  const result = [];
  triangles.forEach(indexes => {
    if (!Array.isArray(indexes) || indexes.length !== 3) return;
    result.push(
      indexes.map(idx => ({ x: combined[idx].x, y: combined[idx].y }))
    );
  });
  return result;
}

function collectPlaneObstaclePolygons(plane) {
  const polygons = [];
  if (!Array.isArray(sceneObjects)) return polygons;
  const sceneId = activeSceneConfig?.id || "unknown";
  const log = getPathDebug();
  sceneObjects.forEach(object => {
    if (!object || object.planeId !== plane.id) return;
     if (object.hasCollision === false) return;
    if (!object.polygon || object.polygon.length < 3) return;
    const navPolygon = buildNavPolygonForObject(object);
    if (!navPolygon || navPolygon.length < 3) return;
    polygons.push(navPolygon.map(pt => ({ x: pt.x, y: pt.y })));
    log?.obstacles?.push({
      scene: sceneId,
      planeId: plane.id,
      objectId: object.id
    });
  });
  return polygons;
}

function pointInsideAnyPolygon(polygons = [], x, y) {
  if (!polygons?.length) return false;
  for (let i = 0; i < polygons.length; i++) {
    const poly = polygons[i];
    if (!poly || poly.length < 3) continue;
    if (pointInPolygon2D(poly, x, y)) return true;
  }
  return false;
}

function distancePointToPolygonEdges2D(polygon = [], x, y) {
  if (!polygon?.length) return Infinity;
  let best = Infinity;
  const point = { x, y };
  for (let i = 0; i < polygon.length; i++) {
    const a = polygon[i];
    const b = polygon[(i + 1) % polygon.length];
    const distSq = distanceSqPointToSegment2D(point, a, b);
    if (distSq < best) {
      best = distSq;
    }
  }
  return Math.sqrt(best);
}

function isPointBlockedByObstacles(obstacles = [], x, y, margin = 0) {
  if (!obstacles?.length) return false;
  for (let i = 0; i < obstacles.length; i++) {
    const poly = obstacles[i];
    if (!poly || poly.length < 3) continue;
    if (pointInPolygon2D(poly, x, y)) return true;
    if (margin > 0) {
      const dist = distancePointToPolygonEdges2D(poly, x, y);
      if (dist <= margin) return true;
    }
  }
  return false;
}

function ensurePlaneNavGrid(plane, margin = NAV_GRID_OBSTACLE_MARGIN) {
  if (!plane || !plane.polygon?.length) return null;
  const key = `${plane.id}|${margin}`;
  const cached = planeNavGrids.get(key);
  if (cached && cached.buildId === navMeshBuildId) {
    return cached;
  }
  const grid = buildPlaneNavGrid(plane, margin);
  if (grid) {
    grid.buildId = navMeshBuildId;
    planeNavGrids.set(key, grid);
  }
  return grid;
}

function buildPlaneNavGrid(plane, margin = NAV_GRID_OBSTACLE_MARGIN) {
  const navPolygon = buildNavPolygonForPlane(plane);
  if (!navPolygon.length) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  navPolygon.forEach(pt => {
    if (!pt) return;
    if (pt.x < minX) minX = pt.x;
    if (pt.y < minY) minY = pt.y;
    if (pt.x > maxX) maxX = pt.x;
    if (pt.y > maxY) maxY = pt.y;
  });
  if (!Number.isFinite(minX) || !Number.isFinite(minY) || !Number.isFinite(maxX) || !Number.isFinite(maxY)) {
    return null;
  }
  const cellSize = Number.isFinite(plane.navGridCellSize) && plane.navGridCellSize > 2 ? plane.navGridCellSize : NAV_GRID_CELL_SIZE;
  const width = Math.max(cellSize, maxX - minX);
  const height = Math.max(cellSize, maxY - minY);
  const cols = Math.max(1, Math.ceil(width / cellSize));
  const rows = Math.max(1, Math.ceil(height / cellSize));
  const cells = new Uint8Array(cols * rows);
  const obstacles = collectPlaneObstaclePolygons(plane);
  const obstacleMargin =
    Number.isFinite(margin) && margin >= 0 ? margin : NAV_GRID_OBSTACLE_MARGIN;
  let walkableCount = 0;
  for (let row = 0; row < rows; row++) {
    const centerY = minY + (row + 0.5) * cellSize;
    for (let col = 0; col < cols; col++) {
      const centerX = minX + (col + 0.5) * cellSize;
      if (!pointInPolygon2D(navPolygon, centerX, centerY)) continue;
      if (isPointBlockedByObstacles(obstacles, centerX, centerY, obstacleMargin)) continue;
      cells[row * cols + col] = 1;
      walkableCount++;
    }
  }
  return {
    planeId: plane.id,
    buildId: navMeshBuildId,
    margin: obstacleMargin,
    cols,
    rows,
    minX,
    minY,
    cellSize,
    cells,
    walkableCount
  };
}

function resolveNavPointToGridCell(grid, point) {
  if (!grid || !point) return null;
  const col = Math.floor((point.x - grid.minX) / grid.cellSize);
  const row = Math.floor((point.y - grid.minY) / grid.cellSize);
  if (col < 0 || col >= grid.cols || row < 0 || row >= grid.rows) return null;
  return { col, row };
}

function isGridCellWalkable(grid, col, row) {
  if (!grid) return false;
  if (col < 0 || col >= grid.cols || row < 0 || row >= grid.rows) return false;
  return grid.cells[row * grid.cols + col] === 1;
}

function findNearestWalkableCell(grid, point) {
  if (!grid || !point) return null;
  let col = Math.floor((point.x - grid.minX) / grid.cellSize);
  let row = Math.floor((point.y - grid.minY) / grid.cellSize);
  col = THREE.MathUtils.clamp(col, 0, grid.cols - 1);
  row = THREE.MathUtils.clamp(row, 0, grid.rows - 1);
  const visited = new Uint8Array(grid.cols * grid.rows);
  const queue = [];
  queue.push({ col, row });
  visited[row * grid.cols + col] = 1;
  while (queue.length) {
    const cell = queue.shift();
    if (isGridCellWalkable(grid, cell.col, cell.row)) {
      return cell;
    }
    const neighbors = [
      { col: cell.col + 1, row: cell.row },
      { col: cell.col - 1, row: cell.row },
      { col: cell.col, row: cell.row + 1 },
      { col: cell.col, row: cell.row - 1 }
    ];
    neighbors.forEach(nb => {
      if (nb.col < 0 || nb.col >= grid.cols || nb.row < 0 || nb.row >= grid.rows) return;
      const idx = nb.row * grid.cols + nb.col;
      if (visited[idx]) return;
      visited[idx] = 1;
      queue.push(nb);
    });
  }
  return null;
}

function gridManhattan(colA, rowA, colB, rowB) {
  return Math.abs(colA - colB) + Math.abs(rowA - rowB);
}

function reconstructGridPath(cameFrom, cols, startIdx, goalIdx) {
  const path = [];
  let current = goalIdx;
  const guardLimit = cameFrom.length * 2;
  let guard = 0;
  while (current >= 0 && guard < guardLimit) {
    guard++;
    const row = Math.floor(current / cols);
    const col = current - row * cols;
    path.push({ col, row });
    if (current === startIdx) break;
    current = cameFrom[current];
  }
  path.reverse();
  return path;
}

function runGridAStar(grid, startCell, goalCell) {
  if (!grid || !startCell || !goalCell) return null;
  const cols = grid.cols;
  const rows = grid.rows;
  const startIdx = startCell.row * cols + startCell.col;
  const goalIdx = goalCell.row * cols + goalCell.col;
  const totalCells = cols * rows;
  const gScore = new Float32Array(totalCells);
  const fScore = new Float32Array(totalCells);
  const cameFrom = new Int32Array(totalCells);
  const openFlags = new Uint8Array(totalCells);
  const closed = new Uint8Array(totalCells);
  for (let i = 0; i < totalCells; i++) {
    gScore[i] = Infinity;
    fScore[i] = Infinity;
    cameFrom[i] = -1;
  }
  gScore[startIdx] = 0;
  fScore[startIdx] = gridManhattan(startCell.col, startCell.row, goalCell.col, goalCell.row);
  const open = [startIdx];
  openFlags[startIdx] = 1;
  const neighbors = [
    { col: 1, row: 0 },
    { col: -1, row: 0 },
    { col: 0, row: 1 },
    { col: 0, row: -1 }
  ];
  while (open.length) {
    let bestIndex = 0;
    for (let i = 1; i < open.length; i++) {
      if (fScore[open[i]] < fScore[open[bestIndex]]) {
        bestIndex = i;
      }
    }
    const currentIdx = open.splice(bestIndex, 1)[0];
    openFlags[currentIdx] = 0;
    if (currentIdx === goalIdx) {
      return reconstructGridPath(cameFrom, cols, startIdx, goalIdx);
    }
    if (closed[currentIdx]) continue;
    closed[currentIdx] = 1;
    const currentRow = Math.floor(currentIdx / cols);
    const currentCol = currentIdx - currentRow * cols;
    for (let i = 0; i < neighbors.length; i++) {
      const nbCol = currentCol + neighbors[i].col;
      const nbRow = currentRow + neighbors[i].row;
      if (!isGridCellWalkable(grid, nbCol, nbRow)) continue;
      const neighborIdx = nbRow * cols + nbCol;
      if (closed[neighborIdx]) continue;
      const tentativeG = gScore[currentIdx] + 1;
      if (tentativeG >= gScore[neighborIdx]) continue;
      cameFrom[neighborIdx] = currentIdx;
      gScore[neighborIdx] = tentativeG;
      fScore[neighborIdx] = tentativeG + gridManhattan(nbCol, nbRow, goalCell.col, goalCell.row);
      if (!openFlags[neighborIdx]) {
        open.push(neighborIdx);
        openFlags[neighborIdx] = 1;
      }
    }
  }
  return null;
}

function gridCellToNavPoint(grid, cell, plane) {
  if (!grid || !cell) return null;
  let x = grid.minX + (cell.col + 0.5) * grid.cellSize;
  let y = grid.minY + (cell.row + 0.5) * grid.cellSize;
  if (plane?.polygon?.length) {
    const snapped = { x, y };
    clampPointToPolygon(plane, snapped);
    x = snapped.x;
    y = snapped.y;
  }
  return { x, y, plane };
}

function computePlaneGridPath(plane, startPoint, endPoint, options = {}) {
  if (!plane || !startPoint || !endPoint) return null;
  const baseMargin =
    Number.isFinite(plane.navObstacleMargin) && plane.navObstacleMargin >= 0
      ? plane.navObstacleMargin
      : NAV_GRID_OBSTACLE_MARGIN;
  const attempts = [];
  let margin = baseMargin;
  const visitedMargins = new Set();
  while (margin >= 0 && !visitedMargins.has(margin)) {
    attempts.push(margin);
    visitedMargins.add(margin);
    if (margin === 0) break;
    margin = margin > 1 ? Math.max(0, Math.floor(margin / 2)) : 0;
  }
  for (let i = 0; i < attempts.length; i++) {
    const grid = ensurePlaneNavGrid(plane, attempts[i]);
    if (!grid || !grid.walkableCount) continue;
    let startCell = resolveNavPointToGridCell(grid, startPoint);
    if (!startCell || !isGridCellWalkable(grid, startCell.col, startCell.row)) {
      startCell = findNearestWalkableCell(grid, startPoint);
    }
    let goalCell = resolveNavPointToGridCell(grid, endPoint);
    if (!goalCell || !isGridCellWalkable(grid, goalCell.col, goalCell.row)) {
      goalCell = findNearestWalkableCell(grid, endPoint);
    }
    if (!startCell || !goalCell) continue;
    const cellPath = runGridAStar(grid, startCell, goalCell);
    if (!cellPath || cellPath.length < 2) continue;
    const navPoints = cellPath.map(cell => gridCellToNavPoint(grid, cell, plane));
    if (!navPoints.length) continue;
    if (options.keepStart) {
      navPoints[0] = { x: startPoint.x, y: startPoint.y, plane };
    }
    if (options.keepEnd) {
      navPoints[navPoints.length - 1] = { x: endPoint.x, y: endPoint.y, plane };
    }
    return navPoints;
  }
  return null;
}

function triangleIntersectsAnyHole(triangleVerts = [], holes = [], centroid = null) {
  if (!holes?.length) return false;
  for (let i = 0; i < holes.length; i++) {
    const hole = holes[i];
    if (!hole || hole.length < 3) continue;
    if (triangleVerts.some(v => pointInPolygon2D(hole, v.x, v.y))) {
      return true;
    }
    if (hole.some(pt => pointInTriangle2D(pt, triangleVerts[0], triangleVerts[1], triangleVerts[2]))) {
      return true;
    }
    if (centroid && pointInPolygon2D(hole, centroid.x, centroid.y)) {
      return true;
    }
    if (triHoleEdgesIntersect(triangleVerts, hole)) {
      return true;
    }
  }
  return false;
}

function triHoleEdgesIntersect(triangleVerts = [], hole = []) {
  for (let i = 0; i < triangleVerts.length; i++) {
    const a1 = triangleVerts[i];
    const a2 = triangleVerts[(i + 1) % triangleVerts.length];
    for (let j = 0; j < hole.length; j++) {
      const b1 = hole[j];
      const b2 = hole[(j + 1) % hole.length];
      if (segmentsIntersect2D(a1, a2, b1, b2)) {
        return true;
      }
    }
  }
  return false;
}

function segmentsIntersect2D(a1, a2, b1, b2) {
  const d1 = direction2D(b1, b2, a1);
  const d2 = direction2D(b1, b2, a2);
  const d3 = direction2D(a1, a2, b1);
  const d4 = direction2D(a1, a2, b2);
  if (((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0))) {
    return true;
  }
  if (d1 === 0 && onSegment2D(b1, b2, a1)) return true;
  if (d2 === 0 && onSegment2D(b1, b2, a2)) return true;
  if (d3 === 0 && onSegment2D(a1, a2, b1)) return true;
  if (d4 === 0 && onSegment2D(a1, a2, b2)) return true;
  return false;
}

function direction2D(a, b, c) {
  return (c.x - a.x) * (b.y - a.y) - (c.y - a.y) * (b.x - a.x);
}

function onSegment2D(a, b, c) {
  return (
    Math.min(a.x, b.x) - NAV_POINT_TOLERANCE <= c.x &&
    c.x <= Math.max(a.x, b.x) + NAV_POINT_TOLERANCE &&
    Math.min(a.y, b.y) - NAV_POINT_TOLERANCE <= c.y &&
    c.y <= Math.max(a.y, b.y) + NAV_POINT_TOLERANCE
  );
}

function triangulatePolygon(points = []) {
  if (!points || points.length < 3) return [];
  const pts = points.map(pt => ({ x: pt.x, y: pt.y }));
  const triangles = [];
  const orientation = polygonArea2D(pts) >= 0 ? 1 : -1;
  if (orientation < 0) pts.reverse();
  const indices = pts.map((_, index) => index);
  let guard = 0;
  while (indices.length > 3 && guard < 10000) {
    guard++;
    let earFound = false;
    for (let i = 0; i < indices.length; i++) {
      const prevIndex = indices[(i - 1 + indices.length) % indices.length];
      const currIndex = indices[i];
      const nextIndex = indices[(i + 1) % indices.length];
      const prev = pts[prevIndex];
      const curr = pts[currIndex];
      const next = pts[nextIndex];
      if (!isConvex(prev, curr, next)) continue;
      if (containsAnyPoint(prevIndex, currIndex, nextIndex, pts, indices)) continue;
      triangles.push([
        { x: prev.x, y: prev.y },
        { x: curr.x, y: curr.y },
        { x: next.x, y: next.y }
      ]);
      indices.splice(i, 1);
      earFound = true;
      break;
    }
    if (!earFound) break;
  }
  if (indices.length === 3) {
    triangles.push(indices.map(idx => ({ x: pts[idx].x, y: pts[idx].y })));
  }
  return triangles;
}

function polygonArea2D(points = []) {
  let sum = 0;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const xi = points[i].x;
    const yi = points[i].y;
    const xj = points[j].x;
    const yj = points[j].y;
    sum += (xj * yi - xi * yj);
  }
  return sum * 0.5;
}

function isConvex(a, b, c) {
  return triarea2(a, b, c) > 0;
}

function containsAnyPoint(prevIndex, currIndex, nextIndex, pts, indices) {
  for (let i = 0; i < indices.length; i++) {
    const idx = indices[i];
    if (idx === prevIndex || idx === currIndex || idx === nextIndex) continue;
    if (pointInTriangle2D(pts[idx], pts[prevIndex], pts[currIndex], pts[nextIndex])) {
      return true;
    }
  }
  return false;
}

function triangleArea2D(tri) {
  if (!tri || tri.length !== 3) return 0;
  return Math.abs(triarea2(tri[0], tri[1], tri[2])) * 0.5;
}

function buildNavMeshAdjacency(triangles = []) {
  triangles.forEach(tri => {
    tri.neighbors = [];
  });
  for (let i = 0; i < triangles.length; i++) {
    const triA = triangles[i];
    for (let j = i + 1; j < triangles.length; j++) {
      const triB = triangles[j];
      const portal = detectTrianglePortal(triA, triB);
      if (!portal) continue;
      triA.neighbors.push({ triangle: triB, portal: portal.fromA });
      triB.neighbors.push({ triangle: triA, portal: portal.fromB });
    }
  }
}

function detectTrianglePortal(triA, triB) {
  if (!triA || !triB) return null;
  const edgesA = getTriangleEdges(triA);
  const edgesB = getTriangleEdges(triB);
  for (let i = 0; i < edgesA.length; i++) {
    for (let j = 0; j < edgesB.length; j++) {
      if (edgesMatch(edgesA[i], edgesB[j])) {
        return {
          fromA: [
            { x: edgesA[i].navStart.x, y: edgesA[i].navStart.y },
            { x: edgesA[i].navEnd.x, y: edgesA[i].navEnd.y }
          ],
          fromB: [
            { x: edgesB[j].navEnd.x, y: edgesB[j].navEnd.y },
            { x: edgesB[j].navStart.x, y: edgesB[j].navStart.y }
          ]
        };
      }
    }
  }
  return null;
}

function getTriangleEdges(tri) {
  const edges = [];
  const navVerts = tri.vertices || [];
  const worldVerts = tri.worldVertices || [];
  for (let i = 0; i < navVerts.length; i++) {
    const navStart = navVerts[i];
    const navEnd = navVerts[(i + 1) % navVerts.length];
    const worldStart = worldVerts[i];
    const worldEnd = worldVerts[(i + 1) % worldVerts.length];
    edges.push({
      navStart,
      navEnd,
      worldStart,
      worldEnd
    });
  }
  return edges;
}

function edgesMatch(edgeA, edgeB) {
  if (!edgeA || !edgeB) return false;
  if (!edgeA.worldStart || !edgeA.worldEnd || !edgeB.worldStart || !edgeB.worldEnd) return false;
  const direct =
    pointsClose3D(edgeA.worldStart, edgeB.worldEnd) && pointsClose3D(edgeA.worldEnd, edgeB.worldStart);
  const sameDir =
    pointsClose3D(edgeA.worldStart, edgeB.worldStart) && pointsClose3D(edgeA.worldEnd, edgeB.worldEnd);
  return direct || sameDir;
}

function pointsClose3D(a, b, tolerance = NAV_PORTAL_WORLD_TOLERANCE) {
  if (!a || !b) return false;
  return (
    Math.abs(a.x - b.x) <= tolerance &&
    Math.abs(a.y - b.y) <= tolerance &&
    Math.abs(a.z - b.z) <= tolerance
  );
}

function ensureNavMeshBuilt() {
  if (!NAV_MESH_ENABLED) {
    if (navMeshTriangles.length) {
      navMeshTriangles.length = 0;
    }
    navMeshDirty = false;
    return navMeshTriangles;
  }
  if (navMeshDirty || !navMeshTriangles.length) {
    buildRunNavigationMesh();
  }
  return navMeshTriangles;
}

function findTriangleContainingPoint(point, preferredPlane = null) {
  if (!point) return null;
  const triangles = ensureNavMeshBuilt();
  if (!triangles.length) return null;
  const directPreferred = findTriangleInCollection(point, triangles, preferredPlane, false);
  if (directPreferred) return directPreferred;
  const fallbackPreferred = findTriangleInCollection(point, triangles, preferredPlane, true);
  if (fallbackPreferred) return fallbackPreferred;
  return findTriangleInCollection(point, triangles, null, true);
}

function findTriangleInCollection(point, triangles, plane = null, allowNearest = false) {
  let best = null;
  let bestDistSq = Infinity;
  for (let i = 0; i < triangles.length; i++) {
    const tri = triangles[i];
    if (plane && tri.plane !== plane) continue;
    if (pointInTriangle2D(point, tri.vertices[0], tri.vertices[1], tri.vertices[2])) {
      return tri;
    }
    if (!allowNearest) continue;
    const distSq = distanceSqPointToPolygon2D(point, tri.vertices);
    if (distSq < bestDistSq) {
      bestDistSq = distSq;
      best = tri;
    }
  }
  if (allowNearest && best && bestDistSq <= 4) {
    return best;
  }
  return null;
}

function pointInTriangle2D(point, a, b, c) {
  const ax = a.x;
  const ay = a.y;
  const bx = b.x;
  const by = b.y;
  const cx = c.x;
  const cy = c.y;
  const v0x = cx - ax;
  const v0y = cy - ay;
  const v1x = bx - ax;
  const v1y = by - ay;
  const v2x = point.x - ax;
  const v2y = point.y - ay;
  const dot00 = v0x * v0x + v0y * v0y;
  const dot01 = v0x * v1x + v0y * v1y;
  const dot02 = v0x * v2x + v0y * v2y;
  const dot11 = v1x * v1x + v1y * v1y;
  const dot12 = v1x * v2x + v1y * v2y;
  const denom = dot00 * dot11 - dot01 * dot01;
  if (Math.abs(denom) <= NAV_POINT_TOLERANCE) return false;
  const invDenom = 1 / denom;
  const u = (dot11 * dot02 - dot01 * dot12) * invDenom;
  const v = (dot00 * dot12 - dot01 * dot02) * invDenom;
  return u >= -NAV_POINT_TOLERANCE && v >= -NAV_POINT_TOLERANCE && u + v <= 1 + NAV_POINT_TOLERANCE;
}

function triarea2(a, b, c) {
  return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
}

function distanceSqPointToSegment2D(point, a, b) {
  const vx = b.x - a.x;
  const vy = b.y - a.y;
  const wx = point.x - a.x;
  const wy = point.y - a.y;
  const denom = vx * vx + vy * vy;
  let t = denom === 0 ? 0 : (wx * vx + wy * vy) / denom;
  t = THREE.MathUtils.clamp(t, 0, 1);
  const projX = a.x + vx * t;
  const projY = a.y + vy * t;
  const dx = point.x - projX;
  const dy = point.y - projY;
  return dx * dx + dy * dy;
}

function projectPointOntoSegment2D(point, a, b) {
  const vx = b.x - a.x;
  const vy = b.y - a.y;
  const wx = point.x - a.x;
  const wy = point.y - a.y;
  const denom = vx * vx + vy * vy;
  if (denom <= 1e-6) {
    return { x: a.x, y: a.y };
  }
  let t = (wx * vx + wy * vy) / denom;
  t = THREE.MathUtils.clamp(t, 0, 1);
  return {
    x: a.x + vx * t,
    y: a.y + vy * t
  };
}

function distanceSqPointToPolygon2D(point, polygon = []) {
  if (!polygon.length) return Infinity;
  let best = Infinity;
  for (let i = 0; i < polygon.length; i++) {
    const a = polygon[i];
    const b = polygon[(i + 1) % polygon.length];
    const distSq = distanceSqPointToSegment2D(point, a, b);
    if (distSq < best) best = distSq;
  }
  return best;
}

function enforceSteepSegmentPath(points, segment) {
  if (!Array.isArray(points) || !points.length || !segment?.plane) return points;
  if (!isSteepLimitedPlane(segment.plane)) return points;
  if (points.length === 1) {
    points[0].plane = segment.plane;
    return points;
  }
  const anchorX = Number.isFinite(segment.startPoint?.x) ? segment.startPoint.x : points[0].x || 0;
  const enforced = points.map((pt, index) => {
    const next = {
      x: index === points.length - 1 ? pt.x : anchorX,
      y: pt.y,
      plane: segment.plane
    };
    return next;
  });
  if (
    enforced.length >= 2 &&
    Math.abs(enforced[enforced.length - 1].x - anchorX) > NAV_POINT_TOLERANCE
  ) {
    const exitPoint = enforced[enforced.length - 1];
    enforced.splice(enforced.length - 1, 0, {
      x: anchorX,
      y: exitPoint.y,
      plane: segment.plane
    });
  }
  enforced[0].x = anchorX;
  return enforced;
}

function pathIntersectsObstacles(points, obstacles = []) {
  if (!points?.length || !obstacles?.length) return false;
  for (let i = 0; i < points.length; i++) {
    const pt = points[i];
    for (let j = 0; j < obstacles.length; j++) {
      if (pointInPolygon2D(obstacles[j], pt.x, pt.y)) {
        return true;
      }
    }
  }
  for (let idx = 0; idx < points.length - 1; idx++) {
    const a = points[idx];
    const b = points[idx + 1];
    for (let o = 0; o < obstacles.length; o++) {
      const poly = obstacles[o];
      for (let k = 0; k < poly.length; k++) {
        const edgeStart = poly[k];
        const edgeEnd = poly[(k + 1) % poly.length];
        if (segmentsIntersect2D(a, b, edgeStart, edgeEnd)) {
          return true;
        }
      }
    }
  }
  return false;
}

function enforceObstacleSafePath(points, segment, keepStart, keepEnd) {
  if (!Array.isArray(points) || !points.length || !segment?.plane) return points;
  const obstacles = collectPlaneObstaclePolygons(segment.plane);
  if (!obstacles?.length) return points;
  if (!pathIntersectsObstacles(points, obstacles)) return points;
  const gridPath = computePlaneGridPath(
    segment.plane,
    { x: segment.startPoint.x, y: segment.startPoint.y },
    { x: segment.endPoint.x, y: segment.endPoint.y },
    { keepStart, keepEnd }
  );
  if (gridPath && gridPath.length >= 2) {
    return gridPath;
  }
  logNavFallback("grid_failed_collision", { planeId: segment.plane?.id || null });
  return points;
}

function computeNavPath(startPoint, targetPoint, options = {}) {
  const debugInfo = getPathDebug();
  debugInfo.obstacles.length = 0;
  debugInfo.fallbacks.length = 0;
  const safeStart = {
    x: Number.isFinite(startPoint?.x) ? startPoint.x : 0,
    y: Number.isFinite(startPoint?.y) ? startPoint.y : 0
  };
  const safeTarget = {
    x: Number.isFinite(targetPoint?.x) ? targetPoint.x : safeStart.x,
    y: Number.isFinite(targetPoint?.y) ? targetPoint.y : safeStart.y
  };
  const planeHints = {
    startPlane: options.startPlane || null,
    targetPlane: options.targetPlane || null
  };
  if (planeHints.startPlane) {
    clampNavPointToWalkable(planeHints.startPlane, safeStart);
  }
  if (planeHints.targetPlane) {
    clampNavPointToWalkable(planeHints.targetPlane, safeTarget);
  }
  if (!NAV_MESH_ENABLED) {
    logNavFallback("navmesh_disabled");
    return makeNavFailureResult("Navmesh désactivé.");
  }
  const triangles = ensureNavMeshBuilt();
  if (!triangles.length) {
    logNavFallback("navmesh_empty");
    return makeNavFailureResult("Navmesh indisponible.");
  }
  const startTri = findTriangleContainingPoint(safeStart, planeHints.startPlane || null);
  const goalTri = findTriangleContainingPoint(safeTarget, planeHints.targetPlane || null);
  if (startTri && !planeHints.startPlane) planeHints.startPlane = startTri.plane;
  if (goalTri && !planeHints.targetPlane) planeHints.targetPlane = goalTri.plane;
  if (!startTri || !goalTri) {
    logNavFallback("triangle_missing", {
      hasStart: !!startTri,
      hasGoal: !!goalTri
    });
    return makeNavFailureResult("Zones walkable introuvables.");
  }
  let trianglePath;
  if (startTri === goalTri) {
    logNavFallback("same_triangle", { planeId: startTri.plane?.id || null });
    trianglePath = [startTri];
  } else {
    trianglePath = findTrianglePath(startTri, goalTri, safeTarget);
  }
  if (!trianglePath || !trianglePath.length) {
    logNavFallback("no_triangle_path", {
      startPlane: startTri.plane?.id || null,
      goalPlane: goalTri.plane?.id || null
    });
    return makeNavFailureResult("Pas de liaison navmesh.");
  }
  const segmented = splitTrianglePathByPlane(trianglePath, safeStart, safeTarget);
  if (!segmented || !segmented.length) {
    logNavFallback("segment_split_failed");
    return makeNavFailureResult("Segments navmesh invalides.");
  }
  const combinedPath = [];
  for (let i = 0; i < segmented.length; i++) {
    const segment = segmented[i];
    if (!segment?.startPoint || !segment?.endPoint || !segment.triangles?.length) {
      logNavFallback("segment_invalid", { index: i, planeId: segment?.plane?.id || null });
      return makeNavFailureResult("Segment navmesh incomplet.");
    }
    const portals = buildPortalSequence(segment.triangles);
    const segmentPath = stringPull(portals || [], segment.startPoint, segment.endPoint);
    if (!segmentPath || !segmentPath.length) {
      logNavFallback("stringpull_failed", { planeId: segment.plane?.id || null, index: i });
      return makeNavFailureResult("Chemin de segment invalide.");
    }
    let enriched = segmentPath.map(pt => ({
      x: pt.x,
      y: pt.y,
      plane: segment.plane
    }));
    if (FORCE_ORTHOGONAL_AUTO_PATH) {
      const gridPath = computePlaneGridPath(segment.plane, segment.startPoint, segment.endPoint, {
        keepStart: i === 0,
        keepEnd: i === segmented.length - 1
      });
      if (gridPath && gridPath.length >= 2) {
        enriched = gridPath;
      } else {
        window.__pathDebug?.fallbacks?.push({
          reason: "grid_failed",
          planeId: segment.plane?.id || null,
          segmentIndex: i
        });
      }
    }
    enriched = enforceSteepSegmentPath(enriched, segment);
    enriched = enforceObstacleSafePath(
      enriched,
      segment,
      i === 0,
      i === segmented.length - 1
    );
    if (combinedPath.length && enriched.length) {
      const lastCombined = combinedPath[combinedPath.length - 1];
      if (
        lastCombined &&
        Math.abs(lastCombined.x - enriched[0].x) <= NAV_POINT_TOLERANCE &&
        Math.abs(lastCombined.y - enriched[0].y) <= NAV_POINT_TOLERANCE
      ) {
        combinedPath.push(...enriched.slice(1));
      } else {
        combinedPath.push(...enriched);
      }
    } else {
      combinedPath.push(...enriched);
    }
  }
  if (combinedPath.length < 2) {
    logNavFallback("combined_path_short");
    return makeNavFailureResult("Chemin combiné insuffisant.");
  }
  return {
    points: combinedPath,
    meta: {
      usedNavMesh: true,
      status: "Chemin navmesh calculé."
    }
  };
}

function midpoint2D(a, b) {
  if (!a || !b) return null;
  return {
    x: (a.x + b.x) * 0.5,
    y: (a.y + b.y) * 0.5
  };
}

function splitTrianglePathByPlane(trianglePath, startPoint, endPoint) {
  if (!trianglePath?.length) return null;
  const safeStart = {
    x: startPoint?.x ?? 0,
    y: startPoint?.y ?? 0
  };
  const safeEnd = {
    x: endPoint?.x ?? 0,
    y: endPoint?.y ?? 0
  };
  const segments = [];
  let currentSegment = {
    plane: trianglePath[0].plane,
    triangles: [trianglePath[0]],
    startPoint: { x: safeStart.x, y: safeStart.y }
  };
  for (let i = 0; i < trianglePath.length - 1; i++) {
    const tri = trianglePath[i];
    const next = trianglePath[i + 1];
    const forwardLink = tri.neighbors.find(entry => entry.triangle === next);
    const backwardLink = next.neighbors.find(entry => entry.triangle === tri);
    if (!forwardLink || !backwardLink) {
      return null;
    }
    if (tri.plane === next.plane) {
      currentSegment.triangles.push(next);
      continue;
    }
    const exitPoint = midpoint2D(forwardLink.portal?.[0], forwardLink.portal?.[1]);
    const entryPoint = midpoint2D(backwardLink.portal?.[0], backwardLink.portal?.[1]);
    if (!exitPoint || !entryPoint) {
      return null;
    }
    currentSegment.endPoint = exitPoint;
    segments.push(currentSegment);
    currentSegment = {
      plane: next.plane,
      triangles: [next],
      startPoint: entryPoint
    };
  }
  if (!currentSegment.endPoint) {
    currentSegment.endPoint = { x: safeEnd.x, y: safeEnd.y };
  }
  segments.push(currentSegment);
  return segments;
}

function findTrianglePath(startTri, goalTri, targetPoint) {
  const open = [];
  const cameFrom = new Map();
  const gScore = new Map();
  const startId = startTri.id;
  const goalId = goalTri.id;
  gScore.set(startId, 0);
  open.push({
    tri: startTri,
    f: distance2D(startTri.centroid, targetPoint)
  });
  const visited = new Set();
  while (open.length) {
    open.sort((a, b) => a.f - b.f);
    const current = open.shift();
    const tri = current.tri;
    if (tri.id === goalId) {
      return reconstructTrianglePath(goalTri, cameFrom, startTri);
    }
    visited.add(tri.id);
    tri.neighbors.forEach(entry => {
      const neighbor = entry.triangle;
      if (!neighbor) return;
      if (visited.has(neighbor.id)) return;
      const tentativeG = (gScore.get(tri.id) ?? Infinity) + distance2D(tri.centroid, neighbor.centroid);
      if (tentativeG >= (gScore.get(neighbor.id) ?? Infinity)) return;
      cameFrom.set(neighbor.id, tri.id);
      gScore.set(neighbor.id, tentativeG);
      const heuristic = distance2D(neighbor.centroid, targetPoint);
      const existing = open.find(entryOpen => entryOpen.tri.id === neighbor.id);
      const fScore = tentativeG + heuristic;
      if (existing) {
        existing.f = fScore;
      } else {
        open.push({ tri: neighbor, f: fScore });
      }
    });
  }
  return null;
}

function reconstructTrianglePath(goalTri, cameFrom, startTri) {
  const path = [goalTri];
  let currentId = goalTri.id;
  while (cameFrom.has(currentId)) {
    const prevId = cameFrom.get(currentId);
    const prevTri = navMeshTriangles.find(tri => tri.id === prevId);
    if (!prevTri) break;
    path.push(prevTri);
    currentId = prevId;
  }
  if (!path.includes(startTri)) {
    path.push(startTri);
  }
  path.reverse();
  return path;
}

function buildPortalSequence(trianglePath = []) {
  const portals = [];
  for (let i = 0; i < trianglePath.length - 1; i++) {
    const tri = trianglePath[i];
    const next = trianglePath[i + 1];
    const link = tri.neighbors.find(entry => entry.triangle === next);
    if (!link || !link.portal) return null;
    portals.push({
      left: { x: link.portal[0].x, y: link.portal[0].y },
      right: { x: link.portal[1].x, y: link.portal[1].y }
    });
  }
  return portals;
}

function stringPull(portals = [], startPoint, endPoint) {
  if (!portals.length) {
    return [
      { x: startPoint.x, y: startPoint.y },
      { x: endPoint.x, y: endPoint.y }
    ];
  }
  const path = [];
  let apex = { x: startPoint.x, y: startPoint.y };
  let left = { x: startPoint.x, y: startPoint.y };
  let right = { x: startPoint.x, y: startPoint.y };
  let leftIndex = 0;
  let rightIndex = 0;
  path.push({ x: startPoint.x, y: startPoint.y });
  const portalSequence = portals.slice();
  portalSequence.push({ left: { x: endPoint.x, y: endPoint.y }, right: { x: endPoint.x, y: endPoint.y } });
  for (let i = 0; i < portalSequence.length; i++) {
    const current = portalSequence[i];
    const pLeft = current.left;
    const pRight = current.right;
    if (!pointsEqual(pRight, right)) {
      if (triarea2(apex, right, pRight) <= 0) {
        if (pointsEqual(apex, right) || triarea2(apex, left, pRight) > 0) {
          right = { x: pRight.x, y: pRight.y };
          rightIndex = i;
        } else {
          apex = { x: left.x, y: left.y };
          path.push({ x: apex.x, y: apex.y });
          right = { x: apex.x, y: apex.y };
          left = { x: apex.x, y: apex.y };
          rightIndex = leftIndex = i;
          continue;
        }
      }
    }
    if (!pointsEqual(pLeft, left)) {
      if (triarea2(apex, left, pLeft) >= 0) {
        if (pointsEqual(apex, left) || triarea2(apex, right, pLeft) < 0) {
          left = { x: pLeft.x, y: pLeft.y };
          leftIndex = i;
        } else {
          apex = { x: right.x, y: right.y };
          path.push({ x: apex.x, y: apex.y });
          right = { x: apex.x, y: apex.y };
          left = { x: apex.x, y: apex.y };
          rightIndex = leftIndex = i;
          continue;
        }
      }
    }
  }
  if (!pointsEqual(path[path.length - 1], endPoint)) {
    path.push({ x: endPoint.x, y: endPoint.y });
  }
  return path;
}

function pointsEqual(a, b) {
  if (!a || !b) return false;
  return Math.abs(a.x - b.x) <= NAV_POINT_TOLERANCE && Math.abs(a.y - b.y) <= NAV_POINT_TOLERANCE;
}

function distance2D(a, b) {
  return Math.hypot((a?.x || 0) - (b?.x || 0), (a?.y || 0) - (b?.y || 0));
}

function findPlaneForNavPoint(point, preferredPlane = null) {
  const tri = findTriangleContainingPoint(point, preferredPlane);
  return tri ? tri.plane : null;
}

function prepareRunPathNodes(points) {
  if (!Array.isArray(points) || !points.length) return [];
  const nodes = [];
  let lastPlane = runPlane || null;
  points.forEach(point => {
    if (!point) return;
    const explicitPlane = point.plane || null;
    let plane = explicitPlane;
    if (!plane) {
      plane = findPlaneForNavPoint(point, lastPlane) || findPlaneForNavPoint(point, null);
    }
    let localX = point.x;
    let localY = point.y;
    let worldPoint;
    if (plane) {
      localX = point.x;
      localY = point.y;
      worldPoint = planeLocalToWorldPoint(plane, { x: localX, y: localY }, new THREE.Vector3());
      lastPlane = plane;
    } else {
      worldPoint = new THREE.Vector3(point.x, walkPlane.position.y || 0, point.y);
    }
    nodes.push({
      plane: plane || null,
      localX,
      localY,
      navX: point.x,
      navY: point.y,
      world: worldPoint
    });
  });
  return nodes;
}

function setRunClickPathFromNavPoints(points, meta = null) {
  const nodes = prepareRunPathNodes(points);
  if (!nodes.length) {
    cancelRunClickPath(true);
    return;
  }
  runClickPath = nodes;
  runClickTarget = nodes[nodes.length - 1] || null;
  autoRunStuckFrames = 0;
  if (!runPlane && nodes[0]?.plane) {
    runPlane = nodes[0].plane;
    if (Number.isFinite(nodes[0].localX)) runLocalPosition.x = nodes[0].localX;
    if (Number.isFinite(nodes[0].localY)) runLocalPosition.y = nodes[0].localY;
    if (nodes[0].world) {
      runWorldPosition.copy(nodes[0].world);
    } else if (runPlane?.root) {
      tmpWorldPosition.set(runLocalPosition.x, runLocalPosition.y, 0);
      runPlane.root.localToWorld(runWorldPosition.copy(tmpWorldPosition));
    }
    currentPointPlane = runPlane;
    currentPoint.copy(runWorldPosition);
    updatePlayerPlaneHighlight();
  }
  updateRunPathLine();
  const statusText =
    meta?.status ||
    (meta?.usedNavMesh ? "Chemin navmesh calculé." : "Trajectoire directe.");
  updateRunPathPanel({
    mode: "auto",
    target: runClickTarget
      ? `${Math.round(runClickTarget.navX)}, ${Math.round(runClickTarget.navY)}`
      : "-",
    length: runClickPath.length.toString(),
    speed: (runPlane && Number.isFinite(runPlane.runSpeed) ? runPlane.runSpeed : RUN_SPEED).toFixed(2),
    anim: "walk",
    status: statusText
  });
}

function getCurrentRunNavPoint(target = tmpNavPoint2D) {
  if (!isRunMode) return null;
  if (runPlane?.root) {
    target.x = runLocalPosition.x;
    target.y = runLocalPosition.y;
    return target;
  }
  target.x = runWorldPosition.x;
  target.y = runWorldPosition.y;
  return target;
}

function requestRunClickPath(navPoint, targetPlane = null) {
  if (!navPoint) return;
  const mesh = ensureNavMeshBuilt();
  if (NAV_MESH_ENABLED && (!mesh || !mesh.length)) {
    updateRunPathPanel({ status: "Pas de navmesh : trajectoire directe." });
  }
  const startPoint = getCurrentRunNavPoint(tmpNavPoint2D);
  if (!startPoint) {
    updateRunPathPanel({ status: "Position de départ invalide." });
    return;
  }
  const result = computeNavPath(startPoint, navPoint, { startPlane: runPlane || null, targetPlane });
  const path = result?.points;
  if (!path || path.length < 2) {
    updateRunPathPanel({ status: "Aucun chemin trouvé." });
    return;
  }
  updateRunPathPanel({
    target: `${Math.round(navPoint.x)}, ${Math.round(navPoint.y)}`,
    status: result?.meta?.status || (result?.meta?.usedNavMesh ? "Chemin navmesh calculé." : "Trajectoire directe.")
  });
  setRunClickPathFromNavPoints(path, result?.meta || null);
}

function cancelRunClickPath(forceIdle = false) {
  runClickPath.length = 0;
  runClickTarget = null;
  autoRunStuckFrames = 0;
  updateRunPathLine();
  updateRunPathPanel({
    mode: forceIdle ? "idle" : currentRunMode,
    target: "-",
    length: "0",
    anim: forceIdle ? "idle" : currentRunAnim,
    status: forceIdle ? "Trajet annulé." : "Mode auto en attente."
  });
}

function updateRunPathPanel(state = {}) {
  Object.assign(pathPanelState, state);
  if (!pathfindingPanel) return;
  pathfindingPanel.style.display = isRunMode ? "flex" : "none";
  if (pathfindingModeValue) pathfindingModeValue.textContent = pathPanelState.mode;
  if (pathfindingTargetValue) pathfindingTargetValue.textContent = pathPanelState.target;
  if (pathfindingLengthValue) pathfindingLengthValue.textContent = pathPanelState.length;
  if (pathfindingSpeedValue) pathfindingSpeedValue.textContent = pathPanelState.speed;
  if (pathfindingAnimValue) pathfindingAnimValue.textContent = pathPanelState.anim;
  if (pathfindingStatusValue) pathfindingStatusValue.textContent = pathPanelState.status;
}

function updateRunPathLine() {
  if (!runPathLine) return;
  if (!isRunMode || !runClickPath.length) {
    runPathLine.visible = false;
    return;
  }
  const points = [runWorldPosition.clone()];
  runClickPath.forEach(node => {
    if (node?.world) {
      points.push(node.world.clone());
    }
  });
  if (points.length < 2) {
    runPathLine.visible = false;
    return;
  }
  runPathLine.geometry.dispose();
  runPathLine.geometry = new THREE.BufferGeometry().setFromPoints(points);
  runPathLine.visible = true;
}

function ensureHeightGuide(plane) {
  if (plane.heightGuide) return;
  const material = new THREE.LineBasicMaterial({
    color: 0x38ffdf,
    transparent: true,
    opacity: 0.65,
    depthWrite: false,
    depthTest: false
  });
  plane.heightGuide = new THREE.LineSegments(new THREE.BufferGeometry(), material);
  scene.add(plane.heightGuide);
}

function updateHeightGuides(plane) {
  if (!plane || !plane.root) {
    if (plane && plane.heightGuide) plane.heightGuide.visible = false;
    return;
  }
  const shouldShow = plane === activePlane && Math.abs(plane.height) > 0.01 && plane.polygon.length >= 1;
  if (!shouldShow) {
    if (plane.heightGuide) plane.heightGuide.visible = false;
    return;
  }
  ensureHeightGuide(plane);
  plane.heightGuide.visible = true;
  const vertexCount = plane.polygon.length;
  const positions = new Float32Array(vertexCount * 6);
  tmpHeightOffset.set(0, plane.height, 0);
  for (let i = 0; i < vertexCount; i++) {
    const vertex = plane.polygon[i];
    tmpLocalPosition.set(vertex.x, -vertex.z, 0);
    plane.root.localToWorld(tmpWorldPosition.copy(tmpLocalPosition));
    tmpGuideBase.copy(tmpWorldPosition).sub(tmpHeightOffset);
    const offset = i * 6;
    positions[offset] = tmpWorldPosition.x;
    positions[offset + 1] = tmpWorldPosition.y;
    positions[offset + 2] = tmpWorldPosition.z;
    positions[offset + 3] = tmpGuideBase.x;
    positions[offset + 4] = tmpGuideBase.y;
    positions[offset + 5] = tmpGuideBase.z;
  }
  plane.heightGuide.geometry.dispose();
  plane.heightGuide.geometry = new THREE.BufferGeometry();
  plane.heightGuide.geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
}

function ensurePlaneSegmentHighlight(plane) {
  if (!plane) return;
  if (!plane.segmentHighlight) {
    const material = new THREE.LineBasicMaterial({
      color: 0xfff6a1,
      linewidth: 2,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
      depthTest: false
    });
    plane.segmentHighlight = new THREE.Line(new THREE.BufferGeometry(), material);
    plane.segmentHighlight.renderOrder = 20;
    plane.segmentHighlight.visible = false;
  }
  if (plane.root && plane.segmentHighlight.parent !== plane.root) {
    plane.root.add(plane.segmentHighlight);
  }
}

function updatePlaneSegmentHighlight(plane, index) {
  if (!plane || !plane.root || !plane.polygon?.length || index < 0) return;
  const vertexA = plane.polygon[index];
  const vertexB = plane.polygon[(index + 1) % plane.polygon.length];
  if (!vertexA || !vertexB) {
    hidePlaneSegmentHighlight(plane);
    return;
  }
  ensurePlaneSegmentHighlight(plane);
  const points = [
    new THREE.Vector3(vertexA.x, -vertexA.z, 0.2),
    new THREE.Vector3(vertexB.x, -vertexB.z, 0.2)
  ];
  plane.segmentHighlight.geometry.dispose();
  plane.segmentHighlight.geometry = new THREE.BufferGeometry().setFromPoints(points);
  plane.segmentHighlight.visible = true;
}

function hidePlaneSegmentHighlight(plane) {
  if (plane?.segmentHighlight) {
    plane.segmentHighlight.visible = false;
  }
}

function ensureObjectSegmentHighlight(object, plane) {
  if (!object) return null;
  if (!object.segmentHighlightMaterial) {
    object.segmentHighlightMaterial = new THREE.LineBasicMaterial({
      color: 0xfff6a1,
      linewidth: 2,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
      depthTest: false
    });
  }
  if (!object.segmentHighlight) {
    object.segmentHighlight = new THREE.Line(new THREE.BufferGeometry(), object.segmentHighlightMaterial);
    object.segmentHighlight.renderOrder = 55;
    object.segmentHighlight.visible = false;
  }
  if (plane?.root && object.segmentHighlight.parent !== plane.root) {
    plane.root.add(object.segmentHighlight);
  }
  return object.segmentHighlight;
}

function updateObjectSegmentHighlight(object, plane, index) {
  if (!object || !plane?.root || !object.polygon?.length || index < 0) return;
  const vertexA = object.polygon[index];
  const vertexB = object.polygon[(index + 1) % object.polygon.length];
  if (!vertexA || !vertexB) {
    hideObjectSegmentHighlight(object);
    return;
  }
  const highlight = ensureObjectSegmentHighlight(object, plane);
  if (!highlight) return;
  const points = [
    new THREE.Vector3(vertexA.x, -vertexA.z, 0.2),
    new THREE.Vector3(vertexB.x, -vertexB.z, 0.2)
  ];
  highlight.geometry.dispose();
  highlight.geometry = new THREE.BufferGeometry().setFromPoints(points);
  highlight.visible = true;
}

function hideObjectSegmentHighlight(object) {
  if (object?.segmentHighlight) {
    object.segmentHighlight.visible = false;
  }
}

function updatePolygonSegmentHighlight(kind, owner, plane, index) {
  if (kind === "object") {
    updateObjectSegmentHighlight(owner, plane, index);
  } else if (kind === "plane") {
    updatePlaneSegmentHighlight(owner, index);
  }
}

function hidePolygonSegmentHighlight(kind, owner) {
  if (kind === "object") {
    hideObjectSegmentHighlight(owner);
  } else if (kind === "plane") {
    hidePlaneSegmentHighlight(owner);
  }
}

function enforceMinimumVertexDistance(plane) {
  if (!plane?.polygon || plane.polygon.length <= 3) return;
  let i = 0;
  while (i < plane.polygon.length) {
    const a = plane.polygon[i];
    const ax = a?.x ?? 0;
    const ay = -(a?.z ?? 0);
    let j = i + 1;
    while (j < plane.polygon.length) {
      const b = plane.polygon[j];
      if (!b) {
        plane.polygon.splice(j, 1);
        continue;
      }
      const bx = b.x;
      const by = -b.z;
      const dx = ax - bx;
      const dy = ay - by;
      if (dx * dx + dy * dy <= MIN_VERTEX_DISTANCE_SQ) {
        if (plane.polygon.length <= 3) return;
        plane.polygon.splice(j, 1);
        continue;
      }
      j++;
    }
    i++;
  }
}

function segmentsIntersect(p1, p2, p3, p4) {
  const orientation = (a, b, c) => {
    const value = (b.y - a.y) * (c.x - b.x) - (b.x - a.x) * (c.y - b.y);
    if (Math.abs(value) < 1e-6) return 0;
    return value > 0 ? 1 : 2;
  };
  const onSegment = (a, b, c) => {
    return (
      Math.min(a.x, b.x) - 1e-6 <= c.x &&
      c.x <= Math.max(a.x, b.x) + 1e-6 &&
      Math.min(a.y, b.y) - 1e-6 <= c.y &&
      c.y <= Math.max(a.y, b.y) + 1e-6
    );
  };
  const o1 = orientation(p1, p2, p3);
  const o2 = orientation(p1, p2, p4);
  const o3 = orientation(p3, p4, p1);
  const o4 = orientation(p3, p4, p2);
  if (o1 !== o2 && o3 !== o4) return true;
  if (o1 === 0 && onSegment(p1, p2, p3)) return true;
  if (o2 === 0 && onSegment(p1, p2, p4)) return true;
  if (o3 === 0 && onSegment(p3, p4, p1)) return true;
  if (o4 === 0 && onSegment(p3, p4, p2)) return true;
  return false;
}

function wouldPolygonSelfIntersect(plane, point, index) {
  if (!plane?.polygon || plane.polygon.length < 3 || index < 0) return false;
  const polygon = plane.polygon;
  const count = polygon.length;
  const prevIndex = (index - 1 + count) % count;
  const nextIndex = (index + 1) % count;
  const prevPrevIndex = (prevIndex - 1 + count) % count;
  const nextNextIndex = (nextIndex + 1) % count;
  const makePoint = vertex => ({ x: vertex.x, y: -vertex.z });
  const candidate = { x: point.x, y: point.y };
  const segmentsToTest = [];
  segmentsToTest.push({
    a: makePoint(polygon[prevIndex]),
    b: candidate,
    skipA: prevPrevIndex,
    skipB: index
  });
  segmentsToTest.push({
    a: candidate,
    b: makePoint(polygon[nextIndex]),
    skipA: index,
    skipB: nextNextIndex
  });
  for (let i = 0; i < count; i++) {
    const aIndex = i;
    const bIndex = (i + 1) % count;
    if (aIndex === index || bIndex === index) continue;
    const edge = {
      a: makePoint(polygon[aIndex]),
      b: makePoint(polygon[bIndex]),
      skipA: aIndex,
      skipB: bIndex
    };
    for (const segment of segmentsToTest) {
      if (
        edge.skipA === segment.skipA ||
        edge.skipA === segment.skipB ||
        edge.skipB === segment.skipA ||
        edge.skipB === segment.skipB
      ) {
        continue;
      }
      if (segmentsIntersect(segment.a, segment.b, edge.a, edge.b)) {
        return true;
      }
    }
  }
  return false;
}

function findSnapPoint(x, y, options = {}) {
  const {
    skipPlane = null,
    skipObject = null,
    skipIndex = -1,
    filter = null,
    includePlanes = true,
    includeObjects = false
  } = options || {};
  let best = null;
  let bestDistSq = HANDLE_SNAP_DISTANCE_SQ;
  if (includePlanes) {
    customPlanes.forEach(plane => {
      if (!plane?.polygon?.length) return;
      plane.polygon.forEach((vertex, index) => {
        if (!vertex) return;
        if (plane === skipPlane && index === skipIndex) return;
        const vx = vertex.x;
        const vy = -vertex.z;
        const dx = vx - x;
        const dy = vy - y;
        const distSq = dx * dx + dy * dy;
        if (filter && !filter(plane, index, distSq)) return;
        if (distSq <= bestDistSq) {
          bestDistSq = distSq;
          best = { x: vx, y: vy };
        }
      });
    });
  }
  if (includeObjects) {
    sceneObjects.forEach(object => {
      if (!object?.polygon?.length) return;
      if (object === skipObject) return;
      object.polygon.forEach((vertex, index) => {
        if (!vertex) return;
        if (object === skipObject && index === skipIndex) return;
        const vx = vertex.x;
        const vy = -vertex.z;
        const dx = vx - x;
        const dy = vy - y;
        const distSq = dx * dx + dy * dy;
        if (filter && !filter(object, index, distSq)) return;
        if (distSq <= bestDistSq) {
          bestDistSq = distSq;
          best = { x: vx, y: vy };
        }
      });
    });
  }
  return best;
}

function mergeDraggedVertexIfNeeded(plane, draggedIndex) {
  if (!plane?.polygon || plane.polygon.length <= 3) return false;
  if (!Number.isFinite(draggedIndex) || draggedIndex < 0 || draggedIndex >= plane.polygon.length) return false;
  const vertex = plane.polygon[draggedIndex];
  if (!vertex) return false;
  const vx = vertex.x;
  const vy = -vertex.z;
  let targetIndex = -1;
  let closestDistSq = MIN_VERTEX_DISTANCE_SQ;
  plane.polygon.forEach((other, index) => {
    if (index === draggedIndex || !other) return;
    const ox = other.x;
    const oy = -other.z;
    const dx = ox - vx;
    const dy = oy - vy;
    const distSq = dx * dx + dy * dy;
    if (distSq <= closestDistSq) {
      closestDistSq = distSq;
      targetIndex = index;
    }
  });
  if (targetIndex === -1) return false;
  plane.polygon.splice(draggedIndex, 1);
  return true;
}

function updateHandleOverlayPositions() {
  if (!handleLayer) return;
  const width = handleLayer.clientWidth || window.innerWidth;
  const height = handleLayer.clientHeight || window.innerHeight;
  customPlanes.forEach(plane => {
    if (!plane.handles || !plane.root) return;
    plane.root.updateWorldMatrix(true, false);
    plane.handles.forEach((handle, index) => {
      if (!handle) return;
      if (plane !== activePlane || !plane.polygon[index]) {
        handle.style.display = "none";
        return;
      }
      const vertex = plane.polygon[index];
      tmpLocalPosition.set(vertex.x, -vertex.z, 0);
      plane.root.localToWorld(tmpWorldPosition.copy(tmpLocalPosition));
      tmpProjectVector.copy(tmpWorldPosition).project(camera);
      const visible = tmpProjectVector.z > -1 && tmpProjectVector.z < 1;
      handle.style.visibility = visible ? "visible" : "hidden";
      handle.style.display = "block";
      const x = (tmpProjectVector.x * 0.5 + 0.5) * width;
      const y = (-tmpProjectVector.y * 0.5 + 0.5) * height;
      handle.style.left = `${x}px`;
      handle.style.top = `${y}px`;
    });
  });
  updateObjectHandlePositions();
}

function onHandlePointerDown(event) {
  if (rotationTool || rotationSession.active || isRunMode) return;
  const planeId = Number(event.currentTarget.dataset.planeId);
  const index = Number(event.currentTarget.dataset.index);
  if (!Number.isFinite(planeId) || !Number.isFinite(index)) return;
  const plane = customPlanes.find(p => p.id === planeId);
  if (!plane) return;
  event.preventDefault();
  updatePointer(event);
  beginHandleDrag(event, plane, index, event.currentTarget);
}

function onHandleContextMenu(event) {
  const planeId = Number(event.currentTarget.dataset.planeId);
  const index = Number(event.currentTarget.dataset.index);
  if (!Number.isFinite(planeId) || !Number.isFinite(index)) return;
  const plane = customPlanes.find(p => p.id === planeId);
  if (!plane) return;
  event.preventDefault();
  if (rotationTool || rotationSession.active || isRunMode) return;
  if (plane.polygon.length <= 3) return;
  const confirmRemoval = window.confirm("Supprimer ce point ?");
  if (!confirmRemoval) return;
  plane.polygon.splice(index, 1);
  enforceMinimumVertexDistance(plane);
  updatePlaneVisuals(plane);
  updateHandleOverlayPositions();
}

function onHandlePointerEnter(event) {
  event.currentTarget.classList.add("hover");
}

function onHandlePointerLeave(event) {
  event.currentTarget.classList.remove("hover");
}

function onObjectHandlePointerDown(event) {
  if (rotationTool || rotationSession.active || isRunMode) return;
  if (event.button && event.button !== 0) return;
  const objectId = event.currentTarget.dataset.objectId;
  const index = Number(event.currentTarget.dataset.index);
  if (!objectId || !Number.isFinite(index)) return;
  const object = sceneObjects.find(obj => obj.id === objectId);
  if (!object || object.locked) return;
  const plane = getObjectPlane(object);
  if (!plane || !plane.root) return;
  event.preventDefault();
  setActiveObject(object);
  updatePointer(event);
  if (beginPolygonHandleDrag(event, "object", object, plane, index, event.currentTarget)) {
    clearSegmentHover();
  }
}

function onObjectHandleContextMenu(event) {
  const objectId = event.currentTarget.dataset.objectId;
  const index = Number(event.currentTarget.dataset.index);
  if (!objectId || !Number.isFinite(index)) return;
  const object = sceneObjects.find(obj => obj.id === objectId);
  if (!object || rotationTool || rotationSession.active || isRunMode) return;
  event.preventDefault();
  if (!object.polygon || object.polygon.length <= 3) return;
  const confirmRemoval = window.confirm("Supprimer ce point de collision ?");
  if (!confirmRemoval) return;
  const preservedAnchor = getObjectAnchorLocal(object);
  object.polygon.splice(index, 1);
  enforceMinimumVertexDistance(object);
  applyObjectAnchorLocal(object, preservedAnchor);
  updateSceneObjectTransform(object);
  updateObjectCollisionVisual(object);
  updateHandleOverlayPositions();
  scheduleHistorySnapshot();
}

function onObjectHandlePointerEnter(event) {
  event.currentTarget.classList.add("hover");
}

function onObjectHandlePointerLeave(event) {
  event.currentTarget.classList.remove("hover");
}

function onObjectScaleHandlePointerDown(event) {
  if (!objectScaleHandle || !activeObject || activeObject.locked || isRunMode) return;
  if (event.button && event.button !== 0) return;
  event.preventDefault();
  event.stopPropagation();
  updatePointer(event);
  startObjectDrag(event, activeObject, "scale");
}

function onObjectScaleHandlePointerEnter(event) {
  event.currentTarget.classList.add("hover");
}

function onObjectScaleHandlePointerLeave(event) {
  event.currentTarget.classList.remove("hover");
}

function updateRotationButtons() {
  if (!rotateXButton || !rotateYButton || !resetRotationButton) return;
  const disableRotate = !activePlane || rotationSession.active || isRunMode;
  rotateXButton.disabled = disableRotate;
  rotateYButton.disabled = disableRotate;
  resetRotationButton.disabled = !activePlane || rotationSession.active || isRunMode;
  const activeAxis = rotationSession.active ? rotationSession.axis : rotationTool;
  rotateXButton.classList.toggle("active", activeAxis === "x");
  rotateYButton.classList.toggle("active", activeAxis === "y");
  updateRotationSliders();
  updatePlayerScaleControls();
  updateDeletePlaneButton();
}

function updateRotationSliders() {
  if (!rotationXSlider || !rotationYSlider) return;
  const disable = !activePlane || rotationSession.active || isRunMode;
  rotationXSlider.disabled = disable;
  rotationYSlider.disabled = disable;
  if (activePlane) {
    rotationXSlider.value = activePlane.rotationX ?? 0;
    rotationYSlider.value = activePlane.rotationY ?? 0;
    if (rotationXValue) rotationXValue.textContent = `${(activePlane.rotationX ?? 0).toFixed(0)}°`;
    if (rotationYValue) rotationYValue.textContent = `${(activePlane.rotationY ?? 0).toFixed(0)}°`;
  } else {
    if (rotationXValue) rotationXValue.textContent = "—";
    if (rotationYValue) rotationYValue.textContent = "—";
  }
}

function updatePlayerScaleControls() {
  if (!playerScaleSlider || !playerScaleValue) return;
  const disable = isRunMode || isBasePlaneLocked();
  playerScaleSlider.disabled = disable;
  playerScaleSlider.value = playerZoomFactor;
  playerScaleValue.textContent = `${playerZoomFactor.toFixed(2)}×`;
}

function updateDeletePlaneButton() {
  if (!deletePlaneButton) return;
  const disable =
    isRunMode ||
    rotationSession.active ||
    !!pendingAttachment ||
    !activePlane ||
    activePlane.isPending;
  deletePlaneButton.disabled = disable;
}

function updateBaseTiltControls() {
  if (!baseTiltSlider || !baseTiltValue) return;
  baseTiltSlider.value = globalTilt;
  baseTiltValue.textContent = `${globalTilt.toFixed(0)}°`;
}

function isBasePlaneLocked() {
  return cameraLockToggle ? !!cameraLockToggle.checked : false;
}

function getBasePlaneHeight() {
  return walkPlane?.position?.y || 0;
}

function setBasePlaneHeight(value, options = {}) {
  if (!walkPlane || !planesRoot) return;
  const clamped = THREE.MathUtils.clamp(Number(value) || 0, BASE_HEIGHT_MIN, BASE_HEIGHT_MAX);
  walkPlane.position.y = clamped;
  planesRoot.position.y = clamped;
  updateBaseHeightControls();
  customPlanes.forEach(plane => updatePlaneVisuals(plane));
  updateHandleOverlayPositions();
  if (!options.skipHistory) {
    scheduleHistorySnapshot();
  }
  if (isRunMode && !options.skipRunInit) {
    initializeRunPosition();
  }
}

function updateBaseHeightControls() {
  if (!baseHeightSlider || !baseHeightValue) return;
  const current = getBasePlaneHeight();
  baseHeightSlider.min = BASE_HEIGHT_MIN;
  baseHeightSlider.max = BASE_HEIGHT_MAX;
  baseHeightSlider.value = current;
  baseHeightSlider.disabled = isRunMode || isBasePlaneLocked();
  baseHeightValue.textContent = `${current.toFixed(0)}`;
}

function updateRunModeUI() {
  if (runSceneButton) {
    runSceneButton.textContent = isRunMode ? "STOP RUN" : "RUN SCENE";
    runSceneButton.classList.toggle("active", isRunMode);
    runSceneButton.disabled = !!pendingAttachment && !isRunMode;
  }
  navMeshDebugGroup.visible = isRunMode;
  if (addPlaneButton) addPlaneButton.disabled = isRunMode || !!pendingAttachment || !activePlane;
  if (addPlaneFreeButton) addPlaneFreeButton.disabled = isRunMode || !!pendingAttachment;
  if (planeHeightInput) planeHeightInput.disabled = isRunMode || !activePlane;
  if (planePriorityInput) planePriorityInput.disabled = isRunMode || !activePlane;
  if (planeLimitLateralInput) planeLimitLateralInput.disabled = isRunMode || !activePlane;
  if (planeRunSpeedInput) planeRunSpeedInput.disabled = isRunMode || !activePlane;
  updateBaseHeightControls();
  updateRotationButtons();
  updateDeletePlaneButton();
}

function setRunMode(active) {
  if (active && pendingAttachment) {
    window.alert("Fixe d'abord le nouveau plan avant de lancer la scène.");
    return;
  }
  if (isRunMode === active) return;
  if (active && rotationSession.active) finishRotationSession();
  if (active && objectMode === "detour") {
    setObjectMode(null);
  }
  resetMovementKeys();
  endObjectDrag();
  endPolygonHandleDrag(true);
  setHoveredObject(null);
  isRunMode = active;
  setViewportRunState(isRunMode);
  updatePlayerOpacity();
  rotationTool = null;
  suppressClickToggle = false;
  clearSegmentHover();
  updateCanvasCursor();
  if (typeof window !== "undefined") {
    window.PROTO_EDITOR_PLAY_MODE = isRunMode;
  }
  if (handleLayer) handleLayer.style.display = isRunMode ? "none" : "block";
  if (isRunMode) {
    buildRunNavigationMesh();
    updateRunPathPanel({
      mode: "idle",
      target: "-",
      length: "0",
      anim: "idle",
      speed: (runPlane && Number.isFinite(runPlane.runSpeed) ? runPlane.runSpeed : RUN_SPEED).toFixed(2),
      status: "Clique sur une zone pour déplacer le joueur."
    });
    initializeRunPosition();
    collapsePanelsForRunMode();
  } else {
    cancelRunClickPath(true);
    runPlane = null;
    updateHandleOverlayPositions();
    currentSlopeDeg = 0;
    currentSlopeIsSteep = false;
    currentPlayerOverlaps.length = 0;
    setHighlightedPlane(null);
    restorePanelsAfterRunMode();
  }
  updateRunPathLine();
  player.visible = true;
  targetMarker.visible = true;
  updateRunModeUI();
  updatePlayerPlaneHighlight();
  updateObjectCollisionVisibility();
  updateHandleOverlayPositions();
}

function resetMovementKeys() {
  Object.keys(keyState).forEach(code => {
    keyState[code] = false;
  });
}

function initializeRunPosition() {
  const startWorld = tmpWorldCheck.copy(currentPoint || new THREE.Vector3());
  const target = findPlaneAtWorldPoint(startWorld, activePlane);
  if (target) {
    runPlane = target.plane;
    runLocalPosition.set(target.local.x || 0, target.local.y || 0);
    clampPointToPolygon(runPlane, runLocalPosition);
    tmpWorldPosition.set(runLocalPosition.x, runLocalPosition.y, 0);
    runPlane.root.localToWorld(runWorldPosition.copy(tmpWorldPosition));
    currentPointPlane = runPlane;
  } else {
    runPlane = null;
    runWorldPosition.copy(startWorld);
    walkPlane.worldToLocal(baseRunLocal.copy(runWorldPosition));
    baseRunLocal.y = 0;
    walkPlane.localToWorld(runWorldPosition.copy(baseRunLocal));
    currentPointPlane = null;
  }
  currentPoint.copy(runWorldPosition);
  const axes = runPlane ? computeRunAxes(runPlane) : null;
  currentSlopeDeg = axes ? axes.slopeDeg : 0;
  currentSlopeIsSteep = axes ? axes.steep : false;
  updatePlayerPlaneHighlight();
  updatePlayerOverlaps();
  updateHud();
  followPlayerInViewport(true);
}

function updateRunMovement(deltaMultiplier) {
  if (!isRunMode) return;
  let manualSide = (keyState.ArrowRight ? 1 : 0) - (keyState.ArrowLeft ? 1 : 0);
  let manualForward = (keyState.ArrowUp ? 1 : 0) - (keyState.ArrowDown ? 1 : 0);
  const usingManualInput = manualSide !== 0 || manualForward !== 0;
  if (usingManualInput) {
    cancelRunClickPath();
  }
  let autoInputs = null;
  if (!usingManualInput && runClickPath.length) {
    autoInputs = computeAutoRunInputs();
    if (!autoInputs) {
      logNavFallback("auto_inputs_missing", {
        runPlaneId: runPlane?.id ?? null,
        nodes: runClickPath.length
      });
      cancelRunClickPath(true);
    }
  }
  let inputSide = manualSide;
  let inputForward = manualForward;
  const autoActive = !!autoInputs;
  if (autoActive) {
    inputSide = autoInputs.side;
    inputForward = autoInputs.forward;
  }
  currentRunMode = autoActive ? "auto" : usingManualInput ? "manual" : "idle";
  if (inputSide === 0 && inputForward === 0) {
    currentPoint.copy(runWorldPosition);
    currentPointPlane = runPlane || null;
    updatePlayerPlaneHighlight();
    updatePlayerOverlaps();
    currentRunAnim = "idle";
    updateRunPathPanel({
      mode: currentRunMode,
      anim: currentRunAnim,
      length: runClickPath.length.toString(),
      speed: (runPlane && Number.isFinite(runPlane.runSpeed) ? runPlane.runSpeed : RUN_SPEED).toFixed(2)
    });
    updateHud();
    return;
  }
  currentRunAnim = "walk";
  updateRunPathPanel({
    mode: currentRunMode,
    anim: currentRunAnim,
    length: runClickPath.length.toString(),
    speed: (runPlane && Number.isFinite(runPlane.runSpeed) ? runPlane.runSpeed : RUN_SPEED).toFixed(2)
  });
  const prevPlane = runPlane || null;
  tmpPrevRunLocal.x = runLocalPosition.x;
  tmpPrevRunLocal.y = runLocalPosition.y;
  tmpPrevRunWorld.copy(runWorldPosition);
  const prevSlopeDeg = currentSlopeDeg;
  const prevSlopeIsSteep = currentSlopeIsSteep;
  const length = Math.hypot(inputSide, inputForward) || 1;
  const planeSpeed = runPlane && Number.isFinite(runPlane.runSpeed) ? runPlane.runSpeed : RUN_SPEED;
  const speed = planeSpeed * deltaMultiplier;
  const stepSide = (inputSide / length) * speed;
  const stepForward = (inputForward / length) * speed;
  if (runPlane) {
    let axes = computeRunAxes(runPlane);
    if (!axes) return;
    const wantsLateral = Math.abs(stepSide) > 1e-3;
    if (wantsLateral && runPlane.limitLateral !== false) {
      tmpOverlapPlanes.length = 0;
      findPlaneAtWorldPoint(runWorldPosition, runPlane, tmpOverlapPlanes);
      for (const plane of tmpOverlapPlanes) {
        if (!plane || plane === runPlane) continue;
        const altAxes = computeRunAxes(plane);
        if (!altAxes) continue;
        const altBlocked = altAxes.steep && plane.limitLateral !== false;
        if (altBlocked) continue;
        const local = getPlaneLocalPointFromWorld(plane, runWorldPosition, tmpOverlapLocal);
        if (!local) continue;
        runPlane = plane;
        runLocalPosition.set(local.x || 0, local.y || 0);
        currentPointPlane = plane;
        axes = altAxes;
        currentSlopeDeg = altAxes.slopeDeg || 0;
        currentSlopeIsSteep = altAxes.steep;
        break;
      }
    }
    const lateralAllowed = !(axes.steep && runPlane.limitLateral !== false);
    const effectiveSide = lateralAllowed ? stepSide : 0;
    tmpRunWorldDir.copy(axes.forward).multiplyScalar(stepForward).addScaledVector(axes.side, effectiveSide);
    runPlane.root.getWorldQuaternion(tmpQuaternion);
    tmpQuaternion.invert();
    tmpRunLocalDir.copy(tmpRunWorldDir).applyQuaternion(tmpQuaternion);
    const nextLocalX = runLocalPosition.x + tmpRunLocalDir.x;
    const nextLocalY = runLocalPosition.y + tmpRunLocalDir.y;
    tmpStepPoint.x = nextLocalX;
    tmpStepPoint.y = nextLocalY;
    const wasOutside = !isPointInsidePolygon(runPlane, tmpStepPoint, POLYGON_EDGE_EPS);
    tmpWorldPosition.set(nextLocalX, nextLocalY, 0);
    runPlane.root.localToWorld(tmpWorldPosition);
    const hit = findPlaneAtWorldPoint(tmpWorldPosition, runPlane);
    if (hit) {
      runPlane = hit.plane;
      runLocalPosition.set(hit.local.x, hit.local.y);
    } else {
      if (wasOutside) {
        const fallback = findPlaneAtWorldPoint(tmpWorldPosition);
        if (fallback) {
          runPlane = fallback.plane;
          runLocalPosition.set(fallback.local.x, fallback.local.y);
        } else {
          runLocalPosition.x = nextLocalX;
          runLocalPosition.y = nextLocalY;
        }
      } else {
        runLocalPosition.x = nextLocalX;
        runLocalPosition.y = nextLocalY;
      }
    }
    clampPointToPolygon(runPlane, runLocalPosition);
    tmpWorldPosition.set(runLocalPosition.x, runLocalPosition.y, 0);
    runPlane.root.localToWorld(runWorldPosition.copy(tmpWorldPosition));
    currentPointPlane = runPlane;
    currentSlopeDeg = axes.slopeDeg || 0;
    currentSlopeIsSteep = axes.steep;
  } else {
    walkPlane.worldToLocal(baseRunLocal.copy(runWorldPosition));
    baseRunLocal.x += stepSide;
    baseRunLocal.z += stepForward;
    baseRunLocal.y = 0;
    runWorldPosition.copy(baseRunLocal);
    walkPlane.localToWorld(runWorldPosition);
    const hit = findPlaneAtWorldPoint(runWorldPosition);
    if (hit) {
      runPlane = hit.plane;
      runLocalPosition.set(hit.local.x, hit.local.y);
      clampPointToPolygon(runPlane, runLocalPosition);
      tmpWorldPosition.set(runLocalPosition.x, runLocalPosition.y, 0);
      runPlane.root.localToWorld(runWorldPosition.copy(tmpWorldPosition));
      currentPointPlane = runPlane;
      const axes = computeRunAxes(runPlane);
      currentSlopeDeg = axes ? axes.slopeDeg : 0;
      currentSlopeIsSteep = axes ? axes.steep : false;
    } else {
      runPlane = null;
      currentPointPlane = null;
      currentSlopeDeg = 0;
      currentSlopeIsSteep = false;
    }
  }
  if (runPlane) {
    const blockingObject = findBlockingObjectOnPlane(runPlane, runLocalPosition);
    if (blockingObject) {
      runPlane = prevPlane || null;
      runLocalPosition.x = tmpPrevRunLocal.x;
      runLocalPosition.y = tmpPrevRunLocal.y;
      runWorldPosition.copy(tmpPrevRunWorld);
      currentSlopeDeg = prevSlopeDeg;
      currentSlopeIsSteep = prevSlopeIsSteep;
    } else {
      tmpWorldPosition.set(runLocalPosition.x, runLocalPosition.y, 0);
      runPlane.root.localToWorld(runWorldPosition.copy(tmpWorldPosition));
    }
    currentPointPlane = runPlane;
  } else {
    currentPointPlane = null;
  }
  if (autoActive) {
    const movedWorld = runWorldPosition.distanceTo(tmpPrevRunWorld);
    if (movedWorld <= 0.05) {
      autoRunStuckFrames += 1;
      if (autoRunStuckFrames >= RUN_PATH_STUCK_LIMIT) {
        cancelRunClickPath(true);
      }
    } else {
      autoRunStuckFrames = 0;
    }
  } else {
    autoRunStuckFrames = 0;
  }
  currentPoint.copy(runWorldPosition);
  updatePlayerPlaneHighlight();
  updatePlayerOverlaps();
  updateHud();
}

function computeAutoRunInputs() {
  if (!runClickPath.length) return null;
  while (runClickPath.length) {
    const node = runClickPath[0];
    if (!node?.world) {
      logNavFallback("auto_node_missing_world", {
        nodeIndex: 0,
        planeId: node?.plane?.id ?? null
      });
      break;
    }
    const distance = node.world.distanceTo(runWorldPosition);
    if (distance <= RUN_PATH_NODE_THRESHOLD) {
      runClickPath.shift();
      updateRunPathLine();
      updateRunPathPanel({
        length: runClickPath.length.toString()
      });
      continue;
    }
    const axes = runPlane ? computeRunAxes(runPlane) : null;
    if (!axes) {
      logNavFallback("auto_missing_axes", {
        hasRunPlane: !!runPlane,
        nodePlaneId: node.plane?.id ?? null
      });
      return null;
    }
    tmpRunWorldDir.copy(node.world).sub(runWorldPosition);
    const forwardComponent = tmpRunWorldDir.dot(axes.forward);
    const sideComponent = tmpRunWorldDir.dot(axes.side);
    const mag = Math.hypot(forwardComponent, sideComponent) || 1;
    return {
      side: sideComponent / mag,
      forward: forwardComponent / mag
    };
  }
  logNavFallback("auto_no_nodes");
  return null;
}

function toggleRotationTool(axis) {
  if (!activePlane || rotationSession.active || isRunMode) return;
  rotationTool = rotationTool === axis ? null : axis;
  updateRotationButtons();
}

function finishRotationSession(cancelled = false) {
  if (!rotationSession.active) return;
  rotationSession.active = false;
  rotationSession.axis = null;
  rotationSession.plane = null;
  refreshControlsEnabled();
  rotationTool = null;
  updateRotationButtons();
  updateRotationSliders();
  if (cancelled) {
    cancelInteractionCapture();
  } else {
    commitInteractionCapture();
  }
}

function startRotationSession(localPoint, event) {
  if (!rotationTool || !activePlane || rotationSession.active || isRunMode) return;
  const snapPoint =
    closestPointOnPolygonEdges(activePlane, { x: localPoint.x, y: localPoint.y }) || {
      x: localPoint.x,
      y: localPoint.y
    };
  rotationSession.active = true;
  rotationSession.axis = rotationTool;
  rotationSession.plane = activePlane;
  beginInteractionCapture();
  rotationSession.startPointerY = event.clientY;
  rotationSession.startAngle = rotationTool === "x" ? activePlane.rotationX : activePlane.rotationY;
  rotationSession.pivotLocal.set(snapPoint.x, snapPoint.y, 0);
  activePlane.rotationPivot.x = snapPoint.x;
  activePlane.rotationPivot.y = snapPoint.y;
  controls.enabled = false;
  suppressClickToggle = true;
  updatePlaneVisuals(activePlane);
  updateHandleOverlayPositions();
  updateRotationButtons();
}

function updateRotationFromPointer(event) {
  if (!rotationSession.active || !rotationSession.plane) return;
  const delta = (rotationSession.startPointerY - event.clientY) * ROTATION_SENSITIVITY;
  let newAngle = rotationSession.startAngle + delta;
  newAngle = THREE.MathUtils.clamp(newAngle, ROTATION_MIN, ROTATION_MAX);
  if (rotationSession.axis === "x") rotationSession.plane.rotationX = newAngle;
  if (rotationSession.axis === "y") rotationSession.plane.rotationY = newAngle;
  updatePlaneVisuals(rotationSession.plane);
  updateHandleOverlayPositions();
  updateHeightGuides(rotationSession.plane);
  updateRotationSliders();
}

function resetPlaneRotation(plane) {
  if (!plane) return;
  plane.rotationX = 0;
  plane.rotationY = 0;
  plane.rotationPivot.x = 0;
  plane.rotationPivot.y = 0;
  updatePlaneVisuals(plane);
  updateHandleOverlayPositions();
  updateRotationSliders();
}

function updateBasePlaneButtonState() {
  if (!basePlaneButton) return;
  basePlaneButton.textContent = `Plan de base (${customPlanes.length} zones)`;
  if (!activePlane) basePlaneButton.classList.add("active");
  else basePlaneButton.classList.remove("active");
}

function refreshPlaneList() {
  if (!planesListEl) return;
  planesListEl.textContent = "";
  updateBasePlaneButtonState();
  const sortedPlanes = sortPlanesByPriorityDesc([...customPlanes]);
  sortedPlanes.forEach(plane => {
    const button = document.createElement("button");
    const baseLabel = `[p=${getPlanePriorityValue(plane)}] ${plane.name} (y=${plane.height.toFixed(0)})`;
    button.textContent = plane.isPending ? `${baseLabel} [placement]` : baseLabel;
    if (plane === activePlane) button.classList.add("active");
    button.addEventListener("click", () => setActivePlane(plane));
    planesListEl.appendChild(button);
  });
}

function setActivePlane(plane) {
  if (pendingAttachment) {
    const allowed = new Set([pendingAttachment.basePlane, pendingAttachment.plane]);
    if (plane && !allowed.has(plane)) {
      window.alert("Termine le placement du plan avant de changer de sélection.");
      return;
    }
  }
  if (rotationSession.active && rotationSession.plane !== plane) {
    finishRotationSession();
  }
  if (!plane) rotationTool = null;
  if (activePlane !== plane) {
    clearSegmentHover();
  }
  activePlane = plane;
  customPlanes.forEach(p => updatePlaneVisuals(p));
  if (planeHeightInput) {
    planeHeightInput.value = plane ? plane.height : "";
    planeHeightInput.disabled = isRunMode || !plane;
  }
  if (planeHeightValue) {
    planeHeightValue.textContent = plane ? plane.height.toFixed(0) : "";
  }
  if (planeNameInput) {
    planeNameInput.value = plane ? plane.name : "";
    planeNameInput.disabled = isRunMode || !plane;
  }
  if (planePriorityInput) {
    planePriorityInput.value = plane ? getPlanePriorityValue(plane) : "";
    planePriorityInput.disabled = isRunMode || !plane;
  }
  if (planeLimitLateralInput) {
    planeLimitLateralInput.checked = plane ? !!plane.limitLateral : true;
    planeLimitLateralInput.disabled = isRunMode || !plane;
  }
  if (planeRunSpeedInput) {
    const speedValue = plane && Number.isFinite(plane.runSpeed) ? plane.runSpeed : RUN_SPEED;
    planeRunSpeedInput.value = speedValue.toFixed(2);
    planeRunSpeedInput.disabled = isRunMode || !plane;
  }
  refreshPlaneList();
  updateHandleOverlayPositions();
  if (isRunMode) {
    initializeRunPosition();
  }
  updateRunModeUI();
  updateDeletePlaneButton();
  updateCanvasCursor();
  if (!isRunMode) {
    updateHoveredPlaneHighlight();
  }
}

function deleteActivePlane() {
  if (!activePlane || isRunMode || rotationSession.active || pendingAttachment) return;
  if (activePlane.isPending) return;
  const plane = activePlane;
  const label = plane.name || `Plan ${plane.id}`;
  const confirmed = window.confirm(`Supprimer "${label}" ?`);
  if (!confirmed) return;
  const index = customPlanes.indexOf(plane);
  destroyPlane(plane);
  if (index >= 0) {
    customPlanes.splice(index, 1);
  }
  const fallbackIndex = Math.min(index, customPlanes.length - 1);
  const nextPlane = fallbackIndex >= 0 ? customPlanes[fallbackIndex] : null;
  setActivePlane(nextPlane);
  scheduleHistorySnapshot();
}

function addCustomPlane(initialHeight = 0) {
  const assignedPriority = nextPlanePriority++;
  const plane = makePlaneState({
    height: initialHeight,
    priority: assignedPriority
  });
  customPlanes.push(plane);
  bumpNextPlanePriority(plane.priority);
  updatePlaneVisuals(plane);
  setActivePlane(plane);
}

function addPlaneFromData(data = {}) {
  const plane = makePlaneState({
    id: Number.isFinite(data.id) ? data.id : undefined,
    name: data.name,
    height: Number.isFinite(data.height) ? data.height : 0,
    priority: Number.isFinite(data.priority) ? data.priority : 0,
    rotationX: Number.isFinite(data.rotationX) ? data.rotationX : 0,
    rotationY: Number.isFinite(data.rotationY) ? data.rotationY : 0,
    rotationPivot: data.rotationPivot,
    limitLateral: typeof data.limitLateral === "boolean" ? data.limitLateral : undefined,
    runSpeed: Number.isFinite(data.runSpeed) ? data.runSpeed : undefined,
    polygon: Array.isArray(data.polygon) ? data.polygon : undefined
  });
  customPlanes.push(plane);
  bumpNextPlanePriority(plane.priority);
  enforceMinimumVertexDistance(plane);
  updatePlaneVisuals(plane);
  return plane;
}

function applyScenePayload(payload, options = {}) {
  const { resetHistory = false, markSavedState = null } = options;
  suppressHistory = true;
  interactionSnapshot = null;
  clearPendingAttachment(true);
  rotationTool = null;
  rotationSession.active = false;
  if (objectMode) setObjectMode(null);
  clearAllObjects();
  clearAllPlanes();
  pendingAttachment = null;
  activePlane = null;
  planeIdCounter = 1;
  if (payload?.scene) {
    if (Object.prototype.hasOwnProperty.call(payload.scene, "name")) {
      const incomingName = typeof payload.scene.name === "string" ? payload.scene.name.trim() : "";
      sceneName = incomingName.length ? incomingName : fallbackSceneName;
    } else {
      sceneName = fallbackSceneName;
    }
    updateSceneNameUI(true);
    updateDocumentTitle();
    if (typeof payload.scene.background === "string" && payload.scene.background.length) {
      if (payload.scene.background !== sceneBackground) {
        setSceneBackground(payload.scene.background, { skipHistory: true });
      } else {
        updateSceneBackgroundInput();
      }
    } else {
      updateSceneBackgroundInput();
    }
    const payloadBackgroundConfig = payload.scene.backgroundConfig || payload.scene.backgroundSettings;
    if (payloadBackgroundConfig) {
      backgroundPlaneWidth = sanitizeBackgroundDimension(payloadBackgroundConfig.width);
      backgroundPlaneHeight = sanitizeBackgroundDimension(payloadBackgroundConfig.height);
      backgroundLockRatio = payloadBackgroundConfig.lockRatio !== false;
    } else {
      backgroundPlaneWidth = null;
      backgroundPlaneHeight = null;
      backgroundLockRatio = true;
    }
    ensureBackgroundSizeDefaults();
    updateBackgroundSizeControls();
    updateBackgroundPlane();
  } else {
    sceneName = fallbackSceneName;
    updateSceneNameUI(true);
    updateDocumentTitle();
    updateSceneBackgroundInput();
    backgroundPlaneWidth = null;
    backgroundPlaneHeight = null;
    backgroundLockRatio = true;
    ensureBackgroundSizeDefaults();
    updateBackgroundSizeControls();
    updateBackgroundPlane();
  }
  if (activeSceneConfig) {
    const desiredLabel = sceneName || activeSceneConfig.id;
    if (activeSceneConfig.label !== desiredLabel) {
      activeSceneConfig.label = desiredLabel;
      updateSceneSelectionUI();
      persistSceneList();
    }
  }
  const playerZoom = Number(payload?.player?.zoom);
  if (Number.isFinite(playerZoom)) {
    playerZoomFactor = playerZoom;
    updatePlayerScaleControls();
  }
  if (payload?.basePlane) {
    const tilt = Number(payload.basePlane.tilt);
    if (Number.isFinite(tilt)) {
      setWalkPlaneTilt(tilt);
    }
    const baseHeight = Number(payload.basePlane.height);
    if (Number.isFinite(baseHeight)) {
      setBasePlaneHeight(baseHeight, { skipHistory: true, skipRunInit: true });
    } else {
      setBasePlaneHeight(0, { skipHistory: true, skipRunInit: true });
    }
    updateBaseTiltControls();
    updateBaseHeightControls();
  } else {
    setBasePlaneHeight(0, { skipHistory: true, skipRunInit: true });
    updateBaseHeightControls();
  }
  if (payload?.camera) {
    const savedFov = Number(payload.camera.fov);
    if (Number.isFinite(savedFov)) {
      cameraFov = savedFov;
      camera.fov = cameraFov;
      camera.updateProjectionMatrix();
      updateBackgroundPlane();
    }
    const pos = payload.camera.position;
    if (pos && Number.isFinite(pos.x) && Number.isFinite(pos.y) && Number.isFinite(pos.z)) {
      camera.position.set(pos.x, pos.y, pos.z);
    }
    const target = payload.camera.target;
    if (target && Number.isFinite(target.x) && Number.isFinite(target.y) && Number.isFinite(target.z)) {
      controls.target.set(target.x, target.y, target.z);
    }
    controls.update();
    if (typeof payload.camera.locked === "boolean") {
      setCameraLock(payload.camera.locked);
    } else {
      setCameraLock(true);
    }
  } else {
    setCameraLock(true);
  }
  nextPlanePriority = Number.isFinite(payload?.nextPlanePriority) ? payload.nextPlanePriority : 1;
  const planesData = Array.isArray(payload?.planes) ? payload.planes : [];
  let maxId = 0;
  planesData.forEach(data => {
    const plane = addPlaneFromData(data);
    maxId = Math.max(maxId, plane.id);
  });
  if (!planesData.length) {
    addCustomPlane(0);
  } else {
    planeIdCounter = Math.max(maxId + 1, planeIdCounter);
    refreshPlaneList();
    setActivePlane(null);
  }
  const objectsData = Array.isArray(payload?.objects) ? payload.objects : [];
  objectsData.forEach(data => {
    const plane = getPlaneById(data.planeId) || null;
    const object = createSceneObject({
      plane,
      planeId: data.planeId,
      id: data.id,
      name: data.name,
      type: data.type,
      hasCollision: data.hasCollision !== false,
      polygon: Array.isArray(data.polygon)
        ? data.polygon.map(pt => ({ x: pt.x, z: pt.z }))
        : undefined,
      sprite: data.sprite,
      spriteHidden: !!data.spriteHidden,
      spriteOffset: data.spriteOffset,
      width: data.width,
      height: data.height,
      autoSize: data.autoSize,
      namePos: data.namePos,
      nameVisible: data.nameVisible,
      locked: data.locked,
      nearby: data.nearby,
      detourPolygon: data.detourPolygon,
      detourData: data.detourData,
      fixedScreenSizePx: data.fixedScreenSizePx
    });
    sceneObjects.push(object);
  });
  refreshObjectsList();
  updateObjectForm();
  updateObjectCollisionVisibility();
  updateHandleOverlayPositions();
  suppressHistory = false;
  if (resetHistory) {
    const historyOptions = {};
    if (markSavedState === true) {
      historyOptions.markSaved = true;
    } else if (markSavedState === false) {
      historyOptions.forceDirty = true;
    }
    resetHistoryWithCurrentState(historyOptions);
  } else {
    refreshSceneDirtyFlag();
  }
}

async function loadInitialScene() {
  const success = await fetchSavedScene();
  if (!success && customPlanes.length === 0) {
    addCustomPlane(0);
    resetHistoryWithCurrentState({ forceDirty: true });
  }
}

async function fetchSavedScene() {
  try {
    const url = `${sceneDataUrl}?t=${Date.now()}`;
    const response = await fetch(url, { cache: "no-store" });
    if (response.status === 404) {
      console.info(`Aucune scène sauvegardée trouvée pour ${sceneId} (${url}).`);
      return false;
    }
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const payload = await response.json();
    applyScenePayload(payload, { resetHistory: true, markSavedState: true });
    return true;
  } catch (error) {
    console.warn("Impossible de charger la scène sauvegardée :", error);
    return false;
  }
}

function startAdjacentPlanePlacement(basePlane) {
  if (!basePlane) {
    window.alert("Sélectionne un plan avant d'ajouter un plan adjacent.");
    return;
  }
  if (pendingAttachment) return;
  beginInteractionCapture();
  addCustomPlane(basePlane.height);
  const newPlane = activePlane;
  if (!newPlane) return;
  newPlane.isPending = true;
  newPlane.rotationX = 0;
  newPlane.rotationY = 0;
  newPlane.rotationPivot.x = 0;
  newPlane.rotationPivot.y = 0;
  pendingAttachment = {
    plane: newPlane,
    basePlane,
    edgeIndex: 0,
    depth: DEFAULT_ATTACHMENT_DEPTH
  };
  clearSegmentHover();
  updateCanvasCursor();
  setActivePlane(basePlane);
  alignPendingPlaneToEdge();
  updateRunModeUI();
}

function clearPendingAttachment(removePlane = false) {
  if (!pendingAttachment) return;
  const { plane } = pendingAttachment;
  if (removePlane) {
    const index = customPlanes.indexOf(plane);
    if (index !== -1) {
      customPlanes.splice(index, 1);
    }
    if (plane.root) {
      planesRoot.remove(plane.root);
    }
    if (plane.heightGuide) {
      scene.remove(plane.heightGuide);
    }
    if (plane.handles?.length) {
      plane.handles.forEach(handle => destroyHandleElement(handle));
      plane.handles.length = 0;
    }
  }
  pendingAttachment = null;
  updateRunModeUI();
}

function alignPendingPlaneToEdge() {
  if (!pendingAttachment) return;
  const { plane, basePlane, edgeIndex } = pendingAttachment;
  if (!plane || !basePlane || !basePlane.polygon?.length) return;
  const edgeCount = basePlane.polygon.length;
  if (edgeCount < 2) return;
  const start = basePlane.polygon[edgeIndex % edgeCount];
  const end = basePlane.polygon[(edgeIndex + 1) % edgeCount];
  if (!start || !end) return;
  tmpLocalPosition.set(start.x, -start.z, 0);
  basePlane.root.localToWorld(tmpWorldStartEdge.copy(tmpLocalPosition));
  tmpLocalPosition.set(end.x, -end.z, 0);
  basePlane.root.localToWorld(tmpWorldEndEdge.copy(tmpLocalPosition));
  tmpPlanesRootLocalStart.copy(tmpWorldStartEdge);
  planesRoot.worldToLocal(tmpPlanesRootLocalStart);
  const axisZ = heightAxis.z;
  if (Math.abs(axisZ) > 1e-5) {
    plane.height = tmpPlanesRootLocalStart.z / axisZ;
  } else {
    plane.height = tmpPlanesRootLocalStart.dot(heightAxis);
  }
  plane.rotationX = 0;
  plane.rotationY = 0;
  plane.rotationPivot.x = 0;
  plane.rotationPivot.y = 0;
  if (!plane.root) {
    updatePlaneVisuals(plane);
  } else {
    applyPlaneTransform(plane);
    plane.root.updateWorldMatrix(true, false);
  }
  const localStartVec = plane.root.worldToLocal(tmpPlaneLocalStart.copy(tmpWorldStartEdge));
  const localEndVec = plane.root.worldToLocal(tmpPlaneLocalEnd.copy(tmpWorldEndEdge));
  const dirX = localEndVec.x - localStartVec.x;
  const dirY = localEndVec.y - localStartVec.y;
  const dirLen = Math.hypot(dirX, dirY) || 1;
  tmpEdgeDir2D.set(dirX / dirLen, dirY / dirLen);
  tmpPerp2D.set(-tmpEdgeDir2D.y, tmpEdgeDir2D.x);
  const edgeMid = {
    x: (localStartVec.x + localEndVec.x) / 2,
    y: (localStartVec.y + localEndVec.y) / 2
  };
  const baseCenter = getPlaneCenter2D(basePlane);
  tmpLocalPosition.set(baseCenter.x, baseCenter.y, 0);
  basePlane.root.localToWorld(tmpWorldCheck.copy(tmpLocalPosition));
  const centerLocal = plane.root.worldToLocal(tmpWorldCheck);
  tmpCenter2D.set(centerLocal.x - edgeMid.x, centerLocal.y - edgeMid.y);
  if (tmpPerp2D.x * tmpCenter2D.x + tmpPerp2D.y * tmpCenter2D.y > 0) {
    tmpPerp2D.multiplyScalar(-1);
  }
  const depth = pendingAttachment.depth ?? DEFAULT_ATTACHMENT_DEPTH;
  tmpOutVector2D.copy(tmpPerp2D).setLength(depth);
  plane.polygon = [
    { x: localStartVec.x, z: -localStartVec.y },
    { x: localEndVec.x, z: -localEndVec.y },
    {
      x: localEndVec.x + tmpOutVector2D.x,
      z: -(localEndVec.y + tmpOutVector2D.y)
    },
    {
      x: localStartVec.x + tmpOutVector2D.x,
      z: -(localStartVec.y + tmpOutVector2D.y)
    }
  ];
  updatePlaneVisuals(plane);
}

function updatePendingPlaneFromPointer() {
  if (!pendingAttachment) return;
  const { basePlane } = pendingAttachment;
  if (!basePlane) {
    clearPendingAttachment(true);
    return;
  }
  const localPoint = getPointerIntersectionOnPlane(basePlane);
  if (!localPoint) return;
  const edgeIndex = findSegmentIndexForPoint(basePlane, localPoint);
  pendingAttachment.edgeIndex = edgeIndex;
  alignPendingPlaneToEdge();
}

function finalizePendingPlanePlacement() {
  if (!pendingAttachment) return;
  const plane = pendingAttachment.plane;
  plane.isPending = false;
  pendingAttachment = null;
  setActivePlane(plane);
  updateRunModeUI();
  commitInteractionCapture();
}

function updateActivePlaneHeight(value) {
  if (!activePlane) return;
  activePlane.height = value;
  updatePlaneVisuals(activePlane);
  refreshPlaneList();
  updateHandleOverlayPositions();
  if (planeHeightValue) {
    planeHeightValue.textContent = activePlane.height.toFixed(0);
  }
}

if (addPlaneButton) {
  addPlaneButton.addEventListener("click", () => {
    if (isRunMode) return;
    if (pendingAttachment) {
      window.alert("Clique sur la scène pour fixer le plan en cours.");
      return;
    }
    startAdjacentPlanePlacement(activePlane);
  });
}

if (addPlaneFreeButton) {
  addPlaneFreeButton.addEventListener("click", () => {
    if (isRunMode) return;
    if (pendingAttachment) {
      window.alert("Termine d'abord le placement du plan adjacent.");
      return;
    }
    const initialHeight = Number(planeHeightInput?.value) || 0;
    addCustomPlane(initialHeight);
    scheduleHistorySnapshot();
  });
}

if (planeHeightInput) {
  planeHeightInput.disabled = true;
  planeHeightInput.addEventListener("input", event => {
    if (isRunMode || !activePlane) return;
    const value = Number(event.target.value);
    updateActivePlaneHeight(Number.isFinite(value) ? value : 0);
    scheduleHistorySnapshot();
  });
}

if (planePriorityInput) {
  planePriorityInput.disabled = true;
  planePriorityInput.addEventListener("input", event => {
    if (!activePlane || isRunMode) return;
    const value = Number(event.target.value);
    activePlane.priority = Number.isFinite(value) ? value : 0;
    bumpNextPlanePriority(activePlane.priority);
    refreshPlaneList();
    scheduleHistorySnapshot();
  });
}

if (planeLimitLateralInput) {
  planeLimitLateralInput.disabled = true;
  planeLimitLateralInput.addEventListener("change", event => {
    if (!activePlane || isRunMode) return;
    activePlane.limitLateral = !!event.target.checked;
    scheduleHistorySnapshot();
  });
}

if (planeRunSpeedInput) {
  planeRunSpeedInput.disabled = true;
  planeRunSpeedInput.addEventListener("input", event => {
    if (!activePlane || isRunMode) return;
    const value = Number(event.target.value);
    activePlane.runSpeed = Number.isFinite(value) ? THREE.MathUtils.clamp(value, 0.2, 5) : RUN_SPEED;
    planeRunSpeedInput.value = activePlane.runSpeed.toFixed(2);
    scheduleHistorySnapshot();
  });
}

if (planeNameInput) {
  planeNameInput.disabled = true;
  planeNameInput.addEventListener("input", event => {
    if (!activePlane || isRunMode) return;
    const value = event.target.value.trim();
    activePlane.name = value || `Plan ${activePlane.id}`;
    refreshPlaneList();
    scheduleHistorySnapshot();
  });
}

if (sceneNameInput) {
  sceneNameInput.addEventListener("input", event => {
    sceneName = event.target.value;
    updateSceneNameUI();
    updateDocumentTitle();
    if (activeSceneConfig) {
      activeSceneConfig.label = sceneName || activeSceneConfig.id;
      updateSceneSelectionUI();
      persistSceneList();
    }
    scheduleHistorySnapshot();
  });
}

if (sceneBackgroundInput) {
  sceneBackgroundInput.addEventListener("change", event => {
    setSceneBackground(event.target.value || DEFAULT_BACKGROUND_IMAGE);
  });
}

if (sceneBackgroundBrowseButton && sceneBackgroundFileInput) {
  sceneBackgroundBrowseButton.addEventListener("click", () => {
    sceneBackgroundFileInput.click();
  });
  sceneBackgroundFileInput.addEventListener("change", event => {
    const file = event.target.files && event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = loadEvent => {
      const result = loadEvent.target?.result;
      if (typeof result === "string") {
        setSceneBackground(result);
      }
    };
    reader.readAsDataURL(file);
    sceneBackgroundFileInput.value = "";
  });
}

if (backgroundWidthInput) {
  backgroundWidthInput.addEventListener("change", event => {
    if (isRunMode) return;
    setBackgroundWidthValue(event.target.value);
  });
}

if (backgroundHeightInput) {
  backgroundHeightInput.addEventListener("change", event => {
    if (isRunMode) return;
    setBackgroundHeightValue(event.target.value);
  });
}

if (backgroundLockRatioInput) {
  backgroundLockRatioInput.addEventListener("change", event => {
    if (isRunMode) return;
    setBackgroundLockRatioState(!!event.target.checked);
  });
}

if (newSceneButton) {
  newSceneButton.addEventListener("click", async () => {
    if (maskEditorState.active) {
      closeMaskEditor(false);
    }
    if (sceneDirty) {
      const choice = await confirmSceneNavigation("Sauvegarder la scène courante avant d'en créer une nouvelle ?");
      if (choice === "cancel") {
        return;
      }
      if (choice === "save") {
        await saveCurrentScene();
      }
    }
    const sceneLabel = window.prompt("Nom de la nouvelle scène :", `Scène ${scenesConfig.length + 1}`);
    if (!sceneLabel) return;
    const suggestedId = sanitizeSceneId(sceneLabel) || generateSceneId(sceneLabel);
    const rawId = window.prompt("Identifiant technique (sans espace) :", suggestedId) || suggestedId;
    const newId = sanitizeSceneId(rawId);
    if (!newId) {
      window.alert("Identifiant invalide.");
      return;
    }
    if (scenesConfig.some(scene => scene.id === newId)) {
      window.alert("Cet identifiant existe déjà.");
      return;
    }
    const newEntry = normalizeSceneEntry(
      {
        id: newId,
        label: sceneLabel.trim() || newId,
        dataUrl: defaultSceneDataUrl(newId),
        saveUrl: buildSceneSaveUrl(newId),
        deleteUrl: buildSceneDeleteUrl(newId),
        protected: false
      },
      { isDefault: false }
    );
    scenesConfig.push(newEntry);
    persistSceneList();
    const presetName = sceneLabel.trim() || newEntry.id;
    setActiveSceneConfig(newEntry, { presetName, presetBackground: DEFAULT_BACKGROUND_IMAGE });
    sceneBackground = DEFAULT_BACKGROUND_IMAGE;
    setSceneBackground(sceneBackground, { skipHistory: true });
    if (isRunMode) setRunMode(false);
    while (cancelCurrentAction());
    applyScenePayload(buildEmptyScenePayload(), { resetHistory: true, markSavedState: false });
    showSaveStatus("Nouvelle scène prête. Pense à sauvegarder.", true);
  });
}

if (deleteSceneButton) {
  deleteSceneButton.addEventListener("click", async () => {
    if (!activeSceneConfig || activeSceneConfig.protected || scenesConfig.length <= 1) {
      window.alert("Impossible de supprimer cette scène.");
      return;
    }
    const confirmDelete = window.confirm(`Supprimer la scène "${activeSceneConfig.label}" ?`);
    if (!confirmDelete) return;
    const remoteDeleted = await requestSceneDeletion(activeSceneConfig);
    if (!remoteDeleted) {
      showSaveStatus("Suppression serveur impossible. Fichier à retirer manuellement.", false);
    }
    scenesConfig = scenesConfig.filter(scene => scene !== activeSceneConfig);
    persistSceneList();
    const fallbackScene = scenesConfig[0];
    await switchToScene(fallbackScene);
    showSaveStatus("Scène supprimée.", true);
  });
}

if (rotateXButton) {
  rotateXButton.addEventListener("click", () => {
    toggleRotationTool("x");
  });
}

if (rotateYButton) {
  rotateYButton.addEventListener("click", () => {
    toggleRotationTool("y");
  });
}

if (resetRotationButton) {
  resetRotationButton.addEventListener("click", () => {
    if (!activePlane || rotationSession.active) return;
    resetPlaneRotation(activePlane);
    updateRotationButtons();
    scheduleHistorySnapshot();
  });
}

if (rotationXSlider) {
  rotationXSlider.addEventListener("input", event => {
    if (!activePlane || rotationSession.active || isRunMode) return;
    const value = THREE.MathUtils.clamp(Number(event.target.value), ROTATION_MIN, ROTATION_MAX);
    activePlane.rotationX = value;
    applyPlaneTransform(activePlane);
    updateHandleOverlayPositions();
    updateHeightGuides(activePlane);
    updateRotationSliders();
    scheduleHistorySnapshot();
  });
}

if (rotationYSlider) {
  rotationYSlider.addEventListener("input", event => {
    if (!activePlane || rotationSession.active || isRunMode) return;
    const value = THREE.MathUtils.clamp(Number(event.target.value), ROTATION_MIN, ROTATION_MAX);
    activePlane.rotationY = value;
    applyPlaneTransform(activePlane);
    updateHandleOverlayPositions();
    updateHeightGuides(activePlane);
    updateRotationSliders();
    scheduleHistorySnapshot();
  });
}

if (playerScaleSlider) {
  playerScaleSlider.addEventListener("input", event => {
    if (isRunMode || isBasePlaneLocked()) return;
    const value = THREE.MathUtils.clamp(Number(event.target.value), 0.3, 1.5);
    playerZoomFactor = value;
    updatePlayerScaleControls();
    scheduleHistorySnapshot();
  });
}

if (basePlaneButton) {
  basePlaneButton.addEventListener("click", () => setActivePlane(null));
}

if (cameraLockToggle) {
  cameraLockToggle.addEventListener("change", event => {
    setCameraLock(event.target.checked);
    updateBaseHeightControls();
    scheduleHistorySnapshot();
  });
}

if (baseTiltSlider) {
  baseTiltSlider.addEventListener("input", event => {
    const value = THREE.MathUtils.clamp(Number(event.target.value), 60, 90);
    if (!Number.isFinite(value)) return;
    setWalkPlaneTilt(value);
    customPlanes.forEach(plane => updatePlaneVisuals(plane));
    updateHandleOverlayPositions();
    updateBaseTiltControls();
    if (isRunMode) {
    initializeRunPosition();
  }
  scheduleHistorySnapshot();
});
}

if (baseHeightSlider) {
  baseHeightSlider.addEventListener("input", event => {
    if (isRunMode || isBasePlaneLocked()) return;
    const value = Number(event.target.value);
    if (!Number.isFinite(value)) return;
    setBasePlaneHeight(value);
  });
}

if (runSceneButton) {
  runSceneButton.addEventListener("click", () => {
    setRunMode(!isRunMode);
  });
}

if (saveSceneButton) {
  saveSceneButton.addEventListener("click", () => {
    saveCurrentScene();
  });
}

if (undoButton) {
  undoButton.addEventListener("click", () => {
    undoHistory();
  });
}

if (redoButton) {
  redoButton.addEventListener("click", () => {
    redoHistory();
  });
}

if (deletePlaneButton) {
  deletePlaneButton.addEventListener("click", () => {
    deleteActivePlane();
  });
}

if (addObjectButton) {
  addObjectButton.addEventListener("click", () => {
    handleInsertObjectClick();
  });
}

if (detourObjectButton) {
  detourObjectButton.addEventListener("click", () => {
    handleDetourObjectClick();
  });
}

if (deleteObjectButton) {
  deleteObjectButton.addEventListener("click", () => {
    deleteActiveObject();
  });
}

if (objectIdInput) {
  [
    objectIdInput,
    objectNameInput,
    objectTypeInput,
    objectSpriteInput,
    objectSpriteHiddenInput,
    objectSpriteOffsetXInput,
    objectSpriteOffsetYInput,
    objectSpriteOffsetZInput,
    objectWidthInput,
    objectHeightInput,
    objectNamePosXInput,
    objectNamePosYInput,
    objectPlaneSelect,
    objectLockedInput,
    objectNameVisibleInput,
    objectNearbyInput,
    objectHasCollisionInput
  ].forEach(input => {
    if (!input) return;
    const events = input.tagName === "SELECT" ? ["change"] : ["input", "change"];
    events.forEach(evt => input.addEventListener(evt, () => syncActiveObjectFromForm()));
  });
}

if (objectSpriteBrowseButton && objectSpriteFileInput) {
  objectSpriteBrowseButton.addEventListener("click", () => {
    objectSpriteFileInput.click();
  });
  objectSpriteFileInput.addEventListener("change", event => {
    const file = event.target.files && event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.addEventListener("load", () => {
      if (typeof reader.result === "string") {
        objectSpriteInput.value = reader.result;
        syncActiveObjectFromForm();
      }
    });
    reader.addEventListener("error", err => {
      console.warn("Impossible de lire le fichier sélectionné :", err);
    });
    reader.readAsDataURL(file);
    event.target.value = "";
  });
}

if (editSpriteButton) {
  editSpriteButton.addEventListener("click", () => {
    if (activeObject?.sprite) {
      openMaskEditor(activeObject);
    }
  });
}

if (maskApplyButton) {
  maskApplyButton.addEventListener("click", () => {
    closeMaskEditor(true);
  });
}

if (maskCancelButton) {
  maskCancelButton.addEventListener("click", () => {
    closeMaskEditor(false);
  });
}

if (maskToolToggleButton) {
  maskToolToggleButton.addEventListener("click", () => {
    toggleMaskTool();
  });
}

if (maskZoomSlider) {
  maskZoomSlider.addEventListener("input", () => updateMaskZoom());
}

if (maskBrushSlider) {
  maskBrushSlider.addEventListener("input", () => updateMaskBrushSize());
  updateMaskBrushSize();
}
if (maskShapeSquareButton) {
  maskShapeSquareButton.addEventListener("click", () => setMaskBrushShape("square"));
}
if (maskShapeRoundButton) {
  maskShapeRoundButton.addEventListener("click", () => setMaskBrushShape("round"));
}
updateMaskBrushShapeButtons();

if (maskEditorCanvas) {
  maskEditorCanvas.addEventListener("pointerdown", handleMaskPointerDown);
  maskEditorCanvas.addEventListener("pointermove", handleMaskPointerMove);
  maskEditorCanvas.addEventListener("pointerup", handleMaskPointerUp);
  maskEditorCanvas.addEventListener("pointercancel", handleMaskPointerUp);
}

if (detourCanvas) {
  detourCanvas.addEventListener("pointerdown", onDetourPointerDown);
  detourCanvas.addEventListener("pointermove", onDetourPointerMove);
  detourCanvas.addEventListener("dblclick", onDetourDoubleClick);
}

function onKeyDown(event) {
  if (maskEditorState.active) {
    if (event.key && event.key.toLowerCase() === "x") {
      event.preventDefault();
      toggleMaskTool();
    }
    if (event.key === "Escape") {
      event.preventDefault();
      closeMaskEditor(false);
    } else if (event.key === "Enter") {
      event.preventDefault();
      closeMaskEditor(true);
    }
    return;
  }
  if (handleHistoryShortcuts(event)) return;
  if (objectMode === "detour") {
    if (event.key === "Escape") {
      event.preventDefault();
      clearDetourSession();
      setObjectMode(null);
      return;
    }
    if (event.key === "Enter") {
      event.preventDefault();
      finalizeDetourPolygon();
      return;
    }
  }
  if (event.key === "Escape") {
    event.preventDefault();
    if (cancelCurrentAction()) return;
  }
  if (!MOVE_KEY_CODES.has(event.code)) return;
  keyState[event.code] = true;
  if (isRunMode) event.preventDefault();
}

function onKeyUp(event) {
  if (!MOVE_KEY_CODES.has(event.code)) return;
  keyState[event.code] = false;
  if (isRunMode) event.preventDefault();
}

window.addEventListener("keydown", onKeyDown);
window.addEventListener("keyup", onKeyUp);

updateRunModeUI();
updateRotationButtons();
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initToolPanels, { once: true });
} else {
  initToolPanels();
}
loadInitialScene();
setCameraLock(true);
updateRunPathPanel();

const targetMarker = new THREE.Mesh(
  new THREE.ConeGeometry(6, 12, 16),
  new THREE.MeshBasicMaterial({ color: 0x00ffff })
);
targetMarker.rotation.x = Math.PI;
scene.add(targetMarker);
targetMarker.visible = false;

const runPathLineMaterial = new THREE.LineBasicMaterial({
  color: 0xff00d4,
  transparent: true,
  opacity: 0.75,
  depthWrite: false
});
const runPathLine = new THREE.Line(new THREE.BufferGeometry(), runPathLineMaterial);
runPathLine.renderOrder = 40;
runPathLine.visible = false;
scene.add(runPathLine);

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let currentPoint = new THREE.Vector3();
let lockTarget = false;
let currentPointPlane = null;

function updatePointer(event) {
  const rect = renderer.domElement.getBoundingClientRect();
  pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
}

function getPlaneIntersectionFromClientPoint(clientX, clientY, plane, options = {}) {
  if (!plane || !plane.root) return null;
  const rect = renderer.domElement.getBoundingClientRect();
  if (!rect.width || !rect.height) return null;
  const prevX = pointer.x;
  const prevY = pointer.y;
  pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  const localPoint = getPointerIntersectionOnPlane(plane, options);
  pointer.x = prevX;
  pointer.y = prevY;
  if (!localPoint) return null;
  return { x: localPoint.x, y: localPoint.y, z: localPoint.z };
}

function projectPointer() {
  if (activePlane) {
    const localPoint = getPointerIntersectionOnPlane(activePlane);
    if (!localPoint) return false;
    clampPointToPolygon(activePlane, localPoint);
    tmpWorldPosition.set(localPoint.x, localPoint.y, 0);
    activePlane.root.localToWorld(tmpWorldPosition);
    currentPoint.copy(tmpWorldPosition);
    currentPointPlane = activePlane;
    return true;
  }
  currentPointPlane = null;
  raycaster.setFromCamera(pointer, camera);
  const intersects = raycaster.intersectObject(walkPlane);
  if (intersects.length) {
    currentPoint.copy(intersects[0].point);
    return true;
  }
  return false;
}

function updateSegmentHover() {
  if (rotationSession.active || pendingAttachment || isRunMode) {
    clearSegmentHover();
    return;
  }
  const candidates = [];
  if (activePlane && (activePlane.polygon?.length || 0) >= 2) {
    candidates.push({ kind: "plane", owner: activePlane, plane: activePlane });
  }
  if (
    activeObject &&
    !activeObject.locked &&
    objectMode !== "detour" &&
    activeObject.hasCollision !== false &&
    (activeObject.polygon?.length || 0) >= 2
  ) {
    const plane = getObjectPlane(activeObject);
    if (plane?.root) {
      candidates.push({ kind: "object", owner: activeObject, plane });
    }
  }
  if (!candidates.length) {
    clearSegmentHover();
    return;
  }
  let bestTarget = null;
  let bestIndex = -1;
  let bestDistSq = Infinity;
  for (const target of candidates) {
    const plane = target.plane;
    if (!plane?.root) continue;
    const localPoint = getPointerIntersectionOnPlane(plane);
    if (!localPoint) continue;
    const polygon = target.owner.polygon || [];
    for (let i = 0; i < polygon.length; i++) {
      const current = polygon[i];
      const next = polygon[(i + 1) % polygon.length];
      if (!current || !next) continue;
      const distanceSq = distanceSqPointToSegment(
        { x: localPoint.x, y: localPoint.y },
        { x: current.x, z: current.z },
        { x: next.x, z: next.z }
      );
      if (distanceSq < bestDistSq) {
        bestDistSq = distanceSq;
        bestIndex = i;
        bestTarget = target;
      }
    }
  }
  if (bestTarget && bestIndex >= 0 && bestDistSq <= SEGMENT_HOVER_DISTANCE_SQ) {
    const changed =
      segmentHoverState.index !== bestIndex ||
      segmentHoverState.owner !== bestTarget.owner ||
      segmentHoverState.kind !== bestTarget.kind;
    if (changed) {
      segmentHoverState.index = bestIndex;
      segmentHoverState.owner = bestTarget.owner;
      segmentHoverState.kind = bestTarget.kind;
      segmentHoverState.plane = bestTarget.plane;
      updateCanvasCursor();
    }
    updatePolygonSegmentHighlight(bestTarget.kind, bestTarget.owner, bestTarget.plane, bestIndex);
  } else {
    clearSegmentHover();
  }
}

function collectPlanesUnderPointer(target = tmpPlaneHits) {
  target.length = 0;
  tmpPlaneMeshes.length = 0;
  customPlanes.forEach(plane => {
    if (plane?.mesh && plane.mesh.visible !== false) {
      tmpPlaneMeshes.push(plane.mesh);
    }
  });
  if (!tmpPlaneMeshes.length) return target;
  raycaster.setFromCamera(pointer, camera);
  const intersects = raycaster.intersectObjects(tmpPlaneMeshes, true);
  if (!intersects.length) return target;
  const seen = new Set();
  intersects.forEach(hit => {
    const mesh = hit.object;
    if (!mesh) return;
    const plane = mesh.userData?.plane;
    if (!plane || seen.has(plane)) return;
    seen.add(plane);
    target.push({
      plane,
      distance: hit.distance,
      point: hit.point.clone()
    });
  });
  return target;
}

function trySelectPlaneFromPointer() {
  const hits = collectPlanesUnderPointer();
  if (!hits.length) {
    planeClickCycle.planes = [];
    planeClickCycle.index = -1;
    return false;
  }
  const stack = hits.map(entry => entry.plane);
  const now = typeof performance !== "undefined" ? performance.now() : Date.now();
  const sameStack =
    stack.length === planeClickCycle.planes.length &&
    stack.every((plane, index) => planeClickCycle.planes[index] === plane);
  const worldPoint = hits[0]?.point || null;
  const distance = worldPoint ? planeClickCycle.point.distanceTo(worldPoint) : Infinity;
  let targetIndex = 0;
  if (
    sameStack &&
    stack.length > 1 &&
    now - planeClickCycle.lastTime < PLANE_CLICK_TIME_MS &&
    distance < PLANE_CLICK_DISTANCE
  ) {
    targetIndex = (planeClickCycle.index + 1) % stack.length;
  }
  planeClickCycle.lastTime = now;
  if (worldPoint) planeClickCycle.point.copy(worldPoint);
  planeClickCycle.planes = stack.slice();
  planeClickCycle.index = targetIndex;
  setActivePlane(stack[targetIndex]);
  return true;
}

function updateHoveredPlaneHighlight() {
  if (isRunMode) return;
  const hits = collectPlanesUnderPointer();
  const plane = hits.length ? hits[0].plane : null;
  setHighlightedPlane(plane);
}

function onCanvasPointerDown(event) {
  if (event.target !== renderer.domElement) return;
  updatePointer(event);
  if (handleSceneObjectPointerDown(event)) return;
  if (isRunMode || rotationSession.active || pendingAttachment) return;
  if (segmentHoverState.index < 0 || !segmentHoverState.owner || !segmentHoverState.plane) return;
  event.preventDefault();
  beginSegmentDrag(event);
}

function updatePlayer() {
  if (!currentPoint) return;
  tmpPlayerTarget.copy(currentPoint);
  player.position.lerp(tmpPlayerTarget, 0.18);
  targetMarker.position.set(currentPoint.x, currentPoint.y + 1, currentPoint.z);
  targetMarker.visible = true;

  const distance = camera.position.distanceTo(player.position);
  const scale = THREE.MathUtils.clamp(380 / distance, 0.65, 1.6) * playerZoomFactor;
  player.scale.set(PLAYER_BASE_WIDTH * scale, PLAYER_BASE_HEIGHT * scale, 1);
}

function updateSpriteDepthOrdering() {
  sceneObjects.forEach(object => updateObjectRenderOrder(object));
  player.renderOrder = computeScreenRenderOrder(player.position, 20);
}

function updateHud() {
  if (!hudCoords || !currentPoint) return;
  let text = `x:${currentPoint.x.toFixed(1)} y:${currentPoint.y.toFixed(1)} z:${currentPoint.z.toFixed(1)}`;
  if (isRunMode) {
    const mainZone = currentPointPlane?.name || "Plan de base";
    text += ` | zone: ${mainZone}`;
    if (currentPlayerOverlaps.length > 1) {
      const additional = currentPlayerOverlaps
        .filter(plane => plane && plane !== currentPointPlane)
        .map(plane => plane.name)
        .filter(Boolean);
      if (additional.length) {
        text += ` (+${additional.join(", ")})`;
      }
    }
    if (currentSlopeDeg) {
      text += ` | pente: ${currentSlopeDeg.toFixed(0)}°${currentSlopeIsSteep ? " (steep)" : ""}`;
    }
  }
  hudCoords.textContent = text;
}

function onPointerMove(event) {
  updatePointer(event);
  if (objectDragState.active) {
    updateObjectDrag(event);
    return;
  }
  if (polygonHandleState.active) {
    updatePolygonHandleDrag(event);
    return;
  }
  if (isRunMode) return;
  if (pendingAttachment) {
    updatePendingPlaneFromPointer();
  }
  if (rotationSession.active) {
    updateRotationFromPointer(event);
    return;
  }
  if (segmentDragState.active) {
    updateSegmentDrag(event);
    return;
  }
  updateObjectHover();
  updateSegmentHover();
  updateHoveredPlaneHighlight();
  if (lockTarget) return;
  if (projectPointer()) {
    updateHud();
  }
}

function onCanvasClick(event) {
  updatePointer(event);
  if (isRunMode) {
    handleRunModeClick(event);
    return;
  }
  if (pendingAttachment) {
    finalizePendingPlanePlacement();
    return;
  }
  if (handleRotationClick(event)) return;
  if (objectMode !== "detour" && trySelectObjectFromPointer()) return;
  if (trySelectPlaneFromPointer()) return;
  if (suppressClickToggle) {
    suppressClickToggle = false;
    return;
  }
  lockTarget = !lockTarget;
}

function handleRotationClick(event) {
  if (rotationSession.active) {
    finishRotationSession();
    suppressClickToggle = true;
    return true;
  }
  if (!rotationTool) return false;
  if (!activePlane) {
    rotationTool = null;
    updateRotationButtons();
    return false;
  }
  const localPoint = getPointerIntersectionOnPlane(activePlane);
  if (!localPoint) return false;
  startRotationSession(localPoint, event);
  return true;
}

function handleRunModeClick(event) {
  if (!isRunMode) return;
  if (event && event.button && event.button !== 0) return;
  event?.preventDefault?.();
  const mesh = ensureNavMeshBuilt();
  if (NAV_MESH_ENABLED && (!mesh || !mesh.length)) {
    updateRunPathPanel({ status: "Aucune zone walkable disponible." });
    return;
  }
  const hits = collectPlanesUnderPointer();
  let plane = hits.length ? hits[0].plane : null;
  let navPoint = null;
  let targetPlane = null;
  if (plane) {
    const localPoint = getPointerIntersectionOnPlane(plane);
    if (!localPoint) return;
    tmpPointer2D.x = localPoint.x;
    tmpPointer2D.y = localPoint.y;
    clampNavPointToWalkable(plane, tmpPointer2D);
    navPoint = planeLocalToNavPoint(tmpPointer2D);
    targetPlane = plane;
  } else {
    raycaster.setFromCamera(pointer, camera);
    const groundHits = raycaster.intersectObject(walkPlane);
    if (!groundHits.length) {
      updateRunPathPanel({ status: "Clique sur une zone walkable." });
      return;
    }
    const hit = groundHits[0].point;
    const nearest = findNearestWalkableNavPoint(hit, runPlane || null);
    if (nearest) {
      navPoint = { x: nearest.navPoint.x, y: nearest.navPoint.y };
      targetPlane = nearest.plane;
    } else {
      updateRunPathPanel({ status: "Aucune zone accessible à proximité." });
      return;
    }
  }
  if (!navPoint) return;
  requestRunClickPath({ x: navPoint.x, y: navPoint.y }, targetPlane);
}

function onCanvasDoubleClick(event) {
  if (pendingAttachment) return;
  if (rotationTool || rotationSession.active || isRunMode) return;
  updatePointer(event);
  if (activeObject && !activeObject.locked && objectMode !== "detour" && activeObject.hasCollision !== false) {
    const plane = getObjectPlane(activeObject);
    if (!plane) return;
    const localPoint = getPointerIntersectionOnPlane(plane);
    if (!localPoint) return;
    tmpPointer2D.x = localPoint.x;
    tmpPointer2D.y = localPoint.y;
    addVertexToObject(activeObject, plane, tmpPointer2D);
    suppressClickToggle = true;
    return;
  }
  if (!activePlane) return;
  const localPoint = getPointerIntersectionOnPlane(activePlane);
  if (!localPoint) return;
  tmpPointer2D.x = localPoint.x;
  tmpPointer2D.y = localPoint.y;
  addVertexToPlane(activePlane, tmpPointer2D);
  suppressClickToggle = true;
}

function beginHandleDrag(event, plane, index, element) {
  if (!plane || index < 0) return;
  if (!beginPolygonHandleDrag(event, "plane", plane, plane, index, element)) return;
  clearSegmentHover();
  updatePolygonHandleDrag(event);
}

function beginPolygonHandleDrag(event, kind, owner, plane, index, element) {
  if (!owner || !plane || index < 0) return false;
  const polygon = owner.polygon || [];
  if (!polygon.length || !polygon[index]) return false;
  if (event?.clientX != null && event?.clientY != null) {
    updatePointer(event);
  }
  beginInteractionCapture();
  polygonHandleState.active = true;
  polygonHandleState.kind = kind;
  polygonHandleState.owner = owner;
  polygonHandleState.plane = plane;
  polygonHandleState.index = index;
  polygonHandleState.pointerId = event.pointerId ?? null;
  polygonHandleState.element = element ?? null;
  polygonHandleState.startLocal.x = polygon[index].x;
  polygonHandleState.startLocal.y = -(polygon[index].z ?? 0);
  polygonHandleState.preservedAnchor = kind === "object" ? getObjectAnchorLocal(owner) : null;
  controls.enabled = false;
  suppressClickToggle = true;
  player.visible = false;
  targetMarker.visible = false;
  if (polygonHandleState.pointerId != null && renderer.domElement.setPointerCapture) {
    try {
      renderer.domElement.setPointerCapture(polygonHandleState.pointerId);
    } catch (err) {
      /* noop */
    }
  }
  if (polygonHandleState.element) {
    polygonHandleState.element.classList.remove("hover");
    polygonHandleState.element.classList.add("dragging");
  }
  updatePolygonHandleDrag(event);
  return true;
}

function updatePolygonHandleDrag(event = null) {
  if (!polygonHandleState.active || !polygonHandleState.owner || !polygonHandleState.plane) return;
  const owner = polygonHandleState.owner;
  const plane = polygonHandleState.plane;
  const polygon = owner.polygon || [];
  const index = polygonHandleState.index;
  if (!polygon[index]) return;
  let localPoint = null;
  if (event?.clientX != null && event?.clientY != null) {
    localPoint = getPlaneIntersectionFromClientPoint(event.clientX, event.clientY, plane);
  }
  if (!localPoint) {
    localPoint = getPointerIntersectionOnPlane(plane);
  }
  if (!localPoint) return;
  let targetX = localPoint.x;
  let targetY = localPoint.y;
  const freePlacement = !!(event?.ctrlKey || event?.metaKey);
  if (!freePlacement) {
    const startX = polygonHandleState.startLocal.x;
    const startY = polygonHandleState.startLocal.y;
    const dx = targetX - startX;
    const dy = targetY - startY;
    if (Math.abs(dx) >= Math.abs(dy)) {
      targetY = startY;
    } else {
      targetX = startX;
    }
    const snapPoint = findSnapPoint(targetX, targetY, {
      skipPlane: polygonHandleState.kind === "plane" ? owner : null,
      skipObject: polygonHandleState.kind === "object" ? owner : null,
      skipIndex: index,
      includePlanes: true,
      includeObjects: polygonHandleState.kind === "object",
      filter: (candidate, candidateIndex, distSq) => {
        if (candidate === owner && candidateIndex === index) return false;
        return distSq > MIN_VERTEX_DISTANCE_SQ;
      }
    });
    if (snapPoint) {
      targetX = snapPoint.x;
      targetY = snapPoint.y;
    }
  }
  if (wouldPolygonSelfIntersect(owner, { x: targetX, y: targetY }, index)) {
    return;
  }
  const vertex = polygon[index];
  vertex.x = targetX;
  vertex.z = -targetY;
  if (polygonHandleState.kind === "object") {
    applyObjectAnchorLocal(owner, polygonHandleState.preservedAnchor);
    updateSceneObjectTransform(owner);
  } else {
    updatePlaneVisuals(owner);
    updateHeightGuides(owner);
  }
  updateHandleOverlayPositions();
}

function endPolygonHandleDrag(cancelled = false) {
  if (!polygonHandleState.active) return;
  if (polygonHandleState.pointerId != null && renderer.domElement.releasePointerCapture) {
    try {
      renderer.domElement.releasePointerCapture(polygonHandleState.pointerId);
    } catch (err) {
      /* noop */
    }
  }
  const owner = polygonHandleState.owner;
  const kind = polygonHandleState.kind;
  const index = polygonHandleState.index;
  const preservedAnchor = polygonHandleState.preservedAnchor;
  if (polygonHandleState.element) polygonHandleState.element.classList.remove("dragging");
  polygonHandleState.active = false;
  polygonHandleState.kind = null;
  polygonHandleState.owner = null;
  polygonHandleState.plane = null;
  polygonHandleState.index = -1;
  polygonHandleState.pointerId = null;
  polygonHandleState.element = null;
  polygonHandleState.preservedAnchor = null;
  refreshControlsEnabled();
  player.visible = true;
  targetMarker.visible = true;
  if (cancelled) {
    cancelInteractionCapture();
    return;
  }
  if (owner) {
    mergeDraggedVertexIfNeeded(owner, index);
    enforceMinimumVertexDistance(owner);
    if (kind === "object") {
      applyObjectAnchorLocal(owner, preservedAnchor);
      updateSceneObjectTransform(owner);
    } else {
      updatePlaneVisuals(owner);
      updateHeightGuides(owner);
    }
    updateHandleOverlayPositions();
  }
  updateSegmentHover();
  updateCanvasCursor();
  commitInteractionCapture();
}

function onScenePointerUp(event) {
  if (event?.clientX != null && event?.clientY != null) {
    updatePointer(event);
  }
  endObjectDrag();
  endPolygonHandleDrag();
  endSegmentDrag();
}

function beginSegmentDrag(event) {
  if (segmentDragState.active) return true;
  const owner = segmentHoverState.owner;
  const plane = segmentHoverState.plane;
  const kind = segmentHoverState.kind;
  const index = segmentHoverState.index;
  if (!owner || !plane || index < 0 || rotationSession.active || pendingAttachment || isRunMode) return false;
  if (kind === "object" && owner.hasCollision === false) return false;
  const localPoint = getPointerIntersectionOnPlane(plane);
  if (!localPoint) return false;
  const polygon = owner.polygon || [];
  if (polygon.length < 2) return false;
  const vertexA = polygon[index];
  const vertexB = polygon[(index + 1) % polygon.length];
  if (!vertexA || !vertexB) return false;
  beginInteractionCapture();
  segmentDragState.active = true;
  segmentDragState.kind = kind || "plane";
  segmentDragState.owner = owner;
  segmentDragState.plane = plane;
  segmentDragState.index = index;
  segmentDragState.startLocal.x = localPoint.x;
  segmentDragState.startLocal.y = localPoint.y;
  segmentDragState.startVertexA.x = vertexA.x;
  segmentDragState.startVertexA.y = -vertexA.z;
  segmentDragState.startVertexB.x = vertexB.x;
  segmentDragState.startVertexB.y = -vertexB.z;
  segmentDragState.preservedAnchor =
    segmentDragState.kind === "object" ? getObjectAnchorLocal(owner) : null;
  const dirX = segmentDragState.startVertexB.x - segmentDragState.startVertexA.x;
  const dirY = segmentDragState.startVertexB.y - segmentDragState.startVertexA.y;
  const length = Math.hypot(dirX, dirY);
  if (length > 1e-4) {
    segmentDragState.normal.x = -dirY / length;
    segmentDragState.normal.y = dirX / length;
  } else {
    segmentDragState.normal.x = 0;
    segmentDragState.normal.y = 1;
  }
  const moveOriginal = !!event.shiftKey;
  segmentDragState.extruding = !moveOriginal;
  if (segmentDragState.extruding) {
    const newVertexA = { x: vertexA.x, z: vertexA.z };
    const newVertexB = { x: vertexB.x, z: vertexB.z };
    polygon.splice(index + 1, 0, newVertexB);
    polygon.splice(index + 1, 0, newVertexA);
    segmentDragState.extrudeIndexA = index + 1;
    segmentDragState.extrudeIndexB = index + 2;
    segmentHoverState.index = segmentDragState.extrudeIndexA;
    segmentHoverState.owner = owner;
    segmentHoverState.kind = segmentDragState.kind;
    segmentHoverState.plane = plane;
    if (segmentDragState.kind === "object") {
      applyObjectAnchorLocal(owner, segmentDragState.preservedAnchor);
      updateSceneObjectTransform(owner);
      updateObjectCollisionVisual(owner, plane);
    } else {
      updatePlaneVisuals(owner);
      updateHeightGuides(owner);
    }
    updateHandleOverlayPositions();
  } else {
    segmentDragState.extrudeIndexA = index;
    segmentDragState.extrudeIndexB = (index + 1) % polygon.length;
  }
  updatePolygonSegmentHighlight(
    segmentDragState.kind,
    owner,
    plane,
    segmentDragState.extruding ? segmentDragState.extrudeIndexA : segmentDragState.index
  );
  suppressClickToggle = true;
  controls.enabled = false;
  player.visible = false;
  targetMarker.visible = false;
  updateCanvasCursor();
  updateSegmentDrag(event);
  return true;
}

function updateSegmentDrag(event = null) {
  if (!segmentDragState.active || !segmentDragState.plane || !segmentDragState.owner) return;
  const plane = segmentDragState.plane;
  const owner = segmentDragState.owner;
  const localPoint = getPointerIntersectionOnPlane(plane);
  if (!localPoint) return;
  const dx = localPoint.x - segmentDragState.startLocal.x;
  const dy = localPoint.y - segmentDragState.startLocal.y;
  const polygon = owner.polygon || [];
  if (!polygon.length) return;
  const indexA = segmentDragState.extruding
    ? segmentDragState.extrudeIndexA
    : segmentDragState.index % polygon.length;
  const indexB = segmentDragState.extruding
    ? segmentDragState.extrudeIndexB
    : (segmentDragState.index + 1) % polygon.length;
  if (indexA < 0 || indexB < 0) return;
  const vertexA = polygon[indexA];
  const vertexB = polygon[indexB];
  if (!vertexA || !vertexB) return;
  const axisX = segmentDragState.normal.x;
  const axisY = segmentDragState.normal.y;
  const offset = dx * axisX + dy * axisY;
  vertexA.x = segmentDragState.startVertexA.x + axisX * offset;
  vertexA.z = -(segmentDragState.startVertexA.y + axisY * offset);
  vertexB.x = segmentDragState.startVertexB.x + axisX * offset;
  vertexB.z = -(segmentDragState.startVertexB.y + axisY * offset);
  updatePolygonSegmentHighlight(
    segmentDragState.kind,
    owner,
    plane,
    segmentDragState.extruding && segmentDragState.extrudeIndexA >= 0
      ? segmentDragState.extrudeIndexA
      : segmentDragState.index
  );
  if (segmentDragState.kind === "object") {
    applyObjectAnchorLocal(owner, segmentDragState.preservedAnchor);
    updateSceneObjectTransform(owner);
    updateObjectCollisionVisual(owner, plane);
  } else {
    updatePlaneVisuals(owner);
    updateHeightGuides(owner);
  }
  updateHandleOverlayPositions();
  updateHud();
}

function endSegmentDrag(cancelled = false) {
  if (!segmentDragState.active) return;
  const owner = segmentDragState.owner;
  const kind = segmentDragState.kind;
  const plane = segmentDragState.plane;
  const preservedAnchor = segmentDragState.preservedAnchor;
  segmentDragState.active = false;
  segmentDragState.kind = null;
  segmentDragState.owner = null;
  segmentDragState.plane = null;
  segmentDragState.index = -1;
  segmentDragState.extruding = false;
  segmentDragState.extrudeIndexA = -1;
  segmentDragState.extrudeIndexB = -1;
  segmentDragState.preservedAnchor = null;
  refreshControlsEnabled();
  player.visible = true;
  targetMarker.visible = true;
  if (!cancelled && owner) {
    if (kind === "object") {
      applyObjectAnchorLocal(owner, preservedAnchor);
      updateSceneObjectTransform(owner);
      updateObjectCollisionVisual(owner, plane);
    } else {
      updatePlaneVisuals(owner);
      updateHeightGuides(owner);
    }
    updateHandleOverlayPositions();
  }
  updateSegmentHover();
  updateCanvasCursor();
  if (cancelled) {
    cancelInteractionCapture();
  } else {
    commitInteractionCapture();
  }
}

window.addEventListener("mousemove", onPointerMove);
window.addEventListener("pointermove", onPointerMove);
renderer.domElement.addEventListener("click", onCanvasClick);
renderer.domElement.addEventListener("pointerdown", onCanvasPointerDown);
renderer.domElement.addEventListener("dblclick", onCanvasDoubleClick);
window.addEventListener("pointerup", onScenePointerUp);
window.addEventListener("pointercancel", onScenePointerUp);
window.addEventListener("keydown", onGlobalKeyDown);
window.addEventListener("resize", () => {
  applyRendererScale();
  const viewWidth = renderer.domElement.clientWidth || window.innerWidth;
  const viewHeight = renderer.domElement.clientHeight || window.innerHeight;
  camera.aspect = viewWidth / viewHeight;
  camera.updateProjectionMatrix();
  updateBackgroundPlane();
  updateHandleOverlayPositions();
  updateDetourCanvasSize();
  drawDetourOverlay();
});

function updateBackgroundPlane() {
  if (!backgroundPlane) return;
  const plane = ensureBackgroundPlane();
  ensureBackgroundSizeDefaults();
  const width = Math.abs(backgroundPlaneWidth) || 1;
  const height = Math.abs(backgroundPlaneHeight) || 1;
  plane.scale.set(width, height, 1);
  plane.visible = !!plane.material?.map;
  if (walkGrid) {
    const baseWidth =
      walkGrid.userData?.baseWidth ||
      (walkGrid.geometry?.parameters?.width ? Math.abs(walkGrid.geometry.parameters.width) : 500);
    walkGrid.scale.x = baseWidth > 0 ? width / baseWidth : 1;
  }
  updateBackgroundSizeControls();
}

function addVertexToPlane(plane, localPoint) {
  addVertexToPolygonTarget(plane, localPoint, "plane");
}

function addVertexToObject(object, plane, localPoint) {
  addVertexToPolygonTarget(object, localPoint, "object");
}

function isEditableTarget(element) {
  if (!element) return false;
  if (element.isContentEditable) return true;
  const tag = element.tagName?.toLowerCase();
  if (tag === "textarea" || tag === "select") return true;
  if (tag === "input") {
    const type = element.type?.toLowerCase();
    const nonTextTypes = ["checkbox", "radio", "button", "submit", "reset", "color", "file"];
    if (nonTextTypes.includes(type)) return false;
    return !element.readOnly && !element.disabled;
  }
  return false;
}

function onGlobalKeyDown(event) {
  if (maskEditorState.active) {
    if (event.key === "Escape") {
      event.preventDefault();
      closeMaskEditor(false);
    }
    return;
  }
  const editable = isEditableTarget(event.target);
  if (event.key === "Escape" && isRunMode) {
    event.preventDefault();
    setRunMode(false);
    return;
  }
  if (event.key === "Backspace" && !editable && !isRunMode && !pendingAttachment) {
    if (activeObject && !activeObject.locked && objectMode !== "detour") {
      event.preventDefault();
      deleteActiveObject();
      return;
    }
    if (activePlane && !activePlane.isPending && !rotationSession.active) {
      event.preventDefault();
      deleteActivePlane();
      return;
    }
  }
  if (
    (event.key === "ArrowUp" || event.key === "ArrowDown") &&
    !editable &&
    !isRunMode &&
    !isBasePlaneLocked() &&
    !pendingAttachment &&
    objectMode !== "detour"
  ) {
    const delta = event.shiftKey ? 10 : 1;
    const offset = event.key === "ArrowUp" ? delta : -delta;
    setBasePlaneHeight(getBasePlaneHeight() + offset);
    event.preventDefault();
  }
}

function addVertexToPolygonTarget(owner, localPoint, kind) {
  if (!owner || !localPoint || !Array.isArray(owner.polygon)) return;
  const preservedAnchor = kind === "object" ? getObjectAnchorLocal(owner) : null;
  const insertIndex = findSegmentIndexForPoint(owner, localPoint);
  let projectedX = localPoint.x;
  let projectedY = localPoint.y;
  if (owner.polygon.length >= 1) {
    const a = owner.polygon[insertIndex];
    const b = owner.polygon[(insertIndex + 1) % owner.polygon.length];
    if (a && b) {
      const projected = projectPointOntoSegment2D(
        { x: localPoint.x, y: localPoint.y },
        { x: a.x, y: -a.z },
        { x: b.x, y: -b.z }
      );
      projectedX = projected.x;
      projectedY = projected.y;
    }
  }
  owner.polygon.splice(insertIndex + 1, 0, { x: projectedX, z: -projectedY });
  enforceMinimumVertexDistance(owner);
  if (kind === "object") {
    applyObjectAnchorLocal(owner, preservedAnchor);
    updateSceneObjectTransform(owner);
    updateObjectCollisionVisual(owner);
  } else {
    updatePlaneVisuals(owner);
  }
  updateHandleOverlayPositions();
  scheduleHistorySnapshot();
}

function animate(now = 0) {
  requestAnimationFrame(animate);
  const delta = lastFrameTime ? (now - lastFrameTime) / 16.666 : 1;
  lastFrameTime = now;
  controls.update();
  if (isRunMode) {
    updateRunMovement(delta);
  } else if (!lockTarget) {
    projectPointer();
  }
  updatePlayer();
  if (isRunMode) {
    followPlayerInViewport();
  }
  updateSpriteDepthOrdering();
  if (!isRunMode) updateHandleOverlayPositions();
  renderer.render(scene, camera);
}

updatePointer({ clientX: window.innerWidth / 2, clientY: window.innerHeight / 2 });
projectPointer();
updateHud();
requestAnimationFrame(animate);

function serializePlane(plane) {
  return {
    id: plane.id,
    name: plane.name,
    priority: getPlanePriorityValue(plane),
    height: plane.height,
    rotationX: plane.rotationX || 0,
    rotationY: plane.rotationY || 0,
    rotationPivot: {
      x: plane.rotationPivot?.x || 0,
      y: plane.rotationPivot?.y || 0
    },
    limitLateral: !!plane.limitLateral,
    runSpeed: Number.isFinite(plane.runSpeed) ? plane.runSpeed : RUN_SPEED,
    polygon: plane.polygon.map(pt => ({ x: pt.x, z: pt.z }))
  };
}

function buildEmptyScenePayload() {
  const normalizedName = sceneName && sceneName.length ? sceneName : fallbackSceneName;
  const normalizedBackground = sceneBackground && sceneBackground.length ? sceneBackground : DEFAULT_BACKGROUND_IMAGE;
  return {
    sceneId,
    scene: {
      id: sceneId,
      name: normalizedName,
      background: normalizedBackground,
      backgroundConfig: {
        width: null,
        height: null,
        lockRatio: true
      }
    },
    camera: {
      mode: "perspective",
      fov: 40,
      position: { x: 0, y: 60, z: 360 },
      target: { x: 0, y: 60, z: 0 },
      locked: true
    },
    player: {
      zoom: 0.6
    },
    basePlane: {
      tilt: DEFAULT_TILT,
      height: 0
    },
    nextPlanePriority: 1,
    planes: [],
    objects: []
  };
}

function buildScenePayload() {
  const serializedBackgroundConfig = {
    width: Number.isFinite(backgroundPlaneWidth) ? backgroundPlaneWidth : null,
    height: Number.isFinite(backgroundPlaneHeight) ? backgroundPlaneHeight : null,
    lockRatio: !!backgroundLockRatio
  };
  return {
    sceneId,
    updatedAt: new Date().toISOString(),
    scene: {
      id: sceneId,
      name: sceneName || fallbackSceneName,
      background: sceneBackground || DEFAULT_BACKGROUND_IMAGE,
      backgroundConfig: serializedBackgroundConfig
    },
    camera: {
      mode: "perspective",
      fov: cameraFov,
      position: { x: camera.position.x, y: camera.position.y, z: camera.position.z },
      target: { x: controls.target.x, y: controls.target.y, z: controls.target.z },
      locked: isCameraLocked
    },
    player: {
      zoom: playerZoomFactor
    },
    basePlane: {
      tilt: globalTilt,
      height: walkPlane.position.y
    },
    nextPlanePriority,
    planes: customPlanes.map(serializePlane),
    objects: sceneObjects.map(serializeObjectState)
  };
}

function downloadPayload(text, filename) {
  const blob = new Blob([text], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

function showSaveStatus(message, success = true) {
  if (!saveStatusEl) return;
  if (saveStatusTimeout) clearTimeout(saveStatusTimeout);
  saveStatusEl.textContent = message;
  saveStatusEl.classList.remove("success", "error");
  saveStatusEl.classList.add(success ? "success" : "error");
  saveStatusTimeout = setTimeout(() => {
    saveStatusEl.textContent = "";
    saveStatusEl.classList.remove("success", "error");
  }, 5000);
}

async function saveCurrentScene() {
  const payload = buildScenePayload();
  const body = JSON.stringify(payload, null, 2);
  const filename = `${sceneId || "scene"}-proto3d.json`;
  const saveUrl = sceneSaveUrl || PROTO_CONFIG.saveUrl;
  if (saveUrl) {
    try {
      const resp = await fetch(saveUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body
      });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      showSaveStatus("Scène sauvegardée.", true);
      markSceneSaved();
      return;
    } catch (err) {
      console.error("saveCurrentScene", err);
      showSaveStatus("Serveur inaccessible, téléchargement local proposé.", false);
      downloadPayload(body, filename);
      markSceneSaved();
      return;
    }
  }
  downloadPayload(body, filename);
  showSaveStatus("JSON téléchargé. Remplacez le fichier manuellement.", false);
  markSceneSaved();
}

async function requestSceneDeletion(sceneConfig) {
  if (!sceneConfig || !sceneConfig.deleteUrl) {
    return true;
  }
  const url = sceneConfig.deleteUrl;
  const attempts = [
    { method: "POST", init: { method: "POST", body: "" } },
    { method: "DELETE", init: { method: "DELETE" } }
  ];
  let lastError = null;
  for (const attempt of attempts) {
    try {
      const response = await fetch(url, attempt.init);
      if (response.ok || response.status === 404) {
        return true;
      }
      if (attempt.method === "POST" && (response.status === 405 || response.status === 501)) {
        continue;
      }
      lastError = new Error(`HTTP ${response.status}`);
      if (attempt.method === "DELETE") {
        break;
      }
    } catch (error) {
      lastError = error;
      if (attempt.method === "DELETE") {
        break;
      }
    }
  }
  if (lastError) {
    console.warn("Suppression distante impossible :", lastError);
  }
  return false;
}
