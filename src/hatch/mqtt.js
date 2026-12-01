// -----------------------------------------------------------------------------
// A minimal MQTT 3.1.1 client over WebSocket: just what the AWS IoT device
// shadows need (connect, subscribe, publish QoS 0/1, keep-alive). The
// integration has no runtime dependency but the SDK, and Node 22 ships a
// WebSocket client. `WebSocketImpl` is injectable for the tests.
// -----------------------------------------------------------------------------

import { EventEmitter } from 'node:events';

const PACKET = {
  CONNECT: 1,
  CONNACK: 2,
  PUBLISH: 3,
  PUBACK: 4,
  SUBSCRIBE: 8,
  SUBACK: 9,
  PINGREQ: 12,
  PINGRESP: 13,
  DISCONNECT: 14,
};

const KEEP_ALIVE_S = 60;
const REQUEST_TIMEOUT_MS = 15_000;

const utf8 = (text) => {
  const bytes = Buffer.from(text, 'utf8');
  return Buffer.concat([Buffer.from([bytes.length >> 8, bytes.length & 0xff]), bytes]);
};

export function remainingLength(length) {
  const bytes = [];
  let rest = length;
  do {
    let byte = rest % 128;
    rest = Math.floor(rest / 128);
    if (rest > 0) {
      byte |= 0x80;
    }
    bytes.push(byte);
  } while (rest > 0);
  return Buffer.from(bytes);
}

export function encodePacket(type, flags, body = Buffer.alloc(0)) {
  return Buffer.concat([Buffer.from([(type << 4) | flags]), remainingLength(body.length), body]);
}

/** Cut complete packets out of a buffer; returns them and the unread rest. */
export function decodePackets(buffer) {
  const packets = [];
  let offset = 0;
  while (offset + 2 <= buffer.length) {
    let multiplier = 1;
    let length = 0;
    let cursor = offset + 1;
    let byte;
    do {
      if (cursor >= buffer.length) {
        return { packets, rest: buffer.subarray(offset) };
      }
      byte = buffer[cursor];
      cursor += 1;
      length += (byte & 0x7f) * multiplier;
      multiplier *= 128;
    } while (byte & 0x80);
    if (cursor + length > buffer.length) {
      break;
    }
    packets.push({
      type: buffer[offset] >> 4,
      flags: buffer[offset] & 0x0f,
      body: buffer.subarray(cursor, cursor + length),
    });
    offset = cursor + length;
  }
  return { packets, rest: buffer.subarray(offset) };
}

/** Events: `message` (topic, Buffer), `close`, `error`. */
export class MqttClient extends EventEmitter {
  constructor({ url, clientId, WebSocketImpl = globalThis.WebSocket }) {
    super();
    this.url = url;
    this.clientId = clientId;
    this.WebSocketImpl = WebSocketImpl;
    this.socket = null;
    this.buffer = Buffer.alloc(0);
    this.nextId = 1;
    this.pending = new Map(); // packet id -> { resolve, reject, timer }
    this.pingTimer = null;
    this.closed = false;
  }

  connect() {
    return new Promise((resolve, reject) => {
      const socket = new this.WebSocketImpl(this.url, ['mqtt']);
      socket.binaryType = 'arraybuffer';
      this.socket = socket;
      const timer = setTimeout(() => {
        reject(new Error('MQTT connection timed out'));
        this.close();
      }, REQUEST_TIMEOUT_MS);
      this.connack = { resolve, reject, timer };

      socket.onopen = () => {
        const flags = 0x02; // clean session
        const body = Buffer.concat([
          utf8('MQTT'),
          Buffer.from([4, flags, KEEP_ALIVE_S >> 8, KEEP_ALIVE_S & 0xff]),
          utf8(this.clientId),
        ]);
        socket.send(encodePacket(PACKET.CONNECT, 0, body));
      };
      socket.onmessage = (event) => this.#onData(Buffer.from(event.data));
      socket.onerror = () => {
        this.#failConnect(new Error('MQTT socket error'));
        this.emit('error', new Error('MQTT socket error'));
      };
      socket.onclose = () => {
        this.#failConnect(new Error('MQTT connection closed'));
        this.#teardown();
        this.emit('close');
      };
    });
  }

  #failConnect(error) {
    if (this.connack) {
      clearTimeout(this.connack.timer);
      this.connack.reject(error);
      this.connack = null;
    }
  }

  #teardown() {
    clearInterval(this.pingTimer);
    for (const { reject, timer } of this.pending.values()) {
      clearTimeout(timer);
      reject(new Error('MQTT connection closed'));
    }
    this.pending.clear();
  }

  #onData(chunk) {
    this.buffer = Buffer.concat([this.buffer, chunk]);
    const { packets, rest } = decodePackets(this.buffer);
    this.buffer = rest;
    for (const packet of packets) {
      this.#onPacket(packet);
    }
  }

  #onPacket({ type, flags, body }) {
    if (type === PACKET.CONNACK) {
      if (!this.connack) {
        return;
      }
      const { resolve, reject, timer } = this.connack;
      this.connack = null;
      clearTimeout(timer);
      if (body[1] === 0) {
        this.pingTimer = setInterval(
          () => this.socket.send(encodePacket(PACKET.PINGREQ, 0)),
          (KEEP_ALIVE_S / 2) * 1000,
        );
        this.pingTimer.unref?.();
        resolve();
      } else {
        reject(new Error(`MQTT connection refused (code ${body[1]})`));
      }
    } else if (type === PACKET.PUBLISH) {
      const qos = (flags >> 1) & 0x03;
      const topicLength = (body[0] << 8) | body[1];
      const topic = body.subarray(2, 2 + topicLength).toString('utf8');
      let cursor = 2 + topicLength;
      if (qos > 0) {
        const id = body.subarray(cursor, cursor + 2);
        cursor += 2;
        this.socket.send(encodePacket(PACKET.PUBACK, 0, id));
      }
      this.emit('message', topic, body.subarray(cursor));
    } else if (type === PACKET.PUBACK || type === PACKET.SUBACK) {
      const id = (body[0] << 8) | body[1];
      const request = this.pending.get(id);
      if (request) {
        clearTimeout(request.timer);
        this.pending.delete(id);
        request.resolve();
      }
    }
  }

  #request(type, flags, buildBody) {
    const id = this.nextId;
    this.nextId = (this.nextId % 0xffff) + 1;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error('MQTT request timed out'));
      }, REQUEST_TIMEOUT_MS);
      this.pending.set(id, { resolve, reject, timer });
      this.socket.send(encodePacket(type, flags, buildBody(Buffer.from([id >> 8, id & 0xff]))));
    });
  }

  subscribe(topics) {
    return this.#request(PACKET.SUBSCRIBE, 0x02, (id) =>
      Buffer.concat([id, ...topics.flatMap((topic) => [utf8(topic), Buffer.from([1])])]),
    );
  }

  /** Publish with QoS 1: resolves when the broker acknowledged it. */
  publish(topic, payload) {
    return this.#request(PACKET.PUBLISH, 0x02, (id) =>
      Buffer.concat([utf8(topic), id, Buffer.from(payload, 'utf8')]),
    );
  }

  close() {
    this.closed = true;
    try {
      this.socket?.send(encodePacket(PACKET.DISCONNECT, 0));
      this.socket?.close();
    } catch {
      // Already closed: nothing left to release.
    }
  }
}
