import * as THREE from "three";

export function createPanelsController({ app, storageKey = "proto3d.panels" } = {}) {
  let panelZIndexCounter = 50;
  let generatedPanelIdCounter = 1;
  let runModePanelCollapseSnapshot = null;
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

  function loadPanelsState() {
    if (typeof window === "undefined" || !window.localStorage) {
      return {};
    }
    try {
      const raw = window.localStorage.getItem(storageKey);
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
      window.localStorage.setItem(storageKey, JSON.stringify(state || {}));
    } catch (err) {
      console.warn("Impossible d'enregistrer l'état des panneaux", err);
    }
  }

  const panelsState = loadPanelsState();

  function getDraggablePanels() {
    return Array.from(document.querySelectorAll(".tool-panel, [data-panel-draggable]"));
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

  return {
    panelsState,
    getDraggablePanels,
    getOrCreatePanelState,
    setPanelPosition,
    bringPanelToFront,
    setPanelCollapsed,
    togglePanelCollapse,
    startPanelDrag,
    updatePanelDrag,
    endPanelDrag,
    onGlobalPanelPointerMove,
    onGlobalPanelPointerUp,
    attachPanelEvents,
    clampAllPanelsToViewport,
    collapsePanelsForRunMode,
    restorePanelsAfterRunMode,
    initToolPanels
  };
}
