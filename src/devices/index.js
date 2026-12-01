// -----------------------------------------------------------------------------
// The Hatch devices as Gladys devices. They are discovered from the user's
// Hatch account (no hard-coded list): one Gladys device per Rest, built from
// what the cloud returned. See src/hatch/ for the cloud side.
//
// External ids are forever: the device id comes from the MAC address the
// platform gives (never the name the user can change), the feature ids from
// the FEATURE keys below.
// -----------------------------------------------------------------------------

import {
  DEVICE_FEATURE_CATEGORIES,
  DEVICE_FEATURE_TYPES,
  DEVICE_FEATURE_UNITS,
  MUSIC_PLAYBACK_STATE,
} from '@gladysassistant/integration-sdk';
import {
  colorInteger,
  isLightOn,
  isPlaying,
  playSound,
  setBrightness,
  setColorInteger,
  setVolume,
  stopSound,
  turnLightOff,
  turnLightOn,
} from '../hatch/shadow.js';
import { DEFAULT_SOUND, soundKeyById } from '../hatch/sounds.js';

export const DEVICE_TYPE = 'rest';

export const FEATURE = {
  LIGHT: 'light',
  BRIGHTNESS: 'brightness',
  COLOR: 'color',
  SOUND: 'sound',
  VOLUME: 'volume',
  BATTERY: 'battery',
  CHARGING: 'charging',
};

// Only the Rest+ 2nd gen has a battery.
const hasBattery = (thing) => thing.product === 'riotPlus';

// Platform id: the MAC address without separators, lower case.
const platformId = (thing) => thing.mac.replace(/[^0-9a-z]/gi, '').toLowerCase();

export const deviceExternalId = (gladys, thing) =>
  gladys.externalIds(DEVICE_TYPE, platformId(thing)).device;

export const featureExternalId = (gladys, thing, key) =>
  gladys.externalIds(DEVICE_TYPE, platformId(thing)).feature(key);

export function buildDevice(gladys, thing) {
  const ids = gladys.externalIds(DEVICE_TYPE, platformId(thing));
  const { LIGHT, MUSIC, BATTERY } = DEVICE_FEATURE_CATEGORIES;
  const feature = (key, name, category, type, extra) => ({
    name,
    external_id: ids.feature(key),
    category,
    type,
    min: 0,
    max: 1,
    read_only: false,
    has_feedback: true,
    keep_history: true,
    ...extra,
  });
  const features = [
    feature(FEATURE.LIGHT, 'Light', LIGHT, DEVICE_FEATURE_TYPES.LIGHT.BINARY),
    feature(FEATURE.BRIGHTNESS, 'Brightness', LIGHT, DEVICE_FEATURE_TYPES.LIGHT.BRIGHTNESS, {
      unit: DEVICE_FEATURE_UNITS.PERCENT,
      max: 100,
    }),
    feature(FEATURE.COLOR, 'Color', LIGHT, DEVICE_FEATURE_TYPES.LIGHT.COLOR, {
      max: 16777215,
      keep_history: false,
    }),
    feature(FEATURE.SOUND, 'Sound', MUSIC, DEVICE_FEATURE_TYPES.MUSIC.PLAYBACK_STATE, {
      max: MUSIC_PLAYBACK_STATE.BUFFERING,
    }),
    feature(FEATURE.VOLUME, 'Volume', MUSIC, DEVICE_FEATURE_TYPES.MUSIC.VOLUME, {
      unit: DEVICE_FEATURE_UNITS.PERCENT,
      max: 100,
    }),
  ];
  if (hasBattery(thing)) {
    features.push(
      feature(FEATURE.BATTERY, 'Battery', BATTERY, DEVICE_FEATURE_TYPES.BATTERY.INTEGER, {
        unit: DEVICE_FEATURE_UNITS.PERCENT,
        max: 100,
        read_only: true,
        has_feedback: false,
      }),
      feature(FEATURE.CHARGING, 'Charging', BATTERY, DEVICE_FEATURE_TYPES.BATTERY.CHARGING, {
        read_only: true,
        has_feedback: false,
      }),
    );
  }
  return { name: thing.name, external_id: ids.device, features };
}

export const buildDiscoveredDevices = (gladys, things) =>
  things.map((thing) => buildDevice(gladys, thing));

export const findThing = (gladys, things, externalId) =>
  things.find((thing) => deviceExternalId(gladys, thing) === externalId);

/** The feature states to publish for a device state. */
export function statesOf(gladys, thing, state) {
  const ids = gladys.externalIds(DEVICE_TYPE, platformId(thing));
  const states = [
    { key: FEATURE.LIGHT, value: isLightOn(state) ? 1 : 0 },
    { key: FEATURE.BRIGHTNESS, value: isLightOn(state) ? state.brightness : 0 },
    { key: FEATURE.COLOR, value: colorInteger(state) },
    {
      key: FEATURE.SOUND,
      value: isPlaying(state) ? MUSIC_PLAYBACK_STATE.PLAYING : MUSIC_PLAYBACK_STATE.PAUSED,
    },
    { key: FEATURE.VOLUME, value: state.volume },
  ];
  if (hasBattery(thing)) {
    if (state.battery !== null) {
      states.push({ key: FEATURE.BATTERY, value: state.battery });
    }
    if (state.charging !== null) {
      states.push({ key: FEATURE.CHARGING, value: state.charging ? 1 : 0 });
    }
  }
  return states.map(({ key, value }) => ({
    device_feature_external_id: ids.feature(key),
    state: value,
  }));
}

/**
 * The desired shadow state a user command on a feature stands for, or
 * `undefined` for a feature that cannot be commanded.
 */
export function commandFor(gladys, thing, featureExternalId, value) {
  const ids = gladys.externalIds(DEVICE_TYPE, platformId(thing));
  const { state } = thing;
  switch (featureExternalId) {
    case ids.feature(FEATURE.LIGHT):
      return value ? turnLightOn(state) : turnLightOff(state);
    case ids.feature(FEATURE.BRIGHTNESS):
      return setBrightness(state, value);
    case ids.feature(FEATURE.COLOR):
      return setColorInteger(state, value);
    case ids.feature(FEATURE.VOLUME):
      return setVolume(value);
    case ids.feature(FEATURE.SOUND):
      return value === MUSIC_PLAYBACK_STATE.PLAYING
        ? playSound(soundKeyById(state.soundId) ?? DEFAULT_SOUND)
        : stopSound(state);
    default:
      return undefined;
  }
}
