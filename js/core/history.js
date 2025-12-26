// Simple history manager that mutates the provided history state object.

export function resetHistory(history, snapshot, { markSaved = false } = {}) {
  if (!history) return;
  history.stack = snapshot ? [snapshot] : [];
  history.index = snapshot ? 0 : -1;
  if (markSaved) {
    history.lastSaved = snapshot || null;
  }
}

export function pushSnapshot(history, snapshot) {
  if (!history || !snapshot) return;
  if (history.index >= 0 && history.stack[history.index] === snapshot) return;
  if (history.index < history.stack.length - 1) {
    history.stack = history.stack.slice(0, history.index + 1);
  }
  history.stack.push(snapshot);
  const limit = Number.isFinite(history.limit) ? history.limit : 100;
  if (history.stack.length > limit) {
    history.stack.shift();
    history.index = Math.max(0, history.index - 1);
  }
  history.index = history.stack.length - 1;
}

export function markSaved(history, snapshot) {
  if (!history) return;
  history.lastSaved = snapshot || null;
}

export function isDirty(history) {
  if (!history || history.index < 0 || !history.stack.length) return false;
  if (!history.lastSaved) return true;
  return history.stack[history.index] !== history.lastSaved;
}

export function canUndo(history) {
  return !!history && history.index > 0;
}

export function canRedo(history) {
  return !!history && history.index >= 0 && history.index < history.stack.length - 1;
}

export function undo(history) {
  if (!canUndo(history)) return null;
  history.index -= 1;
  return history.stack[history.index] || null;
}

export function redo(history) {
  if (!canRedo(history)) return null;
  history.index += 1;
  return history.stack[history.index] || null;
}
