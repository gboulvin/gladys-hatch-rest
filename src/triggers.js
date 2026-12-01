// -----------------------------------------------------------------------------
// Scene triggers: "this happened" events, fired when a device reports a change
// (see the manifest `scene_triggers`). Keys are stored by the scenes: never
// rename one. One event per TRANSITION, never one per report: the core admits
// 300 events per minute per integration.
// -----------------------------------------------------------------------------

export const TRIGGERS = {
  BATTERY_LOW: 'battery_low',
  CONNECTION_CHANGED: 'connection_changed',
};

export const SCENE_TRIGGER_KEYS = Object.values(TRIGGERS);

// Battery percentage under which the battery counts as low.
export const LOW_BATTERY_THRESHOLD = 20;

/**
 * The scene events a state change calls for.
 * @param {string} deviceExternalId value of the trigger's `device` filter
 * @param {string} deviceName
 * @returns {{ key: string, data: Record<string, string|number|boolean> }[]}
 */
export function detectEvents(deviceExternalId, deviceName, state, previous) {
  const events = [];
  if (
    state.battery !== null &&
    previous.battery !== null &&
    state.battery <= LOW_BATTERY_THRESHOLD &&
    previous.battery > LOW_BATTERY_THRESHOLD
  ) {
    events.push({
      key: TRIGGERS.BATTERY_LOW,
      data: { device: deviceExternalId, device_name: deviceName, battery_level: state.battery },
    });
  }
  if (state.online !== previous.online) {
    events.push({
      key: TRIGGERS.CONNECTION_CHANGED,
      data: {
        device: deviceExternalId,
        device_name: deviceName,
        status: state.online ? 'online' : 'offline',
      },
    });
  }
  return events;
}
