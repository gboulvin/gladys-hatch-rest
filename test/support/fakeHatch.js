// Test doubles for the Hatch cloud: no network. (Run by `node --test` like any
// file under test/, and harmless: it declares no test.)

import { decodePackets, encodePacket } from '../../src/hatch/mqtt.js';

export const THING = {
  name: 'Nursery',
  thingName: 'thing-1',
  macAddress: 'AA:BB:CC:DD:EE:01',
  product: 'riotPlus',
};

export const SHADOW = {
  version: 5,
  state: {
    reported: {
      connected: true,
      current: {
        playing: 'remote',
        sound: { id: 10137, v: 32768 },
        color: { id: 9999, r: 65535, g: 0, b: 0, i: 32768 },
      },
      deviceInfo: { b: 80, powerStatus: 0 },
    },
  },
};

/** A fake Hatch API: the happy path, overridable per test. */
export function fakeApi(overrides = {}) {
  return {
    login: async () => 'token',
    iotDevices: async () => [THING],
    awsToken: async () => ({
      region: 'us-west-2',
      identityId: 'id',
      token: 'cognito',
      endpoint: 'https://example-ats.iot.us-west-2.amazonaws.com',
    }),
    awsCredentials: async () => ({
      accessKeyId: 'AKID',
      secretKey: 'secret',
      sessionToken: 'session',
      expiresAt: Date.now() + 3_600_000,
    }),
    ...overrides,
  };
}

/** A WebSocket class acting as an MQTT broker; `broker` records the traffic. */
export function createFakeWebSocket(shadow = SHADOW) {
  const broker = { published: [], subscribed: [], sockets: [] };
  class FakeWebSocket {
    constructor(url, protocols) {
      this.url = url;
      this.protocols = protocols;
      this.buffer = Buffer.alloc(0);
      broker.sockets.push(this);
      queueMicrotask(() => this.onopen?.());
    }

    reply(data) {
      queueMicrotask(() => {
        const bytes = Uint8Array.from(data);
        this.onmessage?.({ data: bytes.buffer });
      });
    }

    /** Push a shadow document to the client, as AWS IoT would. */
    pushShadow(thingName, document, suffix = 'update/accepted') {
      const topic = Buffer.from(`$aws/things/${thingName}/shadow/${suffix}`);
      const body = Buffer.concat([
        Buffer.from([topic.length >> 8, topic.length & 0xff]),
        topic,
        Buffer.from(JSON.stringify(document)),
      ]);
      this.reply(encodePacket(3, 0, body));
    }

    send(data) {
      const { packets } = decodePackets(Buffer.from(data));
      for (const { type, body } of packets) {
        if (type === 1) {
          this.reply(encodePacket(2, 0, Buffer.from([0, 0])));
        } else if (type === 8) {
          let cursor = 2;
          while (cursor < body.length) {
            const length = (body[cursor] << 8) | body[cursor + 1];
            broker.subscribed.push(body.subarray(cursor + 2, cursor + 2 + length).toString());
            cursor += 2 + length + 1;
          }
          this.reply(encodePacket(9, 0, Buffer.from([body[0], body[1], 1])));
        } else if (type === 3) {
          const length = (body[0] << 8) | body[1];
          const topic = body.subarray(2, 2 + length).toString();
          const payload = body.subarray(4 + length).toString();
          broker.published.push({ topic, payload });
          this.reply(encodePacket(4, 0, body.subarray(2 + length, 4 + length)));
          const thingName = /things\/(.+)\/shadow\/get$/.exec(topic)?.[1];
          if (thingName) {
            this.pushShadow(thingName, shadow, 'get/accepted');
          }
        }
      }
    }

    close() {
      queueMicrotask(() => this.onclose?.());
    }
  }
  return { WebSocketImpl: FakeWebSocket, broker };
}
