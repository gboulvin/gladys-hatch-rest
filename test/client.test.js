import { test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { AuthError } from '../src/hatch/api.js';
import { HatchClient } from '../src/hatch/client.js';
import { THING, createFakeWebSocket, fakeApi } from './support/fakeHatch.js';

const make = (overrides, shadow) => {
  const fake = createFakeWebSocket(shadow);
  const client = new HatchClient({
    email: 'a@b.c',
    password: 'pw',
    api: fakeApi(overrides),
    WebSocketImpl: fake.WebSocketImpl,
  });
  return { client, ...fake };
};

test('connecting lists the devices, subscribes to the shadow and loads the state', async () => {
  const { client, broker } = make();
  const reports = [];
  client.on('state', (name, state) => reports.push([name, state]));
  const expiresAt = await client.connectOnce();
  try {
    assert.ok(expiresAt > Date.now());
    assert.equal(client.devices.length, 1);
    assert.deepEqual(broker.subscribed, [
      '$aws/things/thing-1/shadow/update/accepted',
      '$aws/things/thing-1/shadow/get/accepted',
    ]);
    assert.ok(broker.published.some((p) => p.topic === '$aws/things/thing-1/shadow/get'));
    assert.match(
      broker.sockets[0].url,
      /^wss:\/\/example-ats\.iot\.us-west-2\.amazonaws\.com\/mqtt\?/,
    );
    assert.deepEqual(broker.sockets[0].protocols, ['mqtt']);
    await new Promise((resolve) => setImmediate(resolve));
    assert.equal(reports.length, 1);
    assert.equal(client.devices[0].state.battery, 80);
  } finally {
    client.stop();
  }
});

test('a stale shadow document does not overwrite a newer state', async () => {
  const { client, broker } = make();
  await client.connectOnce();
  try {
    await new Promise((resolve) => setImmediate(resolve));
    broker.sockets[0].pushShadow(THING.thingName, {
      version: 1,
      state: { reported: { deviceInfo: { b: 1 } } },
    });
    await new Promise((resolve) => setImmediate(resolve));
    assert.equal(client.devices[0].state.battery, 80);
    broker.sockets[0].pushShadow(THING.thingName, {
      version: 9,
      state: { reported: { deviceInfo: { b: 70 } } },
    });
    await new Promise((resolve) => setImmediate(resolve));
    assert.equal(client.devices[0].state.battery, 70);
  } finally {
    client.stop();
  }
});

test('a command is published as a desired shadow state', async () => {
  const { client, broker } = make();
  await client.connectOnce();
  try {
    await client.command('thing-1', { current: { sound: { v: 100 } } });
    const sent = broker.published.at(-1);
    assert.equal(sent.topic, '$aws/things/thing-1/shadow/update');
    assert.deepEqual(JSON.parse(sent.payload), {
      state: { desired: { current: { sound: { v: 100 } } } },
    });
    await assert.rejects(client.command('nope', {}), /Unknown Hatch device/);
  } finally {
    client.stop();
  }
});

test('a command for an unknown device fails', async () => {
  const { client } = make();
  await assert.rejects(client.command('thing-1', {}), /Unknown Hatch device/);
});

test('start never rejects: a refused login is reported and retried later', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { client } = make({
    login: async () => {
      throw new AuthError('refused');
    },
  });
  const events = [];
  client.on('connection', (connected, reason) => events.push([connected, reason]));
  await client.start();
  client.stop();
  assert.deepEqual(events, [[false, 'auth']]);
});

test('start reports a connected session', async () => {
  const { client } = make();
  const connected = once(client, 'connection');
  await client.start();
  try {
    assert.deepEqual(await connected, [true]);
  } finally {
    client.stop();
  }
});
