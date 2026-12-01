import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  applyReported,
  colorInteger,
  initialState,
  isLightOn,
  isPlaying,
  playSound,
  setBrightness,
  setColorInteger,
  setVolume,
  stopSound,
  turnLightOff,
  turnLightOn,
  turnOff,
} from '../src/hatch/shadow.js';
import { SHADOW } from './support/fakeHatch.js';

const reported = () => applyReported(initialState(), SHADOW.state.reported);

test('a shadow report is converted to percentages and 0-255 channels', () => {
  const state = reported();
  assert.equal(state.online, true);
  assert.equal(state.volume, 50);
  assert.equal(state.brightness, 50);
  assert.deepEqual([state.red, state.green, state.blue], [255, 0, 0]);
  assert.equal(state.battery, 80);
  assert.equal(state.charging, false);
  assert.ok(isLightOn(state) && isPlaying(state));
  assert.equal(colorInteger(state), 0xff0000);
});

test('a partial report only updates the fields it carries', () => {
  const next = applyReported(reported(), { current: { sound: { v: 0 } } });
  assert.equal(next.volume, 0);
  assert.equal(next.battery, 80);
});

test('charging on the base or plugged in is reported as charging', () => {
  assert.equal(applyReported(initialState(), { deviceInfo: { powerStatus: 5 } }).charging, true);
  assert.equal(applyReported(initialState(), { deviceInfo: { powerStatus: 3 } }).charging, true);
});

test('an idle device has no light and no sound', () => {
  const state = applyReported(initialState(), {
    current: { playing: 'none', sound: { id: 19998 }, color: { id: 9998 } },
  });
  assert.ok(!isLightOn(state) && !isPlaying(state));
});

test('turning the light on with nothing playing takes the remote mode', () => {
  const desired = turnLightOn(initialState());
  assert.equal(desired.current.playing, 'remote');
  assert.equal(desired.current.color.id, 9999);
  assert.equal(desired.current.color.i, 65535);
});

test('turning the light on while a sound plays leaves the sound alone', () => {
  const desired = turnLightOn(reported(), 40);
  assert.equal(desired.current.playing, undefined);
  assert.equal(desired.current.color.r, 65535);
  assert.equal(desired.current.color.i, Math.round(0.4 * 65535));
});

test('light off keeps a playing sound, and stops a light-only session', () => {
  assert.deepEqual(Object.keys(turnLightOff(reported()).current), ['color']);
  const lightOnly = applyReported(initialState(), {
    current: { playing: 'remote', sound: { id: 19998 }, color: { id: 9999 } },
  });
  assert.equal(turnLightOff(lightOnly).current.playing, 'none');
});

test('brightness 0 turns the light off', () => {
  assert.equal(setBrightness(reported(), 0).current.color.id, 9998);
});

test('a Gladys color integer is split into channels', () => {
  const { color } = setColorInteger(reported(), 0x00ff00, 100).current;
  assert.deepEqual([color.r, color.g, color.b], [0, 65535, 0]);
});

test('volume is clamped to 0-100 and scaled to 16 bits', () => {
  assert.equal(setVolume(150).current.sound.v, 65535);
  assert.equal(setVolume(-5).current.sound.v, 0);
});

test('playing a sound sends its id and URL, an unknown sound throws', () => {
  const { sound } = playSound('ocean').current;
  assert.equal(sound.id, 10138);
  assert.match(sound.url, /^https:\/\//);
  assert.throws(() => playSound('nope'));
});

test('stopping the sound keeps the light, and stops everything without one', () => {
  assert.equal(stopSound(reported()).current.sound.id, 19998);
  assert.deepEqual(stopSound(initialState()), turnOff());
});
