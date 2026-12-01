// -----------------------------------------------------------------------------
// The state of a Rest 2nd gen / Rest+ 2nd gen, as its AWS IoT "shadow" reports
// it, and the commands (desired states) it accepts. Pure functions: no network.
//
// The device speaks 16-bit values (0..65535) for brightness, volume and color
// channels; this module exposes percentages and 0..255 channels.
// -----------------------------------------------------------------------------

import { NO_SOUND_ID, SOUNDS } from './sounds.js';

const MAX_IOT_VALUE = 65535;
export const NO_COLOR_ID = 9998;
export const CUSTOM_COLOR_ID = 9999;

const toPercent = (raw) => Math.round(((raw & 0xffff) / MAX_IOT_VALUE) * 100);
const fromPercent = (pct) => Math.round((pct / 100) * MAX_IOT_VALUE) & 0xffff;
const toChannel = (raw) => Math.round(((raw & 0xffff) / MAX_IOT_VALUE) * 255);
const fromChannel = (channel) => Math.round((channel / 255) * MAX_IOT_VALUE) & 0xffff;

const clamp = (value, min, max) => Math.max(min, Math.min(max, Math.round(Number(value))));

// Charging states reported by the Rest+ (0 = not charging).
const CHARGING_STATES = [3, 5];

export function initialState() {
  return {
    online: false,
    playing: 'none', // 'none' | 'remote' | 'routine'
    soundId: NO_SOUND_ID,
    colorId: NO_COLOR_ID,
    red: 0,
    green: 0,
    blue: 0,
    brightness: 0,
    volume: 0,
    battery: null,
    charging: null,
    version: 0,
  };
}

const at = (object, path) =>
  path.split('.').reduce((value, key) => (value == null ? undefined : value[key]), object);

/**
 * Merge a `reported` shadow fragment into a state. Partial fragments are the
 * norm: only the fields present are updated. Returns a NEW state.
 */
export function applyReported(state, reported) {
  const next = { ...state };
  const set = (key, path, convert = (v) => v) => {
    const value = at(reported, path);
    if (value !== undefined && value !== null) {
      next[key] = convert(value);
    }
  };
  set('online', 'connected', Boolean);
  set('playing', 'current.playing', String);
  set('soundId', 'current.sound.id', Number);
  set('volume', 'current.sound.v', toPercent);
  set('colorId', 'current.color.id', Number);
  set('red', 'current.color.r', toChannel);
  set('green', 'current.color.g', toChannel);
  set('blue', 'current.color.b', toChannel);
  set('brightness', 'current.color.i', toPercent);
  set('battery', 'deviceInfo.b', Number);
  set('charging', 'deviceInfo.powerStatus', (v) => CHARGING_STATES.includes(Number(v)));
  return next;
}

export const isLightOn = (state) => state.colorId !== NO_COLOR_ID && state.colorId !== 0;
export const isPlaying = (state) => state.soundId !== NO_SOUND_ID;

/** Color as the single RGB integer Gladys uses for a `color` feature. */
export const colorInteger = (state) => (state.red << 16) | (state.green << 8) | state.blue;

// Warm white, used when the light is switched on and the device has no color.
const DEFAULT_RGB = [255, 190, 120];

// --- Commands: each returns the `desired` fragment to publish -----------------

export function turnOff() {
  return { current: { srId: 0, step: 0, playing: 'none' } };
}

/** Light on/off, color and brightness (percent). */
export function setColor(state, { red, green, blue, brightness }) {
  const color = {
    id: CUSTOM_COLOR_ID,
    r: fromChannel(red),
    g: fromChannel(green),
    b: fromChannel(blue),
    i: fromPercent(clamp(brightness, 0, 100)),
    w: 0,
  };
  // With nothing playing, a light needs the "remote" mode to stay on.
  if (state.playing === 'none') {
    return { current: { srId: 0, step: 0, playing: 'remote', color } };
  }
  return { current: { color } };
}

export function turnLightOn(state, brightness = state.brightness || 100) {
  const hasColor = state.red + state.green + state.blue > 0;
  const [red, green, blue] = hasColor ? [state.red, state.green, state.blue] : DEFAULT_RGB;
  return setColor(state, { red, green, blue, brightness });
}

/** Light off; a playing sound keeps playing. */
export function turnLightOff(state) {
  const color = { id: NO_COLOR_ID, r: 0, g: 0, b: 0, w: 0 };
  if (state.playing === 'remote' && !isPlaying(state)) {
    return { current: { playing: 'none', color } };
  }
  return { current: { color } };
}

export function setBrightness(state, brightness) {
  const level = clamp(brightness, 0, 100);
  return level === 0 ? turnLightOff(state) : turnLightOn(state, level);
}

/** Set the color from a Gladys RGB integer, keeping the brightness. */
export function setColorInteger(state, integer, brightness = state.brightness || 100) {
  return setColor(state, {
    red: (integer >> 16) & 0xff,
    green: (integer >> 8) & 0xff,
    blue: integer & 0xff,
    brightness,
  });
}

export function setVolume(volume) {
  return { current: { sound: { v: fromPercent(clamp(volume, 0, 100)) } } };
}

export function playSound(soundKey) {
  const sound = SOUNDS[soundKey];
  if (!sound) {
    throw new Error(`Unknown sound: ${soundKey}`);
  }
  return {
    current: {
      playing: 'remote',
      step: 1,
      sound: { id: sound.id, url: sound.url, mute: false, until: 'indefinite' },
    },
  };
}

/** Stop the sound; a light that is on stays on, otherwise everything stops. */
export function stopSound(state) {
  if (!isLightOn(state)) {
    return turnOff();
  }
  return {
    current: {
      srId: 0,
      step: 0,
      playing: 'remote',
      sound: { id: NO_SOUND_ID, mute: false, until: 'indefinite' },
      color: {
        id: state.colorId,
        r: fromChannel(state.red),
        g: fromChannel(state.green),
        b: fromChannel(state.blue),
        i: fromPercent(state.brightness),
        w: 0,
      },
    },
  };
}
