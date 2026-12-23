import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decodePackets, encodePacket, remainingLength } from '../src/hatch/mqtt.js';
import { presignIotWebSocketUrl } from '../src/hatch/sigv4.js';
import { AuthError, RateLimitError, createHatchApi } from '../src/hatch/api.js';

test('MQTT remaining length uses 1 to 4 bytes', () => {
  assert.deepEqual([...remainingLength(0)], [0]);
  assert.deepEqual([...remainingLength(127)], [127]);
  assert.deepEqual([...remainingLength(128)], [0x80, 0x01]);
  assert.deepEqual([...remainingLength(16384)], [0x80, 0x80, 0x01]);
});

test('MQTT packets are decoded across chunk boundaries', () => {
  const big = encodePacket(3, 0, Buffer.alloc(300, 1));
  const small = encodePacket(13, 0);
  const all = Buffer.concat([big, small]);
  const first = decodePackets(all.subarray(0, 100));
  assert.equal(first.packets.length, 0);
  const second = decodePackets(Buffer.concat([first.rest, all.subarray(100)]));
  assert.deepEqual(
    second.packets.map((p) => [p.type, p.body.length]),
    [
      [3, 300],
      [13, 0],
    ],
  );
  assert.equal(second.rest.length, 0);
});

test('the IoT URL is presigned, with the session token added after the signature', () => {
  const options = {
    endpoint: 'abc-ats.iot.us-west-2.amazonaws.com',
    region: 'us-west-2',
    credentials: { accessKeyId: 'AKID', secretKey: 'secret', sessionToken: 'tok/en+' },
    now: new Date('2026-01-02T03:04:05.678Z'),
  };
  const url = presignIotWebSocketUrl(options);
  assert.equal(url, presignIotWebSocketUrl(options), 'deterministic');
  const parsed = new URL(url);
  assert.equal(parsed.protocol, 'wss:');
  assert.equal(parsed.pathname, '/mqtt');
  assert.equal(parsed.searchParams.get('X-Amz-Date'), '20260102T030405Z');
  assert.equal(
    parsed.searchParams.get('X-Amz-Credential'),
    'AKID/20260102/us-west-2/iotdevicegateway/aws4_request',
  );
  assert.match(parsed.searchParams.get('X-Amz-Signature'), /^[0-9a-f]{64}$/);
  assert.equal(parsed.searchParams.get('X-Amz-Security-Token'), 'tok/en+');
  assert.ok(url.indexOf('X-Amz-Signature') < url.indexOf('X-Amz-Security-Token'));
  assert.ok(!url.includes('secret'), 'the secret key never leaves');
});

const respond = (status, body) => async () => ({
  status,
  ok: status < 400,
  json: async () => body,
});

test('login returns the token, and maps errors', async () => {
  const ok = createHatchApi({ fetchImpl: respond(200, { status: 'success', token: 'abc' }) });
  assert.equal(await ok.login('a@b.c', 'pw'), 'abc');
  const bad = createHatchApi({ fetchImpl: respond(200, { status: 'error', errorCode: '1001' }) });
  await assert.rejects(bad.login('a@b.c', 'pw'), AuthError);
  const limited = createHatchApi({ fetchImpl: respond(429, {}) });
  await assert.rejects(limited.login('a@b.c', 'pw'), RateLimitError);
});

test('the device list keeps the supported products and sends the auth header', async () => {
  let request;
  const api = createHatchApi({
    fetchImpl: async (url, init) => {
      request = { url: String(url), init };
      return {
        status: 200,
        json: async () => ({
          status: 'success',
          payload: [
            { thingName: 'a', product: 'riot' },
            { thingName: 'b', product: 'restMini' },
          ],
        }),
      };
    },
  });
  const devices = await api.iotDevices('tok');
  assert.deepEqual(
    devices.map((d) => d.thingName),
    ['a'],
  );
  assert.equal(request.init.headers['X-HatchBaby-Auth'], 'tok');
  assert.match(request.url, /iotProducts=riot&iotProducts=riotPlus/);
});

test('AWS credentials are read from the Cognito answer', async () => {
  const api = createHatchApi({
    fetchImpl: respond(200, {
      Credentials: { AccessKeyId: 'A', SecretKey: 'S', SessionToken: 'T', Expiration: 1800000000 },
    }),
  });
  const credentials = await api.awsCredentials({ region: 'r', identityId: 'i', token: 't' });
  assert.deepEqual(credentials, {
    accessKeyId: 'A',
    secretKey: 'S',
    sessionToken: 'T',
    expiresAt: 1800000000000,
  });
});

test('every Hatch request carries a deadline', async () => {
  const signals = [];
  const api = createHatchApi({
    fetchImpl: async (url, init) => {
      signals.push(init.signal);
      return {
        status: 200,
        ok: true,
        json: async () => ({
          status: 'success',
          token: 'abc',
          payload: [],
          Credentials: { AccessKeyId: 'A', SecretKey: 'S', SessionToken: 'T', Expiration: 1 },
        }),
      };
    },
  });
  await api.login('a@b.c', 'pw');
  await api.iotDevices('tok');
  await api.awsCredentials({ region: 'r', identityId: 'i', token: 't' });
  assert.equal(signals.length, 3);
  for (const signal of signals) {
    assert.ok(signal instanceof AbortSignal);
  }
});

test('a body cut by the deadline is reported as a timeout', async () => {
  const timeout = new DOMException('The operation was aborted due to timeout', 'TimeoutError');
  const api = createHatchApi({
    fetchImpl: async () => ({
      status: 200,
      ok: true,
      json: async () => {
        throw timeout;
      },
    }),
  });
  await assert.rejects(api.login('a@b.c', 'pw'), (err) => err === timeout);
});
