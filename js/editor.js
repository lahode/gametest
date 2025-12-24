(function () {
  if (!window.EDITOR_MODE) return;

  const params = window.EDITOR_CONFIG || {};
  const roomId = params.roomId || "exterieur";
  const WALKZONE_MODES = ["sol", "plateforme", "escalier", "echelle"];
  const state = {
    roomId,
    polygons: [],
    selection: null,
    dragging: null,
    overlayCanvas: null,
    overlayCtx: null,
    selectionLabel: null,
    exportBox: null,
    detailsBox: null,
    listContainer: null,
    contextMenu: null,
    contextTarget: null,
    playerStart: { x: 0, y: 0 },
    playerStartEntry: { type: "playerStart" },
    nameEditorBox: null,
    nameInput: null,
    nameButton: null,
    nameEditingEntry: null,
    zoomLevel: 1,
    zoomLabel: null,
    saveStatus: null,
    history: [],
    historyIndex: -1,
    isRestoring: false,
    undoButton: null,
    redoButton: null,
    sceneSelect: null,
    sceneApplyButton: null,
    runButton: null,
    exitRunButton: null,
    horizonInput: null,
    horizonY: 260,
    roomLabel: null,
    horizonDirty: false,
    dirty: false,
    statusTimeout: null,
    historyInitialized: false,
    resetPending: true,
    isRunning: false,
    lastSavedSnapshot: null,
    createPanel: null,
    createButton: null,
    createInputs: {},
    creationHint: null,
    creatingWalkZone: null,
    tempPolygon: [],
    modeOptions: WALKZONE_MODES
  };

  const HORIZON_HANDLE_RADIUS = 8;
  const HORIZON_HIT_RANGE = 6;

  const EditorBridge = {
    onGameLoaded() {
      if (typeof window.stopMusic === "function") stopMusic();
      prepareScene();
      setupEditorUI();
      setupOverlay();
      attachEvents();
      refreshPolygons();
      drawOverlay();
      updateSelectionInfo();
    },
    getSelection() {
      return state.selection;
    }
  };

  window.EditorBridge = EditorBridge;
  window.EDITOR_PLAY_MODE = false;

  function prepareScene() {
    const overlay = document.getElementById("ui-overlay");
    if (overlay) overlay.classList.add("hidden");
    const canvas = document.getElementById("game-canvas");
    if (canvas) {
      canvas.style.cursor = "crosshair";
    }
    if (gameData && gameData.characters && gameData.characters.length && !currentCharacter) {
      currentCharacter = gameData.characters[0];
    }
    state.resetPending = true;
    state.roomId = roomId;
    goToLevel(state.roomId);
    currentState = "playing";
  }

  function setupEditorUI() {
    document.body.classList.add("editor-layout");

    const header = document.createElement("div");
    header.id = "editor-header";
    header.innerHTML = `
      <div class="editor-title">
        <h1>Éditeur</h1>
        <span class="editor-room">${state.roomId}</span>
      </div>
      <div class="editor-header-actions">
        <div class="editor-zoom">
          <button id="editor-zoom-out" class="icon-button" aria-label="Zoom out">-</button>
          <span id="editor-zoom-label">100%</span>
          <button id="editor-zoom-in" class="icon-button" aria-label="Zoom in">+</button>
        </div>
        <div class="editor-history">
          <button id="editor-undo" class="icon-button" aria-label="Undo">↶</button>
          <button id="editor-redo" class="icon-button" aria-label="Redo">↷</button>
        </div>
        <button id="editor-toggle-menu" class="icon-button" aria-label="Menu">☰</button>
      </div>
    `;
    document.body.appendChild(header);
    state.roomLabel = header.querySelector(".editor-room");
    updateRoomLabel();

    const menuPanel = document.createElement("div");
    menuPanel.id = "editor-menu";
    menuPanel.innerHTML = `
      <div class="menu-header">
        <h2>Options</h2>
      </div>
      <div class="editor-scene-controls">
        <label for="editor-scene-select">Scène :</label>
        <select id="editor-scene-select"></select>
        <div class="scene-actions">
          <button id="editor-switch-scene">Charger</button>
          <button id="editor-run-scene" class="primary">Run scene</button>
        </div>
      </div>
      <p>Clique une zone pour la sélectionner, glisse ses points pour les déplacer. Double-clique un segment pour ajouter un point.</p>
      <div class="editor-horizon-control">
        <label>Ligne d'horizon :
          <input id="editor-horizon-input" type="number" min="0" max="450" step="1">
        </label>
      </div>
      <div class="editor-actions">
        <button id="editor-btn-save" class="primary">Sauver</button>
        <button id="editor-btn-export">Exporter JSON</button>
        <button id="editor-btn-download">Télécharger</button>
        <button id="editor-btn-refresh">Recharger</button>
      </div>
      <p id="editor-save-status" class="editor-status"></p>
      <textarea id="editor-export-output" readonly placeholder="Le JSON apparaîtra ici"></textarea>
    `;
    document.body.appendChild(menuPanel);

    const exitRunButton = document.createElement("button");
    exitRunButton.id = "editor-exit-run";
    exitRunButton.textContent = "EDITER SCÈNE";
    exitRunButton.addEventListener("click", () => exitRunMode());
    document.body.appendChild(exitRunButton);

    const infoPanel = document.createElement("div");
    infoPanel.id = "editor-info-panel";
    infoPanel.innerHTML = `
      <div class="editor-selection">
        <span>Sélection :</span>
        <strong id="editor-selection-label">Aucune</strong>
      </div>
      <div id="editor-selection-details">
        <p>Aucun polygone sélectionné.</p>
      </div>
    `;
    document.body.appendChild(infoPanel);

    const zonesPanel = document.createElement("div");
    zonesPanel.id = "editor-zones-panel";
    zonesPanel.innerHTML = `
      <div class="zones-header">
        <span>Toutes les zones</span>
        <button id="editor-zones-close" class="icon-button" aria-label="Fermer">✕</button>
      </div>
      <div id="editor-polygons-list"></div>
    `;
    document.body.appendChild(zonesPanel);

    const zonesToggle = document.createElement("button");
    zonesToggle.id = "editor-zones-toggle";
    zonesToggle.textContent = "TOUTES LES ZONES";
    document.body.appendChild(zonesToggle);

    const creationHint = document.createElement("div");
    creationHint.id = "editor-creation-hint";
    creationHint.textContent = "Clique pour ajouter des points. Double-clique pour terminer.";
    document.body.appendChild(creationHint);

    state.selectionLabel = infoPanel.querySelector("#editor-selection-label");
    state.exportBox = menuPanel.querySelector("#editor-export-output");
    state.detailsBox = infoPanel.querySelector("#editor-selection-details");
    state.listContainer = zonesPanel.querySelector("#editor-polygons-list");
    state.saveStatus = menuPanel.querySelector("#editor-save-status");
    state.exitRunButton = exitRunButton;
    state.creationHint = creationHint;

    menuPanel.querySelector("#editor-btn-save").addEventListener("click", () => saveFullGameData());
    menuPanel.querySelector("#editor-btn-export").addEventListener("click", exportCurrentData);
    menuPanel.querySelector("#editor-btn-download").addEventListener("click", downloadCurrentData);
    menuPanel.querySelector("#editor-btn-refresh").addEventListener("click", reloadLevelData);

    document.getElementById("editor-toggle-menu").addEventListener("click", () => toggleMenu());
    document.addEventListener("keydown", e => {
      if (e.key === "Escape") {
        if (state.creatingWalkZone) {
          cancelWalkZoneCreation();
          return;
        }
        toggleMenu(false);
        toggleZones(false);
        if (state.isRunning) exitRunMode();
      } else if (e.key === "Enter" && state.creatingWalkZone) {
        e.preventDefault();
        completeWalkZoneCreation();
      }
    });

    zonesToggle.addEventListener("click", () => toggleZones(true));
    document.getElementById("editor-zones-close").addEventListener("click", () => toggleZones(false));
    const createButton = document.createElement("button");
    createButton.id = "editor-create-walkzone";
    createButton.textContent = "Nouvelle walkzone";
    document.body.appendChild(createButton);
    state.createButton = createButton;
    createButton.addEventListener("click", () => openWalkZoneCreator());
    document.getElementById("editor-zoom-in").addEventListener("click", () => adjustZoom(0.1));
    document.getElementById("editor-zoom-out").addEventListener("click", () => adjustZoom(-0.1));
    state.zoomLabel = document.getElementById("editor-zoom-label");
    state.undoButton = document.getElementById("editor-undo");
    state.redoButton = document.getElementById("editor-redo");
    state.sceneSelect = menuPanel.querySelector("#editor-scene-select");
    state.sceneApplyButton = menuPanel.querySelector("#editor-switch-scene");
    state.runButton = menuPanel.querySelector("#editor-run-scene");
    state.horizonInput = menuPanel.querySelector("#editor-horizon-input");

    populateSceneOptions();
    updateSceneSelect();
    updateHorizonInput();

    state.sceneApplyButton.addEventListener("click", () => handleSceneChange());
    state.runButton.addEventListener("click", () => runCurrentScene());
    state.horizonInput.addEventListener("input", () => {
      const value = parseFloat(state.horizonInput.value);
      if (!Number.isNaN(value)) {
        setHorizon(value);
      }
    });

    state.undoButton.addEventListener("click", () => undoHistory());
    state.redoButton.addEventListener("click", () => redoHistory());
    applyZoom(state.zoomLevel);

    setupContextMenu();
    setupLabelEditor();
    setupWalkZoneCreatorPanel();
  }

  function setupOverlay() {
    const container = document.getElementById("game-container");
    const baseCanvas = document.getElementById("game-canvas");
    const overlay = document.createElement("canvas");
    overlay.id = "editor-overlay";
    overlay.width = baseCanvas.width;
    overlay.height = baseCanvas.height;
    overlay.style.position = "absolute";
    overlay.style.inset = "0";
    overlay.style.width = baseCanvas.style.width || "100%";
    overlay.style.height = baseCanvas.style.height || "100%";
    overlay.style.pointerEvents = "none";
    container.appendChild(overlay);
    state.overlayCanvas = overlay;
    state.overlayCtx = overlay.getContext("2d");
  }

  function attachEvents() {
    const canvas = document.getElementById("game-canvas");
    canvas.addEventListener("mousedown", handleMouseDown);
    canvas.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);
    canvas.addEventListener("dblclick", handleDoubleClick);
    canvas.addEventListener("contextmenu", handleContextMenu);
    document.addEventListener("click", () => hideContextMenu());
    window.addEventListener("blur", () => hideContextMenu());
  }

  function refreshPolygons() {
    if (state.creatingWalkZone) {
      cancelWalkZoneCreation();
    }
    state.polygons = [];
    ensureLevelDepthSettings(currentLevel);
    (currentLevel.walkZones || []).forEach((zone, idx) => {
      ensurePolygon(zone);
      ensureWalkZoneSettings(zone);
      state.polygons.push({ type: "walk", zone, polygon: zone.polygon, index: idx });
    });
    (currentLevel.collisions || []).forEach((zone, idx) => {
      ensurePolygon(zone);
      if (Array.isArray(zone.polygon) && zone.polygon.length >= 3) {
        state.polygons.push({ type: "collision", zone, polygon: zone.polygon, index: idx });
      }
    });
    (currentLevel.objects || []).forEach((obj, idx) => {
      ensureObjectPolygon(obj);
      if (Array.isArray(obj.polygon) && obj.polygon.length >= 3) {
        state.polygons.push({ type: "object", zone: obj, polygon: obj.polygon, index: idx });
      }
    });
    syncPlayerStart();
    rebuildPolygonList();
    const defaultH = typeof currentLevel.horizonY === "number" ? currentLevel.horizonY : getDefaultHorizon();
    setHorizon(defaultH, { skipHistory: true, force: true });
    if (state.resetPending) {
      resetHistory();
      state.resetPending = false;
    } else {
      updateHorizonInput();
    }
  }

  function syncPlayerStart() {
    const src = currentLevel.playerStart || {};
    const px = typeof src.x === "number" ? src.x : player?.x || 0;
    const py = typeof src.y === "number" ? src.y : player?.y || 0;
    state.playerStart = { x: px, y: py };
    updatePlayerStartListLabel();
  }

  function ensurePolygon(zone) {
    if (Array.isArray(zone.polygon) && zone.polygon.length >= 3) return;
    if (typeof zone.x1 === "number" && typeof zone.x2 === "number" && typeof zone.y1 === "number" && typeof zone.y2 === "number") {
      zone.polygon = rectToPolygon(zone);
    }
  }

  function ensureObjectPolygon(obj) {
    if (!Array.isArray(obj.polygon) || obj.polygon.length < 3) {
      if (typeof obj.x === "number" && typeof obj.y === "number" && typeof obj.width === "number" && typeof obj.height === "number") {
        obj.polygon = rectToPolygonFromObject(obj);
      } else {
        return;
      }
    }
    updateObjectBounds(obj);
  }

  function ensureWalkZoneSettings(zone) {
    if (!zone) return;
    if (typeof zone.elevation !== "number") zone.elevation = 0;
    if (typeof zone.elevationDelta !== "number") zone.elevationDelta = 0;
    if (typeof zone.slopeAngle !== "number") zone.slopeAngle = 0;
    if (typeof zone.depthWeight !== "number") zone.depthWeight = 1;
    zone.mode = normalizeWalkZoneMode(zone.mode);
    updateWalkZoneMetadata(zone);
  }

  function ensureLevelDepthSettings(level) {
    if (!level) return;
    if (typeof level.horizonY !== "number") {
      level.horizonY = getDefaultHorizon();
    }
    level.depthSettings = mergeDepthSettings(level.depthSettings);
    (level.walkZones || []).forEach(ensureWalkZoneSettings);
  }

  function rectToPolygon(rect) {
    return [
      { x: rect.x1, y: rect.y1 },
      { x: rect.x2, y: rect.y1 },
      { x: rect.x2, y: rect.y2 },
      { x: rect.x1, y: rect.y2 }
    ];
  }

  function rectToPolygonFromObject(obj) {
    return [
      { x: obj.x, y: obj.y },
      { x: obj.x + obj.width, y: obj.y },
      { x: obj.x + obj.width, y: obj.y + obj.height },
      { x: obj.x, y: obj.y + obj.height }
    ];
  }

  function mergeDepthSettings(settings = {}) {
    const defaults = getDefaultDepthSettings();
    return {
      scaleNear: clampNumber(settings.scaleNear, 0.2, 3, defaults.scaleNear),
      scaleFar: clampNumber(settings.scaleFar, 0.1, 2, defaults.scaleFar),
      scaleAbove: clampNumber(settings.scaleAbove, 0.1, 2, defaults.scaleAbove),
      elevationFactor: clampNumber(settings.elevationFactor, 0, 0.01, defaults.elevationFactor),
      minScale: clampNumber(settings.minScale, 0.1, 2, defaults.minScale),
      maxScale: clampNumber(settings.maxScale, 0.5, 4, defaults.maxScale)
    };
  }

  function getDefaultDepthSettings() {
    return {
      scaleNear: 1.15,
      scaleFar: 0.65,
      scaleAbove: 0.45,
      elevationFactor: 0.0025,
      minScale: 0.4,
      maxScale: 1.4
    };
  }

  function normalizeWalkZoneMode(value) {
    const lower = typeof value === "string" ? value.toLowerCase() : "";
    if (state.modeOptions.includes(lower)) return lower;
    return "sol";
  }

  function handleMouseDown(e) {
    if (state.isRunning) return;
    hideContextMenu();
    if (state.creatingWalkZone) {
      if (e.button === 0) {
        const pos = getCanvasPos(e);
        addCreationPoint(pos.x, pos.y);
      }
      e.preventDefault();
      return;
    }
    const pos = getCanvasPos(e);
    const vertexHit = findVertexAt(pos.x, pos.y);
    if (vertexHit) {
      state.dragging = { type: "vertex", polygon: vertexHit.entry, index: vertexHit.index };
      setSelection(vertexHit.entry);
      updateSelectionInfo();
      e.preventDefault();
      return;
    }
    const labelHit = findLabelHandleAt(pos.x, pos.y);
    if (labelHit) {
      state.dragging = {
        type: "label",
        entry: labelHit.entry,
        offsetX: pos.x - labelHit.point.x,
        offsetY: pos.y - labelHit.point.y
      };
      setSelection(labelHit.entry);
      updateSelectionInfo();
      e.preventDefault();
      return;
    }
    if (isOnPlayerStart(pos.x, pos.y)) {
      state.dragging = {
        type: "playerStart",
        offsetX: 0,
        offsetY: 0
      };
      setSelection(state.playerStartEntry);
      updateSelectionInfo();
      e.preventDefault();
      return;
    }
    const horizonHit = hitTestHorizon(pos.x, pos.y);
    if (horizonHit) {
      state.dragging = {
        type: "horizon",
        offsetY: pos.y - state.horizonY
      };
      e.preventDefault();
      return;
    }
    const poly = findPolygonAt(pos.x, pos.y);
    if (poly) {
      setSelection(poly);
      updateSelectionInfo();
      e.preventDefault();
    } else {
      setSelection(null);
      updateSelectionInfo();
    }
  }

  function handleMouseMove(e) {
    if (!state.dragging || state.isRunning) return;
    if (!state.dragging) return;
    const pos = getCanvasPos(e);
    const entry = state.dragging.polygon;
    if (state.dragging.type === "vertex") {
      if (!entry) return;
      entry.polygon[state.dragging.index] = { x: pos.x, y: pos.y };
      onPolygonChanged(entry);
    } else if (state.dragging.type === "label") {
      const dragEntry = state.dragging.entry;
      if (!dragEntry || dragEntry.type !== "object") return;
      const obj = dragEntry.zone;
      const newX = pos.x - state.dragging.offsetX;
      const newY = pos.y - state.dragging.offsetY;
      obj.namePos = obj.namePos || {};
      obj.namePos.xPos = newX - obj.x;
      obj.namePos.yPos = newY - obj.y;
      updatePolygonDetails(dragEntry);
      if (state.nameEditingEntry === dragEntry) {
        positionNameEditor(dragEntry);
      }
    } else if (state.dragging.type === "playerStart") {
      state.playerStart = { x: pos.x, y: pos.y };
      currentLevel.playerStart = { x: pos.x, y: pos.y };
      updateSelectionInfo();
      updatePlayerStartListLabel();
    } else if (state.dragging.type === "horizon") {
      const newY = pos.y - state.dragging.offsetY;
      setHorizon(newY, { deferHistory: true });
    }
    e.preventDefault();
  }

  function handleMouseUp() {
    if (state.isRunning) return;
    if (state.dragging) {
      if (state.dragging.type === "horizon") {
        if (state.horizonDirty) {
          pushHistoryState();
          state.horizonDirty = false;
        }
      } else {
        pushHistoryState();
      }
    }
    state.dragging = null;
  }

  function handleDoubleClick(e) {
    if (state.isRunning) return;
    hideContextMenu();
    if (state.creatingWalkZone) {
      e.preventDefault();
      completeWalkZoneCreation();
      return;
    }
    const pos = getCanvasPos(e);
    const labelHit = findLabelHandleAt(pos.x, pos.y, true);
    if (labelHit) {
      setSelection(labelHit.entry);
      updateSelectionInfo();
      openNameEditor(labelHit.entry);
      e.preventDefault();
      return;
    }
    const hit = findEdgeAt(pos.x, pos.y);
    if (!hit) return;
    hit.entry.polygon.splice(hit.index + 1, 0, { x: hit.point.x, y: hit.point.y });
    onPolygonChanged(hit.entry);
    setSelection(hit.entry);
    updateSelectionInfo();
    e.preventDefault();
    pushHistoryState();
  }

  function onPolygonChanged(entry) {
    if (!entry || !entry.zone || !Array.isArray(entry.polygon)) return;
    if (entry.type === "object") {
      updateObjectBounds(entry.zone);
    } else if (entry.type === "walk") {
      updateWalkZoneMetadata(entry.zone);
    }
    pushHistoryState();
  }

  function findVertexAt(x, y) {
    const threshold = 10;
    for (const entry of state.polygons) {
      const idx = entry.polygon.findIndex(pt => distance(pt.x, pt.y, x, y) <= threshold);
      if (idx !== -1) return { entry, index: idx };
    }
    return null;
  }

  function findEdgeAt(x, y) {
    const threshold = 10;
    let best = null;
    let bestDist = threshold;
    const point = { x, y };
    for (const entry of state.polygons) {
      const poly = entry.polygon;
      if (!Array.isArray(poly) || poly.length < 2) continue;
      for (let i = 0; i < poly.length; i++) {
        const a = poly[i];
        const b = poly[(i + 1) % poly.length];
        const projection = projectPointOnSegment(point, a, b);
        if (projection.distance <= bestDist) {
          bestDist = projection.distance;
          best = { entry, index: i, point: projection.point };
        }
      }
    }
    return best;
  }

  function findPolygonAt(x, y) {
    for (const entry of state.polygons) {
      if (Array.isArray(entry.polygon) && pointInPolygon(x, y, entry.polygon)) {
        return entry;
      }
    }
    return null;
  }

  function setSelection(entry) {
    state.selection = entry;
  }

  function updateSelectionInfo() {
    if (!state.selectionLabel) return;
    if (!state.selection) {
      state.selectionLabel.textContent = "Aucune";
      updatePolygonDetails(null);
      cancelNameEditor();
    } else {
      const entry = state.selection;
      if (entry.type === "object") {
        const name = entry.zone.name || entry.zone.id || entry.index + 1;
        state.selectionLabel.textContent = `interaction ${name}`;
      } else if (entry.type === "walk") {
        state.selectionLabel.textContent = `walk zone #${entry.index + 1}`;
      } else if (entry.type === "collision") {
        state.selectionLabel.textContent = `collision #${entry.index + 1}`;
      } else if (entry.type === "playerStart") {
        state.selectionLabel.textContent = "spawn joueur";
      } else {
        state.selectionLabel.textContent = `${entry.type} #${entry.index + 1}`;
      }
      updatePolygonDetails(entry);
      if (entry.type !== "object") {
        cancelNameEditor();
      }
    }
    highlightSelectedInList();
    updateDirtyIndicator();
  }

  function exportCurrentData() {
    if (!currentLevel) return "";
    const payload = buildCurrentPayload();
    const text = JSON.stringify(payload, null, 2);
    if (state.exportBox) {
      state.exportBox.value = text;
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    return text;
  }

  function downloadCurrentData() {
    const text = exportCurrentData();
    if (!text) return;
    const blob = new Blob([text], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const filename = `${state.roomId}-zones.json`;
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }

  async function saveFullGameData(showStatus = true) {
    if (!gameData) return false;
    const payload = JSON.stringify(gameData, null, 2);
    const config = window.EDITOR_CONFIG || {};
    try {
      if (config.saveUrl) {
        const resp = await fetch(config.saveUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: payload
        });
        if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
        if (showStatus) showSaveStatus("JSON sauvegardé via le serveur.", true);
      } else {
        triggerDownload(payload);
        if (showStatus) showSaveStatus("Fichier téléchargé. Remplace data/game-data.json manuellement.", true);
      }
      if (state.history[state.historyIndex]) {
        state.lastSavedSnapshot = state.history[state.historyIndex];
      }
      state.dirty = false;
      updateDirtyIndicator();
      return true;
    } catch (err) {
      console.error("saveFullGameData", err);
      triggerDownload(payload);
      if (showStatus) showSaveStatus("Impossible d'envoyer au serveur, téléchargement local proposé.", false);
      return false;
    }
  }

  function pushHistoryState(markDirty = true) {
    if (state.isRestoring || !gameData) return;
    const snapshot = JSON.stringify(gameData);
    if (state.history[state.history.length - 1] === snapshot) return;
    if (state.historyIndex < state.history.length - 1) {
      state.history = state.history.slice(0, state.historyIndex + 1);
    }
    state.history.push(snapshot);
    if (state.history.length > 100) {
      state.history.shift();
    }
    state.historyIndex = state.history.length - 1;
    if (!state.historyInitialized) {
      state.historyInitialized = true;
      state.lastSavedSnapshot = snapshot;
      state.dirty = false;
    } else if (markDirty) {
      state.dirty = state.lastSavedSnapshot !== snapshot;
    }
    updateHistoryButtons();
    updateDirtyIndicator();
  }

  function undoHistory() {
    if (state.historyIndex <= 0) return;
    state.historyIndex--;
    restoreHistoryState();
  }

  function redoHistory() {
    if (state.historyIndex >= state.history.length - 1) return;
    state.historyIndex++;
    restoreHistoryState();
  }

  function restoreHistoryState() {
    if (!state.history[state.historyIndex]) return;
    try {
      state.isRestoring = true;
      const snapshot = JSON.parse(state.history[state.historyIndex]);
      gameData = snapshot;
      const lvl = gameData.levels.find(l => l.id === state.roomId) || gameData.levels[0];
      if (lvl) {
        currentLevel = lvl;
      }
      populateSceneOptions();
      updateSceneSelect();
      refreshPolygons();
      setSelection(null);
      cancelNameEditor();
      updateSelectionInfo();
    } finally {
      state.isRestoring = false;
      updateHistoryButtons();
      state.dirty = state.lastSavedSnapshot !== state.history[state.historyIndex];
      updateDirtyIndicator();
    }
  }

  function resetHistory() {
    state.history = [];
    state.historyIndex = -1;
    state.historyInitialized = false;
    state.lastSavedSnapshot = null;
    state.dirty = false;
    pushHistoryState(false);
    updateHistoryButtons();
    updateDirtyIndicator();
  }

  function withHistorySuppressed(fn) {
    const previous = state.isRestoring;
    state.isRestoring = true;
    try {
      fn();
    } finally {
      state.isRestoring = previous;
    }
  }

  function updateHistoryButtons() {
    if (state.undoButton) {
      state.undoButton.disabled = state.historyIndex <= 0;
    }
    if (state.redoButton) {
      state.redoButton.disabled = state.historyIndex >= state.history.length - 1;
    }
  }

  function triggerDownload(text) {
    const blob = new Blob([text], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "game-data.json";
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }

  function showSaveStatus(message, ok) {
    if (!state.saveStatus) return;
    state.saveStatus.textContent = message;
    state.saveStatus.classList.toggle("ok", !!ok);
    state.saveStatus.classList.toggle("error", !ok);
    if (state.statusTimeout) {
      clearTimeout(state.statusTimeout);
    }
    state.statusTimeout = setTimeout(() => {
      state.statusTimeout = null;
      state.saveStatus.textContent = "";
      state.saveStatus.classList.remove("ok", "error");
    }, 3000);
  }

  function updateDirtyIndicator() {
    document.body.classList.toggle("editor-dirty", !!state.dirty);
  }

  async function confirmSaveIfDirty(actionLabel) {
    if (!state.dirty) return true;
    const wantsSave = window.confirm(`Tu as des modifications non sauvegardées. Sauvegarder avant de ${actionLabel} ?`);
    if (wantsSave) {
      const success = await saveFullGameData();
      if (!success) {
        return window.confirm("La sauvegarde a échoué. Continuer quand même ?");
      }
      return true;
    }
    return window.confirm("Continuer sans sauvegarder ?");
  }

  function reloadLevelData() {
    if (!originalGameData || !gameData) return;
    const sourceLevel = (originalGameData.levels || []).find(l => l.id === state.roomId);
    if (!sourceLevel) return;
    const freshLevel = JSON.parse(JSON.stringify(sourceLevel));
    const levelIndex = (gameData.levels || []).findIndex(l => l.id === state.roomId);
    if (levelIndex === -1) return;
    gameData.levels[levelIndex] = freshLevel;
    internalLoadLevel(state.roomId);
    state.resetPending = true;
    refreshPolygons();
    setSelection(null);
    cancelNameEditor();
    updateSelectionInfo();
  }

  async function handleSceneChange() {
    if (!state.sceneSelect) return;
    const target = state.sceneSelect.value;
    if (!target || target === state.roomId) return;
    const ok = await confirmSaveIfDirty("changer de scène");
    if (!ok) {
      updateSceneSelect();
      return;
    }
    state.roomId = target;
    state.resetPending = true;
    goToLevel(target);
    updateSceneSelect();
  }

  async function runCurrentScene() {
    if (state.isRunning) return;
    const ok = await confirmSaveIfDirty("lancer la scène");
    if (!ok) return;
    enterRunMode();
  }

  function populateSceneOptions() {
    if (!state.sceneSelect || !gameData) return;
    state.sceneSelect.innerHTML = "";
    (gameData.levels || []).forEach(level => {
      const opt = document.createElement("option");
      opt.value = level.id;
      opt.textContent = level.name || level.id;
      state.sceneSelect.appendChild(opt);
    });
  }

  function updateSceneSelect() {
    if (!state.sceneSelect) return;
    state.sceneSelect.value = state.roomId;
    updateRoomLabel();
  }

  function updateRoomLabel() {
    if (!state.roomLabel) return;
    const level = (gameData?.levels || []).find(l => l.id === state.roomId);
    if (level && level.name) {
      state.roomLabel.textContent = `${level.name} (${state.roomId})`;
    } else {
      state.roomLabel.textContent = state.roomId;
    }
  }

  function buildCurrentPayload() {
    return {
      id: currentLevel.id,
      name: currentLevel.name,
      horizonY: currentLevel.horizonY ?? getDefaultHorizon(),
      depthSettings: mergeDepthSettings(currentLevel.depthSettings),
      walkZones: (currentLevel.walkZones || []).map(copyPolygonData),
      collisions: (currentLevel.collisions || []).map(copyPolygonData),
      objects: (currentLevel.objects || []).map(copyObjectData),
      playerStart: {
        x: Math.round(state.playerStart.x),
        y: Math.round(state.playerStart.y)
      }
    };
  }

  function copyPolygonData(zone) {
    const clone = { ...zone };
    if (Array.isArray(zone.polygon)) {
      clone.polygon = zone.polygon.map(pt => ({ x: Math.round(pt.x), y: Math.round(pt.y) }));
    }
    return clone;
  }

  function copyObjectData(obj) {
    const clone = { ...obj };
    delete clone.nearby;
    if (Array.isArray(obj.polygon)) {
      clone.polygon = obj.polygon.map(pt => ({ x: Math.round(pt.x), y: Math.round(pt.y) }));
    }
    return clone;
  }

  function drawOverlay() {
    if (!state.overlayCtx) return;
    const ctx = state.overlayCtx;
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    if (state.isRunning) {
      requestAnimationFrame(drawOverlay);
      return;
    }
    state.polygons.forEach(entry => {
      const colors = getEntryColors(entry);
      const isSelected = state.selection && state.selection.zone === entry.zone;
      ctx.strokeStyle = isSelected ? colors.stroke : colors.strokeDim;
      ctx.lineWidth = isSelected ? 2 : 1;
      if (!entry.polygon.length) return;
      ctx.beginPath();
      entry.polygon.forEach((pt, idx) => {
        if (idx === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      });
      ctx.closePath();
      ctx.stroke();

      ctx.fillStyle = colors.fill;
      entry.polygon.forEach(pt => {
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 4, 0, Math.PI * 2);
        ctx.fill();
      });

      if (entry.type === "object") {
        drawLabelMarker(entry, ctx);
      }
    });
    if (state.creatingWalkZone && state.tempPolygon.length) {
      drawCreationPreview(ctx);
    }
    drawHorizonLine(ctx);
    drawPlayerStartMarker(ctx);
    requestAnimationFrame(drawOverlay);
  }

  function drawHorizonLine(ctx) {
    if (!ctx || !ctx.canvas) return;
    const y = state.horizonY ?? getDefaultHorizon();
    ctx.save();
    ctx.strokeStyle = "rgba(255,255,255,0.55)";
    ctx.lineWidth = 1;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(ctx.canvas.width, y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = "rgba(0, 0, 0, 0.85)";
    ctx.strokeStyle = "#fff";
    const handles = getHorizonHandles(ctx.canvas);
    handles.forEach(handle => {
      ctx.beginPath();
      ctx.arc(handle.x, handle.y, HORIZON_HANDLE_RADIUS, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });
    ctx.font = "10px 'Press Start 2P'";
    ctx.textBaseline = "bottom";
    ctx.fillStyle = "#fff";
    ctx.fillText("Horizon", 8, y - 6);
    ctx.restore();
  }

  function drawCreationPreview(ctx) {
    const points = state.tempPolygon;
    if (!points.length) return;
    ctx.save();
    ctx.strokeStyle = "rgba(0, 200, 255, 0.9)";
    ctx.fillStyle = "rgba(0, 200, 255, 0.4)";
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 2]);
    ctx.beginPath();
    points.forEach((pt, idx) => {
      if (idx === 0) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    });
    ctx.stroke();
    ctx.setLineDash([]);
    points.forEach((pt, idx) => {
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, idx === points.length - 1 ? 5 : 4, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
  }

  function getHorizonHandles(canvas) {
    const target = canvas || document.getElementById("game-canvas");
    if (!target) return [];
    const margin = 40;
    const y = state.horizonY ?? getDefaultHorizon();
    return [
      { x: margin, y },
      { x: target.width - margin, y }
    ];
  }

  function hitTestHorizon(x, y) {
    const canvas = document.getElementById("game-canvas");
    if (!canvas) return null;
    const horizonY = state.horizonY ?? getDefaultHorizon();
    const handles = getHorizonHandles(canvas);
    for (const handle of handles) {
      if (distance(x, y, handle.x, handle.y) <= HORIZON_HANDLE_RADIUS + 2) {
        return { type: "handle" };
      }
    }
    if (Math.abs(y - horizonY) <= HORIZON_HIT_RANGE && x >= 0 && x <= canvas.width) {
      return { type: "line" };
    }
    return null;
  }

  function getCanvasPos(evt) {
    const canvas = document.getElementById("game-canvas");
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (evt.clientX - rect.left) * scaleX,
      y: (evt.clientY - rect.top) * scaleY
    };
  }

  function distance(x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    return Math.sqrt(dx * dx + dy * dy);
  }

  function clampNumber(value, min, max, fallback) {
    const num = typeof value === "number" ? value : parseFloat(value);
    if (!Number.isFinite(num)) {
      return fallback;
    }
    return Math.min(max, Math.max(min, num));
  }

  function escapeHtml(value) {
    if (value == null) return "";
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function getEntryColors(entry) {
    if (entry.type === "walk") {
      return {
        stroke: "rgba(0,255,0,0.9)",
        strokeDim: "rgba(0,255,0,0.3)",
        fill: "#00ff00"
      };
    }
    if (entry.type === "collision") {
      return {
        stroke: "rgba(255,0,0,0.9)",
        strokeDim: "rgba(255,0,0,0.3)",
        fill: "#ff0000"
      };
    }
    return {
      stroke: "rgba(0,150,255,0.9)",
      strokeDim: "rgba(0,150,255,0.3)",
      fill: "#00aaff"
    };
  }

  function updateObjectBounds(obj) {
    if (!Array.isArray(obj.polygon) || obj.polygon.length === 0) return;
    const bounds = polygonBounds(obj.polygon);
    obj.x = bounds.minX;
    obj.y = bounds.minY;
    obj.width = bounds.maxX - bounds.minX;
    obj.height = bounds.maxY - bounds.minY;
  }

  function polygonBounds(polygon) {
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    polygon.forEach(pt => {
      minX = Math.min(minX, pt.x);
      minY = Math.min(minY, pt.y);
      maxX = Math.max(maxX, pt.x);
      maxY = Math.max(maxY, pt.y);
    });
    return { minX, maxX, minY, maxY };
  }

  function updateWalkZoneMetadata(zone) {
    if (!zone || !Array.isArray(zone.polygon) || zone.polygon.length < 3) return;
    const bounds = polygonBounds(zone.polygon);
    const center = {
      x: (bounds.minX + bounds.maxX) / 2,
      y: (bounds.minY + bounds.maxY) / 2
    };
    const dir = getSlopeVector(zone.slopeAngle);
    let radius = 0;
    zone.polygon.forEach(pt => {
      const dot = (pt.x - center.x) * dir.x + (pt.y - center.y) * dir.y;
      radius = Math.max(radius, Math.abs(dot));
    });
    if (radius < 1) {
      radius = Math.max(bounds.maxX - bounds.minX, bounds.maxY - bounds.minY) / 2 || 1;
    }
    const meta = ensureDepthMetaContainer(zone);
    meta.bounds = bounds;
    meta.center = center;
    meta.slopeDir = dir;
    meta.slopeRadius = radius;
  }

  function ensureDepthMetaContainer(target) {
    if (!target) return null;
    if (!Object.prototype.hasOwnProperty.call(target, "__depthMeta")) {
      Object.defineProperty(target, "__depthMeta", {
        value: {},
        enumerable: false,
        configurable: true,
        writable: true
      });
    }
    if (!target.__depthMeta) {
      target.__depthMeta = {};
    }
    return target.__depthMeta;
  }

  function getSlopeVector(angle = 0) {
    const rad = (Number(angle) || 0) * Math.PI / 180;
    const x = Math.cos(rad);
    const y = Math.sin(rad);
    const length = Math.sqrt(x * x + y * y) || 1;
    return { x: x / length, y: y / length };
  }

  function projectPointOnSegment(p, v, w) {
    const vx = w.x - v.x;
    const vy = w.y - v.y;
    const lenSq = vx * vx + vy * vy;
    if (lenSq === 0) {
      return {
        point: { x: v.x, y: v.y },
        distance: distance(p.x, p.y, v.x, v.y)
      };
    }
    let t = ((p.x - v.x) * vx + (p.y - v.y) * vy) / lenSq;
    t = Math.max(0, Math.min(1, t));
    const proj = { x: v.x + t * vx, y: v.y + t * vy };
    return {
      point: proj,
      distance: distance(p.x, p.y, proj.x, proj.y)
    };
  }

  function setupContextMenu() {
    const menu = document.createElement("div");
    menu.id = "editor-context-menu";
    menu.innerHTML = `<button type="button">Supprimer ce point</button>`;
    menu.style.display = "none";
    document.body.appendChild(menu);
    menu.querySelector("button").addEventListener("click", () => {
      if (!state.contextTarget) return;
      const { entry, index } = state.contextTarget;
      hideContextMenu();
      const label = getPolygonLabel(entry);
      const confirmDelete = window.confirm(`Supprimer ce point du polygone "${label}" ?`);
      if (!confirmDelete) return;
      if (entry.polygon.length <= 3) {
        alert("Un polygone doit conserver au moins 3 points.");
        return;
      }
      entry.polygon.splice(index, 1);
      onPolygonChanged(entry);
      updateSelectionInfo();
    });
    state.contextMenu = menu;
  }

  function handleContextMenu(e) {
    if (state.isRunning || state.creatingWalkZone) return;
    const canvas = document.getElementById("game-canvas");
    if (!canvas.contains(e.target)) return;
    const pos = getCanvasPos(e);
    const vertexHit = findVertexAt(pos.x, pos.y);
    if (!vertexHit) return;
    e.preventDefault();
    state.contextTarget = vertexHit;
    setSelection(vertexHit.entry);
    updateSelectionInfo();
    showContextMenu(e.clientX, e.clientY);
  }

  function showContextMenu(clientX, clientY) {
    if (!state.contextMenu) return;
    state.contextMenu.style.display = "block";
    state.contextMenu.style.left = `${clientX}px`;
    state.contextMenu.style.top = `${clientY}px`;
  }

  function hideContextMenu() {
    if (state.contextMenu) {
      state.contextMenu.style.display = "none";
    }
    state.contextTarget = null;
  }

  function updatePolygonDetails(entry) {
    if (!state.detailsBox) return;
    if (!entry) {
      state.detailsBox.innerHTML = `<p>Aucun polygone sélectionné.</p>`;
      return;
    }
    if (entry.type === "playerStart") {
      const px = Math.round(state.playerStart.x);
      const py = Math.round(state.playerStart.y);
      state.detailsBox.innerHTML = `
        <p><strong>Position de départ :</strong></p>
        <p>X: ${px} / Y: ${py}</p>
        <p>Glisse le marqueur jaune pour déplacer la position initiale du joueur.</p>
      `;
      return;
    }
    const pointsPreview = entry.polygon.map(pt => `(${Math.round(pt.x)}, ${Math.round(pt.y)})`).join("<br>");
    const offsetX = Math.round(entry.zone.namePos?.xPos ?? 0);
    const offsetY = Math.round(entry.zone.namePos?.yPos ?? -20);
    let extraInfo = "";
    if (entry.type === "object") {
      extraInfo = `<p><strong>Offset label :</strong> x ${offsetX}, y ${offsetY}</p>`;
    } else if (entry.type === "walk") {
      extraInfo = `<div class="walkzone-controls"></div>`;
    }
    const parts = [
      `<p><strong>Type :</strong> ${entry.type}</p>`,
      `<p><strong>ID :</strong> ${entry.zone.id || "—"}</p>`
    ];
    if (entry.zone.name) {
      parts.push(`<p><strong>Nom :</strong> ${entry.zone.name}</p>`);
    }
    parts.push(`<p><strong>Points :</strong> ${entry.polygon.length}</p>`);
    if (extraInfo) {
      parts.push(extraInfo);
    }
    parts.push(`<div class="points-list">${pointsPreview || "—"}</div>`);
    state.detailsBox.innerHTML = parts.join("");
    if (entry.type === "walk") {
      renderWalkZoneControls(entry);
    }
  }

  function renderWalkZoneControls(entry) {
    if (!state.detailsBox) return;
    const host = state.detailsBox.querySelector(".walkzone-controls");
    if (!host) return;
    const zone = entry.zone;
    ensureWalkZoneSettings(zone);
    host.innerHTML = `
      <label class="wide">Mode
        <select data-field="mode">
          ${state.modeOptions.map(mode => `<option value="${mode}" ${zone.mode === mode ? "selected" : ""}>${mode}</option>`).join("")}
        </select>
      </label>
      <label class="wide">ID
        <input type="text" data-field="id" value="${escapeHtml(zone.id || "")}">
      </label>
      <label class="wide">Nom
        <input type="text" data-field="name" value="${escapeHtml(zone.name || "")}">
      </label>
      <label>Élévation
        <input type="number" step="1" data-field="elevation" value="${Number(zone.elevation) || 0}">
      </label>
      <label>Delta élévation
        <input type="number" step="1" data-field="elevationDelta" value="${Number(zone.elevationDelta) || 0}">
      </label>
      <label>Pente (deg)
        <input type="number" min="0" max="360" step="1" data-field="slopeAngle" value="${Number(zone.slopeAngle) || 0}">
      </label>
      <label>Poids profondeur
        <input type="number" min="0.1" step="0.1" data-field="depthWeight" value="${Number(zone.depthWeight) || 1}">
      </label>
    `;
    host.querySelectorAll("input").forEach(input => {
      input.addEventListener("change", () => handleWalkZoneFieldChange(entry, input));
    });
    const modeSelect = host.querySelector('select[data-field="mode"]');
    if (modeSelect) {
      modeSelect.addEventListener("change", () => handleWalkZoneFieldChange(entry, modeSelect));
    }
    host.dataset.mode = zone.mode || "sol";
  }

  function handleWalkZoneFieldChange(entry, input) {
    if (!entry || !entry.zone) return;
    const zone = entry.zone;
    const field = input.dataset.field;
    if (!field) return;
    let changed = false;
    if (field === "mode") {
      const newMode = normalizeWalkZoneMode(input.value);
      if (zone.mode === newMode) return;
      zone.mode = newMode;
      applyModeAssist(zone);
      changed = true;
    } else if (field === "id" || field === "name") {
      const newValue = input.value.trim();
      if (field === "id") {
        if (!newValue) {
          alert("L'ID ne peut pas être vide.");
          input.value = zone.id || "";
          return;
        }
        const duplicate = (currentLevel?.walkZones || []).some(z => z !== zone && z.id === newValue);
        if (duplicate) {
          alert("Cet ID est déjà utilisé.");
          input.value = zone.id || "";
          return;
        }
        if (zone.id !== newValue) {
          zone.id = newValue;
          changed = true;
          rebuildPolygonList();
        }
      } else {
        if (zone.name !== newValue) {
          zone.name = newValue;
          changed = true;
        }
      }
    } else {
      let value = parseFloat(input.value);
      if (field === "depthWeight") {
        if (!Number.isFinite(value) || value <= 0) value = 1;
      } else if (field === "slopeAngle") {
        if (!Number.isFinite(value)) value = 0;
        value = ((value % 360) + 360) % 360;
      } else if (!Number.isFinite(value)) {
        value = 0;
      }
      if (zone[field] === value) {
        input.value = zone[field];
        return;
      }
      zone[field] = value;
      input.value = value;
      if (field === "slopeAngle" || field === "elevationDelta" || field === "elevation") {
        updateWalkZoneMetadata(zone);
      }
      changed = true;
    }
    if (!changed) {
      return;
    }
    updateSelectionInfo();
    pushHistoryState();
  }

  function applyModeAssist(zone) {
    if (!zone) return;
    switch (zone.mode) {
      case "sol":
        if (!Number.isFinite(zone.depthWeight)) zone.depthWeight = 1;
        if (!Number.isFinite(zone.elevationDelta)) zone.elevationDelta = 0;
        if (!Number.isFinite(zone.slopeAngle)) zone.slopeAngle = 0;
        break;
      case "plateforme":
        if (!Number.isFinite(zone.depthWeight) || zone.depthWeight > 0.8) zone.depthWeight = 0.8;
        zone.elevationDelta = 0;
        zone.slopeAngle = 0;
        break;
      case "escalier":
        if (!Number.isFinite(zone.elevationDelta) || Math.abs(zone.elevationDelta) < 1) zone.elevationDelta = 60;
        if (!Number.isFinite(zone.slopeAngle)) zone.slopeAngle = 0;
        if (!Number.isFinite(zone.depthWeight)) zone.depthWeight = 1;
        break;
      case "echelle":
        if (!Number.isFinite(zone.depthWeight) || zone.depthWeight > 0.2) zone.depthWeight = 0.15;
        if (!Number.isFinite(zone.slopeAngle) || Math.abs(zone.slopeAngle % 180) < 1) {
          zone.slopeAngle = 90;
        }
        if (!Number.isFinite(zone.elevationDelta) || Math.abs(zone.elevationDelta) < 1) zone.elevationDelta = 120;
        break;
      default:
        break;
    }
    updateWalkZoneMetadata(zone);
  }

  function rebuildPolygonList() {
    if (!state.listContainer) return;
    state.listContainer.innerHTML = "";
    const spawnBtn = document.createElement("button");
    spawnBtn.className = "editor-list-item";
    spawnBtn.dataset.type = "playerStart";
    spawnBtn.type = "button";
    spawnBtn.textContent = formatPlayerStartLabel();
    spawnBtn.addEventListener("click", () => {
      hideContextMenu();
      setSelection(state.playerStartEntry);
      updateSelectionInfo();
    });
    state.listContainer.appendChild(spawnBtn);
    state.polygons.forEach((entry, idx) => {
      const btn = document.createElement("button");
      btn.className = "editor-list-item";
      btn.dataset.index = String(idx);
      btn.type = "button";
      btn.textContent = getPolygonLabel(entry);
      btn.addEventListener("click", () => {
        hideContextMenu();
        setSelection(entry);
        updateSelectionInfo();
      });
      state.listContainer.appendChild(btn);
    });
    highlightSelectedInList();
  }

  function updatePlayerStartListLabel() {
    if (!state.listContainer) return;
    const btn = state.listContainer.querySelector(".editor-list-item[data-type=\"playerStart\"]");
    if (btn) btn.textContent = formatPlayerStartLabel();
  }

  function highlightSelectedInList() {
    if (!state.listContainer) return;
    const buttons = state.listContainer.querySelectorAll(".editor-list-item");
    buttons.forEach(btn => btn.classList.remove("active"));
    if (!state.selection) return;
    if (state.selection === state.playerStartEntry) {
      const spawnBtn = state.listContainer.querySelector(".editor-list-item[data-type=\"playerStart\"]");
      if (spawnBtn) spawnBtn.classList.add("active");
      return;
    }
    state.polygons.forEach((entry, idx) => {
      if (entry === state.selection) {
        const btn = state.listContainer.querySelector(`.editor-list-item[data-index="${idx}"]`);
        if (btn) btn.classList.add("active");
      }
    });
  }

  function getPolygonLabel(entry) {
    if (entry.type === "walk") return `Walk zone #${entry.index + 1}`;
    if (entry.type === "collision") return `Collision #${entry.index + 1}`;
    if (entry.type === "object") {
      const display = entry.zone.name || entry.zone.id || `Objet #${entry.index + 1}`;
      return `Interaction: ${display}`;
    }
    return `${entry.type} #${entry.index + 1}`;
  }
  function formatPlayerStartLabel() {
    const px = Math.round(state.playerStart.x);
    const py = Math.round(state.playerStart.y);
    return `Spawn joueur (${px}, ${py})`;
  }

  function setupLabelEditor() {
    const box = document.createElement("div");
    box.id = "editor-name-editor";
    box.style.display = "none";
    const input = document.createElement("input");
    input.id = "editor-name-input";
    input.type = "text";
    input.autocomplete = "off";
    input.spellcheck = false;
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = "OK";
    box.appendChild(input);
    box.appendChild(button);
    document.body.appendChild(box);
    input.addEventListener("keydown", e => {
      if (e.key === "Enter") {
        e.preventDefault();
        commitNameEditor();
      } else if (e.key === "Escape") {
        e.preventDefault();
        cancelNameEditor();
      }
    });
    button.addEventListener("click", e => {
      e.preventDefault();
      commitNameEditor();
    });
    document.addEventListener("mousedown", e => {
      if (!state.nameEditingEntry) return;
      if (box.contains(e.target)) return;
      cancelNameEditor();
    });
    state.nameEditorBox = box;
    state.nameInput = input;
    state.nameButton = button;
  }

  function setupWalkZoneCreatorPanel() {
    const panel = document.createElement("div");
    panel.id = "editor-create-panel";
    panel.innerHTML = `
      <div class="panel-header">
        <strong>Nouvelle walkzone</strong>
        <button type="button" id="walk-create-close" aria-label="Fermer">✕</button>
      </div>
      <label>ID
        <input type="text" id="walk-create-id" placeholder="walk_zone_id">
      </label>
      <label>Nom
        <input type="text" id="walk-create-name" placeholder="Nom visible">
      </label>
      <label>Élévation (px)
        <input type="number" id="walk-create-elevation" value="0" step="1">
      </label>
      <label>Delta élévation
        <input type="number" id="walk-create-delta" value="0" step="1">
      </label>
      <label>Pente (deg)
        <input type="number" id="walk-create-slope" value="0" min="0" max="360" step="1">
      </label>
      <label>Poids profondeur
        <input type="number" id="walk-create-depth" value="1" min="0.1" step="0.1">
      </label>
      <label>Mode
        <select id="walk-create-mode">
          ${state.modeOptions.map(mode => `<option value="${mode}">${mode}</option>`).join("")}
        </select>
      </label>
      <div class="panel-actions">
        <button type="button" id="walk-create-cancel">Annuler</button>
        <button type="button" id="walk-create-start" class="primary">Poser les points</button>
      </div>
      <p class="hint">Après validation, clique dans la scène pour ajouter des sommets. Double-clique pour terminer.</p>
    `;
    document.body.appendChild(panel);
    state.createPanel = panel;
    state.createInputs = {
      id: panel.querySelector("#walk-create-id"),
      name: panel.querySelector("#walk-create-name"),
      elevation: panel.querySelector("#walk-create-elevation"),
      delta: panel.querySelector("#walk-create-delta"),
      slope: panel.querySelector("#walk-create-slope"),
      depth: panel.querySelector("#walk-create-depth"),
      mode: panel.querySelector("#walk-create-mode")
    };
    panel.querySelector("#walk-create-start").addEventListener("click", () => startWalkZoneCreation());
    panel.querySelector("#walk-create-cancel").addEventListener("click", () => {
      closeWalkZoneCreator();
      cancelWalkZoneCreation();
    });
    panel.querySelector("#walk-create-close").addEventListener("click", () => {
      closeWalkZoneCreator();
      cancelWalkZoneCreation();
    });
  }

  function openWalkZoneCreator() {
    if (!state.createPanel || state.isRunning) return;
    if (state.creatingWalkZone) return;
    const defaults = getWalkZoneFormDefaults();
    if (state.createInputs.id) state.createInputs.id.value = defaults.id;
    if (state.createInputs.name) state.createInputs.name.value = defaults.name;
    if (state.createInputs.elevation) state.createInputs.elevation.value = defaults.elevation;
    if (state.createInputs.delta) state.createInputs.delta.value = defaults.delta;
    if (state.createInputs.slope) state.createInputs.slope.value = defaults.slope;
    if (state.createInputs.depth) state.createInputs.depth.value = defaults.depth;
    if (state.createInputs.mode) state.createInputs.mode.value = defaults.mode;
    state.createPanel.classList.add("open");
  }

  function closeWalkZoneCreator() {
    if (state.createPanel) {
      state.createPanel.classList.remove("open");
    }
  }

  function getWalkZoneFormDefaults() {
    const count = (currentLevel?.walkZones || []).length + 1;
    return {
      id: `walk_zone_${count}`,
      name: `Walkzone ${count}`,
      elevation: 0,
      delta: 0,
      slope: 0,
      depth: 1,
      mode: "sol"
    };
  }

  function startWalkZoneCreation() {
    if (!state.createInputs || !currentLevel) return;
    const id = (state.createInputs.id?.value || "").trim();
    if (!id) {
      alert("L'ID est obligatoire.");
      return;
    }
    const duplicate = (currentLevel.walkZones || []).some(zone => zone.id === id);
    if (duplicate) {
      alert("Cet ID est déjà utilisé par une autre walkzone.");
      return;
    }
    const modeValue = normalizeWalkZoneMode(state.createInputs.mode?.value);
    const zone = {
      id,
      name: state.createInputs.name?.value?.trim() || "",
      polygon: [],
      elevation: parseFloat(state.createInputs.elevation?.value) || 0,
      elevationDelta: parseFloat(state.createInputs.delta?.value) || 0,
      slopeAngle: parseFloat(state.createInputs.slope?.value) || 0,
      depthWeight: Math.max(0.1, parseFloat(state.createInputs.depth?.value) || 1),
      mode: modeValue
    };
    applyModeAssist(zone);
    state.creatingWalkZone = { zone };
    state.tempPolygon = [];
    closeWalkZoneCreator();
    showCreationHint(true);
    if (state.createButton) state.createButton.disabled = true;
    document.body.classList.add("editor-creating");
  }

  function cancelWalkZoneCreation() {
    state.creatingWalkZone = null;
    state.tempPolygon = [];
    showCreationHint(false);
    if (state.createButton) state.createButton.disabled = false;
    document.body.classList.remove("editor-creating");
  }

  function showCreationHint(visible) {
    if (!state.creationHint) return;
    state.creationHint.classList.toggle("visible", !!visible);
  }

  function addCreationPoint(x, y) {
    if (!state.creatingWalkZone) return;
    state.tempPolygon.push({ x, y });
  }

  function completeWalkZoneCreation() {
    if (!state.creatingWalkZone || !currentLevel) return;
    if (state.tempPolygon.length < 3) {
      alert("Ajoute au moins 3 points pour créer une walkzone.");
      return;
    }
    const zone = state.creatingWalkZone.zone;
    zone.polygon = state.tempPolygon.map(pt => ({ x: Math.round(pt.x), y: Math.round(pt.y) }));
    currentLevel.walkZones = currentLevel.walkZones || [];
    currentLevel.walkZones.push(zone);
    ensureWalkZoneSettings(zone);
    state.creatingWalkZone = null;
    state.tempPolygon = [];
    if (state.createButton) state.createButton.disabled = false;
    document.body.classList.remove("editor-creating");
    showCreationHint(false);
    refreshPolygons();
    const newEntry = state.polygons.find(entry => entry.zone === zone);
    setSelection(newEntry || null);
    updateSelectionInfo();
    pushHistoryState();
  }

  function openNameEditor(entry) {
    if (!state.nameInput || entry.type !== "object") return;
    state.nameEditingEntry = entry;
    const currentName = entry.zone.name || "";
    state.nameInput.value = currentName;
    positionNameEditor(entry);
    state.nameEditorBox.style.display = "flex";
    state.nameEditorBox.classList.add("visible");
    state.nameInput.focus();
    state.nameInput.select();
  }

  function commitNameEditor() {
    if (!state.nameInput || !state.nameEditingEntry) return;
    const value = state.nameInput.value.trim();
    state.nameEditingEntry.zone.name = value;
    hideNameEditor();
    state.nameEditingEntry = null;
    updateSelectionInfo();
    pushHistoryState();
  }

  function cancelNameEditor() {
    if (!state.nameEditingEntry) return;
    hideNameEditor();
    state.nameEditingEntry = null;
  }

  function hideNameEditor() {
    if (state.nameEditorBox) {
      state.nameEditorBox.style.display = "none";
    }
  }

  function positionNameEditor(entry) {
    if (!state.nameEditorBox) return;
    const labelPos = getLabelPosition(entry);
    if (!labelPos) return;
    const clientPos = canvasToClient(labelPos.x, labelPos.y);
    state.nameEditorBox.style.left = `${clientPos.x}px`;
    state.nameEditorBox.style.top = `${clientPos.y - 18}px`;
  }

  function getLabelPosition(entry) {
    if (!entry || entry.type !== "object") return null;
    const obj = entry.zone;
    const offsetX = obj.namePos?.xPos ?? 0;
    const offsetY = obj.namePos?.yPos ?? -20;
    return {
      x: obj.x + offsetX,
      y: obj.y + offsetY
    };
  }

  function drawLabelMarker(entry, ctx) {
    const pos = getLabelPosition(entry);
    if (!pos) return;
    ctx.fillStyle = "yellow";
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = "12px monospace";
    ctx.fillText(entry.zone.name || entry.zone.id || "?", pos.x + 6, pos.y - 6);
  }

  function canvasToClient(x, y) {
    const canvas = document.getElementById("game-canvas");
    if (!canvas) return { x, y };
    const rect = canvas.getBoundingClientRect();
    const scaleX = rect.width / canvas.width;
    const scaleY = rect.height / canvas.height;
    return {
      x: rect.left + x * scaleX,
      y: rect.top + y * scaleY
    };
  }

  function drawPlayerStartMarker(ctx) {
    if (!state.playerStart) return;
    const { x, y } = state.playerStart;
    ctx.strokeStyle = "rgba(255, 255, 0, 0.9)";
    ctx.lineWidth = state.selection === state.playerStartEntry ? 3 : 1.5;
    ctx.beginPath();
    ctx.arc(x, y, 8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x - 10, y);
    ctx.lineTo(x + 10, y);
    ctx.moveTo(x, y - 10);
    ctx.lineTo(x, y + 10);
    ctx.stroke();
    ctx.fillStyle = "#ffff00";
    ctx.font = "12px monospace";
    ctx.fillText("Spawn", x + 12, y - 6);
  }

  function isOnPlayerStart(x, y) {
    if (!state.playerStart) return false;
    return distance(state.playerStart.x, state.playerStart.y, x, y) <= 12;
  }

  function findLabelHandleAt(x, y, allowAnyDistance = false) {
    const threshold = allowAnyDistance ? 20 : 10;
    for (const entry of state.polygons) {
      if (entry.type !== "object") continue;
      const labelPos = getLabelPosition(entry);
      if (!labelPos) continue;
      if (allowAnyDistance) {
        const name = entry.zone.name || entry.zone.id || "";
        const width = Math.max(40, name.length * 8);
        const height = 16;
        const minX = labelPos.x - 4;
        const maxX = labelPos.x + width;
        const minY = labelPos.y - height;
        const maxY = labelPos.y + 6;
        if (x >= minX && x <= maxX && y >= minY && y <= maxY) {
          return { entry, point: labelPos };
        }
      } else if (distance(labelPos.x, labelPos.y, x, y) <= threshold) {
        return { entry, point: labelPos };
      }
    }
    return null;
  }

  function toggleMenu(force) {
    const panel = document.getElementById("editor-menu");
    if (!panel) return;
    const shouldShow = typeof force === "boolean" ? force : !panel.classList.contains("open");
    panel.classList.toggle("open", shouldShow);
  }

  function toggleZones(force) {
    const panel = document.getElementById("editor-zones-panel");
    if (!panel) return;
    const shouldShow = typeof force === "boolean" ? force : !panel.classList.contains("open");
    panel.classList.toggle("open", shouldShow);
  }

  function adjustZoom(delta) {
    const newZoom = Math.min(2, Math.max(0.5, state.zoomLevel + delta));
    applyZoom(newZoom);
  }

  function applyZoom(value) {
    state.zoomLevel = value;
    const container = document.getElementById("game-container");
    if (container) {
      container.style.transform = `scale(${value})`;
      container.style.transformOrigin = "top left";
    }
    if (state.zoomLabel) {
      state.zoomLabel.textContent = `${Math.round(value * 100)}%`;
    }
  }

  function enterRunMode() {
    state.isRunning = true;
    window.EDITOR_PLAY_MODE = true;
    document.body.classList.add("editor-running");
    toggleMenu(false);
    toggleZones(false);
    if (state.exitRunButton) state.exitRunButton.classList.add("visible");
    if (state.runButton) state.runButton.disabled = true;
    withHistorySuppressed(() => goToLevel(state.roomId));
  }

  function exitRunMode() {
    if (!state.isRunning) return;
    state.isRunning = false;
    window.EDITOR_PLAY_MODE = false;
    document.body.classList.remove("editor-running");
    if (state.exitRunButton) state.exitRunButton.classList.remove("visible");
    if (state.runButton) state.runButton.disabled = false;
    withHistorySuppressed(() => goToLevel(state.roomId));
  }

  function setHorizon(value, options = {}) {
    const canvas = document.getElementById("game-canvas");
    const maxY = canvas ? canvas.height : 450;
    const clamped = Math.max(0, Math.min(maxY, value));
    if (!options.force && state.horizonY === clamped) {
      updateHorizonInput();
      return;
    }
    state.horizonY = clamped;
    if (currentLevel) {
      currentLevel.horizonY = clamped;
    }
    updateHorizonInput();
    if (options.skipHistory) {
      state.horizonDirty = false;
      return;
    }
    if (options.deferHistory) {
      state.horizonDirty = true;
      state.dirty = true;
      updateDirtyIndicator();
      return;
    }
    pushHistoryState();
    state.horizonDirty = false;
  }

  function updateHorizonInput() {
    if (!state.horizonInput) return;
    state.horizonInput.value = Math.round(state.horizonY ?? getDefaultHorizon());
  }

  function getDefaultHorizon() {
    const canvas = document.getElementById("game-canvas");
    return canvas ? Math.round(canvas.height * 0.35) : 260;
  }

})();
