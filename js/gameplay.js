function isEditorPassive() {
  return Boolean(window.EDITOR_MODE) && !window.EDITOR_PLAY_MODE;
}

function goToLevel(id) {
  const lvl = gameData.levels.find(l => l.id === id);
  if (!lvl) {
    console.error("Level not found:", id);
    return;
  }
  if (!isEditorPassive() && !visitedLevels.has(id) && lvl.introText) {
    pendingLevelId = id;
    currentState = "levelIntro";
    LEVEL_INTRO_TEXT.textContent = lvl.introText;
    LEVEL_INTRO_SCREEN.classList.remove("hidden");
  } else {
    internalLoadLevel(id);
  }
}

function internalLoadLevel(id) {
  LEVEL_INTRO_SCREEN.classList.add("hidden");
  currentState = "playing";

  levelId = id;
  currentLevel = gameData.levels.find(l => l.id === id);
  ensureLevelDepthSupport(currentLevel);
  // Met à jour les collisions à partir du JSON
  collisions = currentLevel.collisions || [];

  finaleActive = false;
  finaleDiscoActive = false;
  extraVisible = false;

  if (!isEditorPassive() && id === "chambre_elliott") {
    startFinale();
  }

  visitedLevels.add(id);

  if (nextSpawn) {
    player.x = nextSpawn.x;
    player.y = nextSpawn.y;
    nextSpawn = null; // on consomme une fois
  } else if (currentLevel.playerStart) {
    player.x = currentLevel.playerStart.x;
    player.y = currentLevel.playerStart.y;
  }  

  objects = currentLevel.objects || [];
  ensureObjectsHavePolygons(objects);
  if (isClickMoveEnabled()) {
    rebuildNavigationGrid();
    cancelClickPath(true);
  } else {
    navGrid = null;
    cancelClickPath(true);
  }

  if (!isEditorPassive() && id === "exterieur" && !introHasRun) {
    startIntroScene();
    introHasRun = true;
  } else {
    currentState = "playing";
  }

  playMusic(currentLevel.music || "");

  if (currentLevel.background && !backgroundCache[currentLevel.background]) {
    const img = new Image();
    img.src = currentLevel.background;
    backgroundCache[currentLevel.background] = img;
  }

  const cut = (currentLevel.actions || []).find(a => a.type === "cutscene" && a.trigger === "onEnterLevel");
  if (cut && !actionsDone.has(cut.id)) {
    if (!isEditorPassive()) {
      startCutscene(cut);
    }
    actionsDone.add(cut.id);
  }
}

const DEFAULT_HORIZON_Y = Math.round((canvas?.height || 450) * 0.35);
const DEFAULT_DEPTH_SETTINGS = Object.freeze({
  scaleNear: 1.15,
  scaleFar: 0.65,
  scaleAbove: 0.45,
  elevationFactor: 0.0025,
  minScale: 0.4,
  maxScale: 1.4
});
const DEFAULT_WALKZONE_MODE = "sol";
const WALKZONE_MODE_SET = new Set(["sol", "plateforme", "escalier", "echelle"]);

/////////////////////////////////////
// PLAYER
/////////////////////////////////////

// Position des PIEDS du perso
let player = {
  x: 50,
  y: 50,
  width: 2,
  height: 2
};
let listenersBound = false;

const PATH_GRID_STEP = 10;
const PATH_GRID_MARGIN = 24;
const PATH_NODE_THRESHOLD = 8;
const PATH_STUCK_EPS = 0.25;
let navGrid = null;
let clickPath = [];
let clickTarget = null;
let clickMoveListenerBound = false;

ensureClickMoveBinding();
document.addEventListener("DOMContentLoaded", ensureClickMoveBinding);
window.addEventListener("load", ensureClickMoveBinding);
let pathfindingPanel = null;
let pathfindingPanelFields = null;

///////////////////////////////
// Player Movement
///////////////////////////////
function handlePlayerInput(dt) {
  if (isEditorPassive()) return;
  let speed = 120;
  if (debug) {
    speed = 240;
  }
  let dx = 0;
  let dy = 0;

  if (keys["ArrowLeft"]) {
    dx = -speed;
    facing = -1;
  } else if (keys["ArrowRight"]) {
    dx = speed;
    facing = 1;
  }

  if (keys["ArrowUp"]) {
    dy = -speed;
  } else if (keys["ArrowDown"]) {
    dy = speed;
  }

  const usingManualInput = Math.abs(dx) > 0 || Math.abs(dy) > 0;
  if (usingManualInput) {
    cancelClickPath();
    movePlayer(dx * dt, dy * dt);
    currentAnim = "walk";
    updatePathfindingPanelState(speed, "manual");
    return;
  }

  const clickActive = isClickMoveEnabled();
  const autoMoving = clickActive ? followClickPath(dt, speed) : false;
  if (autoMoving) {
    currentAnim = "walk";
  } else {
    currentAnim = "idle";
  }
  updatePathfindingPanelState(speed, autoMoving ? "auto" : "idle");

  //if (keys["e"] || keys["E"]) {
  //  handleUseOrInspect();
  //}
}

function movePlayer(dx, dy) {
  if (!currentLevel) return;

  const zones = currentLevel.walkZones || [];
  let nextX = player.x + dx;
  let nextY = player.y + dy;

  if (debug && log_move) {
    console.log("Tentative déplacement : ", { dx, dy, nextX, nextY });
  }

  //
  // 1️⃣ Vérifier la collision d'abord
  //
  if (collides(nextX, nextY)) {
    if (debug && log_collision) {
      console.log("%c💥 COLLISION détectée !", "color:red;font-weight:bold");
    }
    return; // on bloque
  } else {
    if (debug && log_collision) {
      console.log("%c✔ Pas de collision", "color:green");
    }
  }

  //
  // 2️⃣ Vérifier la walkZone ensuite
  //
  if (zones.length && !isInAnyWalkZone(nextX, nextY, zones)) {
    if (debug && log_move) {
      console.log("%c⚠ Hors walkZone", "color:orange");
    }

    // Tentative douce X seulement
    if (dx !== 0 && isInAnyWalkZone(player.x + dx, player.y, zones)) {
      if (!collides(player.x + dx, player.y)) {
        if (debug && log_move) {
          console.log("%c→ Mouvement latéral autorisé (dx)", "color:yellow");
        }
        player.x += dx;
      } else {
        if (debug && log_collision) {
          console.log("%c💥 Collision sur tentative dx", "color:red");
        }
      }
      return;
    }

    // Tentative douce Y seulement
    if (dy !== 0 && isInAnyWalkZone(player.x, player.y + dy, zones)) {
      if (!collides(player.x, player.y + dy)) {
        if (debug && log_move) {
          console.log("%c↓ Mouvement vertical autorisé (dy)", "color:yellow");
        }
        player.y += dy;
      } else {
        if (debug && log_collision) {
            console.log("%c💥 Collision sur tentative dy", "color:red");
          }
      }
      return;
    }

    if (debug && log_move) {
      console.log("%c⛔ Mouvement refusé : hors walkZone", "color:orange;font-weight:bold");
    }

    return;
  } else {
    if (debug && log_move) {
      console.log("%c✔ Dans une walkZone", "color:cyan");
    }
  }

  //
  // 3️⃣ Tout est OK → on bouge normalement
  //
  player.x = nextX;
  player.y = nextY;

  if (debug && log_move) {
    console.log("%c🟢 Déplacement OK", "color:lime;font-weight:bold");
  }
}


function collides(px, py) {
  for (const rect of collisions) {
    if (Array.isArray(rect.polygon) && rect.polygon.length >= 3) {
      if (pointInPolygon(px, py, rect.polygon)) {
        return true;
      }
      continue;
    }
    if (
      typeof rect.x1 === "number" &&
      typeof rect.x2 === "number" &&
      typeof rect.y1 === "number" &&
      typeof rect.y2 === "number" &&
      px >= rect.x1 &&
      px <= rect.x2 &&
      py >= rect.y1 &&
      py <= rect.y2
    ) {
      return true;
    }
  }
  return false;
}


function isInAnyWalkZone(x, y, zones) {
  return zones.some(zone => {
    if (Array.isArray(zone.polygon) && zone.polygon.length >= 3) {
      return pointInPolygon(x, y, zone.polygon);
    }
    if (
      typeof zone.x1 === "number" &&
      typeof zone.x2 === "number" &&
      typeof zone.y1 === "number" &&
      typeof zone.y2 === "number"
    ) {
      return x >= zone.x1 && x <= zone.x2 && y >= zone.y1 && y <= zone.y2;
    }
    return true;
  });
}

function pointInPolygon(x, y, polygon) {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i].x;
    const yi = polygon[i].y;
    const xj = polygon[j].x;
    const yj = polygon[j].y;

    const intersects = ((yi > y) !== (yj > y)) &&
      (x < ((xj - xi) * (y - yi)) / ((yj - yi) || 1e-9) + xi);
    if (intersects) inside = !inside;
  }
  return inside;
}

function distanceToPolygon(x, y, polygon) {
  if (!Array.isArray(polygon) || polygon.length === 0) return Infinity;
  if (pointInPolygon(x, y, polygon)) return 0;
  let best = Infinity;
  for (let i = 0; i < polygon.length; i++) {
    const a = polygon[i];
    const b = polygon[(i + 1) % polygon.length];
    const dist = pointToSegmentDistance(x, y, a.x, a.y, b.x, b.y);
    if (dist < best) best = dist;
  }
  return best;
}

function pointToSegmentDistance(px, py, ax, ay, bx, by) {
  const vx = bx - ax;
  const vy = by - ay;
  const lenSq = vx * vx + vy * vy;
  if (lenSq === 0) {
    const dx = px - ax;
    const dy = py - ay;
    return Math.sqrt(dx * dx + dy * dy);
  }
  let t = ((px - ax) * vx + (py - ay) * vy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  const projX = ax + t * vx;
  const projY = ay + t * vy;
  const dx = px - projX;
  const dy = py - projY;
  return Math.sqrt(dx * dx + dy * dy);
}

function isWalkablePoint(x, y, zones = currentLevel?.walkZones || []) {
  if (!zones || !zones.length) {
    return !collides(x, y);
  }
  return isInAnyWalkZone(x, y, zones) && !collides(x, y);
}

function followClickPath(dt, speed) {
  if (!isClickMoveEnabled()) return false;
  if (!clickPath.length) return false;
  let target = clickPath[0];
  const dx = target.x - player.x;
  const dy = target.y - player.y;
  const dist = Math.hypot(dx, dy);
  if (dist <= PATH_NODE_THRESHOLD) {
    clickPath.shift();
    if (!clickPath.length) {
      clickTarget = null;
      return false;
    }
    target = clickPath[0];
  }
  const dirX = dx / (dist || 1);
  const dirY = dy / (dist || 1);
  const step = speed * dt;
  const moveX = dirX * step;
  const moveY = dirY * step;
  const prevX = player.x;
  const prevY = player.y;
  movePlayer(moveX, moveY);
  const moved = Math.hypot(player.x - prevX, player.y - prevY);
  if (moved <= PATH_STUCK_EPS) {
    cancelClickPath();
    return false;
  }
  if (dx !== 0) {
    facing = dx >= 0 ? 1 : -1;
  }
  return true;
}

function cancelClickPath(forceIdle = false) {
  clickPath = [];
  clickTarget = null;
  if (forceIdle) {
    currentAnim = "idle";
  }
  updatePathfindingPanelState(0, "idle");
}

function handleCanvasClickMove(event) {
  if (!isClickMoveEnabled()) return;
  if (isEditorPassive()) return;
  if (!canvas || currentState !== "playing") return;
  if (speechActive || sceneRunner.active || finaleDiscoActive || currentState === "cutscene") return;
  if (event && event.button && event.button !== 0) return;
  event?.preventDefault?.();
  event?.stopPropagation?.();
  const pos = getCanvasPositionFromEvent(event);
  if (!pos) return;
  requestClickPath(pos.x, pos.y);
}

function getCanvasPositionFromEvent(event) {
  if (!canvas) return null;
  const rect = canvas.getBoundingClientRect();
  if (!rect.width || !rect.height) return null;
  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;
  return {
    x: Math.floor((event.clientX - rect.left) * scaleX),
    y: Math.floor((event.clientY - rect.top) * scaleY)
  };
}

function requestClickPath(rawX, rawY) {
  if (!currentLevel) return;
  if (!isClickMoveEnabled()) return;
  const zones = currentLevel.walkZones || [];
  let targetX = rawX;
  let targetY = rawY;
  if (!navGrid) {
    if (isWalkablePoint(targetX, targetY, zones)) {
      clickPath = [{ x: targetX, y: targetY }];
      clickTarget = { x: targetX, y: targetY };
    } else {
      cancelClickPath();
    }
    return;
  }
  const goalCell = findNearestWalkableCellFromPoint(targetX, targetY);
  if (!goalCell) {
    cancelClickPath();
    return;
  }
  const worldGoal = navCellToWorld(goalCell.col, goalCell.row);
  targetX = worldGoal.x;
  targetY = worldGoal.y;
  const path = findPathBetweenPoints(player.x, player.y, targetX, targetY);
  if (!path || !path.length) {
    cancelClickPath();
    return;
  }
  clickPath = path;
  if (clickPath.length) {
    const first = clickPath[0];
    if (Math.hypot(first.x - player.x, first.y - player.y) <= PATH_NODE_THRESHOLD) {
      clickPath.shift();
    }
  }
  if (!clickPath.length) {
    clickPath = [{ x: targetX, y: targetY }];
  }
  clickTarget = { x: targetX, y: targetY };
}

function rebuildNavigationGrid() {
  if (!isClickMoveEnabled()) {
    navGrid = null;
    return;
  }
  navGrid = createNavigationGrid(currentLevel);
}

function createNavigationGrid(level) {
  if (!level) return null;
  const zones = level.walkZones || [];
  if (!zones.length) return null;
  const bounds = computeWalkZoneBounds(zones);
  const minX = Math.floor(bounds.minX) - PATH_GRID_MARGIN;
  const minY = Math.floor(bounds.minY) - PATH_GRID_MARGIN;
  const maxX = Math.ceil(bounds.maxX) + PATH_GRID_MARGIN;
  const maxY = Math.ceil(bounds.maxY) + PATH_GRID_MARGIN;
  const cols = Math.max(1, Math.ceil((maxX - minX) / PATH_GRID_STEP) + 1);
  const rows = Math.max(1, Math.ceil((maxY - minY) / PATH_GRID_STEP) + 1);
  const nodes = new Array(cols * rows).fill(false);
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const sampleX = minX + col * PATH_GRID_STEP;
      const sampleY = minY + row * PATH_GRID_STEP;
      const walkable = isWalkablePoint(sampleX, sampleY, zones);
      nodes[row * cols + col] = walkable;
    }
  }
  return {
    minX,
    minY,
    cols,
    rows,
    step: PATH_GRID_STEP,
    nodes,
    zones
  };
}

function computeWalkZoneBounds(zones) {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  zones.forEach(zone => {
    if (Array.isArray(zone.polygon) && zone.polygon.length) {
      zone.polygon.forEach(pt => {
        minX = Math.min(minX, pt.x);
        maxX = Math.max(maxX, pt.x);
        minY = Math.min(minY, pt.y);
        maxY = Math.max(maxY, pt.y);
      });
    } else if (
      typeof zone.x1 === "number" &&
      typeof zone.x2 === "number" &&
      typeof zone.y1 === "number" &&
      typeof zone.y2 === "number"
    ) {
      minX = Math.min(minX, zone.x1);
      maxX = Math.max(maxX, zone.x2);
      minY = Math.min(minY, zone.y1);
      maxY = Math.max(maxY, zone.y2);
    }
  });
  if (!Number.isFinite(minX) || !Number.isFinite(minY) || !Number.isFinite(maxX) || !Number.isFinite(maxY)) {
    return {
      minX: 0,
      minY: 0,
      maxX: canvas?.width || 800,
      maxY: canvas?.height || 450
    };
  }
  return { minX, minY, maxX, maxY };
}

function worldToNavCell(x, y) {
  if (!navGrid) return null;
  const col = Math.round((x - navGrid.minX) / navGrid.step);
  const row = Math.round((y - navGrid.minY) / navGrid.step);
  return {
    col: Math.min(Math.max(col, 0), navGrid.cols - 1),
    row: Math.min(Math.max(row, 0), navGrid.rows - 1)
  };
}

function navCellToWorld(col, row) {
  if (!navGrid) return { x: player.x, y: player.y };
  return {
    x: navGrid.minX + col * navGrid.step,
    y: navGrid.minY + row * navGrid.step
  };
}

function isCellWalkable(col, row) {
  if (!navGrid) return false;
  if (col < 0 || row < 0 || col >= navGrid.cols || row >= navGrid.rows) return false;
  return Boolean(navGrid.nodes[row * navGrid.cols + col]);
}

function findNearestWalkableCell(col, row) {
  if (!navGrid) return null;
  if (isCellWalkable(col, row)) return { col, row };
  const maxRadius = Math.max(navGrid.cols, navGrid.rows);
  for (let radius = 1; radius <= maxRadius; radius++) {
    for (let dr = -radius; dr <= radius; dr++) {
      for (let dc = -radius; dc <= radius; dc++) {
        if (Math.abs(dc) !== radius && Math.abs(dr) !== radius) continue;
        const nc = col + dc;
        const nr = row + dr;
        if (isCellWalkable(nc, nr)) {
          return { col: nc, row: nr };
        }
      }
    }
  }
  return null;
}

function findNearestWalkableCellFromPoint(x, y) {
  if (!navGrid) return null;
  const approx = worldToNavCell(x, y);
  if (!approx) return null;
  return findNearestWalkableCell(approx.col, approx.row);
}

function cellKey(col, row) {
  return `${col},${row}`;
}

function findPathBetweenPoints(startX, startY, targetX, targetY) {
  if (!navGrid) return null;
  const startCellApprox = worldToNavCell(startX, startY);
  const goalCellApprox = worldToNavCell(targetX, targetY);
  if (!startCellApprox || !goalCellApprox) return null;
  const startCell = findNearestWalkableCell(startCellApprox.col, startCellApprox.row);
  const goalCell = findNearestWalkableCell(goalCellApprox.col, goalCellApprox.row);
  if (!startCell || !goalCell) return null;

  const open = [];
  const closed = new Set();
  const cameFrom = new Map();
  const gScore = new Map();

  const startKey = cellKey(startCell.col, startCell.row);
  gScore.set(startKey, 0);
  open.push({ col: startCell.col, row: startCell.row, f: heuristic(startCell, goalCell) });

  while (open.length) {
    open.sort((a, b) => a.f - b.f);
    const current = open.shift();
    const currentKey = cellKey(current.col, current.row);
    if (current.col === goalCell.col && current.row === goalCell.row) {
      const cells = reconstructCellPath(cameFrom, current);
      const points = cells.map(cell => navCellToWorld(cell.col, cell.row));
      if (isWalkablePoint(targetX, targetY, navGrid.zones)) {
        points.push({ x: targetX, y: targetY });
      }
      return points;
    }
    closed.add(currentKey);
    const neighbors = getNavNeighbors(current.col, current.row);
    for (const neighbor of neighbors) {
      const nKey = cellKey(neighbor.col, neighbor.row);
      if (closed.has(nKey) || !isCellWalkable(neighbor.col, neighbor.row)) continue;
      const tentativeG = (gScore.get(currentKey) ?? Infinity) + neighbor.cost;
      if (tentativeG >= (gScore.get(nKey) ?? Infinity)) continue;
      cameFrom.set(nKey, { col: current.col, row: current.row });
      gScore.set(nKey, tentativeG);
      const existing = open.find(node => node.col === neighbor.col && node.row === neighbor.row);
      const fScore = tentativeG + heuristic(neighbor, goalCell);
      if (existing) {
        existing.f = fScore;
      } else {
        open.push({ col: neighbor.col, row: neighbor.row, f: fScore });
      }
    }
  }
  return null;
}

function reconstructCellPath(cameFrom, current) {
  const cells = [{ col: current.col, row: current.row }];
  let key = cellKey(current.col, current.row);
  while (cameFrom.has(key)) {
    const prev = cameFrom.get(key);
    cells.push(prev);
    key = cellKey(prev.col, prev.row);
  }
  cells.reverse();
  return cells;
}

function heuristic(a, b) {
  return Math.abs(a.col - b.col) + Math.abs(a.row - b.row);
}

function getNavNeighbors(col, row) {
  return [
    { col: col + 1, row, cost: 1 },
    { col: col - 1, row, cost: 1 },
    { col, row: row + 1, cost: 1 },
    { col, row: row - 1, cost: 1 }
  ];
}

function ensureClickMoveBinding() {
  if (clickMoveListenerBound) return;
  if (typeof canvas === "undefined" || !canvas) return;
  canvas.addEventListener("click", handleCanvasClickMove);
  clickMoveListenerBound = true;
}

function isClickMoveEnabled() {
  const editorRun = Boolean(window.EDITOR_MODE && window.EDITOR_PLAY_MODE);
  const protoRun = Boolean(window.PROTO_EDITOR_PLAY_MODE);
  return editorRun || protoRun;
}

function ensurePathfindingPanel() {
  if (pathfindingPanel || typeof document === "undefined") return pathfindingPanel;
  const panel = document.createElement("div");
  panel.id = "pathfinding-panel";
  panel.style.position = "fixed";
  panel.style.bottom = "16px";
  panel.style.left = "16px";
  panel.style.padding = "10px 12px";
  panel.style.background = "rgba(8, 12, 24, 0.92)";
  panel.style.border = "1px solid rgba(255, 255, 255, 0.3)";
  panel.style.font = "12px 'Press Start 2P', monospace";
  panel.style.color = "#fff";
  panel.style.zIndex = "9999";
  panel.style.pointerEvents = "none";
  panel.style.minWidth = "200px";
  panel.style.borderRadius = "8px";
  panel.style.boxShadow = "0 4px 18px rgba(0, 0, 0, 0.5)";
  panel.style.display = "none";
  panel.innerHTML = `
    <div style="font-size:11px;letter-spacing:1px;margin-bottom:6px;text-transform:uppercase;color:#9ef7ff;">
      Pathfinding
    </div>
    <div class="pf-row"><span class="pf-label">Mode</span><span class="pf-value" data-field="mode">idle</span></div>
    <div class="pf-row"><span class="pf-label">Target</span><span class="pf-value" data-field="target">-</span></div>
    <div class="pf-row"><span class="pf-label">Path</span><span class="pf-value" data-field="path">0</span></div>
    <div class="pf-row"><span class="pf-label">Speed</span><span class="pf-value" data-field="speed">0</span></div>
    <div class="pf-row"><span class="pf-label">Anim</span><span class="pf-value" data-field="anim">idle</span></div>
  `;
  panel.querySelectorAll(".pf-row").forEach(row => {
    row.style.display = "flex";
    row.style.justifyContent = "space-between";
    row.style.marginBottom = "4px";
  });
  panel.querySelectorAll(".pf-label").forEach(label => {
    label.style.opacity = "0.7";
  });
  panel.querySelectorAll(".pf-value").forEach(val => {
    val.style.fontWeight = "bold";
  });
  pathfindingPanelFields = {};
  panel.querySelectorAll("[data-field]").forEach(el => {
    pathfindingPanelFields[el.dataset.field] = el;
  });
  document.body.appendChild(panel);
  pathfindingPanel = panel;
  return panel;
}

function updatePathfindingPanelState(speed, mode) {
  if (!isClickMoveEnabled()) {
    if (pathfindingPanel) {
      pathfindingPanel.style.display = "none";
    }
    return;
  }
  const panel = ensurePathfindingPanel();
  if (!panel || !pathfindingPanelFields) return;
  panel.style.display = "block";
  const info = {
    mode: mode || "idle",
    target: clickTarget ? `${Math.round(clickTarget.x)}, ${Math.round(clickTarget.y)}` : "-",
    path: clickPath.length.toString(),
    speed: speed ? speed.toFixed(1) : "0.0",
    anim: currentAnim || "idle"
  };
  Object.keys(info).forEach(key => {
    if (pathfindingPanelFields[key]) {
      pathfindingPanelFields[key].textContent = info[key];
    }
  });
}

function ensureLevelDepthSupport(level) {
  if (!level) return;
  if (typeof level.horizonY !== "number") {
    level.horizonY = DEFAULT_HORIZON_Y;
  }
  level.depthSettings = normalizeDepthSettings(level.depthSettings);
  ensureWalkZonesMetadata(level.walkZones);
}

function ensureGlobalDepthSettings(data) {
  if (!data || !Array.isArray(data.levels)) return;
  data.levels.forEach(lvl => ensureLevelDepthSupport(lvl));
}

function normalizeDepthSettings(settings) {
  const defaults = getDefaultDepthSettings();
  const normalized = { ...defaults };
  if (settings && typeof settings === "object") {
    if ("scaleNear" in settings) {
      const nearVal = Number(settings.scaleNear);
      if (Number.isFinite(nearVal)) {
        normalized.scaleNear = clamp(nearVal, 0.2, 3);
      }
    }
    if ("scaleFar" in settings) {
      const farVal = Number(settings.scaleFar);
      if (Number.isFinite(farVal)) {
        normalized.scaleFar = clamp(farVal, 0.1, 2);
      }
    }
    if ("scaleAbove" in settings) {
      const aboveVal = Number(settings.scaleAbove);
      if (Number.isFinite(aboveVal)) {
        normalized.scaleAbove = clamp(aboveVal, 0.1, 2);
      }
    }
    if ("elevationFactor" in settings) {
      const val = Number(settings.elevationFactor);
      normalized.elevationFactor = Number.isFinite(val) ? clamp(val, 0, 0.01) : defaults.elevationFactor;
    }
    if ("minScale" in settings) {
      const minVal = Number(settings.minScale);
      if (Number.isFinite(minVal)) {
        normalized.minScale = clamp(minVal, 0.1, 2);
      }
    }
    if ("maxScale" in settings) {
      const maxVal = Number(settings.maxScale);
      if (Number.isFinite(maxVal)) {
        normalized.maxScale = clamp(maxVal, 0.5, 4);
      }
    }
  }
  if (normalized.scaleFar > normalized.scaleNear) normalized.scaleFar = normalized.scaleNear;
  if (normalized.scaleAbove > normalized.scaleFar) normalized.scaleAbove = normalized.scaleFar;
  if (normalized.minScale > normalized.maxScale) normalized.maxScale = normalized.minScale + 0.01;
  return normalized;
}

function getDefaultDepthSettings() {
  return { ...DEFAULT_DEPTH_SETTINGS };
}

function ensureWalkZonesMetadata(list) {
  if (!Array.isArray(list)) return;
  list.forEach(zone => ensureWalkZoneMetadata(zone));
}

function ensureWalkZoneMetadata(zone) {
  if (!zone) return;
  if (!Array.isArray(zone.polygon) || zone.polygon.length < 3) {
    const rectPoly = rectToPolygonFromZone(zone);
    if (rectPoly) {
      zone.polygon = rectPoly;
    }
  }
  if (!Array.isArray(zone.polygon) || zone.polygon.length < 3) return;
  if (typeof zone.elevation !== "number") zone.elevation = 0;
  if (typeof zone.elevationDelta !== "number") zone.elevationDelta = 0;
  if (typeof zone.slopeAngle !== "number") zone.slopeAngle = 0;
  if (typeof zone.depthWeight !== "number") zone.depthWeight = 1;
  zone.mode = getWalkZoneMode(zone);
  updateWalkZoneMetadata(zone);
}

function updateWalkZoneMetadata(zone) {
  if (!zone || !Array.isArray(zone.polygon) || zone.polygon.length < 3) return;
  const bounds = polygonBounds(zone.polygon);
  const center = {
    x: (bounds.minX + bounds.maxX) / 2,
    y: (bounds.minY + bounds.maxY) / 2
  };
  const angle = Number(zone.slopeAngle) || 0;
  const dir = {
    x: Math.cos((angle * Math.PI) / 180),
    y: Math.sin((angle * Math.PI) / 180)
  };
  const len = Math.sqrt(dir.x * dir.x + dir.y * dir.y) || 1;
  dir.x /= len;
  dir.y /= len;
  let radius = 0;
  zone.polygon.forEach(pt => {
    const dot = (pt.x - center.x) * dir.x + (pt.y - center.y) * dir.y;
    radius = Math.max(radius, Math.abs(dot));
  });
  if (radius < 1) {
    radius = Math.max(bounds.maxX - bounds.minX, bounds.maxY - bounds.minY) / 2 || 1;
  }
  const meta = ensureDepthMetaContainer(zone);
  meta.center = center;
  meta.slopeDir = dir;
  meta.slopeRadius = radius;
  meta.bounds = bounds;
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

function getWalkZoneMode(zone) {
  if (!zone || typeof zone.mode !== "string") return DEFAULT_WALKZONE_MODE;
  const lower = zone.mode.toLowerCase();
  if (WALKZONE_MODE_SET.has(lower)) return lower;
  return DEFAULT_WALKZONE_MODE;
}

function getWalkZoneModeBehavior(mode, settings) {
  switch (mode) {
    case "plateforme":
      return { useHorizon: true, horizonWeight: 0.6, baseScale: null, applyElevation: true };
    case "escalier":
      return { useHorizon: true, horizonWeight: 1, baseScale: null, applyElevation: true };
    case "echelle":
      return {
        useHorizon: false,
        horizonWeight: 0,
        baseScale: ((settings?.scaleNear || 1) + (settings?.scaleFar || 1)) / 2,
        applyElevation: true
      };
    default:
      return { useHorizon: true, horizonWeight: 1, baseScale: null, applyElevation: true };
  }
}

function getWalkZoneAt(x, y, zones = currentLevel?.walkZones) {
  if (!Array.isArray(zones)) return null;
  for (const zone of zones) {
    if (!zone) continue;
    if (Array.isArray(zone.polygon) && zone.polygon.length >= 3) {
      if (pointInPolygon(x, y, zone.polygon)) {
        return zone;
      }
    } else if (
      typeof zone.x1 === "number" &&
      typeof zone.x2 === "number" &&
      typeof zone.y1 === "number" &&
      typeof zone.y2 === "number" &&
      x >= zone.x1 && x <= zone.x2 &&
      y >= zone.y1 && y <= zone.y2
    ) {
      return zone;
    }
  }
  return null;
}

function computeZoneElevation(zone, x, y) {
  if (!zone) return 0;
  const base = Number(zone.elevation) || 0;
  if (!zone.elevationDelta) {
    return base;
  }
  const meta = ensureDepthMetaContainer(zone);
  if (!meta.center || !meta.slopeDir || !meta.slopeRadius) {
    updateWalkZoneMetadata(zone);
  }
  if (!meta.center || !meta.slopeDir || !meta.slopeRadius) {
    return base;
  }
  const px = Number.isFinite(x) ? x : meta.center.x;
  const py = Number.isFinite(y) ? y : meta.center.y;
  const dot = (px - meta.center.x) * meta.slopeDir.x + (py - meta.center.y) * meta.slopeDir.y;
  const ratio = clamp(dot / meta.slopeRadius, -1, 1);
  return base + ratio * zone.elevationDelta;
}

function getDepthInfoAt(x, y) {
  const level = currentLevel;
  if (!level) {
    return { scale: 1, elevation: 0, horizonY: DEFAULT_HORIZON_Y, zone: null };
  }
  const horizonY = typeof level?.horizonY === "number" ? level.horizonY : DEFAULT_HORIZON_Y;
  const canvasHeight = canvas?.height || 450;
  const settings = level?.depthSettings || getDefaultDepthSettings();
  const zone = getWalkZoneAt(x, y, level?.walkZones);
  const mode = getWalkZoneMode(zone);
  const behavior = getWalkZoneModeBehavior(mode, settings);
  const depthWeight = clampDepthWeight(zone?.depthWeight) * (behavior.horizonWeight ?? 1);
  let scale;
  if (behavior.useHorizon) {
    scale = computeDepthScale(y, horizonY, canvasHeight, settings, depthWeight);
  } else {
    scale = behavior.baseScale ?? computeDepthScale(y, horizonY, canvasHeight, settings, depthWeight);
  }
  const elevation = computeZoneElevation(zone, x, y);
  if (settings.elevationFactor && behavior.applyElevation !== false) {
    scale -= elevation * settings.elevationFactor;
  }
  scale = clamp(scale, settings.minScale, settings.maxScale);
  return { scale, elevation, horizonY, zone, mode };
}

function computeDepthScale(y, horizonY, canvasHeight, settings, weight) {
  if (!Number.isFinite(y)) y = horizonY;
  const belowRange = Math.max(1, canvasHeight - horizonY);
  const aboveRange = Math.max(1, horizonY);
  if (y >= horizonY) {
    const ratio = clamp(((y - horizonY) / belowRange) * weight, 0, 1);
    return lerp(settings.scaleFar, settings.scaleNear, ratio);
  }
  const ratio = clamp(((horizonY - y) / aboveRange) * weight, 0, 1);
  return lerp(settings.scaleFar, settings.scaleAbove, ratio);
}

function clampDepthWeight(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return 1;
  return Math.max(0.05, Math.min(2, num));
}

function clamp(value, min, max) {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, value));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

if (typeof window !== "undefined") {
  window.getDepthInfoAt = getDepthInfoAt;
  window.computeZoneElevation = computeZoneElevation;
  window.ensureGlobalDepthSettings = ensureGlobalDepthSettings;
  window.getDefaultDepthSettings = getDefaultDepthSettings;
}

/////////////////////////////////////
// ITEMS
/////////////////////////////////////
let objects = [];

function ensureObjectsHavePolygons(list) {
  if (!Array.isArray(list)) return;
  list.forEach(obj => {
    if (!obj) return;
    if (!Array.isArray(obj.polygon) || obj.polygon.length < 3) {
      if (typeof obj.x === "number" && typeof obj.y === "number" && typeof obj.width === "number" && typeof obj.height === "number") {
        obj.polygon = rectToPolygonFromBox(obj.x, obj.y, obj.width, obj.height);
      } else {
        return;
      }
    }
    syncObjectBoundsFromPolygon(obj);
  });
}

function syncObjectBoundsFromPolygon(obj) {
  if (!Array.isArray(obj.polygon) || obj.polygon.length === 0) return;
  const bounds = polygonBounds(obj.polygon);
  if (!isFinite(bounds.minX) || !isFinite(bounds.minY)) return;
  obj.x = bounds.minX;
  obj.y = bounds.minY;
  obj.width = bounds.maxX - bounds.minX;
  obj.height = bounds.maxY - bounds.minY;
}

function polygonBounds(polygon) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  polygon.forEach(pt => {
    minX = Math.min(minX, pt.x);
    minY = Math.min(minY, pt.y);
    maxX = Math.max(maxX, pt.x);
    maxY = Math.max(maxY, pt.y);
  });
  return { minX, minY, maxX, maxY };
}

function rectToPolygonFromBox(x, y, width, height) {
  return [
    { x, y },
    { x: x + width, y },
    { x: x + width, y: y + height },
    { x, y: y + height }
  ];
}

function rectToPolygonFromZone(zone) {
  if (
    zone &&
    typeof zone.x1 === "number" &&
    typeof zone.x2 === "number" &&
    typeof zone.y1 === "number" &&
    typeof zone.y2 === "number"
  ) {
    return [
      { x: zone.x1, y: zone.y1 },
      { x: zone.x2, y: zone.y1 },
      { x: zone.x2, y: zone.y2 },
      { x: zone.x1, y: zone.y2 }
    ];
  }
  return null;
}

/////////////////////////////////////
// ACTIONS
/////////////////////////////////////
let flags = {};
let actionsDone = new Set();



//////////////////////
// Interactions
//////////////////////

// On appelle handleInteractions dans la loop pour détecter les objets autour du joueur
function handleInteractions() {
  if (!currentLevel) return;
  const nearby = findClosestObject(50);

  if (debug && log_nearby) {
    console.log("nearby", nearby);
    console.log(objects);
  }
  if (!nearby) return;
  // donne la valeur visible à ce nom d'objet
}

function handleUseOrInspect() {
  
  // 1. On détecte les objets autour
  if (!currentLevel) return;
  const nearby = findClosestObject(50);  
  if (debug && log_nearby) { 
    console.log("nearby pick", nearby); 
  }

  if (!nearby) return;

  const obj = nearby.obj;

  if (debug) { console.log("handleUseOrInspect", obj); }

  // 2. On trigger l'action de l'objet en fonction de son type, si c'est une porte on passe par handleDoorInteraction avant de trigger
  if (obj.type === "pickup") {
    triggerAction("pickup", obj.id);

  } else if (obj.type === "inspect" || obj.type === "inspect_hidden") {
    triggerAction("inspect", obj.id);

  } else if (obj.type === "door") {
    handleDoorInteraction(obj);

  } else if (obj.type === "toggle") {
    triggerAction("toggle", obj.id);

  } else if (obj.type === "fusebox") {
    triggerAction("fusebox", obj.id);
  }
  obj.nearby = false;
}

function handleDoorInteraction(door) {
  if (debug) { console.log("handleDoorInteraction", door); }  

  // 1) D'abord on regarde si la porte est verrouillée avec un code ou pas
  const codeAct = findAction("enterCode", door.id);

  // IMPORTANT : door.locked peut être undefined dans certains cas,
  // on considère alors qu'elle EST verrouillée.
  const isLocked = (door.locked === undefined) ? true : door.locked;

  // 2) Si elle est  verrouillée avec un code, on affiche passe à l'overlay Code
  // Si le code est validé, l'action est trigger via la fonction validateCodeEntry
  if (codeAct && !codeAct.done && isLocked) {
    if (debug) { console.log("handleDoorInteraction codeAct", codeAct); }
    startCodeEntry(codeAct, door);
    return;
  }

  // 3) Ensuite on laisse l'action useItem gérer la logique
  // (messages "je n'ai pas la clé", ouverture classique, etc.)
  const useAct = findAction("useItem", door.id);

  if (useAct) {
    if (debug) { console.log("handleDoorInteraction useAct", useAct); }
    triggerAction("useItem", door.id);
    return;
  }  

  // 4) Optionnel : si rien ne matche, on peut ajouter une phrase par défaut
  // showDialog("Je ne peux rien faire avec cette porte.", "player");
}


//prend une distance max
//teste tous les objets interactifs de la scène
//calcule la distance entre le joueur et chaque objet
//sélectionne l’objet le plus proche dans le rayon autorisé
//marque cet objet avec o.nearby = true (pour affichage du nom ou surbrillance)
function findClosestObject(maxDist) {
  let best = null;
  let bestDist = maxDist;
  const px = player.x + player.width / 2;
  const py = player.y - player.height / 2;

  for (const o of objects) {
    o.nearby = false;
    if (!Array.isArray(o.polygon) || o.polygon.length < 3) continue;
    const dist = distanceToPolygon(px, py, o.polygon);
    if (dist < bestDist) {
      bestDist = dist;
      if (best) best.nearby = false;
      best = o;
      o.nearby = true;
    }
  }
  if (!best || bestDist > maxDist) {
    if (best) best.nearby = false;
    return null;
  }
  return { obj: best, dist: bestDist };
}

function findAction(type, objectId) {
  if (debug) { console.log("finding action", type, objectId); }
  const lvlActions = (currentLevel && currentLevel.actions) || [];

  // 1) On prend seulement les actions qui concernent cet objet ET ce type
  let candidates = lvlActions.filter(a => a.objectId === objectId && a.type === type);

  // 2) On enlève celles qui ont déjà été jouées avec "once: true"
  candidates = candidates.filter(a => !(a.once && actionsDone.has(a.id)));

  if (debug) { console.log("findAction candidates", candidates); }

  // 3) On applique les conditions de flags / inventaire
  candidates = candidates.filter(a => {
    if (a.requiredFlag && !flags[a.requiredFlag]) return false;
    if (a.forbiddenFlag && flags[a.forbiddenFlag]) return false;
    if (a.requiredItem && !inventory.includes(a.requiredItem)) {
      if (debug) {
        console.log("REQUIRED", a.failureMessage);
      }
      if (a.failureMessage) {
        showDialog(a.failureMessage);
      } else {
        showDialog("Non je n'y arrive pas. Il me manque quelque chose pour y arriver.");
      }
      return false;
    }
    if (a.forbiddenItem && inventory.includes(a.forbiddenItem)) return false;
    if (debug) { console.log("findAction", a); }
    return true;
  });

  // 4) On renvoie la première valide
  return candidates[0] || null;
}


function triggerAction(type, objectId, extra = {}) {
  const action = findAction(type, objectId);

  if (debug) {
    console.log("triggerAction", type, objectId, extra, action);
  }
  if (!action) return;

  if (action.requiredFlag && !flags[action.requiredFlag]) {
    showDialog("Rien de spécial pour moi pour l'instant...");
    return;
  }

  if (action.requiredItem && !inventory.includes(action.requiredItem)) {
    showDialog("Je n'ai pas l'objet nécessaire.");
    return;
  }

  if (objectId === "boite_au_lettre") {     // adapte l'id à ton JSON
    startMailboxOverlay(action.message);
    return;
  }

  if (type === "enterCode") {
    // Géré via l'écran de code
    return;
  }

  if (action.type === "fusebox") {
    if (debug) { console.log("action fusebox", action); }
    if (fuseboxDone) {
      // Puzzle déjà résolu : on va directement à la scène cave_light
      goToLevel("cave_light");
      return;
    }

    if (action.message) {
      showDialog(action.message, "player");
    }

    startFuseboxUI();
    return;
  }



  if (action.message) showDialog(action.message);

  if (action.givesItem && !inventory.includes(action.givesItem)) {
    inventory.push(action.givesItem);
    if (inventoryVisible && inventoryIndex >= inventory.length) {
      inventoryIndex = inventory.length - 1;
    }
    updateInventoryUI();
    // 💡 cacher le sprite si présent
    let obj = objects.find(o => o.id === action.objectId);    
    if (debug) { console.log('objects', objects, 'action.objectId', action.objectId); }
    if (obj && obj.sprite) {
      if (debug) { console.log('obj sprite', obj.sprite); }
      obj.spriteVisible = false;
    }
  }

  if (action.setFlag) flags[action.setFlag] = true;

  if (action.unlockObjectId) {
    obj = objects.find(o => o.id === action.unlockObjectId);
    if (obj) obj.locked = false;
  }

  if (action.transitionToLevel) {
    let transition = action.transitionToLevel;
    // On regarde si il y a plusieurs transitions
    if (action.transitionToLevelLight) {

      // Rediriger cave -> cave_light si les fusibles sont faits
      if (fuseboxDone && transition === "cave") {
        transition = action.transitionToLevelLight;
      }

    }

    if (action.message) {
      if (debug) { console.log('action.transitionToLevel', transition); }
      // On attend que la bulle soit fermée
      pendingLevelTransition = transition;
      if (action.spawn && typeof action.spawn.x === "number" && typeof action.spawn.y === "number") {
        if (debug) { console.log('spawn', action.spawn); }
        nextSpawn = { x: action.spawn.x, y: action.spawn.y };
      } else {
        if (debug) { console.log('no spawn'); }
        nextSpawn = null;
      }
    } else {
      // Pas de message → on peut changer de scène tout de suite
      goToLevel(transition);
    }
  }

  if (action.once) actionsDone.add(action.id);
}

//////////////////////////////////////
// Extra characters
//////////////////////////////////////
let extraCharacters = [];
let extraVisible = false;

/////////////////////////////////////
// TALK
/////////////////////////////////////
let talkTimer = 0; // durée restante de l'anim "talk" en secondes
// callback optionnel appelé à la fin d'une bulle
let onSpeechEnd = null;

let speechSpeaker = "player"; // "player" ou index d'extraCharacters
let talkSpeaker = "player";   // pour savoir qui anime la bouche


/////////////////////////////////////
// INVENTORY
/////////////////////////////////////
let inventory = [];
let inventoryVisible = false;
let inventoryIndex = 0;


//////////////////////////////////////
// SCENES & OVERLAYS
//////////////////////////////////////

// General
function showScreen(which) {
  currentState = which;
  TITLE_SCREEN.classList.add("hidden");
  CHARACTER_SCREEN.classList.add("hidden");
  CREDITS_SCREEN.classList.add("hidden");
  DIALOG_BOX.classList.add("hidden");
  LEVEL_INTRO_SCREEN.classList.add("hidden");
  CODE_SCREEN.classList.add("hidden");

  if (which === "title") {
    TITLE_SCREEN.classList.remove("hidden");
  } else if (which === "select") {
    CHARACTER_SCREEN.classList.remove("hidden");
    charSelectIndex = 0;
    updateCharSelectHighlight();
  } else if (which === "credits") {
    CREDITS_SCREEN.classList.remove("hidden");
  }
}

// 1. SELECTION SCENE 
let charButtons = [];
let charSelectIndex = 0;

function selectCharacterById(id) {
  currentCharacter = gameData.characters.find(c => c.id === id) || gameData.characters[0];
  charSelectIndex = gameData.characters.findIndex(c => c.id === currentCharacter.id);
  updateCharSelectHighlight();
}

function handleCharacterSelectKey(e) {
  if (!gameData || !gameData.characters) return false;
  const max = gameData.characters.length;

  if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
    charSelectIndex = (charSelectIndex - 1 + max) % max;
    updateCharSelectHighlight();
    return true;
  }
  if (e.key === "ArrowRight" || e.key === "ArrowDown") {
    charSelectIndex = (charSelectIndex + 1) % max;
    updateCharSelectHighlight();
    return true;
  }
  if (e.key === "Enter" || e.key === "s") {
    const char = gameData.characters[charSelectIndex];
    currentCharacter = char;
    startGame();
    return true;
  }
  return false;
}

function updateCharSelectHighlight() {
  if (!charButtons.length) return;
  charButtons.forEach((btn, idx) => {
    if (idx === charSelectIndex) btn.classList.add("selected");
    else btn.classList.remove("selected");
  });
}

// 2. Cutscene scripting
const DEFAULT_INTRO_SCENE_ID = "intro_exterieur";
const DEFAULT_FINALE_SCENE_ID = "finale_surprise";

let sceneRunner = {
  active: false,
  mode: "cutscene",
  sceneId: null,
  actions: [],
  index: 0,
  currentAction: null,
  waitingDialog: false,
  waitTimer: 0,
  onComplete: null
};

let introHasRun = false;

// Finale / ending state
let finaleActive = false;
let finaleDiscoActive = false;
let finaleDiscoElapsed = 0;
let finaleDiscoFrameTime = 0;
let finaleDiscoFrameIndex = 0;
const DISCO_DURATION = 4;
const DISCO_FRAME_TIME = 0.1;

let finalMessageActive = false;
let finalMessageTimer = 0;
let finalMessagePhase = 0;

const ENDING_IMAGE_PATH = "assets/toustes.jpg";
let endingActive = false;
let endingButtonRect = { x: 0, y: 0, w: 0, h: 0 };

function resolveSceneSpeaker(key) {
  if (typeof key === "number") return key;
  switch (key) {
    case "friends_mid":
      if (extraCharacters.length > 1) return 1;
      if (extraCharacters.length > 0) return 0;
      return "player";
    case "friends_first":
      return extraCharacters.length > 0 ? 0 : "player";
    case "friends_group":
      if (extraCharacters.length > 0) return 0;
      return "player";
    default:
      return key || "player";
  }
}

function getSceneActionsById(sceneId) {
  if (!sceneId || !gameData || !gameData.cutscenes) return [];
  const scene = gameData.cutscenes[sceneId];
  if (!scene) return [];
  return JSON.parse(JSON.stringify(scene));
}

function startSceneFromId(sceneId, options = {}) {
  const actions = getSceneActionsById(sceneId);
  if (!actions.length) {
    console.warn("Scene not found:", sceneId);
    return false;
  }
  return startSceneWithActions(actions, { ...options, sceneId });
}

function startSceneWithActions(actions, options = {}) {
  if (!actions || !actions.length) return false;
  sceneRunner = {
    active: true,
    mode: options.mode || "cutscene",
    sceneId: options.sceneId || null,
    actions: actions.slice(),
    index: 0,
    currentAction: null,
    waitingDialog: false,
    waitTimer: 0,
    onComplete: options.onComplete || null
  };
  currentState = "cutscene";
  runNextSceneAction();
  return true;
}

function runNextSceneAction() {
  if (!sceneRunner.active) return;
  if (sceneRunner.index >= sceneRunner.actions.length) {
    finishSceneRunner();
    return;
  }
  const action = sceneRunner.actions[sceneRunner.index];
  const isAsync = processSceneAction(action);
  if (!isAsync) {
    sceneRunner.index++;
    runNextSceneAction();
  }
}

function processSceneAction(action) {
  if (!action || !action.type) return false;
  switch (action.type) {
    case "dialog":
      startDialogAction(action);
      return true;
    case "wait":
      sceneRunner.currentAction = {
        type: "wait",
        remaining: Math.max(0, action.duration || 0)
      };
      return true;
    case "setPlayerState":
      applyPlayerState(action);
      return false;
    case "setFacing":
      applyFacing(action);
      return false;
    case "setAnimation":
      applyAnimation(action);
      return false;
    case "setupExtras":
      configureExtras(action);
      return false;
    case "setExtraVisible":
    case "setExtrasVisible":
      extraVisible = action.value !== undefined ? !!action.value : action.visible !== false;
      return false;
    case "setExtraAnim":
      setExtraAnimation(action.anim || "idle");
      return false;
    case "moveGroup":
      startMoveGroupAction(action);
      return true;
    case "moveExtras":
      startMoveExtrasAction(action);
      return true;
    case "changeBackground":
      if (currentLevel && action.path) {
        currentLevel.background = action.path;
        ensureBackgroundLoaded(action.path);
      }
      return false;
    case "setObjectSprite":
      applyObjectSpriteState(action);
      return false;
    case "startDisco":
      startDisco();
      return false;
    case "triggerDiscoLight":
      triggerDiscoLight(action.state === "ON" ? "ON" : "OFF");
      return false;
    case "playMusic":
      playMusic(action.src || action.path || "", action.loop !== false);
      return false;
    case "stopMusic":
      stopMusic();
      return false;
    case "setFlag":
      if (action.flag) {
        flags[action.flag] = action.value !== false;
      }
      return false;
    case "startFinalMessage":
      startFinalMessage();
      return false;
    default:
      return false;
  }
}

function startDialogAction(action) {
  const speaker = resolveSceneSpeaker(action.speaker);
  sceneRunner.waitingDialog = true;
  showDialog(action.text || "", speaker);
}

function applyPlayerState(action) {
  if (typeof action.x === "number") player.x = action.x;
  if (typeof action.y === "number") player.y = action.y;
  if (typeof action.facing === "number") facing = action.facing;
  if (action.anim) currentAnim = action.anim;
}

function applyFacing(action) {
  if (action.target === "extras" || action.target === "all") {
    extraCharacters.forEach(ex => { ex.facing = action.facing; });
  } else {
    facing = action.facing || facing;
  }
}

function applyAnimation(action) {
  if (action.target === "extras") {
    setExtraAnimation(action.anim || "idle");
  } else {
    currentAnim = action.anim || currentAnim;
  }
}

function configureExtras(config = {}) {
  extraCharacters = [];
  const fw = charSpriteMeta.frameWidth;
  const fh = charSpriteMeta.frameHeight;
  const others = gameData.characters.filter(c => c.id !== currentCharacter.id);

  if (config.layout === "finale") {
    setupExtraCharactersForFinale();
    if (config.anim) {
      setExtraAnimation(config.anim);
    }
    extraVisible = config.visible !== undefined ? !!config.visible : true;
    return;
  }

  const spacing = config.spacing || 80;
  const yFeet = typeof config.y === "number"
    ? config.y
    : (currentLevel?.playerStart?.y || player.y);

  others.forEach((c, index) => {
    extraCharacters.push({
      id: c.id,
      x: player.x - (index + 1) * spacing,
      y: yFeet,
      width: fw,
      height: fh,
      anim: config.anim || "idle"
    });
  });

  extraVisible = config.visible !== undefined ? !!config.visible : extraVisible;
}

function setExtraAnimation(anim) {
  extraCharacters.forEach(ch => {
    ch.anim = anim;
  });
}

function startMoveGroupAction(action) {
  const targetX = typeof action.targetX === "number" ? action.targetX : player.x;
  const speed = action.speed || 120;
  const includeExtras = action.includeExtras !== false;
  const direction = targetX >= player.x ? 1 : -1;

  const playerAnim = action.anim || "walk";
  const playerAnimAfter = action.afterAnim || "idle";
  if (playerAnim) {
    currentAnim = playerAnim;
  }
  if (includeExtras) {
    const extraAnim = action.extraAnim || action.anim || "walk";
    setExtraAnimation(extraAnim);
  }

  sceneRunner.currentAction = {
    type: "moveGroup",
    targetX,
    speed,
    includeExtras,
    direction,
    animAfter: playerAnimAfter,
    extraAnimAfter: action.extraAfterAnim || action.afterAnim || "idle"
  };
}

function startMoveExtrasAction(action) {
  const direction = action.direction === "right" ? 1 : -1;
  const exitX = typeof action.exitX === "number"
    ? action.exitX
    : (direction < 0 ? -150 : canvas.width + 50);
  const anim = action.anim || "walk";
  const animAfter = action.afterAnim || "idle";
  setExtraAnimation(anim);
  sceneRunner.currentAction = {
    type: "moveExtras",
    direction,
    speed: action.speed || 120,
    exitX,
    extraAnimAfter: animAfter
  };
}

function applyObjectSpriteState(action) {
  if (!currentLevel || !action.objectId) return;
  const obj = objects.find(o => o.id === action.objectId);
  if (!obj) return;
  if (typeof action.visible === "boolean" && obj.sprite) {
    obj.spriteVisible = action.visible;
  }
  if (typeof action.openVisible === "boolean" && obj.spriteOpen) {
    obj.spriteOpenVisible = action.openVisible;
  }
  if (typeof action.closeVisible === "boolean" && obj.spriteClose) {
    obj.spriteCloseVisible = action.closeVisible;
  }
}

function updateSceneRunner(dt) {
  if (!sceneRunner.active || !sceneRunner.currentAction) return;
  const action = sceneRunner.currentAction;
  switch (action.type) {
    case "wait":
      action.remaining -= dt;
      if (action.remaining <= 0) {
        completeCurrentSceneAction();
      }
      break;
    case "moveGroup":
      updateMoveGroupAction(action, dt);
      break;
    case "moveExtras":
      updateMoveExtrasAction(action, dt);
      break;
    default:
      completeCurrentSceneAction();
      break;
  }
}

function updateMoveGroupAction(action, dt) {
  const dir = action.direction >= 0 ? 1 : -1;
  const delta = dir * action.speed * dt;
  let newX = player.x + delta;
  if ((dir > 0 && newX >= action.targetX) || (dir < 0 && newX <= action.targetX)) {
    newX = action.targetX;
  }
  const appliedDelta = newX - player.x;
  player.x = newX;
  if (action.includeExtras) {
    extraCharacters.forEach(ch => {
      ch.x += appliedDelta;
    });
  }
  if (player.x === action.targetX) {
    if (action.animAfter) currentAnim = action.animAfter;
    if (action.includeExtras && action.extraAnimAfter) {
      setExtraAnimation(action.extraAnimAfter);
    }
    completeCurrentSceneAction();
  }
}

function updateMoveExtrasAction(action, dt) {
  if (!extraCharacters.length) {
    completeCurrentSceneAction();
    return;
  }
  const delta = action.direction * action.speed * dt;
  extraCharacters.forEach(ch => {
    ch.x += delta;
  });
  const allGone = action.direction < 0
    ? extraCharacters.every(ch => ch.x <= action.exitX)
    : extraCharacters.every(ch => ch.x >= action.exitX);
  if (allGone) {
    if (action.extraAnimAfter) {
      setExtraAnimation(action.extraAnimAfter);
    }
    completeCurrentSceneAction();
  }
}

function completeCurrentSceneAction() {
  sceneRunner.currentAction = null;
  sceneRunner.index++;
  runNextSceneAction();
}

function resumeSceneAfterDialog() {
  sceneRunner.waitingDialog = false;
  sceneRunner.index++;
  runNextSceneAction();
}

function finishSceneRunner() {
  sceneRunner.active = false;
  sceneRunner.currentAction = null;
  sceneRunner.waitingDialog = false;
  if (typeof sceneRunner.onComplete === "function") {
    const cb = sceneRunner.onComplete;
    sceneRunner.onComplete = null;
    cb();
  } else {
    currentState = "playing";
  }
}

function startIntroScene() {
  extraVisible = true;
  startSceneFromId(DEFAULT_INTRO_SCENE_ID, {
    mode: "cutscene",
    onComplete: endIntroScene
  });
}

function endIntroScene() {
  extraVisible = false;
  currentState = "playing";
}

function startFinale() {
  finaleActive = true;
  finaleDiscoActive = false;
  finalMessageActive = false;
  finalMessageTimer = 0;
  finalMessagePhase = 0;
  extraVisible = false;

  currentLevel.background = "assets/bg-chambre-dark.png";
  ensureBackgroundLoaded(currentLevel.background);

  startSceneFromId(DEFAULT_FINALE_SCENE_ID, {
    mode: "cutscene",
    onComplete: endFinaleScene
  });
}

function endFinaleScene() {
  currentState = "playing";
}

function startDisco() {
  triggerDiscoLight("ON");
  finaleDiscoActive = true;
  finaleDiscoElapsed = 0;
  finaleDiscoFrameTime = 0;
  finaleDiscoFrameIndex = 0;

  currentLevel.background = "assets/bg-chambre-disco1.png";
  ensureBackgroundLoaded("assets/bg-chambre-disco1.png");
  ensureBackgroundLoaded("assets/bg-chambre-disco2.png");
  playMusic("assets/end-song.ogg", true);
}

function startFinalMessage() {
  finalMessageActive = true;
  finalMessageTimer = 0;
  finalMessagePhase = 0;
}

function startEndingScreen() {
  finaleDiscoActive = false;
  finalMessageActive = false;
  endingActive = true;
  currentState = "ending";
}



// 5. CODE OVERLAY SCENE VARIABLES
let codeEntryActive = false;
let currentCodeAction = null;
let currentCodeObject = null;
let codeBuffer = "";
const CODE_BLINK_PERIOD = 0.3; // en secondes (0.3s on, 0.3s off)
let codeBlinkTime = 0;
let codeBlinkOn = true;

// 6. FUSEBOX OVERLAY SCENE 
let fuseboxActive = false;
let fuseboxStates = new Array(8).fill(false); // 8 switches, tous off au début
let fuseboxSelected = 0; // index 0..7
let fuseboxDone = false;


// 7. MAILBOX OVERLAY
let mailboxActive = false;
let mailboxMessage = "";


//////////////////////////////////////
// SETUP UI
//////////////////////////////////////

function setupUI() {
  BTN_START.addEventListener("click", () => {
    showScreen("select");    
  });

  BTN_BACK_TO_TITLE.addEventListener("click", () => {
    stopMusic();    
    showScreen("title");
  });

  canvas.style.cursor = "none";

  charButtons = Array.from(document.querySelectorAll(".char-btn"));
  charButtons.forEach(btn => {
    btn.addEventListener("click", () => {
      const id = btn.dataset.char;
      selectCharacterById(id);
      startGame();
    });
  });

  INVENTORY_BAR.classList.add("hidden");

  startEventListener();
}

//////////////////////////////////////
// KEY AND MOUSE EVENT LISTENER
//////////////////////////////////////

function startEventListener() {
  if (listenersBound) return;
  listenersBound = true;
  // MOUSE INPUT FOR START AND SELECT JOYPAD GAMEPAD MAPPING
  window.addEventListener("mousedown", (e) => {
    if (isEditorPassive()) return;
    if (currentState === "title") {
      if (e.button === 0) { // clic gauche
        showScreen("select");
        currentState = "select";
      }      
    }

    if (currentState === "playing") {
      inventoryVisible = !inventoryVisible;
      if (inventoryVisible) {
        INVENTORY_BAR.classList.remove("hidden");
        if (inventoryIndex >= inventory.length) inventoryIndex = 0;
        updateInventoryUI();
      } else {
        INVENTORY_BAR.classList.add("hidden");
      }
      e.preventDefault();
      return;
    }

  });

  // KEYBOARD INPUT
  window.addEventListener("keydown", e => {
    if (isEditorPassive()) return;
    goFullscreen();

    // Écran de fin
    if (endingActive && currentState === "ending") {
      if (e.key === "Enter" || e.key === " " || e.key === "s" || e.key === "S") {
        endingActive = false;
        restartGame();
      }
      e.preventDefault();
      return;
    }

    // 0) Code entry a priorité
    if (currentState === "codeEntry") {
      handleCodeEntryKey(e);
      handleCodeEntryArrows(e);
      return;
    }

    // 1) Bulles de texte (dialogues & cutscenes)
    if (speechActive) {
      if (e.key === "Enter" || e.key === "s") {
        closeSpeechOrAdvance();
      }
      // Tant qu'une bulle est affichée, on ne fait rien d'autre
      e.preventDefault();
      return;
    }


    // 2a) Debug : touche '9' -> téléportation dans la chambre d'Elliott
    if (debug && e.key === "9") {
      // on s'assure d'être en mode jeu
      currentState = "playing";

      // on masque toutes les écrans HTML
      document.querySelectorAll(".screen").forEach(s => s.classList.add("hidden"));

      // si aucun personnage choisi, on garde juste le currentCharacter tel quel
      // sinon le moteur utilisera la valeur déjà définie
      if (!currentCharacter && gameData && gameData.characters) {
        currentCharacter = gameData.characters[0]; // fallback : Aurèle
      }

      goToLevel("chambre_elliott");

      e.preventDefault();
      return;
    }

    if (debug && e.key === "8") {
      // on s'assure d'être en mode jeu
      currentState = "playing";

      // on masque toutes les écrans HTML
      document.querySelectorAll(".screen").forEach(s => s.classList.add("hidden"));

      // si aucun personnage choisi, on garde juste le currentCharacter tel quel
      // sinon le moteur utilisera la valeur déjà définie
      if (!currentCharacter && gameData && gameData.characters) {
        currentCharacter = gameData.characters[0]; // fallback : Aurèle
      }

      goToLevel("etage");

      e.preventDefault();
      return;
    }

    if (debug && e.key === "7") {
      // on s'assure d'être en mode jeu
      currentState = "playing";

      // on masque toutes les écrans HTML
      document.querySelectorAll(".screen").forEach(s => s.classList.add("hidden"));

      // si aucun personnage choisi, on garde juste le currentCharacter tel quel
      // sinon le moteur utilisera la valeur déjà définie
      if (!currentCharacter && gameData && gameData.characters) {
        currentCharacter = gameData.characters[0]; // fallback : Aurèle
      }

      goToLevel("rez");

      e.preventDefault();
      return;
    }

    if (debug && e.key === "6") {
      // on s'assure d'être en mode jeu
      currentState = "playing";

      // on masque toutes les écrans HTML
      document.querySelectorAll(".screen").forEach(s => s.classList.add("hidden"));

      // si aucun personnage choisi, on garde juste le currentCharacter tel quel
      // sinon le moteur utilisera la valeur déjà définie
      if (!currentCharacter && gameData && gameData.characters) {
        currentCharacter = gameData.characters[0]; // fallback : Aurèle
      }

      goToLevel("cave");

      e.preventDefault();
      return;
    }

    if (debug && e.key === "5") {
      // on s'assure d'être en mode jeu
      currentState = "playing";

      // on masque toutes les écrans HTML
      document.querySelectorAll(".screen").forEach(s => s.classList.add("hidden"));

      // si aucun personnage choisi, on garde juste le currentCharacter tel quel
      // sinon le moteur utilisera la valeur déjà définie
      if (!currentCharacter && gameData && gameData.characters) {
        currentCharacter = gameData.characters[0]; // fallback : Aurèle
      }

      goToLevel("exterieur");

      e.preventDefault();
      return;
    }

    // 2b) Intro de niveau (écran noir)
    if (currentState === "levelIntro" && (e.key === "Enter" || e.key === "s")) {
      if (pendingLevelId) {
        internalLoadLevel(pendingLevelId);
        pendingLevelId = null;
      }
      e.preventDefault();
      return;
    }

    // 3) Navigation des écrans
    if (currentState === "title") {      
      if (e.key === "Enter" || e.key === "s") {
        showScreen("select");
        e.preventDefault();
        return;
      }
    } else if (currentState === "select") {
      if (handleCharacterSelectKey(e)) {
        e.preventDefault();
        return;
      }
    } else if (currentState === "credits") {
      if (e.key === "Enter" || e.key === "s") {
        stopMusic();
        showScreen("title");
        e.preventDefault();
        return;
      }
    }

    // 4) Inventaire visible : navigation
    if (currentState === "playing" && inventoryVisible) {
      if (inventory.length > 0) {
        if (e.key === "ArrowUp" || e.key === "ArrowLeft") {
          inventoryIndex = (inventoryIndex - 1 + inventory.length) % inventory.length;
          updateInventoryUI();
          e.preventDefault();
          return;
        }
        if (e.key === "ArrowDown" || e.key === "ArrowRight") {
          inventoryIndex = (inventoryIndex + 1) % inventory.length;
          updateInventoryUI();
          e.preventDefault();
          return;
        }
        if (e.key === "Enter" || e.key === "s") {
          useSelectedInventoryItem();
          e.preventDefault();
          return;
        }
      }
    }

    // 5) Touche espace : toggle inventaire
    if (currentState === "playing" && (e.key === " " || e.key === "a") && inventoryIndex > 0) {
      inventoryVisible = !inventoryVisible;
      if (inventoryVisible) {
        INVENTORY_BAR.classList.remove("hidden");
        if (inventoryIndex >= inventory.length) inventoryIndex = 0;
        updateInventoryUI();
      } else {
        INVENTORY_BAR.classList.add("hidden");
      }
      e.preventDefault();
      return;
    }

    // 6) Action contextuelle avec ESPACE ou Entrée (si en jeu, pas d'inventaire, pas de bulle)
    if (currentState === "playing" && !inventoryVisible && !speechActive && (e.key === "Enter" || e.key === "s")) {
      handleUseOrInspect();
      e.preventDefault();
      return;
    }

    // 6b) Action fusebox
    // UI FUSEBOX active : on intercepte tout
    if (fuseboxActive && currentState === "fusebox") {
      handleFuseboxKey(e);
      e.preventDefault();
      return;
    }

    // 6)c Action mailbox

    if (mailboxActive && currentState === "mailbox") {
      if (e.key === "s" || e.key === "S" || e.key === "Enter") {
        // on ferme la bulle
        speechActive = false;
        speechText = "";
        onSpeechEnd = null;

        mailboxActive = false;
        currentState = "playing";
      }
      e.preventDefault();
      return;
    }


    // 7) Enregistrer la touche pour le gameplay
    keys[e.key] = true;
  });

  window.addEventListener("keyup", e => {
    if (isEditorPassive()) return;
    keys[e.key] = false;
  });

}


///////////////////////////////
// Game flow
///////////////////////////////
function startGame() {
  if (!currentCharacter) {
    currentCharacter = gameData.characters[0];
  }
  flags = {};
  fuseboxDone = false;
  fuseboxStates = new Array(8).fill(false); // 8 switches, tous off au début
  actionsDone = new Set();
  inventory = [];
  inventoryIndex = 0;
  updateInventoryUI();
  stopMusic();
  triggerDiscoLight("OFF");
  INVENTORY_BAR.classList.add("hidden");
  inventoryVisible = false;
  visitedLevels = new Set();
  pendingLevelId = null;

  TITLE_SCREEN.classList.add("hidden");
  CHARACTER_SCREEN.classList.add("hidden");

  goToLevel("exterieur");
}

function restartGame() {
  if (debug) { console.log('Restart game'); }

  // 🔄 recréer un nouveau gameData propre
  if (originalGameData) {
    gameData = JSON.parse(JSON.stringify(originalGameData));
    charSpriteMeta = gameData.sprites.characters;
  }

  inventory = [];
  inventoryIndex = 0;
  inventoryVisible = false;

  flags = {};
  fuseboxDone = false;
  fuseboxStates = new Array(8).fill(false); // 8 switches, tous off au début
  actionsDone = new Set();

  pendingLevelTransition = null;

  introHasRun = false;
  finaleActive = false;
  finaleDiscoActive = false;
  finalMessageActive = false;
  finalMessageTimer = 0;
  finalMessagePhase = 0;
  endingActive = false;
  sceneRunner.active = false;
  sceneRunner.currentAction = null;
  sceneRunner.actions = [];
  sceneRunner.waitingDialog = false;
  sceneRunner.sceneId = null;
  sceneRunner.onComplete = null;
  sceneRunner.mode = "cutscene";

  currentLevel = null;

  showScreen("title");
  currentState = "title";  
}
// Mailbox letter
function startMailboxOverlay(message) {
  mailboxActive = true;
  currentState = "mailbox";
  mailboxMessage = message || "hmmmm";

  if (mailboxMessage) {
    showDialog(mailboxMessage, "player");
  }
}


// Fusebox UI
function startFuseboxUI() {
  fuseboxActive = true;
  currentState = "fusebox";

  // première ouverture : tout off (si tu veux être sûr)
  if (!fuseboxStates || fuseboxStates.length !== 8) {
    fuseboxStates = new Array(8).fill(false);
  }

  fuseboxSelected = 0;
}

function handleFuseboxKey(e) {
  const key = e.key;

  // Quitter l'interface
  if (key === "s" || key === "S") {
    fuseboxActive = false;
    currentState = "playing";
    return;
  }

  // Toggle du switch sélectionné
  if (key === "a" || key === "A") {
    fuseboxStates[fuseboxSelected] = !fuseboxStates[fuseboxSelected];
    checkFuseboxSolution();
    return;
  }

  // Déplacements dans la grille 4x2
  const col = fuseboxSelected % 4;
  const row = Math.floor(fuseboxSelected / 4);

  if (key === "ArrowLeft") {
    const newCol = Math.max(0, col - 1);
    fuseboxSelected = row * 4 + newCol;
    return;
  }
  if (key === "ArrowRight") {
    const newCol = Math.min(3, col + 1);
    fuseboxSelected = row * 4 + newCol;
    return;
  }
  if (key === "ArrowUp") {
    const newRow = Math.max(0, row - 1);
    fuseboxSelected = newRow * 4 + col;
    return;
  }
  if (key === "ArrowDown") {
    const newRow = Math.min(1, row + 1);
    fuseboxSelected = newRow * 4 + col;
    return;
  }
}

function checkFuseboxSolution() {
  // pattern cible
  const solution = [
    0, 1, 1, 1,
    1, 0, 0, 1
  ];

  for (let i = 0; i < 8; i++) {
    const expectedOn = solution[i] === 1;
    if (fuseboxStates[i] !== expectedOn) {
      return; // pas encore bon
    }
  }

  // Si on arrive ici : la solution est correcte
  fuseboxDone = true;

  // petit feedback
  showDialog("CLIC", "player");

  // quitter l'interface
  fuseboxActive = false;
  currentState = "playing";

  // et aller à la scène cave_light
  goToLevel("cave_light");
}



// Inventaire
function updateInventoryUI() {
  INVENTORY_LIST.innerHTML = "";
  inventory.forEach((itemId, idx) => {
    const itemData = gameData.items.find(i => i.id === itemId);
    const li = document.createElement("li");
    li.textContent = itemData ? itemData.name : itemId;
    if (inventoryVisible && idx === inventoryIndex) {
      li.classList.add("selected");
    }
    INVENTORY_LIST.appendChild(li);
  });
}

function useSelectedInventoryItem() {
  if (!inventory.length) return;
  const itemId = inventory[inventoryIndex];
  const item = gameData.items.find(i => i.id === itemId);
  if (item) {
    showDialog(item.description);
    inventoryVisible = false;
    INVENTORY_BAR.classList.add("hidden");
  }
}

// Dialogues & cutscenes via bulles
function showDialog(text, speaker = "player") {
  if (debug) { console.log("showDialog", text); }
  speechActive = true;
  speechText = text;
  speechSpeaker = speaker;
  setTalkForText(text, speaker);
}



function closeSpeechOrAdvance() {
  if (!speechActive) return;

  speechActive = false;

  if (sceneRunner.active && sceneRunner.waitingDialog) {
    resumeSceneAfterDialog();
    return;
  }

  if (pendingLevelTransition) {
    const target = pendingLevelTransition;
    pendingLevelTransition = null;
    goToLevel(target);
  } else if (currentState === "cutscene" && !sceneRunner.active) {
    currentState = "playing";
  }

  // 🔁 callback finale ou autre
  if (onSpeechEnd) {
    const cb = onSpeechEnd;
    onSpeechEnd = null;
    cb();
  }
}



function setTalkForText(text, speaker = "player") {
  let base = 0.5;
  let perChar = 0.06;

  if (debug) { 
    base = 0.1; 
    perChar = 0.01;
  }

  const maxChars = 200;

  const length = Math.min(text.length, maxChars);
  talkTimer = base + perChar * length;

  talkSpeaker = speaker;
  animTime = 0;

  if (speaker === "player" || !extraCharacters.length) {
    currentAnim = "talk";
  } else if (typeof speaker === "number" && extraCharacters[speaker]) {
    extraCharacters[speaker].anim = "talk";
  }
}



function startCutscene(action) {
  const script = buildCutsceneActions(action);
  if (!script.length) return;
  startSceneWithActions(script, {
    sceneId: action.sceneId || action.id,
    onComplete: () => {
      if (action.thenShowCredits) {
        showScreen("credits");
        currentState = "credits";
      } else {
        currentState = "playing";
      }
    }
  });
}

function buildCutsceneActions(action) {
  if (!action) return [];
  if (action.sceneId) {
    return getSceneActionsById(action.sceneId);
  }
  if (action.lines && action.lines.length) {
    return action.lines
      .map(line => {
        if (typeof line === "string") {
          return { type: "dialog", speaker: "player", text: line };
        }
        if (typeof line === "object" && typeof line.text === "string") {
          return {
            type: "dialog",
            speaker: line.speaker || "player",
            text: line.text
          };
        }
        return null;
      })
      .filter(Boolean);
  }
  return [];
}


// Helper
function mod(n, m) {
  return ((n % m) + m) % m;
}


// Code entry rétro
function startCodeEntry(action, doorObj) {
  currentState = "codeEntry";
  codeEntryActive = true;
  currentCodeAction = action;
  currentCodeObject = doorObj;  

  const expected = action.expectedCode || "0000";
  const CODE_DIGITS = expected.length;

  codeBuffer = "0".repeat(CODE_DIGITS);  // ex: "0000"
  currentCodeDigit = 0;

  // reset du blink
  codeBlinkTime = 0;
  codeBlinkOn = true;

  updateCodeDisplay(); 
  CODE_SCREEN.classList.remove("hidden");
}

function updateCodeDisplay() {
  if (!codeBuffer) {
    CODE_DISPLAY.textContent = "";
    return;
  }

  const expected = currentCodeAction?.expectedCode || "0000";
  const CODE_DIGITS = expected.length;

  // sécurité : on force la longueur
  let buf = codeBuffer.toString().padStart(CODE_DIGITS, "0").slice(-CODE_DIGITS);
  const chars = buf.split("");

  if (codeEntryActive && currentState === "codeEntry") {
    // si blink off → on remplace le digit courant par "_"
    if (!codeBlinkOn && currentCodeDigit >= 0 && currentCodeDigit < chars.length) {
      chars[currentCodeDigit] = "_";
    }
  }

  CODE_DISPLAY.textContent = chars.join("");
}


function handleCodeEntryArrows(e) {
  if (!codeEntryActive || !currentCodeAction) return;

  const expected = currentCodeAction.expectedCode || "0000";
  const CODE_DIGITS = expected.length;

  // sécurité : on s'assure que codeBuffer a la bonne longueur
  if (!codeBuffer || codeBuffer.length !== CODE_DIGITS) {
    codeBuffer = (codeBuffer || "").padStart(CODE_DIGITS, "0").slice(-CODE_DIGITS);
  }

  if (e.key === "ArrowRight") {
    currentCodeDigit = mod(currentCodeDigit + 1, CODE_DIGITS);
    codeBlinkTime = 0;
    codeBlinkOn = true;
    updateCodeDisplay();
    e.preventDefault();
    return;
  }

  if (e.key === "ArrowLeft") {
    currentCodeDigit = mod(currentCodeDigit - 1, CODE_DIGITS);
    codeBlinkTime = 0;
    codeBlinkOn = true;
    updateCodeDisplay();
    e.preventDefault();
    return;
  }

  if (e.key === "ArrowUp" || e.key === "ArrowDown") {
    const step = (e.key === "ArrowUp") ? 1 : -1;

    const digits = codeBuffer.split("");
    let d = parseInt(digits[currentCodeDigit], 10);
    if (isNaN(d)) d = 0;
    d = (d + step + 10) % 10;
    digits[currentCodeDigit] = String(d);
    codeBuffer = digits.join("");

    codeBlinkTime = 0;
    codeBlinkOn = true;
    updateCodeDisplay();

    e.preventDefault();
    return;
  }

}

function handleCodeEntryKey(e) {
  if (e.key >= "0" && e.key <= "9" && codeBuffer.length < 8) {
    codeBuffer += e.key;
    CODE_DISPLAY.textContent = codeBuffer;
    e.preventDefault();
    return;
  }
  if (e.key === "Backspace") {
    codeBuffer = codeBuffer.slice(0, -1);
    CODE_DISPLAY.textContent = codeBuffer || "____";
    e.preventDefault();
    return;
  }
  if (e.key === "Escape") {
    closeCodeEntry();
    e.preventDefault();
    return;
  }
  if (e.key === "Enter" || e.key === "s") {
    validateCodeEntry();
    e.preventDefault();
    return;
  }
}

function closeCodeEntry() {
  CODE_SCREEN.classList.add("hidden");
  codeEntryActive = false;
  currentCodeAction = null;
  currentCodeObject = null;
  codeBuffer = "";
  currentState = "playing";
}

function validateCodeEntry() {
  if (!currentCodeAction) {
    closeCodeEntry();
    return;
  }

  const action = currentCodeAction;
  const expected = action.expectedCode;

  if (codeBuffer === expected) {
    // Succès : on affiche le message, et on prépare la transition
    if (action.successMessage) {
      showDialog(action.successMessage);
    }

    if (action.unlockObjectId) {
      const obj = objects.find(o => o.id === action.unlockObjectId);
      if (obj) obj.locked = false;
      if (obj.spriteOpen) {
        obj.spriteOpenVisible = true;
      }
      if (obj.spriteClose) {
        obj.spriteCloseVisible = false;
      }
    }

    // déterminer le level cible
    let target = action.transitionToLevel;

    if (fuseboxDone) {
      target = action.transitionToLevelLight;
    }

    if (action.transitionToLevel) {
      // On attend la fermeture de la bulle pour changer de scène
      pendingLevelTransition = target;
    }

    if (action.onceOnSuccess) {
      actionsDone.add(action.id);
    }

    closeCodeEntry();
  } else {
    // Échec
    closeCodeEntry();
    const msg = action.failureMessage || "Le code que je viens d'entrer doit être faux.";
    showDialog(msg);
  }
}


function setupExtraCharactersForFinale() {
  extraCharacters = [];

  if (!gameData || !currentCharacter) return;

  const others = gameData.characters.filter(c => c.id !== currentCharacter.id);
  const fw = charSpriteMeta.frameWidth;
  const fh = charSpriteMeta.frameHeight;

  const centerX = canvas.width / 2;
  const yFeet = 380; // même "hauteur de pieds" que le joueur
  const spacing = 80;

  const startX = centerX - spacing;

  others.forEach((c, index) => {
    extraCharacters.push({
      id: c.id,
      x: startX + index * spacing,
      y: yFeet,
      width: fw,
      height: fh,
      anim: "idle" // 👈 chaque copain a son anim à lui
    });
  });

}

function goFullscreen() {
  const elem = document.documentElement;

  if (elem.requestFullscreen) {
    elem.requestFullscreen();
  } else if (elem.webkitRequestFullscreen) { 
    elem.webkitRequestFullscreen(); // Safari
  } else if (elem.msRequestFullscreen) { 
    elem.msRequestFullscreen(); // vieux Edge
  }
}


function exitFullscreen() {
  if (document.exitFullscreen) {
    document.exitFullscreen();
  } else if (document.webkitExitFullscreen) {
    document.webkitExitFullscreen();
  }
}
