function hasUrgentWindow(node) {
  if (!node || typeof node !== 'object') return false;
  if (node.isUrgent === true) return true;
  if (Array.isArray(node.children)) {
    return node.children.some(hasUrgentWindow);
  }
  return false;
}

export function reconcileUrgency(prev, workspaces) {
  let changed = false;
  const next = new Set(prev);
  for (const ws of workspaces) {
    if (ws.hasFocus) {
      if (next.delete(ws.name)) changed = true;
    } else if (hasUrgentWindow(ws)) {
      if (!next.has(ws.name)) {
        next.add(ws.name);
        changed = true;
      }
    }
  }
  return changed ? next : prev;
}

export function updateWindowUrgency(prev, workspaces, data) {
  const wsName = data.workspaceName;
  if (!wsName) return prev;

  const target = workspaces.find(w => w.name === wsName);
  if (target?.hasFocus) return prev;

  const next = new Set(prev);
  if (data.updatedWindow?.isUrgent) {
    if (next.has(wsName)) return prev;
    next.add(wsName);
  } else if (!hasUrgentWindow(target)) {
    if (!next.delete(wsName)) return prev;
  } else {
    return prev;
  }
  return next;
}
