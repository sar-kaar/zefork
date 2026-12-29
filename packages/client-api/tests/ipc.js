// Replace only the desktop and window manager transports. The real
// providers still parse their configs and dispatch the subscribed events.
export const getMonitors = () => ({ currentMonitor: { x: 0, y: 0 } });
export const onProviderEmit = async () => () => {};

export const WmEventType = { ALL: 'all', FOCUS_CHANGED: 'focus_changed' };
export const wm = { monitors: [] };

export class WmClient {
  onConnect(callback) {
    wm.connect = callback;
  }
  onDisconnect() {}
  closeConnection() {}
  subscribe(_, callback) {
    wm.send = callback;
    return () => delete wm.send;
  }
  queryFocused() {
    return { focused: {} };
  }
  queryBindingModes() {
    return { bindingModes: [] };
  }
  queryTilingDirection() {
    return { tilingDirection: 'horizontal' };
  }
  queryPaused() {
    return { paused: false };
  }
  queryMonitors() {
    return { monitors: wm.monitors };
  }
  queryWindows() {
    return { windows: [] };
  }
}
