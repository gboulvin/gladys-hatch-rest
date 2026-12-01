import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { buildDiscoveredDevices, deviceExternalId } from '../src/devices/index.js';
import { REST_STATUS_WIDGET, WIDGETS } from '../src/widgets.js';
import { applyReported, initialState } from '../src/hatch/shadow.js';
import { SHADOW, THING } from './support/fakeHatch.js';

const gladys = createFakeGladys();
const widget = WIDGETS[REST_STATUS_WIDGET];
const thing = (product = 'riotPlus') => ({
  thingName: THING.thingName,
  mac: THING.macAddress,
  name: THING.name,
  product,
  state: applyReported(initialState(), SHADOW.state.reported),
});
const serviceOf = (things) => {
  const commands = [];
  return {
    things,
    commands,
    async command(device, build) {
      commands.push({ device, desired: build(things[0].state) });
    },
  };
};

test('the content is rendered exactly as sent', async () => {
  const content = await widget.get(serviceOf([thing(), thing('riot')]), { gladys });
  assert.deepEqual(validateWidgetContent(content), []);
});

test('the empty state is valid and explains what to do', async () => {
  const content = await widget.get(serviceOf([]), { gladys });
  assert.deepEqual(validateWidgetContent(content), []);
  assert.equal(content.components[0].type, 'text');
});

test('the live tiles reference features the integration publishes', async () => {
  const things = [thing()];
  const ids = new Set(
    buildDiscoveredDevices(gladys, things).flatMap((d) => d.features.map((f) => f.external_id)),
  );
  const tiles = (await widget.get(serviceOf(things), { gladys })).components.filter(
    (c) => c.device_feature,
  );
  assert.equal(tiles.length, 2, 'volume and battery');
  for (const tile of tiles) {
    assert.ok(ids.has(tile.device_feature), `unknown feature ${tile.device_feature}`);
  }
});

test('the status rows show the connection and the sound', async () => {
  const content = await widget.get(serviceOf([thing()]), { gladys });
  const status = content.components.find((c) => c.type === 'status');
  assert.equal(status.items[0].label, THING.name);
  assert.equal(status.items[0].value.en, 'White noise');
});

test('the turn-off button stops the device it declares', async () => {
  const service = serviceOf([thing()]);
  const content = await widget.get(service, { gladys });
  const button = content.components.find((c) => c.type === 'button');
  assert.equal(button.action.params.device, deviceExternalId(gladys, thing()));
  assert.equal(button.action.key, 'turn_off_1');
  const toast = await widget.action(service, {
    actionKey: button.action.key,
    params: button.action.params,
  });
  assert.ok(toast.en);
  assert.equal(service.commands[0].desired.current.playing, 'none');
  await assert.rejects(widget.action(service, { actionKey: 'nope', params: {} }), /Unknown widget/);
});
