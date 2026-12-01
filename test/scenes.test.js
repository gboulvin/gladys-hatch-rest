import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { SCENE_ACTIONS } from '../src/scenes.js';
import { SOUNDS } from '../src/hatch/sounds.js';
import { initialState } from '../src/hatch/shadow.js';
import { SCENE_TRIGGER_KEYS, detectEvents } from '../src/triggers.js';

const manifest = JSON.parse(
  await readFile(new URL('../gladys-assistant-integration.json', import.meta.url), 'utf8'),
);

// A service double recording the desired states it was asked to send.
const fakeService = () => {
  const sent = [];
  return {
    sent,
    async command(device, build) {
      sent.push({ device, desired: build({ ...initialState(), playing: 'remote' }) });
    },
  };
};

test('play_sound starts the sound, then sets the volume when given', async () => {
  const service = fakeService();
  const out = await SCENE_ACTIONS.play_sound(service, {
    fields: { device: 'd', sound: 'rain', volume: 40 },
  });
  assert.deepEqual(out, { played: true });
  assert.equal(service.sent[0].desired.current.sound.id, SOUNDS.rain.id);
  assert.equal(service.sent[1].desired.current.sound.v, Math.round(0.4 * 65535));
  await assert.rejects(
    SCENE_ACTIONS.play_sound(service, { fields: { device: 'd', sound: 'nope' } }),
    /Unknown sound/,
  );
});

test('set_light applies a hex color and a brightness, or turns off at 0', async () => {
  const service = fakeService();
  await SCENE_ACTIONS.set_light(service, {
    fields: { device: 'd', color: '#00FF00', brightness: 50 },
  });
  const { color } = service.sent[0].desired.current;
  assert.deepEqual([color.r, color.g, color.b], [0, 65535, 0]);
  assert.equal(color.i, Math.round(0.5 * 65535));
  assert.deepEqual(
    await SCENE_ACTIONS.set_light(service, { fields: { device: 'd', brightness: 0 } }),
    {
      applied: true,
    },
  );
  assert.equal(service.sent[1].desired.current.color.id, 9998);
  await assert.rejects(
    SCENE_ACTIONS.set_light(service, { fields: { device: 'd', color: 'red' } }),
    /color must look like/,
  );
});

test('turn_off stops the device', async () => {
  const service = fakeService();
  assert.deepEqual(await SCENE_ACTIONS.turn_off(service, { fields: { device: 'd' } }), {
    stopped: true,
  });
  assert.equal(service.sent[0].desired.current.playing, 'none');
});

test('every declared scene action output is returned by its handler', async () => {
  const fields = { device: 'd', sound: 'rain', color: '#112233', brightness: 10 };
  for (const action of manifest.scene_actions) {
    const out = await SCENE_ACTIONS[action.key](fakeService(), { fields });
    for (const output of action.outputs) {
      assert.equal(typeof out[output.key], 'boolean', `${action.key}.${output.key}`);
    }
  }
});

test('the sound options of play_sound are exactly the known sounds', () => {
  const play = manifest.scene_actions.find((a) => a.key === 'play_sound');
  const options = play.fields.find((f) => f.key === 'sound').options.map((o) => o.value);
  assert.deepEqual(options.sort(), Object.keys(SOUNDS).sort());
});

test('events carry only keys the manifest declares as filters or variables', () => {
  const sample = {
    battery_low: detectEvents(
      'd',
      'Rest',
      { ...initialState(), battery: 10 },
      { ...initialState(), battery: 50 },
    ),
    connection_changed: detectEvents(
      'd',
      'Rest',
      { ...initialState(), online: true },
      initialState(),
    ),
  };
  for (const key of SCENE_TRIGGER_KEYS) {
    const declaration = manifest.scene_triggers.find((t) => t.key === key);
    const known = new Set([...declaration.fields, ...declaration.variables].map((f) => f.key));
    const [event] = sample[key];
    assert.equal(event.key, key);
    for (const dataKey of Object.keys(event.data)) {
      assert.ok(known.has(dataKey), `${key}: "${dataKey}" is neither a field nor a variable`);
    }
  }
});

test('no event when nothing crossed or changed', () => {
  const low = { ...initialState(), battery: 10 };
  assert.deepEqual(detectEvents('d', 'Rest', low, low), []);
  assert.deepEqual(detectEvents('d', 'Rest', { ...low, battery: 90 }, low), []);
  assert.deepEqual(detectEvents('d', 'Rest', low, { ...low, battery: null }), []);
});

test('the fake Gladys accepts the scene events', async () => {
  const gladys = createFakeGladys();
  const [event] = detectEvents(
    'ext:x:rest:1',
    'Rest',
    { ...initialState(), online: true },
    initialState(),
  );
  await gladys.publishSceneEvent(event.key, event.data);
  assert.equal(gladys.fake.sceneEvents.length, 1);
});
