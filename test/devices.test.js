import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MUSIC_PLAYBACK_STATE } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import {
  FEATURE,
  buildDevice,
  buildDiscoveredDevices,
  commandFor,
  deviceExternalId,
  featureExternalId,
  findThing,
  statesOf,
} from '../src/devices/index.js';
import { applyReported, initialState } from '../src/hatch/shadow.js';
import { SHADOW, THING } from './support/fakeHatch.js';

const gladys = createFakeGladys();
const thing = (product = 'riotPlus') => ({
  thingName: THING.thingName,
  mac: THING.macAddress,
  name: THING.name,
  product,
  state: applyReported(initialState(), SHADOW.state.reported),
});

test('the device id comes from the MAC address, not from the name', () => {
  const renamed = { ...thing(), name: 'Another name' };
  assert.equal(deviceExternalId(gladys, thing()), deviceExternalId(gladys, renamed));
  assert.ok(deviceExternalId(gladys, thing()).endsWith('rest:aabbccddee01'));
});

test('Gladys accepts the discovery payload', async () => {
  const fresh = createFakeGladys();
  await fresh.publishDiscoveredDevices(buildDiscoveredDevices(fresh, [thing(), thing('riot')]));
  assert.equal(fresh.fake.discoveredDevices.length, 2);
});

test('every feature carries the columns Gladys needs to create it', () => {
  for (const device of buildDiscoveredDevices(gladys, [thing()])) {
    for (const feature of device.features) {
      const where = `${device.name} / ${feature.name}`;
      assert.ok(feature.name, `${where}: name`);
      assert.ok(Number.isFinite(feature.min), `${where}: min`);
      assert.ok(Number.isFinite(feature.max), `${where}: max`);
      assert.ok(feature.min <= feature.max, `${where}: min <= max`);
      assert.equal(typeof feature.read_only, 'boolean', `${where}: read_only`);
      assert.equal(typeof feature.has_feedback, 'boolean', `${where}: has_feedback`);
    }
  }
});

test('only the Rest+ exposes the battery', () => {
  const keys = (t) => buildDevice(gladys, t).features.map((f) => f.external_id.split(':').at(-1));
  assert.ok(keys(thing('riotPlus')).includes(FEATURE.BATTERY));
  assert.ok(!keys(thing('riot')).includes(FEATURE.BATTERY));
});

test('states are published for every feature of the device', () => {
  const states = statesOf(gladys, thing(), thing().state);
  const byKey = Object.fromEntries(states.map((s) => [s.device_feature_external_id, s.state]));
  const value = (key) => byKey[featureExternalId(gladys, thing(), key)];
  assert.equal(value(FEATURE.LIGHT), 1);
  assert.equal(value(FEATURE.BRIGHTNESS), 50);
  assert.equal(value(FEATURE.COLOR), 0xff0000);
  assert.equal(value(FEATURE.SOUND), MUSIC_PLAYBACK_STATE.PLAYING);
  assert.equal(value(FEATURE.VOLUME), 50);
  assert.equal(value(FEATURE.BATTERY), 80);
  assert.equal(value(FEATURE.CHARGING), 0);
  const published = buildDevice(gladys, thing()).features.map((f) => f.external_id);
  for (const id of Object.keys(byKey)) {
    assert.ok(published.includes(id), `${id} is a published feature`);
  }
});

test('commands on the features become desired shadow states', () => {
  const t = thing();
  const cmd = (key, value) => commandFor(gladys, t, featureExternalId(gladys, t, key), value);
  assert.equal(cmd(FEATURE.LIGHT, 0).current.color.id, 9998);
  assert.equal(cmd(FEATURE.LIGHT, 1).current.color.id, 9999);
  assert.equal(cmd(FEATURE.VOLUME, 100).current.sound.v, 65535);
  assert.equal(cmd(FEATURE.SOUND, MUSIC_PLAYBACK_STATE.PAUSED).current.sound.id, 19998);
  assert.equal(cmd(FEATURE.SOUND, MUSIC_PLAYBACK_STATE.PLAYING).current.sound.id, 10137);
  assert.equal(cmd(FEATURE.COLOR, 0x0000ff).current.color.b, 65535);
  assert.equal(cmd(FEATURE.BATTERY, 1), undefined, 'a sensor takes no command');
});

test('a device is found again from its external id', () => {
  const things = [thing()];
  assert.equal(findThing(gladys, things, deviceExternalId(gladys, things[0])), things[0]);
  assert.equal(findThing(gladys, things, 'ext:other:x'), undefined);
});
