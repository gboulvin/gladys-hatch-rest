import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { deviceExternalId } from '../src/devices/index.js';
import { createService } from '../src/service.js';
import { normalizeConfig } from '../src/config.js';
import { applyReported, initialState } from '../src/hatch/shadow.js';
import { SHADOW, THING } from './support/fakeHatch.js';

const flush = () => new Promise((resolve) => setImmediate(resolve));

class StubClient extends EventEmitter {
  constructor() {
    super();
    this.commands = [];
    this.devices = [
      {
        thingName: THING.thingName,
        mac: THING.macAddress,
        name: THING.name,
        product: THING.product,
        state: applyReported(initialState(), { ...SHADOW.state.reported, version: 1 }),
      },
    ];
    this.devices[0].state.version = 1;
  }

  async start() {
    this.emit('devices', this.devices);
    this.emit('connection', true);
  }

  stop() {}

  async command(thingName, desired) {
    this.commands.push({ thingName, desired });
  }
}

const setup = async () => {
  const gladys = createFakeGladys();
  let stub;
  const service = createService(gladys, {
    createClient: () => {
      stub = new StubClient();
      return stub;
    },
  });
  await service.configure(normalizeConfig({ email: 'a@b.c', password: 'pw' }));
  await flush();
  return { gladys, service, stub };
};

test('without credentials the integration asks for them and starts nothing', async () => {
  const gladys = createFakeGladys();
  const service = createService(gladys, {
    createClient: () => assert.fail('no client without credentials'),
  });
  await service.configure(normalizeConfig({}));
  assert.equal(gladys.fake.discoveredDevices.length, 0);
});

test('the devices and their states are published once the session is up', async () => {
  const { gladys } = await setup();
  assert.equal(gladys.fake.discoveredDevices.length, 1);
  assert.ok(gladys.fake.states.length >= 5);
});

test('a report publishes the states and fires one battery_low event on the crossing', async () => {
  const { gladys, stub } = await setup();
  const thing = stub.devices[0];
  const report = async (battery) => {
    const previous = thing.state;
    thing.state = {
      ...applyReported(previous, { deviceInfo: { b: battery } }),
      version: previous.version + 1,
    };
    stub.emit('state', thing.thingName, thing.state, previous);
    await flush();
  };
  await report(15);
  await report(10);
  const lows = gladys.fake.sceneEvents.filter((e) => e.key === 'battery_low');
  assert.equal(lows.length, 1);
  assert.equal(lows[0].data.battery_level, 15);
  assert.equal(lows[0].data.device_name, THING.name);
  assert.ok(lows[0].data.device.startsWith('ext:'));
});

test('going offline fires connection_changed, the first report of a session does not', async () => {
  const { gladys, stub } = await setup();
  const thing = stub.devices[0];
  const previous = thing.state;
  thing.state = { ...previous, online: false, version: 2 };
  stub.emit('state', thing.thingName, thing.state, previous);
  stub.emit('state', thing.thingName, { ...thing.state, version: 1 }, { ...previous, version: 0 });
  await flush();
  const events = gladys.fake.sceneEvents.filter((e) => e.key === 'connection_changed');
  assert.equal(events.length, 1);
  assert.equal(events[0].data.status, 'offline');
});

test('commands go to the device that owns the external id', async () => {
  const { gladys, service, stub } = await setup();
  const externalId = deviceExternalId(gladys, service.things[0]);
  await service.command(externalId, (state) => ({ seen: state.volume }));
  assert.deepEqual(stub.commands, [{ thingName: THING.thingName, desired: { seen: 50 } }]);
  await assert.rejects(
    service.command('ext:unknown', () => ({})),
    /Unknown device/,
  );
});
