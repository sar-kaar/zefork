import assert from 'node:assert/strict';
import { test } from 'node:test';
import { setImmediate } from 'node:timers/promises';
import { ZodError } from 'zod';

import {
  reconcileUrgency,
  updateWindowUrgency,
} from '../../../resources/starter/glazewm-urgency.js';
import { createCpuProvider } from '../src/providers/cpu/create-cpu-provider';
import { createGlazeWmProvider } from '../src/providers/glazewm/create-glazewm-provider';
import { createWeatherProvider } from '../src/providers/weather/create-weather-provider';
import { wm } from './ipc';

test('urgency refreshes the widget monitor and focus clears even a stale flag', async t => {
  t.mock.method(console, 'log', () => {});
  const focused = { name: '1', hasFocus: true, isDisplayed: true };
  const quiet = { name: '2', children: [] };
  const urgent = {
    name: '2',
    children: [{ children: [{ isUrgent: true }] }],
  };
  const remote = { name: '3', children: [{ isUrgent: true }] };
  const otherMonitor = { x: 1920, y: 0, children: [remote] };
  const current = { x: 0, y: 0, hasFocus: true };
  wm.monitors = [otherMonitor, { ...current, children: [focused, quiet] }];
  const provider = createGlazeWmProvider({ type: 'glazewm' });
  t.after(() => provider.stop());
  let names = new Set();
  provider.onOutput(({ currentWorkspaces }) => {
    names = reconcileUrgency(names, currentWorkspaces);
  });

  // Let the provider finish awaiting the desktop monitor.
  await setImmediate();
  await wm.connect();
  assert.deepEqual(names, new Set());

  wm.monitors = [
    otherMonitor,
    { ...current, children: [focused, urgent] },
  ];
  await wm.send({ eventType: 'window_urgency_changed' });
  assert.deepEqual(provider.output.currentWorkspaces, [focused, urgent]);
  assert.deepEqual(names, new Set(['2']));

  const selected = { ...urgent, hasFocus: true, isDisplayed: true };
  wm.monitors = [
    otherMonitor,
    { ...current, children: [{ name: '1' }, selected] },
  ];
  await wm.send({
    eventType: 'focus_changed',
    focusedContainer: selected,
  });
  assert.equal(provider.output.focusedWorkspace, selected);
  assert.deepEqual(names, new Set());
});

test('clearing one urgent window preserves others and ignores focused workspaces', () => {
  const before = new Set(['1', '2']);
  const event = { workspaceName: '1', updatedWindow: { isUrgent: false } };
  const workspaces = [{ name: '1', children: [{ isUrgent: true }] }];
  assert.equal(updateWindowUrgency(before, workspaces, event), before);
  const after = updateWindowUrgency(before, [{ name: '1' }], event);
  assert.deepEqual(after, new Set(['2']));
  assert.deepEqual(before, new Set(['1', '2']));

  const raise = { workspaceName: '1', updatedWindow: { isUrgent: true } };
  assert.equal(
    updateWindowUrgency(after, [{ name: '1', hasFocus: true }], raise),
    after,
  );
  assert.deepEqual(
    updateWindowUrgency(after, [{ name: '1' }], raise),
    before,
  );
});

test('provider schemas apply defaults and coerce numeric settings', async t => {
  const cpu = createCpuProvider({ type: 'cpu' });
  t.after(() => cpu.stop());
  assert.equal(cpu.config.refreshInterval, 5000);
  const weather = createWeatherProvider({
    type: 'weather',
    latitude: '0',
    longitude: '-73.5',
    refreshInterval: '10000',
  });
  t.after(() => weather.stop());
  assert.deepEqual(weather.config, {
    type: 'weather',
    latitude: 0,
    longitude: -73.5,
    refreshInterval: 10000,
  });
});

test('provider schemas reject invalid discriminants and numeric settings', () => {
  assert.throws(() => createGlazeWmProvider({ type: 'cpu' }), ZodError);
  assert.throws(
    () => createCpuProvider({ type: 'cpu', refreshInterval: 'soon' }),
    ZodError,
  );
  assert.throws(
    () => createWeatherProvider({ type: 'weather', latitude: 'north' }),
    ZodError,
  );
});
