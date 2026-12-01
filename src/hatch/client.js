// -----------------------------------------------------------------------------
// Session with the Hatch cloud: sign in, list the devices, open the AWS IoT
// connection, follow each device's shadow (state pushed within a second or
// two) and send commands as desired shadow states.
//
// Events:
//   - `state`      (thingName, state, previousState)  a device reported
//   - `devices`    (devices)                          the device list changed
//   - `connection` (connected: boolean, reason?: 'auth' | 'rate' | 'error')
//
// The AWS credentials last about an hour: the whole session is rebuilt a few
// minutes before they expire. A failure retries with a growing delay (15 min
// doubling up to 6 h after a rate limit or a refused login, to stay on the
// right side of Hatch; shorter for a network hiccup).
// -----------------------------------------------------------------------------

import { EventEmitter } from 'node:events';
import { randomUUID } from 'node:crypto';
import { createLogger } from '@gladysassistant/integration-sdk';
import { AuthError, RateLimitError, createHatchApi } from './api.js';
import { MqttClient } from './mqtt.js';
import { presignIotWebSocketUrl } from './sigv4.js';
import { applyReported, initialState } from './shadow.js';

const logger = createLogger({ name: 'hatch' });

const REFRESH_MARGIN_MS = 5 * 60 * 1000;
const MIN_REFRESH_MS = 60 * 1000;
const NETWORK_RETRY_MS = 30 * 1000;
const NETWORK_RETRY_MAX_MS = 15 * 60 * 1000;
const STRICT_RETRY_MS = 15 * 60 * 1000;
const STRICT_RETRY_MAX_MS = 6 * 60 * 60 * 1000;

const shadowTopic = (thingName, suffix) => `$aws/things/${thingName}/shadow/${suffix}`;

export class HatchClient extends EventEmitter {
  constructor({ email, password, api = createHatchApi(), WebSocketImpl, now = () => Date.now() }) {
    super();
    this.email = email;
    this.password = password;
    this.api = api;
    this.WebSocketImpl = WebSocketImpl;
    this.now = now;
    this.things = new Map(); // thingName -> { thingName, mac, name, product, state }
    this.mqtt = null;
    this.timer = null;
    this.failures = 0;
    this.stopped = true;
  }

  /** Known devices, as `{ thingName, mac, name, product, state }`. */
  get devices() {
    return [...this.things.values()];
  }

  get connected() {
    return this.mqtt !== null;
  }

  /** Start (and keep alive) the session. Never rejects: failures are retried. */
  async start() {
    this.stopped = false;
    await this.#cycle();
  }

  stop() {
    this.stopped = true;
    clearTimeout(this.timer);
    this.#closeMqtt();
  }

  async #cycle() {
    clearTimeout(this.timer);
    let delay;
    try {
      const expiresAt = await this.connectOnce();
      this.failures = 0;
      this.emit('connection', true);
      delay = Math.max(MIN_REFRESH_MS, expiresAt - this.now() - REFRESH_MARGIN_MS);
    } catch (error) {
      this.#closeMqtt();
      this.failures += 1;
      const strict = error instanceof RateLimitError || error instanceof AuthError;
      const reason = error instanceof AuthError ? 'auth' : strict ? 'rate' : 'error';
      // The message never carries a credential: see api.js.
      logger.warn(`Hatch connection failed (${reason}): ${error.message}`);
      this.emit('connection', false, reason);
      const [base, max] = strict
        ? [STRICT_RETRY_MS, STRICT_RETRY_MAX_MS]
        : [NETWORK_RETRY_MS, NETWORK_RETRY_MAX_MS];
      delay = Math.min(max, base * 2 ** (this.failures - 1));
    }
    if (!this.stopped) {
      this.timer = setTimeout(() => this.#cycle(), delay);
      this.timer.unref?.();
    }
  }

  /**
   * One full bootstrap: login, devices, AWS credentials, MQTT, shadows.
   * Resolves the expiry (epoch ms) of the AWS credentials.
   */
  async connectOnce() {
    this.#closeMqtt();
    const token = await this.api.login(this.email, this.password);
    const iotDevices = await this.api.iotDevices(token);
    const awsToken = await this.api.awsToken(token);
    const credentials = await this.api.awsCredentials({
      region: awsToken.region,
      identityId: awsToken.identityId,
      token: awsToken.token,
    });

    const known = new Map();
    for (const device of iotDevices) {
      const previous = this.things.get(device.thingName);
      known.set(device.thingName, {
        thingName: device.thingName,
        mac: String(device.macAddress ?? device.thingName),
        name: device.name || device.thingName,
        product: device.product,
        state: previous?.state ?? initialState(),
      });
    }
    this.things = known;

    const endpoint = String(awsToken.endpoint).replace(/^https?:\/\//, '');
    const mqtt = new MqttClient({
      url: presignIotWebSocketUrl({ endpoint, region: awsToken.region, credentials }),
      clientId: `gladys-hatch/${randomUUID()}`,
      WebSocketImpl: this.WebSocketImpl,
    });
    mqtt.on('message', (topic, payload) => this.#onMessage(topic, payload));
    mqtt.on('error', (error) => logger.warn(`MQTT error: ${error.message}`));
    mqtt.on('close', () => {
      if (this.mqtt === mqtt && !this.stopped) {
        this.mqtt = null;
        this.emit('connection', false, 'error');
        // Rebuild the session right away; failures then back off.
        this.#cycle();
      }
    });
    await mqtt.connect();
    this.mqtt = mqtt;

    for (const { thingName } of this.things.values()) {
      await mqtt.subscribe([
        shadowTopic(thingName, 'update/accepted'),
        shadowTopic(thingName, 'get/accepted'),
      ]);
      await mqtt.publish(shadowTopic(thingName, 'get'), '{}');
    }
    this.emit('devices', this.devices);
    return credentials.expiresAt;
  }

  #closeMqtt() {
    const mqtt = this.mqtt;
    this.mqtt = null;
    mqtt?.close();
  }

  #onMessage(topic, payload) {
    const match = /^\$aws\/things\/(.+)\/shadow\/(?:update|get)\/accepted$/.exec(topic);
    const thing = match && this.things.get(match[1]);
    if (!thing) {
      return;
    }
    let message;
    try {
      message = JSON.parse(payload.toString('utf8'));
    } catch {
      return;
    }
    const reported = message?.state?.reported;
    // A stale document (lower version) must not overwrite a newer state.
    if (!reported || (message.version ?? 0) < thing.state.version) {
      return;
    }
    const previous = thing.state;
    thing.state = { ...applyReported(previous, reported), version: message.version ?? 0 };
    this.emit('state', thing.thingName, thing.state, previous);
  }

  /** Ask a device to report its state again. */
  async refresh(thingName) {
    await this.#requireMqtt().publish(shadowTopic(thingName, 'get'), '{}');
  }

  /** Publish a desired shadow state. Resolves once AWS IoT has accepted it. */
  async command(thingName, desired) {
    if (!this.things.has(thingName)) {
      throw new Error(`Unknown Hatch device: ${thingName}`);
    }
    await this.#requireMqtt().publish(
      shadowTopic(thingName, 'update'),
      JSON.stringify({ state: { desired } }),
    );
  }

  #requireMqtt() {
    if (!this.mqtt) {
      throw new Error('Not connected to the Hatch cloud');
    }
    return this.mqtt;
  }
}
